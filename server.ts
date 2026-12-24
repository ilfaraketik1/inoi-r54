import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import type {
  AuditData,
  AuditSection,
  BlobDependency,
  GpuNodeEntry,
  ModuleEntry,
  PayloadComparisonEntry,
  PayloadFileEntry,
  PayloadInfo,
  PropertyEntry,
  SelinuxArchiveInfo,
  SelinuxFileContentResponse,
  SelinuxFileInfo,
  SelinuxLine,
  VendorLibEntry,
  VintfHalEntry,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = __dirname;
const AUDIT_FILE = path.join(ROOT_DIR, 'advan-x1-audit-3.txt');
const SELINUX_ZIP = path.join(ROOT_DIR, 'advan-x1-selinux.zip');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = 3000;
const HOST = '0.0.0.0';

function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function isLikelyBinary(buffer: Buffer): boolean {
  const sampleLength = Math.min(buffer.length, 4096);
  for (let i = 0; i < sampleLength; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

function parseAuditFile(): AuditData {
  const rawBuffer = fs.readFileSync(AUDIT_FILE);
  const rawText = rawBuffer.toString('utf-8');
  const allLines = rawText.split(/\r?\n/);

  const headerLine = (allLines[0] ?? '').replace(/^#+\s*/, '').replace(/\s*#+$/, '').trim();
  const tsMatch = headerLine.match(/ADVAN X1\s*-\s*(.+)$/i);
  const timestamp = tsMatch ? tsMatch[1].trim() : '';

  const sections: AuditSection[] = [];
  const sectionRegex = /^===\s*(\d+)\.\s*(.+?)\s*===$/;
  let currentNumber = 0;
  let currentTitle = '';
  let currentLines: string[] = [];

  for (const line of allLines) {
    const match = line.match(sectionRegex);
    if (match) {
      if (currentNumber > 0) {
        sections.push({
          id: `section-${currentNumber}`,
          number: currentNumber,
          title: currentTitle,
          lineCount: currentLines.length,
          content: currentLines.join('\n').trim(),
        });
      }
      currentNumber = Number(match[1]);
      currentTitle = match[2].trim();
      currentLines = [];
    } else if (currentNumber > 0) {
      currentLines.push(line);
    }
  }
  if (currentNumber > 0) {
    sections.push({
      id: `section-${currentNumber}`,
      number: currentNumber,
      title: currentTitle,
      lineCount: currentLines.length,
      content: currentLines.join('\n').trim(),
    });
  }

  const getSectionText = (num: number): string =>
    sections.find((s) => s.number === num)?.content ?? '';

  // Section 1: Kernel & Mali versions
  const sec1Lines = getSectionText(1).split('\n');
  let kernel = '';
  let gpuModule = '';
  let gpuChipset = '';
  let fingerprint = '';
  let ddkVersion = '';
  for (let i = 0; i < sec1Lines.length; i += 1) {
    const line = sec1Lines[i].trim();
    if (line === '-- versi kernel --' && sec1Lines[i + 1]) {
      kernel = sec1Lines[i + 1].trim();
    }
    if (line === '-- modul kernel mali/kbase (sysfs) --') {
      gpuModule = (sec1Lines[i + 1] ?? '').trim();
      gpuChipset = (sec1Lines[i + 2] ?? '').trim();
    }
    if (line === '-- fingerprint --' && sec1Lines[i + 1]) {
      fingerprint = sec1Lines[i + 1].trim();
    }
    if (!ddkVersion && line.includes('Valhall-')) {
      ddkVersion = line;
    }
  }

  // Section 2: Vendor graphics .so list
  const vendorLibs: VendorLibEntry[] = [];
  for (const line of getSectionText(2).split('\n')) {
    const trimmed = line.trim();
    const m = trimmed.match(
      /^([dlrwx-]{10})\s+\d+\s+\S+\s+\S+\s+(\S+)\s+(\d+)\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s+(.+)$/,
    );
    if (!m) continue;
    const mode = m[1];
    const context = m[2];
    const size = Number(m[3]);
    const date = m[4];
    const pathPart = m[5];
    const arrowIdx = pathPart.indexOf(' -> ');
    const libPath = arrowIdx >= 0 ? pathPart.slice(0, arrowIdx).trim() : pathPart.trim();
    const target = arrowIdx >= 0 ? pathPart.slice(arrowIdx + 4).trim() : null;
    vendorLibs.push({
      mode,
      size,
      date,
      context,
      path: libPath,
      target,
      isSymlink: mode.startsWith('l'),
      arch: libPath.includes('/vendor/lib64/') ? '64-bit' : '32-bit',
    });
  }

  // Section 3: EGL / Vulkan loading
  const sec3Lines = getSectionText(3).split('\n');
  const eglProperties: PropertyEntry[] = [];
  let eglDriver = '';
  let vulkanDriver = '';
  let openglesVersion = '';
  let vulkanRenderEngine = '';
  let glesRenderer = '';
  let eglExtensions: string[] = [];
  let glesExtensions: string[] = [];
  for (const line of sec3Lines) {
    const propMatch = line.match(/^\[([^\]]+)\]:\s*\[([^\]]*)\]$/);
    if (propMatch) {
      const key = propMatch[1];
      const value = propMatch[2];
      eglProperties.push({ key, value });
      if (key === 'ro.hardware.egl') eglDriver = value;
      if (key === 'ro.hardware.vulkan') vulkanDriver = value;
      if (key === 'ro.opengles.version') openglesVersion = value;
    } else if (line.startsWith('GLES:')) {
      glesRenderer = line.slice(5).trim();
    } else if (line.startsWith('vulkan_renderengine:')) {
      vulkanRenderEngine = line.split(':')[1]?.trim() ?? '';
    } else if (line.startsWith('EGL_')) {
      eglExtensions = line.trim().split(/\s+/).filter(Boolean);
    } else if (line.startsWith('GL_')) {
      glesExtensions = line.trim().split(/\s+/).filter(Boolean);
    }
  }

  // Section 4: Vendor mount, root & modules
  const sec4Lines = getSectionText(4).split('\n');
  let vendorMount = '';
  let rootManager = '';
  let ksuVersion = '';
  const modules: ModuleEntry[] = [];
  const partitions: string[] = [];
  let activeSlot = '';
  let verifiedBootState = '';
  let lockState = '';
  let sec4Block = '';

  for (const rawLine of sec4Lines) {
    const line = rawLine.trim();
    if (line.startsWith('-- ')) {
      sec4Block = line;
      continue;
    }
    if (sec4Block.includes('mount vendor') && line.startsWith('/dev/block/')) {
      if (!vendorMount) vendorMount = line;
    } else if (sec4Block.includes('root manager')) {
      if (line.startsWith('/data/adb/ksu/bin/')) rootManager = line;
      else if (line.startsWith('ksud ')) ksuVersion = line;
    } else if (sec4Block.includes('modul terpasang')) {
      const m = line.match(
        /^(d[rwx-]{9})\s+\d+\s+\S+\s+\S+\s+\d+\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s+(.+)$/,
      );
      if (m && m[3] !== '.' && m[3] !== '..') {
        modules.push({ permissions: m[1], modified: m[2], name: m[3] });
      }
    } else if (sec4Block.includes('slot, bootloader')) {
      if (!activeSlot && (line === '_a' || line === '_b')) activeSlot = line;
      else if (!verifiedBootState && (line === 'green' || line === 'yellow' || line === 'orange' || line === 'red')) {
        verifiedBootState = line;
      } else if (!lockState && (line === 'locked' || line === 'unlocked')) {
        lockState = line;
      } else if (line && line !== '1') {
        partitions.push(line);
      }
    }
  }

  // Section 5: SELinux details
  const sec5Lines = getSectionText(5).split('\n');
  let selinuxMode = '';
  let policyVersion = '';
  const selinuxExpectedHashes: Record<string, string> = {};
  const gpuNodes: GpuNodeEntry[] = [];
  const vintfHals: VintfHalEntry[] = [];
  let sec5Block = '';

  let inHal = false;
  let halName = '';
  let halTransport = '';
  let halFqname = '';

  for (const rawLine of sec5Lines) {
    const line = rawLine.trim();
    if (line.startsWith('-- ')) {
      sec5Block = line;
      continue;
    }
    if (sec5Block.includes('mode & versi policy')) {
      if (!selinuxMode && (line === 'Enforcing' || line === 'Permissive' || line === 'Disabled')) {
        selinuxMode = line;
      } else if (!policyVersion) {
        const pv = line.match(/^(\d+)/);
        if (pv && line !== '1') policyVersion = pv[1];
      }
    }
    const hashMatch = line.match(/^([0-9a-f]{64})\s+\/vendor\/etc\/selinux\/(.+)$/);
    if (hashMatch) {
      selinuxExpectedHashes[hashMatch[2].trim()] = hashMatch[1];
    }
    if (sec5Block.includes('node device GPU')) {
      const nodeMatch = line.match(
        /^(c[rwx-]{9})\s+\d+\s+\S+\s+\S+\s+(\S+)\s+\d+,\s*\d+\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+(.+)$/,
      );
      if (nodeMatch) {
        const nodePath = nodeMatch[3].trim();
        gpuNodes.push({
          mode: nodeMatch[1],
          context: nodeMatch[2],
          path: nodePath.startsWith('/') ? nodePath : `/dev/dma_heap/${nodePath}`,
          type: nodePath.startsWith('/dev/mali') ? 'gpu' : 'dmabuf',
        });
      }
    }
    if (sec5Block.includes('HAL grafis di VINTF')) {
      if (line.startsWith('<hal ')) {
        inHal = true;
        halName = '';
        halTransport = '';
        halFqname = '';
      } else if (inHal && line.startsWith('<name>')) {
        halName = line.replace(/<\/?name>/g, '').trim();
      } else if (inHal && line.startsWith('<transport')) {
        halTransport = line.replace(/<[^>]+>/g, '').trim();
      } else if (inHal && line.startsWith('<fqname>')) {
        halFqname = line.replace(/<\/?fqname>/g, '').trim();
      } else if (inHal && line.startsWith('</hal>')) {
        if (halName) {
          vintfHals.push({ name: halName, transport: halTransport, fqname: halFqname });
        }
        inHal = false;
      }
    }
  }

  // Section 6: Dependencies and hashes of Mali blobs
  const blobDependencies: BlobDependency[] = [];
  let currentBlob: BlobDependency | null = null;
  for (const rawLine of getSectionText(6).split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      if (currentBlob) blobDependencies.push(currentBlob);
      const rest = line.slice(3).trim();
      const [label, target] = rest.split(' -> ').map((s) => s.trim());
      currentBlob = {
        label,
        target: target ?? label,
        sha256: '',
        soname: '',
        runpath: null,
        needed: [],
      };
      continue;
    }
    if (!currentBlob) continue;
    const shaMatch = line.match(/^([0-9a-f]{64})\s+/);
    if (shaMatch) {
      currentBlob.sha256 = shaMatch[1];
      continue;
    }
    const neededMatch = line.match(/\(NEEDED\)\s+Shared library:\s*\[([^\]]+)\]/);
    if (neededMatch) {
      currentBlob.needed.push(neededMatch[1]);
      continue;
    }
    const sonameMatch = line.match(/\(SONAME\)\s+Library soname:\s*\[([^\]]+)\]/);
    if (sonameMatch) {
      currentBlob.soname = sonameMatch[1];
      continue;
    }
    const runpathMatch = line.match(/\(RUNPATH\)\s+Library runpath:\s*\[([^\]]+)\]/);
    if (runpathMatch) {
      currentBlob.runpath = runpathMatch[1];
    }
  }
  if (currentBlob) blobDependencies.push(currentBlob);

  // Section 7: Copied summary
  const sec7Lines = getSectionText(7).split('\n');
  let copiedLibsCount = 0;
  let copiedLibsSizeKb: number | null = null;
  for (const line of sec7Lines) {
    if (line.startsWith('salin: /vendor/lib')) copiedLibsCount += 1;
    const sizeMatch = line.match(/^(\d+)\s+\/sdcard\/Download\/advan-x1-vendor-libs/);
    if (sizeMatch) copiedLibsSizeKb = Number(sizeMatch[1]);
  }

  return {
    summary: {
      header: headerLine,
      timestamp,
      kernel,
      gpuModule,
      gpuChipset,
      fingerprint,
      ddkVersion,
      eglDriver,
      vulkanDriver,
      openglesVersion,
      vulkanRenderEngine,
      glesRenderer,
      vendorMount,
      rootManager,
      ksuVersion,
      activeSlot,
      verifiedBootState,
      lockState,
      selinuxMode,
      policyVersion,
      moduleCount: modules.length,
      vendorLibCount: vendorLibs.length,
      blobCount: blobDependencies.length,
      halCount: vintfHals.length,
    },
    vendorLibs,
    eglProperties,
    eglExtensions,
    glesExtensions,
    modules,
    partitions,
    gpuNodes,
    vintfHals,
    blobDependencies,
    selinuxExpectedHashes,
    copiedLibsCount,
    copiedLibsSizeKb,
    sections,
    rawSize: rawBuffer.length,
    rawLines: allLines.length,
  };
}

interface CachedSelinuxEntry {
  info: SelinuxFileInfo;
  buffer: Buffer;
  lines: string[] | null;
}

let cachedAudit: AuditData | null = null;
let cachedSelinuxMap: Map<string, CachedSelinuxEntry> | null = null;
let cachedArchiveInfo: SelinuxArchiveInfo | null = null;

function getAuditData(): AuditData {
  if (!cachedAudit) {
    cachedAudit = parseAuditFile();
  }
  return cachedAudit;
}

function loadSelinuxArchive(): {
  info: SelinuxArchiveInfo;
  map: Map<string, CachedSelinuxEntry>;
} {
  if (cachedArchiveInfo && cachedSelinuxMap) {
    return { info: cachedArchiveInfo, map: cachedSelinuxMap };
  }

  const audit = getAuditData();
  const stat = fs.statSync(SELINUX_ZIP);
  const zip = new AdmZip(SELINUX_ZIP);
  const entries = zip.getEntries();

  const map = new Map<string, CachedSelinuxEntry>();
  const files: SelinuxFileInfo[] = [];
  let totalUncompressedSize = 0;
  let verifiedCount = 0;
  let mismatchCount = 0;

  for (const entry of entries) {
    if (entry.isDirectory) continue;
    const baseName = path.posix.basename(entry.entryName);
    const buffer = entry.getData();
    const binary = isLikelyBinary(buffer);
    const sha256 = sha256Hex(buffer);
    const expectedSha256 = audit.selinuxExpectedHashes[baseName] ?? null;
    const hashMatch = expectedSha256 ? sha256 === expectedSha256 : null;
    if (hashMatch === true) verifiedCount += 1;
    if (hashMatch === false) mismatchCount += 1;

    const lines = binary ? null : buffer.toString('utf-8').split(/\r?\n/);
    const info: SelinuxFileInfo = {
      name: baseName,
      entryPath: entry.entryName,
      size: buffer.length,
      compressedSize: entry.header.compressedSize,
      isBinary: binary,
      lineCount: lines ? lines.length : null,
      sha256,
      expectedSha256,
      hashMatch,
    };

    totalUncompressedSize += buffer.length;
    files.push(info);
    map.set(baseName, { info, buffer, lines });
  }

  files.sort((a, b) => a.name.localeCompare(b.name));

  cachedSelinuxMap = map;
  cachedArchiveInfo = {
    archiveName: path.basename(SELINUX_ZIP),
    archiveSize: stat.size,
    totalUncompressedSize,
    fileCount: files.length,
    verifiedCount,
    mismatchCount,
    files,
  };

  return { info: cachedArchiveInfo, map };
}

function buildHexPreview(buffer: Buffer, maxBytes = 512): string {
  const slice = buffer.subarray(0, maxBytes);
  const rows: string[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.subarray(i, i + 16);
    const offsetStr = i.toString(16).padStart(8, '0');
    const hexParts: string[] = [];
    let ascii = '';
    for (let j = 0; j < 16; j += 1) {
      if (j < chunk.length) {
        const b = chunk[j];
        hexParts.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
    }
    const leftHex = hexParts.slice(0, 8).join(' ');
    const rightHex = hexParts.slice(8).join(' ');
    rows.push(`${offsetStr}  ${leftHex}  ${rightHex}  |${ascii}|`);
  }
  return rows.join('\n');
}

const app = express();

app.get('/api/audit', (_req, res) => {
  try {
    res.json(getAuditData());
  } catch (err) {
    console.error('Failed to parse audit file:', err);
    res.status(500).json({ error: 'Unable to read or parse advan-x1-audit-3.txt' });
  }
});

app.get('/api/selinux/files', (_req, res) => {
  try {
    const { info } = loadSelinuxArchive();
    res.json(info);
  } catch (err) {
    console.error('Failed to load SELinux archive:', err);
    res.status(500).json({ error: 'Unable to read advan-x1-selinux.zip' });
  }
});

app.get('/api/selinux/file', (req, res) => {
  try {
    const requestedName = typeof req.query.name === 'string' ? req.query.name : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const offsetRaw = Number(req.query.offset);
    const limitRaw = Number(req.query.limit);
    const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.floor(offsetRaw) : 0;
    const limit =
      Number.isFinite(limitRaw) && limitRaw > 0 && limitRaw <= 1000 ? Math.floor(limitRaw) : 250;

    const { map } = loadSelinuxArchive();
    const entry = map.get(requestedName);
    if (!entry) {
      res.status(404).json({ error: 'File not found in SELinux archive' });
      return;
    }

    if (entry.info.isBinary || !entry.lines) {
      const payload: SelinuxFileContentResponse = {
        name: entry.info.name,
        size: entry.info.size,
        isBinary: true,
        sha256: entry.info.sha256,
        expectedSha256: entry.info.expectedSha256,
        hashMatch: entry.info.hashMatch,
        totalLines: 0,
        offset: 0,
        limit: 0,
        search,
        totalMatches: 0,
        lines: [],
        hexPreview: buildHexPreview(entry.buffer, 512),
      };
      res.json(payload);
      return;
    }

    const totalLines = entry.lines.length;
    if (search.length > 0) {
      const needle = search.toLowerCase();
      const matched: SelinuxLine[] = [];
      let totalMatches = 0;
      for (let i = 0; i < entry.lines.length; i += 1) {
        const text = entry.lines[i];
        if (text.toLowerCase().includes(needle)) {
          if (totalMatches >= offset && matched.length < limit) {
            matched.push({ lineNumber: i + 1, text });
          }
          totalMatches += 1;
        }
      }
      const payload: SelinuxFileContentResponse = {
        name: entry.info.name,
        size: entry.info.size,
        isBinary: false,
        sha256: entry.info.sha256,
        expectedSha256: entry.info.expectedSha256,
        hashMatch: entry.info.hashMatch,
        totalLines,
        offset,
        limit,
        search,
        totalMatches,
        lines: matched,
      };
      res.json(payload);
      return;
    }

    const slice = entry.lines.slice(offset, offset + limit).map((text, idx) => ({
      lineNumber: offset + idx + 1,
      text,
    }));

    const payload: SelinuxFileContentResponse = {
      name: entry.info.name,
      size: entry.info.size,
      isBinary: false,
      sha256: entry.info.sha256,
      expectedSha256: entry.info.expectedSha256,
      hashMatch: entry.info.hashMatch,
      totalLines,
      offset,
      limit,
      search: '',
      totalMatches: totalLines,
      lines: slice,
    };
    res.json(payload);
  } catch (err) {
    console.error('Failed to read SELinux entry:', err);
    res.status(500).json({ error: 'Unable to read entry from archive' });
  }
});

app.get('/api/download/audit', (_req, res) => {
  res.download(AUDIT_FILE, 'advan-x1-audit-3.txt');
});

app.get('/api/download/selinux', (_req, res) => {
  res.download(SELINUX_ZIP, 'advan-x1-selinux.zip');
});

app.get('/api/download/selinux-file', (req, res) => {
  const requestedName = typeof req.query.name === 'string' ? req.query.name : '';
  const { map } = loadSelinuxArchive();
  const entry = map.get(requestedName);
  if (!entry) {
    res.status(404).json({ error: 'File not found in SELinux archive' });
    return;
  }
  res.setHeader('Content-Type', entry.info.isBinary ? 'application/octet-stream' : 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${entry.info.name}"`);
  res.send(entry.buffer);
});

const PAYLOAD_ZIP = path.join(ROOT_DIR, 'out', 'inoi-a75-payload-r54p1.zip');
const PAYLOAD_SHA256 = path.join(ROOT_DIR, 'out', 'inoi-a75-payload-r54p1.zip.sha256');

const PAYLOAD_FILE_LIST = [
  'payload/payload-metadata.json',
  'payload/file_contexts.add',
  'payload/egl-yuv-buckets.prop',
  'inoi-a75-manifest-r54p1.txt',
  'inoi-a75-manifest-r54p1-delta.txt',
  'scripts/package-payload.sh',
  '.github/workflows/build.yml',
  '.github/workflows/publish-payload.yml',
  'docs/DEVICE.md',
  'README.md',
];

app.get('/api/payload', (_req, res) => {
  try {
    const metadataRaw = fs.readFileSync(path.join(ROOT_DIR, 'payload', 'payload-metadata.json'), 'utf-8');
    const metadata = JSON.parse(metadataRaw) as {
      device: string;
      repo: string;
      current_baseline_ddk: string;
      target_revision: string;
      library_count_r54p1_full: number;
      library_count_r54p1_delta: number;
      current_vs_r54p1_hashes: Record<string, { inoi_r32p1: string; target_r54p1: string }>;
      build_prop_delta: { properties_added: number };
      selinux: { added_rules_count: number };
    };

    let packageZipSize: number | null = null;
    let packageZipSha256: string | null = null;
    if (fs.existsSync(PAYLOAD_ZIP)) {
      packageZipSize = fs.statSync(PAYLOAD_ZIP).size;
      if (fs.existsSync(PAYLOAD_SHA256)) {
        const line = fs.readFileSync(PAYLOAD_SHA256, 'utf-8').trim();
        packageZipSha256 = line.split(/\s+/)[0] ?? null;
      } else {
        packageZipSha256 = sha256Hex(fs.readFileSync(PAYLOAD_ZIP));
      }
    }

    const comparison: PayloadComparisonEntry[] = Object.entries(
      metadata.current_vs_r54p1_hashes ?? {},
    ).map(([library, entry]) => ({
      library,
      inoiR32p1: entry.inoi_r32p1,
      targetR54p1: entry.target_r54p1,
    }));

    const files: PayloadFileEntry[] = [];
    for (const relPath of PAYLOAD_FILE_LIST) {
      const fullPath = path.join(ROOT_DIR, relPath);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, 'utf-8');
      files.push({
        key: relPath.replace(/[^a-zA-Z0-9_-]/g, '_'),
        path: relPath,
        size: Buffer.byteLength(content, 'utf-8'),
        content,
      });
    }

    const info: PayloadInfo = {
      device: metadata.device,
      repo: metadata.repo,
      currentBaseline: metadata.current_baseline_ddk,
      targetRevision: metadata.target_revision,
      packageZipName: 'inoi-a75-payload-r54p1.zip',
      packageZipSize,
      packageZipSha256,
      fullManifestCount: metadata.library_count_r54p1_full,
      deltaManifestCount: metadata.library_count_r54p1_delta,
      addedSelinuxRulesCount: metadata.selinux.added_rules_count,
      yuvPropertiesCount: metadata.build_prop_delta.properties_added,
      comparison,
      files,
    };

    res.json(info);
  } catch (err) {
    console.error('Failed to load payload info:', err);
    res.status(500).json({ error: 'Unable to load INOI r54p1 payload files' });
  }
});

app.get('/api/download/payload-zip', (_req, res) => {
  if (!fs.existsSync(PAYLOAD_ZIP)) {
    res.status(404).json({ error: 'Payload ZIP not found' });
    return;
  }
  res.download(PAYLOAD_ZIP, 'inoi-a75-payload-r54p1.zip');
});

app.get('/api/download/payload-sha256', (_req, res) => {
  if (!fs.existsSync(PAYLOAD_SHA256)) {
    res.status(404).json({ error: 'Payload SHA-256 file not found' });
    return;
  }
  res.download(PAYLOAD_SHA256, 'inoi-a75-payload-r54p1.zip.sha256');
});


async function startServer() {
  const useProdStatic =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.join(DIST_DIR, 'index.html'));

  if (useProdStatic) {
    app.use(express.static(DIST_DIR));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: HOST, port: PORT, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`inoi-r54 Audit Inspector listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

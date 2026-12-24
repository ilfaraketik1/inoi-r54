export interface AuditSummary {
  header: string;
  timestamp: string;
  kernel: string;
  gpuModule: string;
  gpuChipset: string;
  fingerprint: string;
  ddkVersion: string;
  eglDriver: string;
  vulkanDriver: string;
  openglesVersion: string;
  vulkanRenderEngine: string;
  glesRenderer: string;
  vendorMount: string;
  rootManager: string;
  ksuVersion: string;
  activeSlot: string;
  verifiedBootState: string;
  lockState: string;
  selinuxMode: string;
  policyVersion: string;
  moduleCount: number;
  vendorLibCount: number;
  blobCount: number;
  halCount: number;
}

export interface VendorLibEntry {
  mode: string;
  size: number;
  date: string;
  context: string;
  path: string;
  target: string | null;
  isSymlink: boolean;
  arch: '32-bit' | '64-bit';
}

export interface PropertyEntry {
  key: string;
  value: string;
}

export interface ModuleEntry {
  name: string;
  modified: string;
  permissions: string;
}

export interface GpuNodeEntry {
  path: string;
  mode: string;
  context: string;
  type: 'gpu' | 'dmabuf';
}

export interface VintfHalEntry {
  name: string;
  transport: string;
  fqname: string;
}

export interface BlobDependency {
  label: string;
  target: string;
  sha256: string;
  soname: string;
  runpath: string | null;
  needed: string[];
}

export interface AuditSection {
  id: string;
  number: number;
  title: string;
  lineCount: number;
  content: string;
}

export interface AuditData {
  summary: AuditSummary;
  vendorLibs: VendorLibEntry[];
  eglProperties: PropertyEntry[];
  eglExtensions: string[];
  glesExtensions: string[];
  modules: ModuleEntry[];
  partitions: string[];
  gpuNodes: GpuNodeEntry[];
  vintfHals: VintfHalEntry[];
  blobDependencies: BlobDependency[];
  selinuxExpectedHashes: Record<string, string>;
  copiedLibsCount: number;
  copiedLibsSizeKb: number | null;
  sections: AuditSection[];
  rawSize: number;
  rawLines: number;
}

export interface SelinuxFileInfo {
  name: string;
  entryPath: string;
  size: number;
  compressedSize: number;
  isBinary: boolean;
  lineCount: number | null;
  sha256: string;
  expectedSha256: string | null;
  hashMatch: boolean | null;
}

export interface SelinuxArchiveInfo {
  archiveName: string;
  archiveSize: number;
  totalUncompressedSize: number;
  fileCount: number;
  verifiedCount: number;
  mismatchCount: number;
  files: SelinuxFileInfo[];
}

export interface SelinuxLine {
  lineNumber: number;
  text: string;
}

export interface SelinuxFileContentResponse {
  name: string;
  size: number;
  isBinary: boolean;
  sha256: string;
  expectedSha256: string | null;
  hashMatch: boolean | null;
  totalLines: number;
  offset: number;
  limit: number;
  search: string;
  totalMatches: number;
  lines: SelinuxLine[];
  hexPreview?: string;
}

export interface PayloadFileEntry {
  key: string;
  path: string;
  size: number;
  content: string;
}

export interface PayloadComparisonEntry {
  library: string;
  inoiR32p1: string;
  targetR54p1: string;
}

export interface PayloadInfo {
  device: string;
  repo: string;
  currentBaseline: string;
  targetRevision: string;
  packageZipName: string;
  packageZipSize: number | null;
  packageZipSha256: string | null;
  fullManifestCount: number;
  deltaManifestCount: number;
  addedSelinuxRulesCount: number;
  yuvPropertiesCount: number;
  comparison: PayloadComparisonEntry[];
  files: PayloadFileEntry[];
}


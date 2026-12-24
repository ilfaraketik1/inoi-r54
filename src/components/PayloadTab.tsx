import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileCode, PackageCheck } from 'lucide-react';
import type { PayloadInfo } from '../types';
import { formatBytes, shortHash } from '../utils/format';

interface PayloadTabProps {
  payload: PayloadInfo;
}

export function PayloadTab({ payload }: PayloadTabProps) {
  const [selectedKey, setSelectedKey] = useState<string>(payload.files[0]?.key ?? '');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedFile =
    payload.files.find((f) => f.key === selectedKey) ?? payload.files[0];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Top summary bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <PackageCheck className="w-5 h-5 text-sky-700 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              {payload.device} — Payload {payload.targetRevision}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono break-all">
              {payload.repo} · {payload.currentBaseline} → {payload.targetRevision} ·{' '}
              {payload.packageZipSize != null
                ? `${payload.packageZipName} (${formatBytes(payload.packageZipSize)})`
                : 'package pending'}
            </p>
            {payload.packageZipSha256 && (
              <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-slate-600">
                <span title={payload.packageZipSha256}>
                  sha256: {shortHash(payload.packageZipSha256, 16)}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(payload.packageZipSha256 ?? '', 'zip-sha')}
                  className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Copy ZIP SHA-256"
                >
                  {copiedKey === 'zip-sha' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/download/payload-sha256"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            .sha256
          </a>
          <a
            href="/api/download/payload-zip"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Download Payload ZIP
          </a>
        </div>
      </div>

      {/* Warning banner about r32p1 baseline */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Baseline INOI saat ini adalah {payload.currentBaseline} (bukan r38p1).</span>{' '}
          Default pengemasan diset ke <code className="font-mono bg-amber-100 px-1 rounded">DELTA_ONLY=false</code> ({payload.fullManifestCount} library penuh).
          Mode delta ({payload.deltaManifestCount} library) hanya berlaku jika perangkat sudah berada pada r38p1.
          ZIP hasil scaffold saat ini berisi metadata, skrip KernelSU, <code className="font-mono bg-amber-100 px-1 rounded">system.prop</code>, dan <code className="font-mono bg-amber-100 px-1 rounded">vendor_file_contexts</code> hasil merge — biner <code className="font-mono bg-amber-100 px-1 rounded">eglr54.tar.xz</code> diisi otomatis oleh GitHub Actions atau saat menjalankan <code className="font-mono bg-amber-100 px-1 rounded">scripts/package-payload.sh</code> secara lokal.
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Full Manifest
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {payload.fullManifestCount}
          </div>
          <div className="text-xs text-slate-500 font-mono">inoi-a75-manifest-r54p1.txt</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Delta Manifest
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {payload.deltaManifestCount}
          </div>
          <div className="text-xs text-slate-500 font-mono">r38p1 → r54p1</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            SELinux Rules Added
          </div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            +{payload.addedSelinuxRulesCount}
          </div>
          <div className="text-xs text-slate-500 font-mono">payload/file_contexts.add</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            EGL YUV Props
          </div>
          <div className="mt-1 text-2xl font-semibold text-sky-700 tabular-nums">
            +{payload.yuvPropertiesCount}
          </div>
          <div className="text-xs text-slate-500 font-mono">12 YUV buckets</div>
        </div>
      </div>

      {/* Baseline vs target hash comparison */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-sm font-semibold text-slate-900">
            Stok INOI ({payload.currentBaseline}) vs Target ({payload.targetRevision})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2 font-medium">Library (/vendor/lib64/...)</th>
                <th className="px-4 py-2 font-medium">INOI Stok SHA-256</th>
                <th className="px-4 py-2 font-medium">Target r54p1 SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {payload.comparison.map((row) => (
                <tr key={row.library} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2 text-slate-900">{row.library}</td>
                  <td className="px-4 py-2 text-amber-700" title={row.inoiR32p1}>
                    {shortHash(row.inoiR32p1, 14)}
                  </td>
                  <td className="px-4 py-2 text-sky-700" title={row.targetR54p1}>
                    {shortHash(row.targetR54p1, 14)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payload files browser */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 items-start">
        <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700">
            Payload &amp; Workflow Files ({payload.files.length})
          </div>
          <div className="divide-y divide-slate-100">
            {payload.files.map((file) => {
              const active = file.key === selectedFile?.key;
              return (
                <button
                  key={file.key}
                  type="button"
                  onClick={() => setSelectedKey(file.key)}
                  className={`w-full text-left px-3 py-2.5 flex items-start gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-50 border-l-2 border-l-sky-600'
                      : 'hover:bg-slate-50 border-l-2 border-l-transparent'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-mono text-xs break-all ${
                        active ? 'font-semibold text-sky-900' : 'text-slate-800'
                      }`}
                    >
                      {file.path}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {formatBytes(file.size)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {selectedFile && (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <div className="font-mono text-xs font-semibold text-slate-900 break-all">
                {selectedFile.path}
              </div>
              <button
                type="button"
                onClick={() => handleCopy(selectedFile.content, selectedFile.key)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                {copiedKey === selectedFile.key ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-slate-950 text-slate-100 text-[11px] leading-5 overflow-x-auto max-h-[560px] overflow-y-auto font-mono">
              {selectedFile.content}
            </pre>
          </section>
        )}
      </div>
    </div>
  );
}

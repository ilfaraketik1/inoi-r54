import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Search } from 'lucide-react';
import type { AuditData } from '../types';
import { formatBytes } from '../utils/format';

interface LibrariesTabProps {
  audit: AuditData;
}

export function LibrariesTab({ audit }: LibrariesTabProps) {
  const [query, setQuery] = useState('');
  const [archFilter, setArchFilter] = useState<'all' | '64-bit' | '32-bit'>('all');
  const [contextFilter, setContextFilter] = useState<'all' | 'same_process_hal_file' | 'vendor_file'>('all');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const filteredLibs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return audit.vendorLibs.filter((lib) => {
      if (archFilter !== 'all' && lib.arch !== archFilter) return false;
      if (contextFilter !== 'all' && !lib.context.includes(contextFilter)) return false;
      if (!needle) return true;
      return (
        lib.path.toLowerCase().includes(needle) ||
        lib.context.toLowerCase().includes(needle) ||
        (lib.target?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [audit.vendorLibs, query, archFilter, contextFilter]);

  const handleCopy = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-6">
      {/* Mali Blob Dependencies & Hashes */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Core Mali Blob Hashes &amp; ELF Dependencies ({audit.blobDependencies.length})
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {audit.blobDependencies.map((blob) => (
            <div
              key={`${blob.label}-${blob.sha256}`}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                <div className="font-mono text-xs font-semibold text-slate-900 break-all">
                  {blob.label}
                </div>
                {blob.target !== blob.label && (
                  <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-slate-500 break-all">
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span>{blob.target}</span>
                  </div>
                )}
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider font-medium text-slate-500">
                      SHA-256
                    </div>
                    <div className="font-mono text-[11px] text-slate-800 break-all mt-0.5">
                      {blob.sha256 || '—'}
                    </div>
                  </div>
                  {blob.sha256 && (
                    <button
                      type="button"
                      onClick={() => handleCopy(blob.sha256)}
                      className="shrink-0 p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                      title="Copy SHA-256"
                    >
                      {copiedHash === blob.sha256 ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <div>
                    <span className="text-slate-500">SONAME: </span>
                    <span className="font-mono text-slate-900">{blob.soname || '—'}</span>
                  </div>
                  {blob.runpath && (
                    <div>
                      <span className="text-slate-500">RUNPATH: </span>
                      <span className="font-mono text-slate-900">{blob.runpath}</span>
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[10px] uppercase tracking-wider font-medium text-slate-500 mb-1.5">
                    DT_NEEDED ({blob.needed.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {blob.needed.map((dep) => (
                      <span
                        key={dep}
                        className="font-mono text-[11px] px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700"
                      >
                        {dep}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Vendor .so Library List */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Vendor Graphics Libraries ({filteredLibs.length} / {audit.vendorLibs.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter path or context..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 w-52"
              />
            </div>
            <select
              value={archFilter}
              onChange={(e) => setArchFilter(e.target.value as 'all' | '64-bit' | '32-bit')}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option value="all">All Arch</option>
              <option value="64-bit">lib64 only</option>
              <option value="32-bit">lib only</option>
            </select>
            <select
              value={contextFilter}
              onChange={(e) =>
                setContextFilter(
                  e.target.value as 'all' | 'same_process_hal_file' | 'vendor_file',
                )
              }
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option value="all">All Contexts</option>
              <option value="same_process_hal_file">same_process_hal_file</option>
              <option value="vendor_file">vendor_file</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2 font-medium">Path</th>
                <th className="px-4 py-2 font-medium">Arch</th>
                <th className="px-4 py-2 font-medium text-right">Size</th>
                <th className="px-4 py-2 font-medium">SELinux Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredLibs.map((lib) => (
                <tr key={lib.path} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2">
                    <div className="text-slate-900 break-all">{lib.path}</div>
                    {lib.isSymlink && lib.target && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 break-all">
                        <ArrowRight className="w-3 h-3 shrink-0" />
                        <span>{lib.target}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-slate-600 whitespace-nowrap">{lib.arch}</td>
                  <td className="px-4 py-2 text-right text-slate-700 tabular-nums whitespace-nowrap">
                    {formatBytes(lib.size)}
                  </td>
                  <td
                    className={`px-4 py-2 whitespace-nowrap ${
                      lib.context.includes('same_process_hal_file')
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {lib.context}
                  </td>
                </tr>
              ))}
              {filteredLibs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500 font-sans">
                    No vendor libraries match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileCode2,
  FileText,
  Search,
} from 'lucide-react';
import type { SelinuxArchiveInfo, SelinuxFileContentResponse } from '../types';
import { formatBytes, shortHash } from '../utils/format';

interface SelinuxTabProps {
  archive: SelinuxArchiveInfo;
}

const PAGE_LIMIT = 200;

export function SelinuxTab({ archive }: SelinuxTabProps) {
  const [selectedName, setSelectedName] = useState<string>(() => {
    const preferred = archive.files.find((f) => f.name === 'vendor_file_contexts');
    return preferred?.name ?? archive.files[0]?.name ?? '';
  });
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [fileData, setFileData] = useState<SelinuxFileContentResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedName) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      name: selectedName,
      offset: String(offset),
      limit: String(PAGE_LIMIT),
    });
    if (activeSearch) {
      params.set('search', activeSearch);
    }

    fetch(`/api/selinux/file?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return (await res.json()) as SelinuxFileContentResponse;
      })
      .then((data) => {
        if (!cancelled) {
          setFileData(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load file');
          setFileData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedName, offset, activeSearch]);

  const handleSelectFile = (name: string) => {
    setSelectedName(name);
    setOffset(0);
    setSearchInput('');
    setActiveSearch('');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setActiveSearch(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setOffset(0);
  };

  const selectedMeta = archive.files.find((f) => f.name === selectedName);
  const totalCount = fileData ? (activeSearch ? fileData.totalMatches : fileData.totalLines) : 0;
  const pageStart = totalCount === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_LIMIT, totalCount);

  return (
    <div className="space-y-4">
      {/* Archive summary strip */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileArchive className="w-5 h-5 text-sky-700 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-slate-900 font-mono">
              {archive.archiveName}
            </div>
            <div className="text-xs text-slate-500">
              {archive.fileCount} files · {formatBytes(archive.archiveSize)} compressed ·{' '}
              {formatBytes(archive.totalUncompressedSize)} extracted ·{' '}
              <span className={archive.mismatchCount > 0 ? 'text-rose-700 font-medium' : 'text-emerald-700 font-medium'}>
                {archive.verifiedCount}/{archive.fileCount} SHA-256 verified against audit log
              </span>
            </div>
          </div>
        </div>
        <a
          href="/api/download/selinux"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          Download ZIP
        </a>
      </div>

      {/* Split pane browser */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-4 items-start">
        {/* File list */}
        <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700">
            Archive Entries ({archive.files.length})
          </div>
          <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
            {archive.files.map((file) => {
              const isSelected = file.name === selectedName;
              return (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => handleSelectFile(file.name)}
                  className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-l-2 border-l-sky-600'
                      : 'hover:bg-slate-50 border-l-2 border-l-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {file.isBinary ? (
                        <FileCode2 className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <span
                        className={`font-mono text-xs break-all ${
                          isSelected ? 'font-semibold text-sky-900' : 'text-slate-800'
                        }`}
                      >
                        {file.name}
                      </span>
                    </div>
                    {file.hashMatch === true && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"
                        aria-label="SHA-256 matches audit log"
                      />
                    )}
                    {file.hashMatch === false && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5"
                        aria-label="SHA-256 mismatch"
                      />
                    )}
                  </div>
                  <div className="mt-1 pl-5.5 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>{formatBytes(file.size)}</span>
                    <span>{file.isBinary ? 'binary' : `${file.lineCount ?? 0} lines`}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Content viewer */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          {/* File header */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-mono text-sm font-semibold text-slate-900 break-all">
                  {selectedName}
                </h3>
                {selectedMeta && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500">
                    <span>{formatBytes(selectedMeta.size)}</span>
                    <span title={selectedMeta.sha256}>sha256: {shortHash(selectedMeta.sha256, 14)}</span>
                    {selectedMeta.hashMatch === true && (
                      <span className="text-emerald-700 font-medium">Audit checksum verified</span>
                    )}
                    {selectedMeta.hashMatch === false && (
                      <span className="text-rose-700 font-medium">Audit checksum mismatch</span>
                    )}
                  </div>
                )}
              </div>
              {selectedName && (
                <a
                  href={`/api/download/selinux-file?name=${encodeURIComponent(selectedName)}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Extract
                </a>
              )}
            </div>

            {selectedMeta && !selectedMeta.isBinary && (
              <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={`Search inside ${selectedName}...`}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-sky-700 text-white rounded-md hover:bg-sky-800 cursor-pointer"
                >
                  Search
                </button>
                {activeSearch && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-600 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </form>
            )}
          </div>

          {/* Body */}
          {loading && (
            <div className="px-4 py-10 text-center text-xs text-slate-500">
              Loading {selectedName}...
            </div>
          )}

          {!loading && error && (
            <div className="px-4 py-8 text-center text-xs text-rose-700">
              Failed to load entry: {error}
            </div>
          )}

          {!loading && !error && fileData && fileData.isBinary && (
            <div className="p-4 space-y-3">
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                Binary compiled SELinux policy ({formatBytes(fileData.size)}). Showing first 512 bytes as hex dump.
              </div>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] leading-5 overflow-x-auto font-mono">
                {fileData.hexPreview}
              </pre>
            </div>
          )}

          {!loading && !error && fileData && !fileData.isBinary && (
            <>
              <div className="px-4 py-2 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <div className="font-mono tabular-nums">
                  {activeSearch ? (
                    <>
                      {fileData.totalMatches} match{fileData.totalMatches === 1 ? '' : 'es'} for &quot;{activeSearch}&quot;
                      {fileData.totalMatches > 0 ? ` (showing ${pageStart}–${pageEnd})` : ''}
                    </>
                  ) : (
                    <>
                      Lines {pageStart}–{pageEnd} of {fileData.totalLines}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 rounded bg-white disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={offset + PAGE_LIMIT >= totalCount}
                    onClick={() => setOffset(offset + PAGE_LIMIT)}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 rounded bg-white disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[540px] overflow-y-auto bg-slate-950 text-slate-100">
                {fileData.lines.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-400">
                    {fileData.size === 0 ? 'File is empty (0 bytes).' : 'No matching lines found.'}
                  </div>
                ) : (
                  <table className="w-full font-mono text-[11px] leading-5 border-collapse">
                    <tbody>
                      {fileData.lines.map((line) => (
                        <tr key={line.lineNumber} className="hover:bg-slate-900">
                          <td className="select-none text-right pr-3 pl-3 py-0.5 text-slate-500 border-r border-slate-800 align-top tabular-nums w-14">
                            {line.lineNumber}
                          </td>
                          <td className="pl-3 pr-4 py-0.5 whitespace-pre text-slate-100">
                            {line.text || ' '}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

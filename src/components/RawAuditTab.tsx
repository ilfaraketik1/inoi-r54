import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { AuditData } from '../types';

interface RawAuditTabProps {
  audit: AuditData;
}

export function RawAuditTab({ audit }: RawAuditTabProps) {
  const [selectedId, setSelectedId] = useState<string>(audit.sections[0]?.id ?? '');
  const [query, setQuery] = useState('');

  const section = audit.sections.find((s) => s.id === selectedId) ?? audit.sections[0];

  const lines = useMemo(() => {
    if (!section) return [];
    const rawLines = section.content.split('\n');
    const q = query.trim().toLowerCase();
    return rawLines
      .map((text, idx) => ({ lineNumber: idx + 1, text }))
      .filter((entry) => (!q ? true : entry.text.toLowerCase().includes(q)));
  }, [section, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {audit.sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelectedId(s.id);
                setQuery('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                s.id === section?.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.number}. {s.title.length > 26 ? `${s.title.slice(0, 26)}…` : s.title}
            </button>
          ))}
        </div>
        <a
          href="/api/download/audit"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" />
          Download .txt
        </a>
      </div>

      {section && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Section {section.number}: {section.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Showing {lines.length} of {section.lineCount} lines
              </p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter lines..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 w-56"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-[600px] overflow-y-auto bg-slate-950 text-slate-100">
            <table className="w-full font-mono text-[11px] leading-5 border-collapse">
              <tbody>
                {lines.map((line) => (
                  <tr key={line.lineNumber} className="hover:bg-slate-900">
                    <td className="select-none text-right pr-3 pl-3 py-0.5 text-slate-500 border-r border-slate-800 align-top tabular-nums w-12">
                      {line.lineNumber}
                    </td>
                    <td className="pl-3 pr-4 py-0.5 whitespace-pre text-slate-100">
                      {line.text || ' '}
                    </td>
                  </tr>
                ))}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-xs text-slate-400">
                      No lines match &quot;{query}&quot;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

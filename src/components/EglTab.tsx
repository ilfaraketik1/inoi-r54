import { useMemo, useState } from 'react';
import { Search, Sliders } from 'lucide-react';
import type { AuditData } from '../types';

interface EglTabProps {
  audit: AuditData;
}

export function EglTab({ audit }: EglTabProps) {
  const [extQuery, setExtQuery] = useState('');

  const filteredEgl = useMemo(() => {
    const q = extQuery.trim().toLowerCase();
    return q ? audit.eglExtensions.filter((ext) => ext.toLowerCase().includes(q)) : audit.eglExtensions;
  }, [audit.eglExtensions, extQuery]);

  const filteredGles = useMemo(() => {
    const q = extQuery.trim().toLowerCase();
    return q ? audit.glesExtensions.filter((ext) => ext.toLowerCase().includes(q)) : audit.glesExtensions;
  }, [audit.glesExtensions, extQuery]);

  return (
    <div className="space-y-6">
      {/* Graphics Properties */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-sky-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Graphics &amp; HWUI Properties ({audit.eglProperties.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2 font-medium">Property</th>
                <th className="px-4 py-2 font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {audit.eglProperties.map((prop) => (
                <tr key={prop.key} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2 text-slate-900">{prop.key}</td>
                  <td className="px-4 py-2 text-sky-700">{prop.value || '(empty)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SurfaceFlinger Extensions Search */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              SurfaceFlinger EGL &amp; OpenGL ES Extensions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {audit.summary.glesRenderer}
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={extQuery}
              onChange={(e) => setExtQuery(e.target.value)}
              placeholder="Search extension name..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 w-60"
            />
          </div>
        </div>

        <div className="p-4 space-y-5">
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              EGL Extensions ({filteredEgl.length} / {audit.eglExtensions.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {filteredEgl.map((ext) => (
                <span
                  key={ext}
                  className="font-mono text-[11px] px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-800"
                >
                  {ext}
                </span>
              ))}
              {filteredEgl.length === 0 && (
                <span className="text-xs text-slate-500">No matching EGL extensions.</span>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              OpenGL ES Extensions ({filteredGles.length} / {audit.glesExtensions.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {filteredGles.map((ext) => (
                <span
                  key={ext}
                  className="font-mono text-[11px] px-2 py-0.5 bg-sky-50 border border-sky-200 rounded text-sky-900"
                >
                  {ext}
                </span>
              ))}
              {filteredGles.length === 0 && (
                <span className="text-xs text-slate-500">No matching OpenGL ES extensions.</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

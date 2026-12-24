import { useEffect, useState } from 'react';
import {
  Download,
  FileCode2,
  FileText,
  Layers,
  LayoutDashboard,
  Package,
  Shield,
  Sliders,
} from 'lucide-react';
import type { AuditData, PayloadInfo, SelinuxArchiveInfo } from './types';
import { OverviewTab } from './components/OverviewTab';
import { LibrariesTab } from './components/LibrariesTab';
import { EglTab } from './components/EglTab';
import { SelinuxTab } from './components/SelinuxTab';
import { RawAuditTab } from './components/RawAuditTab';
import { PayloadTab } from './components/PayloadTab';

type TabId = 'overview' | 'payload' | 'libraries' | 'egl' | 'selinux' | 'raw';

const TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'payload', label: 'Payload r54p1', icon: Package },
  { id: 'libraries', label: 'Vendor Libs & Blobs', icon: Layers },
  { id: 'egl', label: 'EGL & Extensions', icon: Sliders },
  { id: 'selinux', label: 'SELinux Archive', icon: Shield },
  { id: 'raw', label: 'Raw Audit Log', icon: FileText },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [audit, setAudit] = useState<AuditData | null>(null);
  const [selinux, setSelinux] = useState<SelinuxArchiveInfo | null>(null);
  const [payload, setPayload] = useState<PayloadInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      fetch('/api/audit').then(async (r) => {
        if (!r.ok) throw new Error(`Audit API error (${r.status})`);
        return (await r.json()) as AuditData;
      }),
      fetch('/api/selinux/files').then(async (r) => {
        if (!r.ok) throw new Error(`SELinux archive API error (${r.status})`);
        return (await r.json()) as SelinuxArchiveInfo;
      }),
      fetch('/api/payload').then(async (r) => {
        if (!r.ok) throw new Error(`Payload API error (${r.status})`);
        return (await r.json()) as PayloadInfo;
      }),
    ])
      .then(([auditData, selinuxData, payloadData]) => {
        if (!cancelled) {
          setAudit(auditData);
          setSelinux(selinuxData);
          setPayload(payloadData);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load repository audit data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
                <FileCode2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-semibold text-slate-900 tracking-tight">
                    inoi-r54 Payload &amp; Audit
                  </h1>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-600">
                    INOI A75 Elegance / MT6789
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate font-mono">
                  {audit?.summary.timestamp || 'advan-x1-audit-3.txt · advan-x1-selinux.zip'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="/api/download/payload-zip"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-sky-700 text-white rounded-md hover:bg-sky-800"
              >
                <Download className="w-3.5 h-3.5" />
                Payload r54p1
              </a>
              <a
                href="/api/download/audit"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Audit Log
              </a>
              <a
                href="/api/download/selinux"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                SELinux ZIP
              </a>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="flex gap-1 overflow-x-auto -mb-px" aria-label="Inspector views">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-sky-600 text-sky-700'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {loading && (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
            Parsing audit log and verifying SELinux archive...
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-6 text-sm text-rose-800">
            {error}
          </div>
        )}

        {!loading && !error && audit && (
          <>
            {activeTab === 'overview' && <OverviewTab audit={audit} selinux={selinux} />}
            {activeTab === 'payload' && payload && <PayloadTab payload={payload} />}
            {activeTab === 'libraries' && <LibrariesTab audit={audit} />}
            {activeTab === 'egl' && <EglTab audit={audit} />}
            {activeTab === 'selinux' && selinux && <SelinuxTab archive={selinux} />}
            {activeTab === 'raw' && <RawAuditTab audit={audit} />}
          </>
        )}
      </main>
    </div>
  );
}

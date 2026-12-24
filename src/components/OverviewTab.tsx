import { Cpu, HardDrive, Layers, Lock, ShieldCheck } from 'lucide-react';
import type { AuditData, SelinuxArchiveInfo } from '../types';
import { formatBytes } from '../utils/format';

interface OverviewTabProps {
  audit: AuditData;
  selinux: SelinuxArchiveInfo | null;
}

export function OverviewTab({ audit, selinux }: OverviewTabProps) {
  const { summary, vintfHals, modules, partitions, gpuNodes } = audit;

  const stats = [
    {
      label: 'SELinux Mode',
      value: summary.selinuxMode || 'Unknown',
      sub: `Policy v${summary.policyVersion || '—'}`,
      tone: summary.selinuxMode === 'Enforcing' ? 'text-emerald-700' : 'text-amber-700',
    },
    {
      label: 'Vendor Graphics .so',
      value: String(summary.vendorLibCount),
      sub: audit.copiedLibsSizeKb ? `${(audit.copiedLibsSizeKb / 1024).toFixed(1)} MB copied` : `${summary.blobCount} Mali blobs`,
      tone: 'text-slate-900',
    },
    {
      label: 'SELinux Integrity',
      value: selinux ? `${selinux.verifiedCount}/${selinux.fileCount}` : '—',
      sub: selinux
        ? selinux.mismatchCount > 0
          ? `${selinux.mismatchCount} mismatch`
          : 'All hashes match'
        : 'Checking archive',
      tone: selinux && selinux.mismatchCount > 0 ? 'text-rose-700' : 'text-emerald-700',
    },
    {
      label: 'Root Modules',
      value: String(summary.moduleCount),
      sub: summary.ksuVersion || summary.rootManager || 'KernelSU',
      tone: 'text-slate-900',
    },
  ];

  const identityRows = [
    { label: 'Fingerprint', value: summary.fingerprint },
    { label: 'Kernel Version', value: summary.kernel },
    { label: 'GPU Kernel Module', value: summary.gpuModule },
    { label: 'GPU Chipset', value: summary.gpuChipset },
    { label: 'Userspace DDK', value: summary.ddkVersion },
    { label: 'GLES Renderer', value: summary.glesRenderer },
    { label: 'EGL / Vulkan HAL', value: `${summary.eglDriver} / ${summary.vulkanDriver}` },
    { label: 'Vulkan RenderEngine', value: summary.vulkanRenderEngine || '—' },
    { label: 'OpenGL ES Version', value: summary.openglesVersion || '—' },
    { label: 'Vendor Mount', value: summary.vendorMount },
    { label: 'Slot / Verified Boot', value: `${summary.activeSlot} / ${summary.verifiedBootState} / ${summary.lockState}` },
    { label: 'Audit Source Size', value: `${formatBytes(audit.rawSize)} (${audit.rawLines} lines)` },
  ];

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-lg px-4 py-3.5"
          >
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {item.label}
            </div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums ${item.tone}`}>
              {item.value}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 truncate font-mono" title={item.sub}>
              {item.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Device & Graphics Stack Details */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
          <Cpu className="w-4 h-4 text-sky-700" />
          <h2 className="text-sm font-semibold text-slate-900">Device &amp; Mali Graphics Summary</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {identityRows.map((row) => (
            <div
              key={row.label}
              className="px-4 py-2.5 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-1 md:gap-4 items-baseline text-sm"
            >
              <span className="text-slate-500 font-medium">{row.label}</span>
              <span className="font-mono text-xs sm:text-[13px] text-slate-900 break-all">
                {row.value || '—'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* VINTF Graphics HALs */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <Layers className="w-4 h-4 text-sky-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              VINTF Graphics HALs ({vintfHals.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2 font-medium">Interface</th>
                  <th className="px-4 py-2 font-medium">Transport</th>
                  <th className="px-4 py-2 font-medium">FQName</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {vintfHals.map((hal) => (
                  <tr key={`${hal.name}-${hal.fqname}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 text-slate-900">{hal.name}</td>
                    <td className="px-4 py-2 text-slate-600">{hal.transport}</td>
                    <td className="px-4 py-2 text-sky-700">{hal.fqname}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Installed KernelSU Modules */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <ShieldCheck className="w-4 h-4 text-sky-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Installed Modules ({modules.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2 font-medium">Module</th>
                  <th className="px-4 py-2 font-medium">Modified</th>
                  <th className="px-4 py-2 font-medium">Perms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {modules.map((mod) => (
                  <tr key={mod.name} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 text-slate-900">{mod.name}</td>
                    <td className="px-4 py-2 text-slate-500 tabular-nums">{mod.modified}</td>
                    <td className="px-4 py-2 text-slate-500">{mod.permissions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* GPU & DMA-Buf Device Nodes */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <Lock className="w-4 h-4 text-sky-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              GPU &amp; DMA-Buf Nodes ({gpuNodes.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2 font-medium">Device Path</th>
                  <th className="px-4 py-2 font-medium">Mode</th>
                  <th className="px-4 py-2 font-medium">SELinux Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {gpuNodes.map((node) => (
                  <tr key={node.path} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 text-slate-900">{node.path}</td>
                    <td className="px-4 py-2 text-slate-500">{node.mode}</td>
                    <td className="px-4 py-2 text-emerald-700">{node.context}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Partitions */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <HardDrive className="w-4 h-4 text-sky-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Recovery / Slot Partitions ({partitions.length})
            </h2>
          </div>
          <div className="p-4 flex flex-wrap gap-2">
            {partitions.map((part) => (
              <span
                key={part}
                className="font-mono text-xs px-2.5 py-1 bg-slate-100 border border-slate-200 rounded text-slate-800"
              >
                {part}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

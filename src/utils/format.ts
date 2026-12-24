export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function shortHash(hash: string, length = 12): string {
  if (!hash || hash.length <= length + 4) return hash;
  return `${hash.slice(0, length)}…${hash.slice(-6)}`;
}

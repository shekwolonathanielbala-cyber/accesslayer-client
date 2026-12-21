import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clipboard, Download, RefreshCw } from 'lucide-react';
import { keyHolderSnapshotService, type KeyHolderSnapshot } from '@/services/keyHolderSnapshot.service';
import { formatNumber } from '@/utils/numberFormat.utils';

const PAGE_SIZE = 10;
const queryKey = (keyId: string, page: number) => ['creators', keyId, 'holder-snapshots-admin', page] as const;

function downloadProof(snapshot: KeyHolderSnapshot) {
  const payload = {
    snapshot_id: snapshot.snapshot_id,
    ledger_seq: snapshot.ledger_seq,
    holder_count: snapshot.holder_count,
    total_supply: snapshot.total_supply,
    merkle_root: snapshot.merkle_root,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `snapshot-${snapshot.snapshot_id}-proof.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function KeyHolderSnapshotHistoryPanel({ keyId }: { keyId: string }) {
  const [page, setPage] = useState(1);
  const [copied, setCopied] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKey(keyId, page),
    queryFn: () => keyHolderSnapshotService.list(keyId, page),
    enabled: Boolean(keyId),
    retry: false,
  });
  const takeSnapshot = useMutation({
    mutationFn: () => keyHolderSnapshotService.take(keyId),
    onSuccess: async () => {
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['creators', keyId, 'holder-snapshots-admin'] });
    },
  });

  const copyRoot = async (root: string) => {
    try {
      await navigator.clipboard.writeText(root);
      setCopied(root);
      window.setTimeout(() => setCopied(current => current === root ? null : current), 1800);
    } catch {
      setCopied(null);
    }
  };

  const snapshots = [...(query.data?.snapshots ?? [])].sort((a, b) => b.ledger_seq - a.ledger_seq);
  const hasMore = query.data?.has_more ?? false;

  return (
    <section className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8" data-testid="key-holder-snapshot-history">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-grotesque text-xl font-black tracking-tight">Snapshot history</h2>
          <p className="mt-1 text-sm text-white/50">Review holder snapshots and download their Merkle roots.</p>
        </div>
        <button type="button" onClick={() => takeSnapshot.mutate()} disabled={takeSnapshot.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="take-key-snapshot">
          <RefreshCw className={takeSnapshot.isPending ? 'size-4 animate-spin' : 'size-4'} />
          {takeSnapshot.isPending ? 'Taking snapshot…' : 'Take snapshot'}
        </button>
      </div>

      {takeSnapshot.isError && <p role="alert" className="mb-4 text-sm text-red-300">Could not take a snapshot. Please try again.</p>}
      {query.isLoading ? (
        <div role="status" className="space-y-3" data-testid="snapshot-history-loading">
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
        </div>
      ) : query.isError ? (
        <div role="alert" className="text-sm text-red-300">Could not load snapshot history.</div>
      ) : snapshots.length === 0 ? (
        <p className="rounded-xl border border-white/10 p-6 text-center text-sm text-white/50" data-testid="snapshot-history-empty">No snapshots have been taken yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-white/40">
              <tr><th className="pb-3 pr-4">Snapshot ID</th><th className="pb-3 pr-4">Ledger</th><th className="pb-3 pr-4">Holders</th><th className="pb-3 pr-4">Total supply</th><th className="pb-3 pr-4">Merkle root</th><th className="pb-3">Proof</th></tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {snapshots.map(snapshot => (
                <tr key={snapshot.snapshot_id} data-testid={`snapshot-row-${snapshot.snapshot_id}`}>
                  <td className="py-4 pr-4 font-mono text-xs text-white/80">{snapshot.snapshot_id}</td>
                  <td className="py-4 pr-4 tabular-nums">{formatNumber(snapshot.ledger_seq)}</td>
                  <td className="py-4 pr-4 tabular-nums">{formatNumber(snapshot.holder_count)}</td>
                  <td className="py-4 pr-4 tabular-nums">{formatNumber(Number(snapshot.total_supply))}</td>
                  <td className="py-4 pr-4">
                    <button type="button" onClick={() => void copyRoot(snapshot.merkle_root)}
                      title="Copy Merkle root" aria-label={`Copy Merkle root for snapshot ${snapshot.snapshot_id}`}
                      className="inline-flex items-center gap-2 font-mono text-xs text-amber-200 hover:text-amber-100">
                      {snapshot.merkle_root.slice(0, 10)}…{snapshot.merkle_root.slice(-8)}
                      {copied === snapshot.merkle_root ? <Check className="size-3" /> : <Clipboard className="size-3" />}
                    </button>
                  </td>
                  <td className="py-4">
                    <button type="button" onClick={() => downloadProof(snapshot)}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/[0.06]"
                      aria-label={`Download proof for snapshot ${snapshot.snapshot_id}`}>
                      <Download className="size-3" /> Download proof
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span className="text-xs text-white/40">Page {page}{query.data?.total_pages ? ` of ${query.data.total_pages}` : ''}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page === 1 || query.isFetching} onClick={() => setPage(current => Math.max(1, current - 1))}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-40" data-testid="snapshot-previous-page">Previous</button>
          <button type="button" disabled={!hasMore || query.isFetching} onClick={() => setPage(current => current + 1)}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-40" data-testid="snapshot-next-page">Next</button>
        </div>
      </div>
      <span className="sr-only">{PAGE_SIZE} snapshots per page</span>
    </section>
  );
}

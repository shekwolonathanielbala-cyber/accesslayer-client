import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KeyHolderSnapshotHistoryPanel from '@/components/admin/KeyHolderSnapshotHistoryPanel';
import { keyHolderSnapshotService } from '@/services/keyHolderSnapshot.service';

vi.mock('@/services/keyHolderSnapshot.service', () => ({
  keyHolderSnapshotService: {
    list: vi.fn(),
    take: vi.fn(),
  },
}));

const snapshots = [
  { snapshot_id: 'snap-2', ledger_seq: 200, holder_count: 12, total_supply: '500', merkle_root: 'abcdef1234567890abcdef1234567890' },
  { snapshot_id: 'snap-1', ledger_seq: 100, holder_count: 8, total_supply: '300', merkle_root: '1234567890abcdef1234567890abcdef' },
];

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><KeyHolderSnapshotHistoryPanel keyId="key-1" /></QueryClientProvider>);
  return client;
}

afterEach(() => vi.clearAllMocks());

describe('KeyHolderSnapshotHistoryPanel (#1646)', () => {
  it('lists snapshots newest first with holder and supply metrics', async () => {
    vi.mocked(keyHolderSnapshotService.list).mockResolvedValue({
      snapshots: snapshots.slice().reverse(), page: 1, total_pages: 1, has_more: false,
    });
    renderPanel();
    await screen.findByTestId('snapshot-row-snap-2');
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveAttribute('data-testid', 'snapshot-row-snap-2');
    expect(rows[1]).toHaveTextContent('12');
    expect(rows[1]).toHaveTextContent('500');
    expect(rows[2]).toHaveAttribute('data-testid', 'snapshot-row-snap-1');
  });

  it('takes a snapshot and refreshes the first page', async () => {
    vi.mocked(keyHolderSnapshotService.list).mockResolvedValue({
      snapshots, page: 1, total_pages: 1, has_more: false,
    });
    vi.mocked(keyHolderSnapshotService.take).mockResolvedValue(snapshots[0]);
    renderPanel();
    await screen.findByTestId('snapshot-row-snap-2');
    fireEvent.click(screen.getByTestId('take-key-snapshot'));
    await waitFor(() => expect(keyHolderSnapshotService.take).toHaveBeenCalledWith('key-1'));
    await waitFor(() => expect(keyHolderSnapshotService.list).toHaveBeenCalledTimes(2));
  });

  it('loads the next page when pagination is available', async () => {
    vi.mocked(keyHolderSnapshotService.list).mockImplementation(async (_key, page) => ({
      snapshots: page === 1 ? [snapshots[0]] : [snapshots[1]],
      page, total_pages: 2, has_more: page === 1,
    }));
    renderPanel();
    await screen.findByTestId('snapshot-row-snap-2');
    fireEvent.click(screen.getByTestId('snapshot-next-page'));
    await screen.findByTestId('snapshot-row-snap-1');
    expect(keyHolderSnapshotService.list).toHaveBeenLastCalledWith('key-1', 2);
  });

  it('shows an empty state when no snapshots exist', async () => {
    vi.mocked(keyHolderSnapshotService.list).mockResolvedValue({
      snapshots: [], page: 1, total_pages: 1, has_more: false,
    });
    renderPanel();
    expect(await screen.findByTestId('snapshot-history-empty')).toBeInTheDocument();
  });
});

import { BaseApiService, type APIResponse } from './api.service';

export interface KeyHolderSnapshot {
  snapshot_id: string;
  ledger_seq: number;
  holder_count: number;
  total_supply: string | number;
  merkle_root: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface KeyHolderSnapshotsPage {
  snapshots: KeyHolderSnapshot[];
  page: number;
  total_pages: number;
  has_more: boolean;
}

interface SnapshotPayload {
  snapshots?: KeyHolderSnapshot[];
  pagination?: { page?: number; total_pages?: number; has_more?: boolean };
  page?: number;
  total_pages?: number;
  has_more?: boolean;
}

class KeyHolderSnapshotService extends BaseApiService {
  async list(keyId: string, page: number): Promise<KeyHolderSnapshotsPage> {
    try {
      const response = await this.api.get<APIResponse<SnapshotPayload | KeyHolderSnapshot[]>>(
        `/keys/${encodeURIComponent(keyId)}/snapshots`,
        { params: { page, limit: 10 } }
      );
      const payload = response.data.data;
      const snapshots = Array.isArray(payload) ? payload : payload?.snapshots ?? [];
      const pagination = Array.isArray(payload) ? undefined : payload?.pagination;
      const totalPages = pagination?.total_pages ?? (!Array.isArray(payload) ? payload?.total_pages : undefined);
      const hasMore = pagination?.has_more ?? (!Array.isArray(payload) ? payload?.has_more : undefined);
      return {
        snapshots,
        page,
        total_pages: totalPages ?? (hasMore ? page + 1 : page),
        has_more: hasMore ?? (totalPages !== undefined ? page < totalPages : false),
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async take(keyId: string): Promise<KeyHolderSnapshot | undefined> {
    try {
      const response = await this.api.post<APIResponse<KeyHolderSnapshot | { snapshot: KeyHolderSnapshot }>>(
        `/keys/${encodeURIComponent(keyId)}/snapshots`
      );
      const data = response.data.data;
      return data && 'snapshot' in data ? data.snapshot : data as KeyHolderSnapshot | undefined;
    } catch (error) {
      throw this.handleError(error);
    }
  }
}

export const keyHolderSnapshotService = new KeyHolderSnapshotService();

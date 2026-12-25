import { gunzipSync, gzipSync } from 'node:zlib';

export const MAX_STORED_SNAPSHOT_BYTES = 256 * 1024;
const GZIP_ENCODING = 'gzip-base64' as const;

type CompressedSnapshot = { encoding: typeof GZIP_ENCODING; data: string; origin?: string };

export function structureOnlySnapshot(snapshot: unknown): any {
  const copy = JSON.parse(JSON.stringify(snapshot ?? {}));
  delete copy.incident_actor_id;
  delete copy.incident_created_role_ids;
  delete copy.incident_created_channel_ids;
  for (const channel of copy.channels ?? [])
    if (Array.isArray(channel.overwrites))
      channel.overwrites = channel.overwrites.filter((o: { type: number }) => o.type === 0);
  return copy;
}

export function snapshotExportBody(guildId: string, createdAt: string, snapshot: unknown): string {
  return JSON.stringify(
    {
      exportedBy: 'Hexguard',
      guildId,
      createdAt,
      snapshot: structureOnlySnapshot(snapshot),
    },
    null,
    2,
  );
}

export function encodeSnapshot(snapshot: object): CompressedSnapshot {
  return {
    encoding: GZIP_ENCODING,
    data: gzipSync(Buffer.from(JSON.stringify(snapshot))).toString('base64'),
    ...('origin' in snapshot && typeof snapshot.origin === 'string'
      ? { origin: snapshot.origin }
      : {}),
  };
}

export function decodeSnapshot(value: unknown): unknown {
  if (!value || typeof value !== 'object' || !('encoding' in value) || !('data' in value)) {
    return value;
  }
  const encoded = value as Partial<CompressedSnapshot>;
  if (encoded.encoding !== GZIP_ENCODING || typeof encoded.data !== 'string') return value;
  return JSON.parse(gunzipSync(Buffer.from(encoded.data, 'base64')).toString('utf8')) as unknown;
}

export function storedSnapshotByteSize(snapshot: object): number {
  return Buffer.byteLength(encodeSnapshot(snapshot).data, 'utf8');
}

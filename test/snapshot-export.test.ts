import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getGuildSnapshot, listGuildSnapshots, replyError } = vi.hoisted(() => ({
  getGuildSnapshot: vi.fn(),
  listGuildSnapshots: vi.fn(),
  replyError: vi.fn(),
}));

vi.mock('../src/dashboard-api.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/dashboard-api.js')>()),
  getGuildSnapshot,
  listGuildSnapshots,
}));

vi.mock('../src/reply.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/reply.js')>()),
  replyError,
}));

import { handleSnapshotExport } from '../src/new-commands.js';

describe('/snapshot export no-number behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('explains that no clean snapshot exists when only incident captures remain', async () => {
    listGuildSnapshots.mockResolvedValue([
      { id: 'incident-1', origin: 'incident', created_at: '2026-12-20T00:00:00Z' },
    ]);
    const interaction = {
      guild: { id: 'guild-1', ownerId: 'owner-1' },
      user: { id: 'owner-1' },
      locale: 'en-US',
      options: { getInteger: () => null },
    };

    await handleSnapshotExport(interaction as never);

    expect(replyError).toHaveBeenCalledWith(interaction, {
      en: 'No clean snapshot yet. Use /snapshot list to review incident captures.',
      es: 'Aún no hay un snapshot limpio. Usa /snapshot list para revisar las capturas de incidentes.',
    });
    expect(getGuildSnapshot).not.toHaveBeenCalled();
  });
});

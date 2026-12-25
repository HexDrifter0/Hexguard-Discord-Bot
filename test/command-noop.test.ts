import { afterEach, describe, expect, it, vi } from 'vitest';

const { getTicketSettings } = vi.hoisted(() => ({
  getTicketSettings: vi.fn(),
}));

vi.mock('../src/tickets.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/tickets.js')>()),
  getTicketSettings,
}));

import { handleSocQueueCommand } from '../src/soc-queue.js';
import { handleHoneypotCommand } from '../src/honeypot.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function commandInteraction(commandName: string, subcommand: string, locale: string) {
  return {
    commandName,
    guild: { id: 'guild-noop' },
    locale,
    user: { id: 'moderator', username: 'moderator' },
    memberPermissions: { has: () => true },
    options: { getSubcommand: () => subcommand },
    editReply: vi.fn(async () => undefined),
  };
}

describe('no-op disable commands', () => {
  it('reports an already-disabled SOC queue without updating settings', async () => {
    getTicketSettings.mockResolvedValue({
      soc_queue_enabled: false,
      soc_queue_channel_id: 'private-channel',
      soc_queue_panel_message_id: null,
      staff_role_ids: [],
    });
    const interaction = commandInteraction('soc-queue', 'disable', 'en-US');

    await expect(handleSocQueueCommand(interaction as never)).resolves.toBe(true);

    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.stringContaining('SOC queue is already disabled; nothing changed.'),
    );
  });

  it('reports an already-disabled honeypot without writing settings', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    const interaction = commandInteraction('raid', 'honeypot-off', 'es-ES');

    await expect(handleHoneypotCommand(interaction as never)).resolves.toBe(true);

    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.stringContaining('El canal trampa ya está desactivado; no se ha cambiado nada.'),
    );
  });
});

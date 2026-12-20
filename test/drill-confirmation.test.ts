import { describe, expect, it, vi } from 'vitest';
import { drillConfirmationButtons, handleDrillCommand } from '../src/drill.js';

describe('/drill confirmation', () => {
  it('provides localized confirm and cancel controls scoped to the interaction', () => {
    const en = drillConfirmationButtons('guild-1', 'interaction-1', false).toJSON();
    const es = drillConfirmationButtons('guild-1', 'interaction-2', true).toJSON();

    expect(en.components.map((button) => button.label)).toEqual(['Confirm drill', 'Cancel']);
    expect(en.components.map((button) => button.custom_id)).toEqual([
      'drill-confirm:guild-1:interaction-1:confirm',
      'drill-confirm:guild-1:interaction-1:cancel',
    ]);
    expect(es.components.map((button) => button.label)).toEqual(['Confirmar simulacro', 'Cancelar']);
  });

  it('clears the pending guild lock when the confirmation reply fails', async () => {
    const collector = { on: vi.fn() };
    const message = { createMessageComponentCollector: vi.fn(() => collector) };
    const i = {
      commandName: 'drill',
      id: 'interaction-failure',
      guild: {
        id: 'guild-reply-failure',
        ownerId: 'owner-1',
        members: { me: { permissions: { has: () => true } } },
      },
      user: { id: 'owner-1' },
      locale: 'en-US',
      editReply: vi.fn().mockRejectedValueOnce(new Error('reply failed')).mockResolvedValueOnce(message),
    };

    await expect(handleDrillCommand(i as never)).rejects.toThrow('reply failed');
    await expect(handleDrillCommand(i as never)).resolves.toBe(true);
    expect(i.editReply).toHaveBeenCalledTimes(2);
    expect(message.createMessageComponentCollector).toHaveBeenCalledWith({ time: 60_000 });
  });

  it('disables both controls after the confirmation expires', () => {
    const row = drillConfirmationButtons('guild-1', 'interaction-1', false, true).toJSON();
    expect(row.components.every((button) => button.disabled)).toBe(true);
  });
});

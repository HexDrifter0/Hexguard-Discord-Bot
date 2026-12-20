import { describe, expect, it } from 'vitest';
import { drillConfirmationButtons } from '../src/drill.js';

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

  it('disables both controls after the confirmation expires', () => {
    const row = drillConfirmationButtons('guild-1', 'interaction-1', false, true).toJSON();
    expect(row.components.every((button) => button.disabled)).toBe(true);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildTicketPanel,
  buildTicketStaffControls,
  buildTicketSummary,
  ticketDepartments,
  type TicketCase,
} from '../src/tickets.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ticket: TicketCase = {
  id: 7,
  case_number: 'HG-00007',
  guild_id: 'guild-1',
  department_key: 'appeal',
  user_id: 'user-1',
  username: 'ExampleUser',
  subject: 'Review my ban',
  details: 'I would like the moderation action reviewed.',
  status: 'open',
  thread_id: 'thread-1',
  assigned_staff_id: null,
  decision_reason: null,
  closed_at: null,
};

describe('security ticket panels', () => {
  it('defines all three departments in Spanish and English', () => {
    expect(ticketDepartments.map((department) => department.key)).toEqual([
      'appeal',
      'report',
      'support',
    ]);
    for (const department of ticketDepartments) {
      expect(department.title.en.length).toBeGreaterThan(0);
      expect(department.title.es.length).toBeGreaterThan(0);
      expect(department.requirements.en.length).toBeGreaterThan(0);
      expect(department.requirements.es.length).toBeGreaterThan(0);
    }
  });

  it('renders localized read-only panel copy and the open button', () => {
    const spanish = buildTicketPanel(ticketDepartments[0], true);
    const english = buildTicketPanel(ticketDepartments[0], false);
    expect(spanish.embeds[0].toJSON().title).toContain('Apelación de baneo');
    expect(english.embeds[0].toJSON().title).toContain('Ban appeal');
    expect(spanish.components[0].toJSON().components[0]).toMatchObject({
      custom_id: 'tickets:open:appeal',
      label: 'Abrir solicitud',
    });
    expect(english.components[0].toJSON().components[0]).toMatchObject({
      custom_id: 'tickets:open:appeal',
      label: 'Open a ticket',
    });
  });

  it('keeps user identifiers out of embed fields and displays usernames', () => {
    const embed = buildTicketSummary(ticket, false).toJSON();
    const serialized = JSON.stringify(embed);
    expect(serialized).toContain('ExampleUser');
    expect(serialized).not.toContain('<@user-1>');
  });

  it('provides staff-only action identifiers with localized labels', () => {
    const spanish = buildTicketStaffControls(7, true)[0].toJSON().components;
    const english = buildTicketStaffControls(7, false)[0].toJSON().components;
    expect(spanish.map((component) => component.custom_id)).toEqual([
      'tickets:claim:7',
      'tickets:close:7',
      'tickets:approve:7',
      'tickets:deny:7',
    ]);
    expect(spanish.map((component) => component.label)).toEqual([
      'Reclamar',
      'Cerrar',
      'Aprobar',
      'Denegar',
    ]);
    expect(english.map((component) => component.label)).toEqual([
      'Claim',
      'Close',
      'Approve',
      'Deny',
    ]);
  });

  it('reflects a claimed case in its summary', () => {
    const embed = buildTicketSummary({ ...ticket, status: 'claimed' }, true).toJSON();
    expect(JSON.stringify(embed)).toContain('Reclamado');
  });
});

describe('ticket persistence', () => {
  it('uses the service role and stores setup in the tickets tables', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://db.example');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-secret');
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const { saveTicketSetup } = await import('../src/tickets.js');
    await saveTicketSetup('guild-1', ['staff-1'], [
      { key: 'appeal', channelId: 'channel-1' },
      { key: 'report', channelId: 'channel-2' },
      { key: 'support', channelId: 'channel-3' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const calls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(calls[0]).toContain('/rest/v1/tickets_settings?on_conflict=guild_id');
    expect(calls.slice(1).every((url) => url.includes('/rest/v1/tickets_departments?'))).toBe(true);
    for (const [, init] of fetchMock.mock.calls) {
      expect((init as RequestInit).headers).toMatchObject({
        apikey: 'service-secret',
        Authorization: 'Bearer service-secret',
      });
    }
  });
});

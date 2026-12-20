import { describe, it, expect } from 'vitest';
import { buildAuditPages } from '../src/embed.js';
describe('audit pagination', () => {
  it('shows a compact priority summary and caps category findings with a remaining count', () => {
    const findings = Array.from({ length: 70 }, (_, index) => ({
      rule: 'fixture',
      severity: index % 2 ? ('warning' as const) : ('critical' as const),
      title: 'Finding ' + index,
      detail: 'Evidence '.repeat(80),
      category: 'roles' as const,
      fixHint: 'Apply the recommended fix.',
    }));
    const pages = buildAuditPages('Pagination fixture', { score: 62, findings });
    expect(pages).toHaveLength(2);
    expect(pages[0].data.title).toContain('Pagination fixture');
    expect(pages[0].data.description).toContain('Top issues');
    expect(pages[0].data.description).toContain('Finding 0');
    expect(pages[1].data.fields?.filter((field) => field.name.includes('Finding '))).toHaveLength(5);
    expect(pages[1].data.fields?.some((field) => field.name === 'Additional findings')).toBe(true);
    expect(pages[1].data.fields?.find((field) => field.name === 'Additional findings')?.value).toBe(
      '+65 more in this category.',
    );
  });

  it('localizes the compact summary and category labels in Spanish', () => {
    const pages = buildAuditPages(
      'Servidor de prueba',
      {
        score: 80,
        findings: [
          {
            rule: 'fixture',
            severity: 'critical',
            title: 'Permiso peligroso',
            detail: 'Evidencia breve',
            category: 'roles',
            fixHint: 'Retira el permiso innecesario.',
          },
        ],
      },
      true,
    );
    expect(pages[0].data.description).toContain('Prioridades');
    expect(pages[1].data.title).toContain('Auditoría');
    expect(pages[1].data.fields?.[0]?.value).toContain('Arreglo:');
  });
});

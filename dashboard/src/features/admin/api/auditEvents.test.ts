import { describe, expect, it } from 'vitest';
import { toAuditEvents } from './admin.hooks';

describe('audit event normalization', () => {
  it('renders current gateway events with actorRole and createdAt', () => {
    const [event] = toAuditEvents({ events: [{
      id: 'audit-1', action: 'EFILE_DELETED', actorRole: 'MANAGER',
      entityType: 'FileObject', entityId: 'file-1', createdAt: '2026-12-09T10:00:00Z',
      beforeJson: { title: 'Record' },
    }] });

    expect(event).toMatchObject({
      id: 'audit-1', action: 'EFILE_DELETED', actor: 'MANAGER',
      entity: 'FileObject', entityId: 'file-1', time: '2026-12-09T10:00:00Z',
      payload: { beforeJson: { title: 'Record' } },
    });
  });

  it('normalizes the legacy audit streams and fills missing labels', () => {
    const [event] = toAuditEvents({ auditStreams: [{ items: [{ id: 'legacy-1', payload: {} }] }] });
    expect(event).toMatchObject({ id: 'legacy-1', actor: 'System', action: 'System Event', entity: 'System' });
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendClient, setInMemoryToken } from '../services/api';
import { notificationService, parseSseEventChunks } from '../services/notificationService';
import { reportClientError, sanitizeClientErrorPayload } from '../services/clientTelemetryService';

describe('Stage 7 Real-Time SSE Notifications & Sanitized Client Telemetry', () => {
  beforeEach(() => {
    setInMemoryToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setInMemoryToken(null);
  });

  it('parses complete multi-line SSE frames and retains trailing partial frame', () => {
    const raw = [
      ':heartbeat keepalive\n\n',
      'event: connected\ndata: {"unreadCount":3}\n\n',
      'id: notif-99\nevent: notification\ndata: {"notification":{"id":"notif-99"},\ndata: "unreadCount":4}\n\n',
      'event: notification\ndata: {"partial":',
    ].join('');

    const { events, rest } = parseSseEventChunks(raw);
    expect(events).toHaveLength(2);
    expect(events[0].event).toBe('connected');
    expect(JSON.parse(events[0].data)).toEqual({ unreadCount: 3 });

    expect(events[1].id).toBe('notif-99');
    expect(events[1].event).toBe('notification');
    expect(JSON.parse(events[1].data)).toEqual({
      notification: { id: 'notif-99' },
      unreadCount: 4,
    });
    expect(rest).toBe('event: notification\ndata: {"partial":');
  });

  it('sanitizes Bearer tokens, JWTs, emails, and query parameters in telemetry payloads', () => {
    const sanitized = sanitizeClientErrorPayload({
      boundary: 'APP_SHELL',
      errorName: 'TypeError',
      message:
        'Failed with Bearer superSecret.tok and token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig for operator@infrapulse.gov.in\nstack',
      route: '/smartbid/tenders/TND-1?auth=leak&secret=123',
    });

    expect(sanitized.route).toBe('/smartbid/tenders/TND-1');
    expect(sanitized.message).not.toContain('superSecret');
    expect(sanitized.message).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(sanitized.message).not.toContain('operator@infrapulse.gov.in');
    expect(sanitized.message).not.toContain('\n');
    expect(sanitized.message).toContain('[REDACTED]');
  });

  it('skips client telemetry when unauthenticated and dispatches sanitized fetch when authenticated', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 202 })
    );

    const skipped = await reportClientError({
      boundary: 'APP_SHELL',
      errorName: 'Error',
      message: 'Unauthenticated check',
    });
    expect(skipped).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    setInMemoryToken('jwt.token.test');
    const sent = await reportClientError({
      boundary: 'APP_SHELL',
      errorName: 'RangeError',
      message: 'Chart crash for user@domain.com',
      route: '/analytics?tab=risk',
    });
    expect(sent).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/v1/telemetry/client-errors');
    expect((init?.headers as Record<string, string>)?.Authorization).toBe('Bearer jwt.token.test');
    const body = JSON.parse(String(init?.body));
    expect(body.route).toBe('/analytics');
    expect(body.message).toContain('[REDACTED]');
  });

  it('lists notifications, marks single notification read, and marks all read cleanly', async () => {
    const getSpy = vi.spyOn(backendClient, 'get').mockResolvedValue({
      data: {
        data: {
          items: [
            {
              id: 'n-1',
              recipientUserId: 'u-1',
              category: 'SMARTBID',
              severity: 'INFO',
              eventType: 'SMARTBID_TENDER_PUBLISHED',
              title: 'Tender Published',
              message: 'Tender TND-2026-0001 open.',
              read: false,
              createdAt: '2026-12-20T12:00:00Z',
            },
          ],
          totalElements: 1,
          totalPages: 1,
          page: 0,
          size: 15,
          unreadCount: 1,
        },
      },
    } as never);

    const postSpy = vi
      .spyOn(backendClient, 'post')
      .mockResolvedValueOnce({
        data: { data: { id: 'n-1', read: true } },
      } as never)
      .mockResolvedValueOnce({
        data: { data: { markedReadCount: 1, unreadCount: 0 } },
      } as never);

    const page = await notificationService.list({ page: 0, size: 15 });
    expect(getSpy).toHaveBeenCalledWith('/v1/notifications', {
      params: { unreadOnly: false, page: 0, size: 15 },
    });
    expect(page.unreadCount).toBe(1);
    expect(page.items[0].id).toBe('n-1');

    const single = await notificationService.markAsRead('n-1');
    expect(single.read).toBe(true);
    expect(postSpy).toHaveBeenCalledWith('/v1/notifications/n-1/read');

    const all = await notificationService.markAllAsRead();
    expect(all.unreadCount).toBe(0);
    expect(postSpy).toHaveBeenCalledWith('/v1/notifications/read-all');
  });
});

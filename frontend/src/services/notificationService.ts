import { backendClient, getInMemoryToken } from './api';
import { ApiResponseWrapper } from './authService';
import { PlatformNotificationItem, PlatformNotificationPage } from '../types/notification';

export interface SseNotificationStreamCallbacks {
  onConnected?: (data: { unreadCount: number; connectedAt?: string }) => void;
  onNotification?: (data: { notification: PlatformNotificationItem; unreadCount: number }) => void;
  onUnreadCount?: (data: { unreadCount: number }) => void;
  onStatusChange?: (connected: boolean) => void;
}

export function resolveApiBaseUrl(): string {
  const configured = backendClient.defaults?.baseURL || '/api';
  return configured.endsWith('/') ? configured.slice(0, -1) : configured;
}

/**
 * Parses complete Server-Sent Event frames from an accumulated chunk buffer,
 * returning parsed events and any trailing partial frame buffer.
 */
export function parseSseEventChunks(rawBuffer: string): {
  events: Array<{ event: string; id?: string; data: string }>;
  rest: string;
} {
  const normalized = rawBuffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: Array<{ event: string; id?: string; data: string }> = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    let eventName = 'message';
    let id: string | undefined;
    const dataLines: string[] = [];

    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      const colonIdx = line.indexOf(':');
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      const value = colonIdx === -1 ? '' : line.slice(colonIdx + 1).replace(/^ /, '');
      if (field === 'event') {
        eventName = value || 'message';
      } else if (field === 'id') {
        id = value;
      } else if (field === 'data') {
        dataLines.push(value);
      }
    }

    if (dataLines.length > 0) {
      events.push({
        event: eventName,
        id,
        data: dataLines.join('\n'),
      });
    }
  }

  return { events, rest };
}

export const notificationService = {
  list: async (
    params: { unreadOnly?: boolean; page?: number; size?: number } = {}
  ): Promise<PlatformNotificationPage> => {
    const res = await backendClient.get<ApiResponseWrapper<PlatformNotificationPage>>(
      '/v1/notifications',
      {
        params: {
          unreadOnly: params.unreadOnly ?? false,
          page: params.page ?? 0,
          size: params.size ?? 15,
        },
      }
    );
    return res.data.data;
  },

  getUnreadCount: async (): Promise<number> => {
    const res = await backendClient.get<ApiResponseWrapper<{ unreadCount: number }>>(
      '/v1/notifications/unread-count'
    );
    return Number(res.data.data?.unreadCount ?? 0);
  },

  markAsRead: async (notificationId: string): Promise<PlatformNotificationItem> => {
    const res = await backendClient.post<ApiResponseWrapper<PlatformNotificationItem>>(
      `/v1/notifications/${encodeURIComponent(notificationId)}/read`
    );
    return res.data.data;
  },

  markAllAsRead: async (): Promise<{ markedReadCount: number; unreadCount: number }> => {
    const res = await backendClient.post<
      ApiResponseWrapper<{ markedReadCount: number; unreadCount: number }>
    >('/v1/notifications/read-all');
    return res.data.data;
  },

  /**
   * Connects to /api/v1/notifications/stream via authenticated fetch() ReadableStream
   * so Bearer JWT remains in headers (never query params) with automatic backoff reconnect.
   */
  subscribeToStream: (callbacks: SseNotificationStreamCallbacks): (() => void) => {
    let closed = false;
    let currentController: AbortController | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelayMs = 3000;

    const scheduleReconnect = () => {
      if (closed) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const jitter = Math.floor(Math.random() * 800);
      reconnectTimer = setTimeout(() => {
        void connect();
      }, retryDelayMs + jitter);
      retryDelayMs = Math.min(retryDelayMs * 2, 30000);
    };

    const connect = async () => {
      if (closed) return;
      const token = getInMemoryToken();
      if (!token) {
        callbacks.onStatusChange?.(false);
        return;
      }

      currentController = new AbortController();
      const streamUrl = `${resolveApiBaseUrl()}/v1/notifications/stream`;

      try {
        const response = await fetch(streamUrl, {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include',
          signal: currentController.signal,
        });

        if (!response.ok || !response.body) {
          callbacks.onStatusChange?.(false);
          if (response.status !== 401 && response.status !== 403) {
            scheduleReconnect();
          }
          return;
        }

        retryDelayMs = 3000;
        callbacks.onStatusChange?.(true);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseEventChunks(buffer);
          buffer = parsed.rest;

          for (const evt of parsed.events) {
            if (evt.event === 'heartbeat') continue;
            try {
              const payload = JSON.parse(evt.data);
              if (evt.event === 'connected') {
                callbacks.onConnected?.(payload);
              } else if (evt.event === 'notification') {
                callbacks.onNotification?.(payload);
              } else if (evt.event === 'unread_count') {
                callbacks.onUnreadCount?.(payload);
              }
            } catch {
              // Ignore malformed JSON frames cleanly
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return;
        }
      } finally {
        if (!closed) {
          callbacks.onStatusChange?.(false);
          scheduleReconnect();
        }
      }
    };

    void connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (currentController) currentController.abort();
      callbacks.onStatusChange?.(false);
    };
  },
};

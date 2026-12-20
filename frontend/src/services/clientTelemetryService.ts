import { getInMemoryToken } from './api';
import { resolveApiBaseUrl } from './notificationService';

export interface ClientErrorTelemetryPayload {
  boundary: string;
  errorName: string;
  message: string;
  route?: string;
  appVersion?: string;
  componentHint?: string;
}

const TOKEN_OR_EMAIL_REGEX =
  /(Bearer\s+[A-Za-z0-9._-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)?|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/gi;

export function sanitizeClientErrorPayload(
  payload: ClientErrorTelemetryPayload
): ClientErrorTelemetryPayload {
  const cleanRoute = (payload.route || '/').split('?')[0].slice(0, 140);
  const cleanMessage = (payload.message || 'Unhandled UI error')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(TOKEN_OR_EMAIL_REGEX, '[REDACTED]')
    .trim()
    .slice(0, 280);

  return {
    boundary: (payload.boundary || 'APP_SHELL').slice(0, 64),
    errorName: (payload.errorName || 'Error').slice(0, 80),
    message: cleanMessage || 'Unhandled UI error',
    route: cleanRoute || '/',
    appVersion: (payload.appVersion || '1.1.0').slice(0, 64),
    componentHint: payload.componentHint ? payload.componentHint.slice(0, 64) : undefined,
  };
}

/**
 * Best-effort, zero-throw telemetry dispatch for authenticated portals.
 * Never throws or blocks fallback ErrorBoundary rendering.
 */
export async function reportClientError(
  payload: ClientErrorTelemetryPayload
): Promise<boolean> {
  const token = getInMemoryToken();
  if (!token) {
    return false;
  }

  try {
    const clean = sanitizeClientErrorPayload(payload);
    const res = await fetch(`${resolveApiBaseUrl()}/v1/telemetry/client-errors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify(clean),
    });
    return res.ok;
  } catch {
    return false;
  }
}

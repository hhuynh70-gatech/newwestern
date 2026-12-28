import type {
  OverrideMap,
  PropertyOverride,
  PropertyRecord,
  UnderwritingAssumptions,
} from '@deallens/shared';

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const STORAGE_KEY = 'deallens_session_v1';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email?: string };
}

export interface WorkspacePayload {
  properties: PropertyRecord[];
  shortlistIds: string[];
  assumptions: UnderwritingAssumptions;
  overrides: OverrideMap;
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.accessToken || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession | null): void {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    const err = new Error(data.error ?? `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login(email: string, password: string) {
    return request<StoredSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  signup(email: string, password: string) {
    return request<{
      accessToken: string | null;
      refreshToken: string | null;
      user: { id: string; email?: string } | null;
      needsEmailConfirm: boolean;
    }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  refresh(refreshToken: string) {
    return request<StoredSession>('/api/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  getWorkspace(token: string) {
    return request<WorkspacePayload>('/api/workspace', {}, token);
  },

  addShortlist(token: string, propertyId: string) {
    return request<{ ok: boolean }>(`/api/shortlist/${encodeURIComponent(propertyId)}`, {
      method: 'PUT',
    }, token);
  },

  removeShortlist(token: string, propertyId: string) {
    return request<{ ok: boolean }>(`/api/shortlist/${encodeURIComponent(propertyId)}`, {
      method: 'DELETE',
    }, token);
  },

  saveAssumptions(token: string, settings: UnderwritingAssumptions) {
    return request<{ ok: boolean; assumptions: UnderwritingAssumptions }>(
      '/api/assumptions',
      {
        method: 'PUT',
        body: JSON.stringify({ settings }),
      },
      token,
    );
  },

  resetAssumptions(token: string) {
    return request<{ ok: boolean; assumptions: UnderwritingAssumptions }>(
      '/api/assumptions',
      { method: 'DELETE' },
      token,
    );
  },

  saveOverride(token: string, propertyId: string, overrides: PropertyOverride) {
    return request<{ ok: boolean; propertyId: string; overrides: PropertyOverride }>(
      `/api/overrides/${encodeURIComponent(propertyId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ overrides }),
      },
      token,
    );
  },

  resetOverride(token: string, propertyId: string) {
    return request<{ ok: boolean; propertyId: string }>(
      `/api/overrides/${encodeURIComponent(propertyId)}`,
      { method: 'DELETE' },
      token,
    );
  },
};

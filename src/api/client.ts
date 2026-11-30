import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import type { AuthResponse, ProblemDetail } from '@/types/curriculum';
import { ApiError } from './errors';

// FE chỉ biết MỘT địa chỉ (FE.md D10). Rỗng = cùng origin (proxy Vite khi dev).
const baseUrl = () => `${(import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''}/api/v1`;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
interface Options {
  body?: unknown;
  signal?: AbortSignal;
  /** false: không gắn Bearer, không refresh khi 401 (login/register/refresh/logout) */
  auth?: boolean;
  /** multipart/form-data (nhập JSON giáo trình): trình duyệt tự đặt Content-Type + boundary */
  formData?: FormData;
}

/**
 * Chỉ các endpoint do BFF ghép (me, danh sách/chi tiết bài, flashcard) mới mang tín hiệu suy giảm `X-Degraded`;
 * response khác (vd. GET /levels) không có header này nên KHÔNG được xóa banner đang hiển thị.
 */
const COMPOSED_PATH = /^\/(me$|lessons\/|levels\/[^/]+\/(lessons|flashcards))/;

let onSessionExpired: (() => void) | null = null;
/** App đăng ký callback điều hướng /login?next=… khi phiên hết hạn. */
export const setSessionExpiredHandler = (fn: (() => void) | null) => {
  onSessionExpired = fn;
};

async function toApiError(res: Response): Promise<ApiError> {
  let problem: ProblemDetail;
  try {
    const json = (await res.json()) as Partial<ProblemDetail>;
    problem = {
      title: json.title ?? res.statusText,
      status: json.status ?? res.status,
      code: json.code ?? `HTTP_${res.status}`,
      ...json,
    } as ProblemDetail;
  } catch {
    problem = { title: res.statusText || 'Lỗi không xác định', status: res.status, code: `HTTP_${res.status}` };
  }
  const ra = Number(res.headers.get('Retry-After'));
  return new ApiError(problem, Number.isFinite(ra) && ra > 0 ? ra : undefined);
}

async function rawFetch(method: Method, path: string, opts: Options, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.auth !== false && token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${baseUrl()}${path}`, {
    method,
    headers,
    body: opts.formData ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    signal: opts.signal,
    // cookie refresh_token (HttpOnly, Path=/api/v1/auth) chỉ cần cho /auth/*
    credentials: path.startsWith('/auth/') ? 'include' : 'same-origin',
  });
}

// ---- Refresh một lần, chống refresh song song (FE.md §7) ----
let refreshing: Promise<string | null> | null = null;

/** Gọi POST /auth/refresh; mọi request 401 đồng thời dùng chung MỘT lời gọi. Trả access token mới hoặc null. */
export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const res = await rawFetch('POST', '/auth/refresh', { auth: false }, null);
      if (!res.ok) return null;
      const { accessToken } = (await res.json()) as AuthResponse;
      useAuthStore.getState().setSession(accessToken);
      return accessToken;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

function expireSession() {
  useAuthStore.getState().clearSession();
  onSessionExpired?.();
}

/** Gửi request (kèm refresh 401 một lần) và trả về Response đã kiểm `ok`. */
async function send(method: Method, path: string, opts: Options = {}): Promise<Response> {
  const auth = opts.auth !== false;
  let res = await rawFetch(method, path, opts, useAuthStore.getState().accessToken);

  if (res.status === 401 && auth) {
    const token = await refreshAccessToken();
    if (!token) {
      expireSession();
      throw await toApiError(res);
    }
    res = await rawFetch(method, path, opts, token);
    if (res.status === 401) {
      expireSession();
      throw await toApiError(res);
    }
  }

  if (!res.ok) throw await toApiError(res);
  return res;
}

async function request<T>(method: Method, path: string, opts: Options = {}): Promise<T> {
  const res = await send(method, path, opts);

  if (COMPOSED_PATH.test(path)) {
    const degraded = res.headers.get('X-Degraded');
    useUiStore.getState().setDegraded(degraded ? degraded.split(',').map((s) => s.trim()).filter(Boolean) : [], path);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Tải tệp có Bearer (không dùng <a href> trần vì cần Authorization). Trả blob + tên tệp từ Content-Disposition. */
async function download(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await send('GET', path);
  const cd = res.headers.get('Content-Disposition') ?? '';
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  return { blob: await res.blob(), filename: m ? decodeURIComponent(m[1]!) : null };
}

export const api = {
  download,
  get: <T>(path: string, opts?: Omit<Options, 'body'>) => request<T>('GET', path, opts),
  post: <T>(path: string, body?: unknown, opts?: Options) => request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: Options) => request<T>('PUT', path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: Options) => request<T>('PATCH', path, { ...opts, body }),
  delete: <T>(path: string, opts?: Options) => request<T>('DELETE', path, opts),
  upload: <T>(path: string, formData: FormData) => request<T>('POST', path, { formData }),
};

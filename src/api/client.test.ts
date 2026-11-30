import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import { api, setSessionExpiredHandler } from './client';
import { ApiError } from './errors';

const URL_ME = 'http://api.test/api/v1/me';
const URL_REFRESH = 'http://api.test/api/v1/auth/refresh';

beforeEach(() => {
  useAuthStore.getState().setSession('expired');
  setSessionExpiredHandler(null);
});

describe('apiClient — refresh token', () => {
  it('3 request 401 đồng thời chỉ gọi /auth/refresh MỘT lần rồi retry thành công', async () => {
    let refreshCalls = 0;
    server.use(
      http.get(URL_ME, ({ request }) =>
        request.headers.get('Authorization') === 'Bearer fresh' ? HttpResponse.json({ ok: true }) : HttpResponse.json({ code: 'UNAUTHENTICATED', title: 'x', status: 401 }, { status: 401 }),
      ),
      http.post(URL_REFRESH, async () => {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 30)); // giữ refresh "đang chạy" để các request khác kịp dồn vào
        return HttpResponse.json({ accessToken: 'fresh' });
      }),
    );

    const results = await Promise.all([api.get('/me'), api.get('/me'), api.get('/me')]);

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
    expect(useAuthStore.getState().accessToken).toBe('fresh');
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('401 sau khi refresh thành công ⇒ logout (xóa phiên + gọi handler), refresh chỉ một lần', async () => {
    let refreshCalls = 0;
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    server.use(
      http.get(URL_ME, () => HttpResponse.json({ code: 'UNAUTHENTICATED', title: 'x', status: 401 }, { status: 401 })),
      http.post(URL_REFRESH, () => { refreshCalls++; return HttpResponse.json({ accessToken: 'fresh' }); }),
    );

    await expect(api.get('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });

    expect(refreshCalls).toBe(1);
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().status).toBe('anonymous');
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('refresh thất bại (401) ⇒ logout', async () => {
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    server.use(
      http.get(URL_ME, () => HttpResponse.json({ code: 'UNAUTHENTICATED', title: 'x', status: 401 }, { status: 401 })),
      http.post(URL_REFRESH, () => HttpResponse.json({ code: 'UNAUTHENTICATED', title: 'x', status: 401 }, { status: 401 })),
    );
    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError);
    expect(useAuthStore.getState().status).toBe('anonymous');
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('request auth:false (đăng nhập sai) không kích hoạt refresh', async () => {
    let refreshCalls = 0;
    server.use(http.post(URL_REFRESH, () => { refreshCalls++; return HttpResponse.json({ accessToken: 'x' }); }));
    await expect(api.post('/auth/login', { email: 'a@b.c', password: 'bad' }, { auth: false })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(refreshCalls).toBe(0);
  });

  it('gọi /auth/refresh với credentials include (cookie HttpOnly)', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    server.use(http.post(URL_REFRESH, () => HttpResponse.json({ accessToken: 'fresh' })), http.get(URL_ME, ({ request }) => request.headers.get('Authorization') === 'Bearer fresh' ? HttpResponse.json({}) : new HttpResponse(null, { status: 401 })));
    await api.get('/me');
    const refreshCall = spy.mock.calls.find(([u]) => String(u).endsWith('/auth/refresh'));
    expect(refreshCall?.[1]?.credentials).toBe('include');
  });
});

describe('apiClient — lỗi & header', () => {
  it('map Problem Details: code, fieldErrors, requestId, Retry-After', async () => {
    server.use(
      http.post('http://api.test/api/v1/orders', () =>
        HttpResponse.json({ title: 'Quá nhanh', status: 429, code: 'RATE_LIMITED', requestId: 'r-1' }, { status: 429, headers: { 'Retry-After': '7' } }),
      ),
      http.post('http://api.test/api/v1/admin/lessons', () =>
        HttpResponse.json({ title: 'Sai', status: 422, code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'title', message: 'Rỗng' }] }, { status: 422 }),
      ),
    );
    const e1 = await api.post('/orders', {}).catch((e: unknown) => e as ApiError);
    expect(e1).toBeInstanceOf(ApiError);
    expect(e1).toMatchObject({ code: 'RATE_LIMITED', retryAfterSeconds: 7 });
    expect((e1 as ApiError).problem.requestId).toBe('r-1');
    const e2 = await api.post('/admin/lessons', {}).catch((e: unknown) => e as ApiError);
    expect((e2 as ApiError).fieldErrors).toEqual([{ field: 'title', message: 'Rỗng' }]);
  });

  it('lỗi không phải JSON vẫn thành ApiError', async () => {
    server.use(http.get(URL_ME, () => new HttpResponse('boom', { status: 502 })));
    await expect(api.get('/me')).rejects.toMatchObject({ status: 502, code: 'HTTP_502' });
  });

  it('đọc header X-Degraded vào store', async () => {
    server.use(http.get(URL_ME, () => HttpResponse.json({}, { headers: { 'X-Degraded': 'billing, learning' } })));
    await api.get('/me');
    expect(useUiStore.getState().degraded).toEqual(['billing', 'learning']);
  });

  it('204 trả undefined', async () => {
    server.use(http.delete('http://api.test/api/v1/admin/lessons/1', () => new HttpResponse(null, { status: 204 })));
    await expect(api.delete('/admin/lessons/1')).resolves.toBeUndefined();
  });
});

describe('X-Degraded chỉ do endpoint ghép của BFF mang', () => {
  it('GET /levels (không có header) không xóa suy giảm đã ghi nhận từ danh sách bài', async () => {
    const { signInAs, STUDENT_ID } = await import('@/test/utils');
    signInAs(STUDENT_ID);
    server.use(http.get('*/api/v1/levels/N5/lessons', () => HttpResponse.json([], { headers: { 'X-Degraded': 'billing' } })));
    await api.get('/levels/N5/lessons');
    expect(useUiStore.getState().degraded).toEqual(['billing']);
    await api.get('/levels');
    expect(useUiStore.getState().degraded).toEqual(['billing']);
    server.use(http.get('*/api/v1/levels/N5/lessons', () => HttpResponse.json([])));
    await api.get('/levels/N5/lessons');                       // nguồn đó hồi phục ⇒ banner tắt
    expect(useUiStore.getState().degraded).toEqual([]);
  });
});

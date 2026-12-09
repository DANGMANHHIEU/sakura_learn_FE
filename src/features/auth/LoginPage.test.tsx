import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { buildOAuthUrl } from '@/features/auth/OAuthButtons';
import { mockDb } from '@/mocks/db';
import { useAuthStore } from '@/stores/useAuthStore';
import { renderRoutes } from '@/test/utils';
import { safeNext } from './safeNext';

describe('LoginPage', () => {
  it('đăng nhập đúng (student) → về trang chủ, có phiên trong RAM', async () => {
    useAuthStore.getState().setAnonymous();
    const { router } = renderRoutes(routes, ['/login']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'student@sakura.vn');
    await user.type(screen.getByLabelText('Mật khẩu'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(await screen.findByText(/Xin chào, Học viên Mẫu/)).toBeInTheDocument();
  });

  it('admin đăng nhập → /admin/lessons', async () => {
    useAuthStore.getState().setAnonymous();
    const { router } = renderRoutes(routes, ['/login']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'admin@sakura.vn');
    await user.type(screen.getByLabelText('Mật khẩu'), 'admin12345');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/lessons'));
  });

  it('sai mật khẩu → thông báo INVALID_CREDENTIALS, không có phiên', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/login']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'student@sakura.vn');
    await user.type(screen.getByLabelText('Mật khẩu'), 'sai-mat-khau');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.');
    expect(useAuthStore.getState().status).toBe('anonymous');
  });

  it('validate phía FE: email rỗng không gọi API', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/login']);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Vui lòng nhập email')).toBeInTheDocument();
  });

  it('đăng ký: email trùng → lỗi gán vào trường email', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/register']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Họ và tên'), 'Ai Đó');
    await user.type(screen.getByLabelText('Email'), 'student@sakura.vn');
    await user.type(screen.getByLabelText(/Mật khẩu/), 'matkhau123');
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'matkhau123');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(await screen.findByText('Email này đã được đăng ký.')).toBeInTheDocument();
  });

  it('đăng ký: nhập lại mật khẩu không khớp → lỗi ở ô xác nhận', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/register']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Họ và tên'), 'Ai Đó');
    await user.type(screen.getByLabelText('Email'), 'new@sakura.vn');
    await user.type(screen.getByLabelText(/Mật khẩu/), 'matkhau123');
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'khac12345');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(await screen.findByText('Mật khẩu xác nhận không khớp')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('anonymous');
  });

  it('hiển thị nút OAuth2 Google/Facebook, bật tắt hiện mật khẩu, ghi nhớ và quên mật khẩu', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/login']);
    const user = userEvent.setup();

    expect(await screen.findByRole('button', { name: 'Đăng nhập với Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập với Facebook' })).toBeInTheDocument();
    expect(buildOAuthUrl('google', '/lessons/1')).toBe('http://api.test/api/v1/auth/oauth2/google?next=%2Flessons%2F1');
    expect(buildOAuthUrl('facebook')).toBe('http://api.test/api/v1/auth/oauth2/facebook');

    const pwInput = screen.getByLabelText('Mật khẩu');
    expect(pwInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Hiện ký tự đã nhập' }));
    expect(pwInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ẩn ký tự đã nhập' }));
    expect(pwInput).toHaveAttribute('type', 'password');

    const remember = screen.getByRole('checkbox', { name: 'Ghi nhớ đăng nhập' });
    expect(remember).toBeChecked();
    await user.click(remember);
    expect(remember).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Quên mật khẩu?');
    await user.click(screen.getByRole('button', { name: 'Đã hiểu' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hiển thị thông báo khi quay về từ OAuth2 có lỗi', async () => {
    useAuthStore.getState().setAnonymous();
    renderRoutes(routes, ['/login?oauth_error=email_required']);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tài khoản không cung cấp email');
  });

  it('OAuthCallbackPage: có refresh token hợp lệ → khôi phục phiên và chuyển hướng', async () => {
    useAuthStore.getState().setAnonymous();
    const u = mockDb.users[0]!;
    mockDb.refreshTokens.set('rt-oauth-ok', u.id);
    const { router } = renderRoutes(routes, ['/auth/callback?next=%2Fpricing']);
    await waitFor(() => expect(router.state.location.pathname).toBe('/pricing'));
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('OAuthCallbackPage: không có refresh token → quay về /login?oauth_error=session_failed', async () => {
    useAuthStore.getState().setAnonymous();
    mockDb.refreshTokens.clear();
    const { router } = renderRoutes(routes, ['/auth/callback']);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toContain('oauth_error=session_failed');
    expect(useAuthStore.getState().status).toBe('anonymous');
  });
});

describe('safeNext', () => {
  it('chỉ nhận đường dẫn nội bộ', () => {
    expect(safeNext('/admin/lessons?x=1')).toBe('/admin/lessons?x=1');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext(null, '/home')).toBe('/home');
  });
});

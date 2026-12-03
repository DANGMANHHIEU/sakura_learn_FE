import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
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

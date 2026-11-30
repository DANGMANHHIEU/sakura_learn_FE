import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { ADMIN_ID, renderRoutes, signInAs, STUDENT_ID } from '@/test/utils';

describe('RequireAuth / RequireRole', () => {
  it('student vào /admin/lessons ⇒ trang 403, không thấy trang quản trị', async () => {
    signInAs(STUDENT_ID);
    renderRoutes(routes, ['/admin/lessons']);
    expect(await screen.findByText('403')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /không có quyền/i })).toBeInTheDocument();
    expect(screen.queryByText(/Quản lý Giáo trình/)).not.toBeInTheDocument();
  });

  it('admin vào /admin/lessons ⇒ thấy trang quản trị', async () => {
    signInAs(ADMIN_ID);
    renderRoutes(routes, ['/admin/lessons']);
    expect(await screen.findByRole('heading', { name: /Quản lý Giáo trình/ })).toBeInTheDocument();
    expect(screen.queryByText('403')).not.toBeInTheDocument();
  });

  it('header chỉ có nút Quản trị cho admin', async () => {
    signInAs(STUDENT_ID);
    const { unmount } = renderRoutes(routes, ['/']);
    expect(await screen.findByText(/Xin chào, Học viên Mẫu/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Quản trị/ })).not.toBeInTheDocument();
    unmount();
    signInAs(ADMIN_ID);
    renderRoutes(routes, ['/']);
    expect(await screen.findByRole('link', { name: /Quản trị/ })).toBeInTheDocument();
  });

  it('chưa đăng nhập ⇒ chuyển tới /login?next=…', async () => {
    useAuthStoreAnonymous();
    const { router } = renderRoutes(routes, ['/admin/lessons']);
    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Fadmin%2Flessons');
  });
});

import { useAuthStore } from '@/stores/useAuthStore';
function useAuthStoreAnonymous() {
  useAuthStore.getState().setAnonymous();
}

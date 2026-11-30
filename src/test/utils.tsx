import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { makeQueryClient } from '@/app/providers';
import { uuid } from '@/mocks/seed';
import { useAuthStore } from '@/stores/useAuthStore';

/** Đăng nhập giả bằng token MSW "mock.<userId>.<n>" (student = uuid(1), admin = uuid(2), pro = uuid(3)). */
export const STUDENT_ID = uuid(1);
export const ADMIN_ID = uuid(2);
export function signInAs(userId: string) {
  useAuthStore.getState().setSession(`mock.${userId}.1`);
}

export function renderRoutes(routes: RouteObject[], initialEntries: string[]) {
  const router = createMemoryRouter(routes, { initialEntries });
  const client = makeQueryClient();
  const utils = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, client, ...utils };
}

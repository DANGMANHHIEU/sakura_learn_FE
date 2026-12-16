import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { setSessionExpiredHandler } from '@/api/client';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { LoginPage } from '@/features/auth/LoginPage';
import { OAuthCallbackPage } from '@/features/auth/OAuthCallbackPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { RequireRole } from '@/features/auth/RequireRole';
import { PricingModal } from '@/features/billing/PricingModal';
import { LessonDetailModal } from '@/features/curriculum/LessonDetailModal';
import { HomePage } from '@/features/HomePage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { StudentLayout } from './layouts/StudentLayout';

// Toàn bộ mã admin tách chunk: chỉ tải SAU KHI RequireRole('admin') cho qua (student không tải chunk admin).
const AdminLayout = lazy(() => import('./layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminLessonsPage = lazy(() => import('@/features/admin/AdminLessonsPage').then((m) => ({ default: m.AdminLessonsPage })));
const LessonFormModal = lazy(() => import('@/features/admin/LessonFormModal').then((m) => ({ default: m.LessonFormModal })));
const lazyEl = (el: JSX.Element) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/auth/callback', element: <OAuthCallbackPage /> },
  {
    // Trang học CÔNG KHAI: khách học thử bài Free (không lưu tiến độ/XP); đăng nhập thì như cũ.
    element: <StudentLayout />,
    children: [
      {
        // "/" là nền; modal là route con nên F5 giữ nguyên modal và ?level=&tab= (FE.md §4.2)
        path: '/',
        element: <HomePage />,
        children: [
          { path: 'lessons/:lessonId', element: <LessonDetailModal /> },
          // Mua gói cần tài khoản ⇒ khách bị đưa tới /login?next=/pricing rồi quay lại.
          { path: 'pricing', element: <RequireAuth />, children: [{ index: true, element: <PricingModal /> }] },
        ],
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/admin',
        element: <RequireRole role="admin">{lazyEl(<AdminLayout />)}</RequireRole>,
        children: [
          { index: true, element: <Navigate to="lessons" replace /> },
          {
            // modal soạn bài là route con nên F5 giữ nguyên form/bộ lọc (?level=&q=&status=&page=)
            path: 'lessons',
            element: lazyEl(<AdminLessonsPage />),
            children: [
              { path: 'new', element: lazyEl(<LessonFormModal />) },
              { path: ':id/edit', element: lazyEl(<LessonFormModal />) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export function createAppRouter() {
  const router = createBrowserRouter(routes);
  // Phiên hết hạn (refresh thất bại) → /login?next=… (FE.md §7)
  setSessionExpiredHandler(() => {
    const { pathname, search } = router.state.location;
    if (pathname === '/login' || pathname === '/register' || pathname === '/auth/callback') return;
    void router.navigate(`/login?next=${encodeURIComponent(pathname + search)}`, { replace: true });
  });
  return router;
}

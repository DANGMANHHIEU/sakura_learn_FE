import { NavLink, Outlet } from 'react-router-dom';
import { AppHeader } from '@/components/shared/AppHeader';

export function AdminLayout() {
  return (
    <div className="min-h-screen bg-washi">
      <AppHeader />
      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <nav aria-label="Quản trị" className="hidden w-48 shrink-0 md:block">
          <NavLink
            to="/admin/lessons"
            className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            Bài học
          </NavLink>
        </nav>
        <main className="min-w-0 flex-1"><Outlet /></main>
      </div>
    </div>
  );
}

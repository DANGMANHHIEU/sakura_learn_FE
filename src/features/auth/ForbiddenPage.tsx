import { Link } from 'react-router-dom';

export function ForbiddenPage() {
  return (
    <main role="main" className="mx-auto mt-24 max-w-md rounded-2xl bg-white p-8 text-center shadow-card">
      <p className="text-5xl font-black text-torii">403</p>
      <h1 className="mt-2 text-xl font-extrabold">Bạn không có quyền truy cập</h1>
      <p className="mt-2 text-sm text-slate-600">Khu vực này chỉ dành cho quản trị viên.</p>
      <Link to="/" className="mt-6 inline-block rounded-xl bg-torii px-4 py-2 text-sm font-bold text-white">
        Về trang chủ
      </Link>
    </main>
  );
}

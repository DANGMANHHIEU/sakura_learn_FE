import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="mx-auto mt-24 max-w-md rounded-2xl bg-white p-8 text-center shadow-card">
      <p className="text-5xl font-black text-slate-500">404</p>
      <h1 className="mt-2 text-xl font-extrabold">Không tìm thấy trang</h1>
      <Link to="/" className="mt-6 inline-block rounded-xl bg-torii px-4 py-2 text-sm font-bold text-white">Về trang chủ</Link>
    </main>
  );
}

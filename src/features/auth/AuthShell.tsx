import type { ReactNode } from 'react';

export function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-washi p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-card">
        <div className="mb-6 flex items-center gap-3">
          <span lang="ja" className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-torii font-jp text-xl font-black text-white">桜</span>
          <span className="text-xl font-extrabold">Sakura<span className="text-torii">Learn</span></span>
        </div>
        <h1 className="mb-4 text-lg font-extrabold text-slate-900">{title}</h1>
        {children}
        <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>
      </div>
    </main>
  );
}

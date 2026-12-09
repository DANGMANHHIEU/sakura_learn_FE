import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer: ReactNode;
}

function SakuraBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-gradient-to-b from-rose-50 via-white to-rose-100/70"
    >
      {/* Soft radial glow */}
      <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-rose-200/40 blur-3xl" />
      <div className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-pink-200/35 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-indigo-100/40 blur-3xl" />

      {/* Mt. Fuji silhouette (left) */}
      <svg
        viewBox="0 0 600 320"
        className="absolute bottom-0 left-0 w-[62%] max-w-2xl opacity-65"
        preserveAspectRatio="xMinYMax meet"
      >
        <defs>
          <linearGradient id="fuji-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <path d="M-40 320 L170 95 L230 95 L440 320 Z" fill="url(#fuji-grad)" />
        <path d="M170 95 L230 95 L268 136 L240 128 L216 144 L196 126 L172 140 L152 128 L134 135 Z" fill="#ffffff" fillOpacity="0.88" />
        <path d="M0 320 Q180 230 480 320 Z" fill="#fbcfe8" fillOpacity="0.35" />
      </svg>

      {/* Five-story pagoda silhouette (right) */}
      <svg
        viewBox="0 0 360 440"
        className="absolute bottom-0 right-0 w-[44%] max-w-md opacity-70"
        preserveAspectRatio="xMaxYMax meet"
      >
        <g fill="#7c2d49" fillOpacity="0.38">
          <rect x="236" y="42" width="6" height="44" rx="3" />
          <path d="M190 95 L239 74 L288 95 L276 102 L202 102 Z" />
          <rect x="212" y="102" width="54" height="28" />
          <path d="M180 138 L239 116 L298 138 L284 146 L194 146 Z" />
          <rect x="206" y="146" width="66" height="32" />
          <path d="M170 186 L239 162 L308 186 L292 195 L186 195 Z" />
          <rect x="200" y="195" width="78" height="36" />
          <path d="M160 240 L239 214 L318 240 L300 250 L178 250 Z" />
          <rect x="194" y="250" width="90" height="42" />
          <path d="M148 302 L239 274 L330 302 L310 314 L168 314 Z" />
          <rect x="184" y="314" width="110" height="126" />
        </g>
        <ellipse cx="290" cy="400" rx="140" ry="70" fill="#f9a8d4" fillOpacity="0.4" />
        <ellipse cx="165" cy="415" rx="95" ry="50" fill="#fbcfe8" fillOpacity="0.45" />
      </svg>

      {/* Top-left sakura branch */}
      <svg viewBox="0 0 320 260" className="absolute -left-4 -top-4 w-72 opacity-90">
        <path d="M-10 28 Q90 60 190 36 M85 52 Q128 100 175 112" stroke="#9f5869" strokeWidth="4" fill="none" strokeLinecap="round" />
        {([
          [42, 36, 16], [92, 54, 18], [136, 46, 15], [186, 36, 14],
          [116, 86, 17], [166, 108, 15], [64, 72, 13],
        ] as const).map(([cx, cy, r], i) => (
          <g key={i} transform={`translate(${cx} ${cy})`}>
            <circle cx={0} cy={-r * 0.52} r={r * 0.5} fill="#fda4af" />
            <circle cx={r * 0.5} cy={-r * 0.16} r={r * 0.5} fill="#fbcfe8" />
            <circle cx={r * 0.3} cy={r * 0.42} r={r * 0.5} fill="#fda4af" />
            <circle cx={-r * 0.3} cy={r * 0.42} r={r * 0.5} fill="#fbcfe8" />
            <circle cx={-r * 0.5} cy={-r * 0.16} r={r * 0.5} fill="#fda4af" />
            <circle cx={0} cy={0} r={r * 0.24} fill="#be123c" fillOpacity="0.55" />
          </g>
        ))}
      </svg>

      {/* Top-right sakura branch & floating petals */}
      <svg viewBox="0 0 320 260" className="absolute -right-4 -top-4 w-72 opacity-85">
        <path d="M330 24 Q240 54 150 38 M235 48 Q196 92 156 100" stroke="#9f5869" strokeWidth="4" fill="none" strokeLinecap="round" />
        {([
          [272, 34, 16], [224, 46, 18], [168, 40, 14], [200, 82, 15], [156, 100, 12],
        ] as const).map(([cx, cy, r], i) => (
          <g key={i} transform={`translate(${cx} ${cy})`}>
            <circle cx={0} cy={-r * 0.52} r={r * 0.5} fill="#fbcfe8" />
            <circle cx={r * 0.5} cy={-r * 0.16} r={r * 0.5} fill="#fda4af" />
            <circle cx={r * 0.3} cy={r * 0.42} r={r * 0.5} fill="#fbcfe8" />
            <circle cx={-r * 0.3} cy={r * 0.42} r={r * 0.5} fill="#fda4af" />
            <circle cx={-r * 0.5} cy={-r * 0.16} r={r * 0.5} fill="#fbcfe8" />
            <circle cx={0} cy={0} r={r * 0.24} fill="#be123c" fillOpacity="0.5" />
          </g>
        ))}
        <ellipse cx="90" cy="148" rx="7" ry="4" transform="rotate(-24 90 148)" fill="#f472b6" fillOpacity="0.45" />
        <ellipse cx="144" cy="196" rx="6" ry="3.5" transform="rotate(32 144 196)" fill="#fb7185" fillOpacity="0.4" />
      </svg>
    </div>
  );
}

export function AuthShell({ title, subtitle, children, footer }: Props) {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-8">
      <SakuraBackdrop />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-rose-100/80 bg-white/95 shadow-card backdrop-blur-sm">
        <div className="px-7 pt-8 sm:px-9">
          <div className="flex items-center justify-center gap-3">
            <span
              lang="ja"
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-torii font-jp text-2xl font-black text-white shadow-soft"
            >
              桜
            </span>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              Sakura<span className="text-torii">Learn</span>
            </span>
          </div>

          <div className="mt-5 text-center">
            <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
            <div aria-hidden="true" className="mx-auto mt-3.5 h-1 w-10 rounded-full bg-rose-300" />
          </div>

          <div className="mt-6">{children}</div>
        </div>

        {/* Footer wave + sakura blossom */}
        <div className="relative mt-6 overflow-hidden px-7 pb-6 pt-5 text-center sm:px-9">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 80"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path d="M0 18 Q110 4 210 22 T400 12 L400 80 L0 80 Z" fill="#fff1f2" />
            <g transform="translate(342 46)" opacity="0.72">
              <circle cx="0" cy="-7" r="6" fill="#fda4af" />
              <circle cx="6.5" cy="-2" r="6" fill="#fbcfe8" />
              <circle cx="4" cy="5.5" r="6" fill="#fda4af" />
              <circle cx="-4" cy="5.5" r="6" fill="#fbcfe8" />
              <circle cx="-6.5" cy="-2" r="6" fill="#fda4af" />
              <circle cx="0" cy="0" r="2.6" fill="#e11d48" fillOpacity="0.65" />
            </g>
          </svg>
          <p className="relative z-10 text-sm text-slate-600">{footer}</p>
        </div>
      </div>
    </main>
  );
}

export type OAuthProvider = 'google' | 'facebook';

export function buildOAuthUrl(provider: OAuthProvider, next?: string): string {
  const base = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/+$/, '');
  const qs = next ? `?next=${encodeURIComponent(next)}` : '';
  return `${base}/api/v1/auth/oauth2/${provider}${qs}`;
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.36 12.87 15.84 9.7h-3.04V7.64c0-.87.42-1.71 1.79-1.71H16V3.23s-1.26-.22-2.47-.22c-2.52 0-4.17 1.53-4.17 4.3V9.7H6.57v3.17h2.79v7.66c.56.09 1.14.13 1.72.13s1.16-.04 1.72-.13v-7.66h2.56Z"
      />
    </svg>
  );
}

interface Props {
  next?: string;
  disabled?: boolean;
  onStart?: (provider: OAuthProvider, url: string) => void;
}

export function OAuthButtons({ next, disabled, onStart }: Props) {
  const launch = (provider: OAuthProvider) => {
    const url = buildOAuthUrl(provider, next);
    if (onStart) {
      onStart(provider, url);
      return;
    }
    window.location.assign(url);
  };

  return (
    <div className="mt-5">
      <div className="relative flex items-center justify-center">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="px-3 text-xs font-medium text-slate-600">Hoặc</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => launch('google')}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 shadow-soft transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleIcon />
          <span>Đăng nhập với Google</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => launch('facebook')}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 shadow-soft transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FacebookIcon />
          <span>Đăng nhập với Facebook</span>
        </button>
      </div>
    </div>
  );
}

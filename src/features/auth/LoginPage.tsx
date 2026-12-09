import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { describeError, isApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { loginSchema, type LoginForm } from '@/lib/schemas';
import { useAuthStore } from '@/stores/useAuthStore';
import { AuthShell } from './AuthShell';
import { OAuthButtons } from './OAuthButtons';
import { safeNext } from './safeNext';
import { useLogin } from './useAuth';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'Bạn đã hủy đăng nhập.',
  email_required: 'Tài khoản không cung cấp email. Vui lòng cấp quyền email hoặc dùng phương thức khác.',
  email_unverified: 'Email của tài khoản liên kết chưa được xác minh.',
  account_disabled: 'Tài khoản của bạn đã bị khóa.',
  provider_unavailable: 'Phương thức đăng nhập này hiện chưa được cấu hình.',
  invalid_state: 'Phiên xác thực đã hết hạn. Vui lòng thử lại.',
  session_failed: 'Không thể hoàn tất phiên đăng nhập. Vui lòng thử lại.',
};

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const status = useAuthStore((s) => s.status);
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const next = safeNext(params.get('next'), '');
  const oauthError = params.get('oauth_error');

  if (status === 'authenticated' && !login.isPending) return <Navigate to={next || '/'} replace />;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const me = await login.mutateAsync({ ...values, rememberMe });
      navigate(next || (me.role === 'admin' ? '/admin/lessons' : '/'), { replace: true });
    } catch (e) {
      if (isApiError(e) && e.fieldErrors.length) {
        for (const fe of e.fieldErrors) if (fe.field === 'email' || fe.field === 'password') setError(fe.field, { message: fe.message });
      }
    }
  });

  const oauthBanner = oauthError ? (OAUTH_ERROR_MESSAGES[oauthError] ?? 'Đăng nhập OAuth2 thất bại. Vui lòng thử lại.') : null;

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Chào mừng bạn quay trở lại!"
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link className="font-bold text-torii underline" to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
            Đăng ký
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="Nhập email của bạn"
          rounded="full"
          leftIcon={<Mail size={16} />}
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Mật khẩu"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Nhập mật khẩu"
          rounded="full"
          leftIcon={<Lock size={16} />}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn ký tự đã nhập' : 'Hiện ký tự đã nhập'}
              aria-pressed={showPassword}
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? <EyeOff aria-hidden="true" size={16} /> : <Eye aria-hidden="true" size={16} />}
            </button>
          }
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-torii focus:ring-torii"
            />
            <span>Ghi nhớ đăng nhập</span>
          </label>
          <button
            type="button"
            onClick={() => setForgotOpen(true)}
            className="font-semibold text-torii hover:underline"
          >
            Quên mật khẩu?
          </button>
        </div>

        {(login.error || oauthBanner) && (
          <p role="alert" className="text-sm font-semibold text-red-700">
            {login.error ? describeError(login.error) : oauthBanner}
          </p>
        )}

        <Button
          type="submit"
          loading={login.isPending}
          className="w-full rounded-full bg-gradient-to-r from-rose-600 to-rose-700 py-3 hover:from-rose-700 hover:to-rose-800"
        >
          <LogIn aria-hidden="true" size={17} />
          <span>Đăng nhập</span>
        </Button>
      </form>

      <OAuthButtons next={next} disabled={login.isPending} />

      {forgotOpen && (
        <Modal
          title="Quên mật khẩu?"
          onClose={() => setForgotOpen(false)}
          footer={<Button onClick={() => setForgotOpen(false)}>Đã hiểu</Button>}
        >
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Nếu bạn đã từng đăng nhập bằng <strong>Google</strong> hoặc <strong>Facebook</strong> với email của mình, bạn có thể bấm trực tiếp nút đăng nhập tương ứng ở màn hình đăng nhập mà không cần mật khẩu.
            </p>
            <p>
              Với tài khoản đăng ký bằng email và mật khẩu, vui lòng liên hệ quản trị viên SakuraLearn để được hỗ trợ đặt lại mật khẩu.
            </p>
          </div>
        </Modal>
      )}
    </AuthShell>
  );
}

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { describeError, isApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { registerSchema, type RegisterForm } from '@/lib/schemas';
import { useAuthStore } from '@/stores/useAuthStore';
import { AuthShell } from './AuthShell';
import { OAuthButtons } from './OAuthButtons';
import { safeNext } from './safeNext';
import { useRegister } from './useAuth';

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const status = useAuthStore((s) => s.status);
  const registerMutation = useRegister();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });
  const next = safeNext(params.get('next'), '');

  if (status === 'authenticated' && !registerMutation.isPending) return <Navigate to={next || '/'} replace />;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerMutation.mutateAsync(values);
      navigate(next || '/', { replace: true });
    } catch (e) {
      if (isApiError(e)) {
        // VALIDATION_FAILED → gán vào từng trường (FE.md §10.2); EMAIL_TAKEN → trường email
        for (const fe of e.fieldErrors) if (fe.field === 'email' || fe.field === 'password' || fe.field === 'confirmPassword' || fe.field === 'fullName') setError(fe.field, { message: fe.message });
        if (e.code === 'EMAIL_TAKEN') setError('email', { message: describeError(e) });
      }
    }
  });

  const err = registerMutation.error;
  const showGeneral = err && !(isApiError(err) && (err.fieldErrors.length || err.code === 'EMAIL_TAKEN'));

  return (
    <AuthShell
      title="Tạo tài khoản"
      subtitle="Bắt đầu hành trình chinh phục JLPT"
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link className="font-bold text-torii underline" to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
            Đăng nhập
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Họ và tên"
          autoComplete="name"
          placeholder="Nhập họ và tên"
          rounded="full"
          leftIcon={<UserIcon size={16} />}
          error={errors.fullName?.message}
          {...register('fullName')}
        />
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
          label="Mật khẩu (tối thiểu 8 ký tự)"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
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
        <Input
          label="Nhập lại mật khẩu"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu"
          rounded="full"
          leftIcon={<Lock size={16} />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        {showGeneral && <p role="alert" className="text-sm font-semibold text-red-700">{describeError(err)}</p>}
        <Button
          type="submit"
          loading={registerMutation.isPending}
          className="w-full rounded-full bg-gradient-to-r from-rose-600 to-rose-700 py-3 hover:from-rose-700 hover:to-rose-800"
        >
          Đăng ký
        </Button>
      </form>

      <OAuthButtons next={next} disabled={registerMutation.isPending} />
    </AuthShell>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { describeError, isApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { loginSchema, type LoginForm } from '@/lib/schemas';
import { useAuthStore } from '@/stores/useAuthStore';
import { AuthShell } from './AuthShell';
import { safeNext } from './safeNext';
import { useLogin } from './useAuth';

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const status = useAuthStore((s) => s.status);
  const login = useLogin();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const next = safeNext(params.get('next'), '');

  if (status === 'authenticated' && !login.isPending) return <Navigate to={next || '/'} replace />;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const me = await login.mutateAsync(values);
      navigate(next || (me.role === 'admin' ? '/admin/lessons' : '/'), { replace: true });
    } catch (e) {
      if (isApiError(e) && e.fieldErrors.length) {
        for (const fe of e.fieldErrors) if (fe.field === 'email' || fe.field === 'password') setError(fe.field, { message: fe.message });
      }
    }
  });

  return (
    <AuthShell title="Đăng nhập" footer={<>Chưa có tài khoản? <Link className="font-bold text-torii underline" to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Đăng ký</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Mật khẩu" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        {login.error && <p role="alert" className="text-sm font-semibold text-red-700">{describeError(login.error)}</p>}
        <Button type="submit" loading={login.isPending} className="w-full">Đăng nhập</Button>
      </form>
    </AuthShell>
  );
}

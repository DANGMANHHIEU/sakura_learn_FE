import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { describeError, isApiError } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { registerSchema, type RegisterForm } from '@/lib/schemas';
import { useAuthStore } from '@/stores/useAuthStore';
import { AuthShell } from './AuthShell';
import { safeNext } from './safeNext';
import { useRegister } from './useAuth';

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const status = useAuthStore((s) => s.status);
  const registerMutation = useRegister();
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
    <AuthShell title="Tạo tài khoản" footer={<>Đã có tài khoản? <Link className="font-bold text-torii underline" to="/login">Đăng nhập</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Họ và tên" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Mật khẩu (tối thiểu 8 ký tự)" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        <Input label="Nhập lại mật khẩu" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        {showGeneral && <p role="alert" className="text-sm font-semibold text-red-700">{describeError(err)}</p>}
        <Button type="submit" loading={registerMutation.isPending} className="w-full">Đăng ký</Button>
      </form>
    </AuthShell>
  );
}

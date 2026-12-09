import type { AuthResponse, Me } from '@/types/curriculum';
import { api } from './client';

export interface LoginInput { email: string; password: string; rememberMe?: boolean }
export interface RegisterInput extends LoginInput { fullName: string; confirmPassword: string }

export const authApi = {
  login: (b: LoginInput) => api.post<AuthResponse>('/auth/login', b, { auth: false }),
  register: (b: RegisterInput) => api.post<AuthResponse>('/auth/register', b, { auth: false }),
  logout: () => api.post<void>('/auth/logout', undefined, { auth: false }),
  me: () => api.get<Me>('/me'),
};

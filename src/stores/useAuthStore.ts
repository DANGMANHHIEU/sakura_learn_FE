import { create } from 'zustand';

// Access token CHỈ nằm trong RAM (FE.md §7, D3). Refresh token là cookie HttpOnly do BE đặt.
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

interface AuthState {
  accessToken: string | null;
  status: AuthStatus;
  setSession: (accessToken: string) => void;
  clearSession: () => void;
  setAnonymous: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  status: 'unknown',
  setSession: (accessToken) => set({ accessToken, status: 'authenticated' }),
  clearSession: () => set({ accessToken: null, status: 'anonymous' }),
  setAnonymous: () => set({ accessToken: null, status: 'anonymous' }),
}));

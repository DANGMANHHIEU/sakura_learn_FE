import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { resetMockDb } from '@/mocks/db';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToastStore } from '@/stores/useToastStore';
import { useUiStore } from '@/stores/useUiStore';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockDb();
  useAuthStore.setState({ accessToken: null, status: 'unknown' });
  useToastStore.setState({ toasts: [] });
  useUiStore.setState({ degraded: [], degradedBy: {}, flashcardIndex: 0, flashcardFlipped: false });
});
afterAll(() => server.close());

import { setupWorker } from 'msw/browser';
import { restoreRefreshTokens } from './db';
import { handlers } from './handlers';

export async function startMockServiceWorker() {
  restoreRefreshTokens();
  await setupWorker(...handlers).start({ onUnhandledRequest: 'bypass', quiet: false });
}

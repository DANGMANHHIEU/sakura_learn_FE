import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from '@/app/providers';
import { createAppRouter } from '@/app/router';
import './index.css';

async function bootstrap() {
  // VITE_USE_MSW=true (chỉ khi dev) → chạy bằng API giả (MSW), không cần backend. Build prod KHÔNG chứa mock.
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MSW === 'true') {
    const { startMockServiceWorker } = await import('@/mocks/browser');
    await startMockServiceWorker();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers>
        <RouterProvider router={createAppRouter()} />
      </Providers>
    </StrictMode>,
  );
}

void bootstrap();

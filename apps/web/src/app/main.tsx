import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { SnackbarProvider } from 'notistack';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/comic-neue/400.css';
import '@fontsource/comic-neue/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';

import { platform, startPlatform } from '../platform';
import theme from '../shared/ui/theme';
import { AuthProvider } from '../shared/session/AuthContext';
import AppRouter from './AppRouter';
import { refreshMuiInputNotches } from '../shared/lib/refreshMuiInputNotches';
import { ErrorBoundary } from '../shared/monitoring/ErrorBoundary';
import { initMonitoring } from '../shared/monitoring/monitoring';

if (typeof document !== 'undefined' && document.fonts?.ready) {
  document.fonts.ready.then(refreshMuiInputNotches).catch(() => {});
}

initMonitoring(import.meta.env.VITE_SENTRY_DSN);
if (!platform.isNative) {
  registerSW({ immediate: true });
}

async function bootstrap() {
  // A sessão é lida de forma síncrona já na primeira renderização.
  await startPlatform();

  const container = document.getElementById('root');
  if (!container) throw new Error('Elemento #root não encontrado');

  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <SnackbarProvider
          maxSnack={3}
          autoHideDuration={3500}
          anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
          style={{ top: 'calc(0.75rem + var(--safe-top))' }}
        >
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <ErrorBoundary>
              <AuthProvider>
                <AppRouter />
              </AuthProvider>
            </ErrorBoundary>
          </BrowserRouter>
        </SnackbarProvider>
      </ThemeProvider>
    </React.StrictMode>,
  );
}

void bootstrap();

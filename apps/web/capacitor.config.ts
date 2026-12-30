import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.estoqueinteligente.app',
  appName: 'Estoque Inteligente',
  // Bundle local (ADR-0007): sem `server.url`.
  webDir: 'dist-android',
  backgroundColor: '#f7f4ef',
  // Os logs de depuração do Capacitor exporiam o token da sessão.
  loggingBehavior: 'none',
  plugins: {
    // O layout não reserva espaço no topo; o Android mantém a tela entre as barras.
    SystemBars: { initialViewportFitValueHint: 'auto', style: 'LIGHT' },
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
      logLevel: 1,
    },
  },
};

export default config;

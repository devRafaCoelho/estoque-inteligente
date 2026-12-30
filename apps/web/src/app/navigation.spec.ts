import { describe, expect, it } from 'vitest';
import { resolveNotificationDestination } from '../features/notifications/lib/resolveNotificationDestination';
import {
  bottomNavItems,
  desktopNavItems,
  moreMenuItems,
  resolveBottomNavId,
  resolvePageTitle,
} from './navigation';

describe('bottomNavItems', () => {
  it('lists home, stock, buy, list and more [CA-01]', () => {
    expect(bottomNavItems.map((item) => item.label)).toEqual([
      'Início',
      'Estoque',
      'Comprar',
      'Lista',
      'Mais',
    ]);
    expect(bottomNavItems.some((item) => item.label === 'Entrada')).toBe(false);
    expect(bottomNavItems.some((item) => item.label === 'Baixa')).toBe(false);
  });
});

describe('desktopNavItems', () => {
  it('lists the desktop destinations and keeps buy as an action [CA-02]', () => {
    expect(desktopNavItems.map((item) => item.label)).toEqual([
      'Início',
      'Estoque',
      'Lista',
      'Assistente',
      'Financeiro',
      'Alertas',
      'Conta',
    ]);
  });
});

describe('moreMenuItems', () => {
  it('exposes assistant, finance, multi-item stock-out, alerts and account [CA-03]', () => {
    expect(moreMenuItems.map((item) => item.path)).toEqual([
      '/chat',
      '/financeiro',
      '/baixa',
      '/notificacoes',
      '/minha-conta',
    ]);
  });
});

describe('resolveBottomNavId', () => {
  it('keeps purchase and product creation on Comprar [CA-06]', () => {
    expect(resolveBottomNavId('/entrada')).toBe('buy');
    expect(resolveBottomNavId('/entrada/abc/preview')).toBe('buy');
    expect(resolvePageTitle('/entrada')).toBe('Comprar');
  });

  it('marks secondary destinations as Mais', () => {
    expect(resolveBottomNavId('/baixa')).toBe('more');
    expect(resolveBottomNavId('/chat')).toBe('more');
  });
});

describe('notification destination after the nav change', () => {
  it('still opens the product hub for a stock-out alert [CA-07]', () => {
    const dest = resolveNotificationDestination({
      type: 'consumption_nudge',
      productId: 'p1',
      payload: {
        action: 'open_quick_consume',
        productId: 'p1',
        productIds: ['p1'],
      },
    });
    expect(dest?.path).toBe('/produtos/p1?baixa=1');
  });
});

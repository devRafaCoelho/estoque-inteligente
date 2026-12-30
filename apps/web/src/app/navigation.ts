import type { SvgIconComponent } from '@mui/icons-material';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';

export interface NavLinkItem {
  label: string;
  path: string;
  icon: SvgIconComponent;
}

/** Compatibilidade com o header antigo, ainda presente no código. */
export interface MainNavItem {
  id: string;
  label: string;
  path: string;
  icon?: SvgIconComponent;
  children?: NavLinkItem[];
}

export const mainNavItems: MainNavItem[] = [
  { id: 'home', label: 'Início', path: '/dashboard', icon: HomeOutlinedIcon },
  {
    id: 'stock',
    label: 'Estoque',
    path: '/produtos',
    icon: Inventory2OutlinedIcon,
  },
  {
    id: 'list',
    label: 'Lista',
    path: '/lista-compras',
    icon: ShoppingCartOutlinedIcon,
  },
  { id: 'chat', label: 'Assistente', path: '/chat', icon: ChatOutlinedIcon },
  {
    id: 'finance',
    label: 'Financeiro',
    path: '/financeiro',
    icon: AccountBalanceWalletOutlinedIcon,
  },
  {
    id: 'notifications',
    label: 'Alertas',
    path: '/notificacoes',
    icon: NotificationsNoneOutlinedIcon,
  },
  {
    id: 'account',
    label: 'Conta',
    path: '/minha-conta',
    icon: PersonOutlineIcon,
  },
];

export interface BottomNavItem {
  id: string;
  label: string;
  path: string | null;
  icon: SvgIconComponent;
  prominent?: boolean;
  action?: 'more';
}

export const APP_PATHS = {
  home: '/dashboard',
  stock: '/produtos',
  buy: '/entrada',
  list: '/lista-compras',
  chat: '/chat',
  finance: '/financeiro',
  stockOut: '/baixa',
  notifications: '/notificacoes',
  account: '/minha-conta',
} as const;

/** Destinos da sidebar no desktop. */
export const desktopNavItems: NavLinkItem[] = [
  { label: 'Início', path: APP_PATHS.home, icon: HomeOutlinedIcon },
  { label: 'Estoque', path: APP_PATHS.stock, icon: Inventory2OutlinedIcon },
  { label: 'Lista', path: APP_PATHS.list, icon: ShoppingCartOutlinedIcon },
  { label: 'Assistente', path: APP_PATHS.chat, icon: ChatOutlinedIcon },
  {
    label: 'Financeiro',
    path: APP_PATHS.finance,
    icon: AccountBalanceWalletOutlinedIcon,
  },
  {
    label: 'Alertas',
    path: APP_PATHS.notifications,
    icon: NotificationsNoneOutlinedIcon,
  },
  { label: 'Conta', path: APP_PATHS.account, icon: PersonOutlineIcon },
];

/** Pílula no toque — Comprar fica no centro. */
export const bottomNavItems: BottomNavItem[] = [
  { id: 'home', label: 'Início', path: APP_PATHS.home, icon: HomeOutlinedIcon },
  {
    id: 'stock',
    label: 'Estoque',
    path: APP_PATHS.stock,
    icon: Inventory2OutlinedIcon,
  },
  {
    id: 'buy',
    label: 'Comprar',
    path: APP_PATHS.buy,
    icon: QrCodeScannerOutlinedIcon,
    prominent: true,
  },
  {
    id: 'list',
    label: 'Lista',
    path: APP_PATHS.list,
    icon: ShoppingCartOutlinedIcon,
  },
  {
    id: 'more',
    label: 'Mais',
    path: null,
    icon: MoreHorizIcon,
    action: 'more',
  },
];

/** Folha Mais no toque. */
export const moreMenuItems: NavLinkItem[] = [
  { label: 'Assistente', path: APP_PATHS.chat, icon: ChatOutlinedIcon },
  {
    label: 'Financeiro',
    path: APP_PATHS.finance,
    icon: AccountBalanceWalletOutlinedIcon,
  },
  {
    label: 'Baixa de vários itens',
    path: APP_PATHS.stockOut,
    icon: RemoveCircleOutlineIcon,
  },
  {
    label: 'Alertas',
    path: APP_PATHS.notifications,
    icon: NotificationsNoneOutlinedIcon,
  },
  { label: 'Conta', path: APP_PATHS.account, icon: PersonOutlineIcon },
];

export function isNavPathActive(pathname: string, path: string | null) {
  if (!path) return false;
  if (path === APP_PATHS.home) return pathname === APP_PATHS.home;
  if (path === APP_PATHS.stock) {
    return (
      pathname === APP_PATHS.stock ||
      (pathname.startsWith(`${APP_PATHS.stock}/`) &&
        pathname !== `${APP_PATHS.stock}/novo`)
    );
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function resolveBottomNavId(pathname: string): string | false {
  const match = bottomNavItems.find(
    (item) => item.path && isNavPathActive(pathname, item.path),
  );
  if (match) return match.id;
  if (
    pathname.startsWith('/entrada') ||
    pathname.startsWith('/produtos/novo')
  ) {
    return 'buy';
  }
  const inMore = moreMenuItems.some((item) =>
    isNavPathActive(pathname, item.path),
  );
  if (inMore || pathname.startsWith('/baixa')) return 'more';
  return false;
}

export function resolvePageTitle(pathname: string): string {
  if (pathname === APP_PATHS.home) return 'Início';
  if (pathname.startsWith(APP_PATHS.stock)) return 'Estoque';
  if (pathname.startsWith('/entrada')) return 'Comprar';
  if (pathname.startsWith(APP_PATHS.list)) return 'Lista';
  if (pathname.startsWith(APP_PATHS.chat)) return 'Assistente';
  if (pathname.startsWith(APP_PATHS.finance)) return 'Financeiro';
  if (pathname.startsWith('/baixa')) return 'Baixa';
  if (pathname.startsWith(APP_PATHS.notifications)) return 'Alertas';
  if (pathname.startsWith(APP_PATHS.account)) return 'Conta';
  return 'Estoque Inteligente';
}

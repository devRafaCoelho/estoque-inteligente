import type { ChatScope } from '../../domain/chat.js';
import type {
  HomeProduct,
  ListItem,
  Spending,
  Tip,
} from '../../domain/context.js';
import type { ListPreview } from '../../domain/proposals.js';

export interface Period {
  year?: string | number;
  month?: string | number;
}

/** Leituras dos dados da casa. */
export interface HomeData {
  products(scope: ChatScope): Promise<HomeProduct[]>;
  pendingItems(scope: ChatScope): Promise<ListItem[]>;
  listPreview(scope: ChatScope): Promise<ListPreview>;
  spending(scope: ChatScope): Promise<Spending>;
  tips(scope: ChatScope, period?: Period): Promise<Tip[]>;
}
export const HOME_DATA = Symbol('HOME_DATA');

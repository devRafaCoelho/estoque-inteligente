import type { DraftProposals } from '../ports/draft-proposals.js';
import type { HomeData } from '../ports/home-data.js';
import type { AssistantTool } from './assistant-tool.js';
import { IntakeTool, StockOutTool } from './draft-tools.js';
import { AnswerTool, FinanceTipTool, ShoppingListTool } from './read-tools.js';

export const assistantTools = (
  home: HomeData,
  drafts: DraftProposals,
): AssistantTool[] => [
  new AnswerTool(),
  new StockOutTool(drafts),
  new IntakeTool(drafts),
  new ShoppingListTool(home),
  new FinanceTipTool(home),
];

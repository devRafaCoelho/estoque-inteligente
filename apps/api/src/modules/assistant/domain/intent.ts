import { normalize } from './text.js';

export type ToolName =
  | 'answer'
  | 'propose_stock_out'
  | 'propose_intake'
  | 'propose_shopping_list'
  | 'finance_tip';

export type ToolArgs = Readonly<Record<string, unknown>>;

export interface ToolCall {
  readonly name: string;
  readonly args: ToolArgs;
}

const STOCK_OUT = /\b(baixa|baixar|usei|consumi|consumir)\b/;
const LIST = /\b(lista|preciso comprar|o que (eu )?preciso|sugest\w*)\b/;
const INTAKE =
  /\b(comprei|compramos|comprou|compra de|registrar? (a )?compra|registre (a )?compra|adicionei|adicionar (ao|no) estoque|entrada de|entrou|recebi)\b/;
const FINANCE =
  /\b((gast|financ|orcament|projec)\w*|dicas?|quanto (foi|saiu))\b/;

/** Escolhe a ferramenta sem modelo de linguagem. */
export function inferTool(message: string): ToolCall {
  const q = normalize(message);
  if (STOCK_OUT.test(q)) {
    return { name: 'propose_stock_out', args: { text: message } };
  }
  if (LIST.test(q)) {
    return { name: 'propose_shopping_list', args: { mode: 'rules' } };
  }
  if (INTAKE.test(q)) {
    return { name: 'propose_intake', args: { text: message } };
  }
  if (FINANCE.test(q)) return { name: 'finance_tip', args: {} };
  return { name: 'answer', args: { question: message } };
}

/** Argumento de texto vindo do modelo, limitado ao tamanho de uma mensagem. */
export function textArg(args: ToolArgs, key: string, fallback: string) {
  const value = args[key];
  const text = typeof value === 'string' ? value.trim() : '';
  return (text || fallback).slice(0, 2000);
}

export function periodArg(args: ToolArgs, key: string) {
  const value = args[key];
  return typeof value === 'number' || typeof value === 'string'
    ? value
    : undefined;
}

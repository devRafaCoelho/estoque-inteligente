export const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

export const brl = (value: number) =>
  `R$ ${(value || 0).toFixed(2).replace('.', ',')}`;

export const signedPercent = (value: number) =>
  `${value >= 0 ? '+' : ''}${value}%`;

const count = (n: number, one: string, many: string) =>
  n === 1 ? `1 ${one}` : `${n} ${many}`;

export const itemCount = (n: number) => count(n, 'item', 'itens');
export const pendingCount = (n: number) => count(n, 'pendente', 'pendentes');

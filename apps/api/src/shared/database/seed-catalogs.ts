import type { PrismaClient } from '../../generated/prisma/client.js';

// Mesmos códigos, rótulos e ordem usados pela API legada.
const CATEGORIES = [
  { code: 'cleaning', label: 'Limpeza', sortOrder: 10 },
  { code: 'hygiene', label: 'Higiene', sortOrder: 20 },
  { code: 'produce', label: 'Hortifruti', sortOrder: 30 },
  { code: 'grocery', label: 'Mercearia', sortOrder: 40 },
  { code: 'dairy', label: 'Laticínios', sortOrder: 50 },
  { code: 'beverages', label: 'Bebidas', sortOrder: 60 },
  { code: 'frozen', label: 'Congelados', sortOrder: 70 },
  { code: 'household', label: 'Casa', sortOrder: 80 },
  { code: 'other', label: 'Outros', sortOrder: 90 },
];

const UNITS = [
  { code: 'un', label: 'un', sortOrder: 10 },
  { code: 'g', label: 'g', sortOrder: 20 },
  { code: 'kg', label: 'kg', sortOrder: 30 },
  { code: 'ml', label: 'ml', sortOrder: 40 },
  { code: 'l', label: 'L', sortOrder: 50 },
  { code: 'pack', label: 'pct', sortOrder: 60 },
  { code: 'can', label: 'lata', sortOrder: 70 },
  { code: 'bottle', label: 'garrafa', sortOrder: 80 },
  { code: 'box', label: 'cx', sortOrder: 90 },
  { code: 'other', label: 'outro', sortOrder: 100 },
];

const STATES = [
  { code: 'AC', name: 'Acre', sortOrder: 1 },
  { code: 'AL', name: 'Alagoas', sortOrder: 2 },
  { code: 'AP', name: 'Amapá', sortOrder: 3 },
  { code: 'AM', name: 'Amazonas', sortOrder: 4 },
  { code: 'BA', name: 'Bahia', sortOrder: 5 },
  { code: 'CE', name: 'Ceará', sortOrder: 6 },
  { code: 'DF', name: 'Distrito Federal', sortOrder: 7 },
  { code: 'ES', name: 'Espírito Santo', sortOrder: 8 },
  { code: 'GO', name: 'Goiás', sortOrder: 9 },
  { code: 'MA', name: 'Maranhão', sortOrder: 10 },
  { code: 'MT', name: 'Mato Grosso', sortOrder: 11 },
  { code: 'MS', name: 'Mato Grosso do Sul', sortOrder: 12 },
  { code: 'MG', name: 'Minas Gerais', sortOrder: 13 },
  { code: 'PA', name: 'Pará', sortOrder: 14 },
  { code: 'PB', name: 'Paraíba', sortOrder: 15 },
  { code: 'PR', name: 'Paraná', sortOrder: 16 },
  { code: 'PE', name: 'Pernambuco', sortOrder: 17 },
  { code: 'PI', name: 'Piauí', sortOrder: 18 },
  { code: 'RJ', name: 'Rio de Janeiro', sortOrder: 19 },
  { code: 'RN', name: 'Rio Grande do Norte', sortOrder: 20 },
  { code: 'RS', name: 'Rio Grande do Sul', sortOrder: 21 },
  { code: 'RO', name: 'Rondônia', sortOrder: 22 },
  { code: 'RR', name: 'Roraima', sortOrder: 23 },
  { code: 'SC', name: 'Santa Catarina', sortOrder: 24 },
  { code: 'SP', name: 'São Paulo', sortOrder: 25 },
  { code: 'SE', name: 'Sergipe', sortOrder: 26 },
  { code: 'TO', name: 'Tocantins', sortOrder: 27 },
];

/** Grava os catálogos de referência. Pode rodar várias vezes. */
export async function seedCatalogs(client: PrismaClient): Promise<void> {
  await client.$transaction([
    ...CATEGORIES.map((row) => {
      const data = { ...row, active: true };
      return client.productCategoryOption.upsert({
        where: { code: row.code },
        create: data,
        update: data,
      });
    }),
    ...UNITS.map((row) => {
      const data = { ...row, active: true };
      return client.stockUnitOption.upsert({
        where: { code: row.code },
        create: data,
        update: data,
      });
    }),
    ...STATES.map((row) => {
      const data = { ...row, active: true };
      return client.brazilianState.upsert({
        where: { code: row.code },
        create: data,
        update: data,
      });
    }),
  ]);
}

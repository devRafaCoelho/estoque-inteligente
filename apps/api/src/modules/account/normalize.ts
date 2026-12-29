export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const digitsOnly = (value: string | null | undefined) =>
  (value ?? '').replace(/\D/g, '') || null;

export const emptyToNull = (value: string | null | undefined) => value || null;

export const normalizeState = (value: string | null | undefined) =>
  value ? value.toUpperCase() : null;

export interface PersonName {
  firstName: string;
  lastName: string | null;
}

/** Primeira palavra vira o nome; o restante, o sobrenome. */
export function splitPersonName(
  fullName: string | null | undefined,
): PersonName {
  const [first, ...rest] = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (!first) return { firstName: 'Usuário', lastName: null };
  return {
    firstName: first.slice(0, 150),
    lastName: rest.join(' ').slice(0, 150) || null,
  };
}

export function resolvePersonName(input: {
  firstName?: string;
  lastName?: string | null;
  name?: string;
}): PersonName {
  return input.firstName
    ? { firstName: input.firstName, lastName: emptyToNull(input.lastName) }
    : splitPersonName(input.name);
}

export const displayName = (person: PersonName) =>
  [person.firstName, person.lastName].filter(Boolean).join(' ').trim();

/** O Prisma representa colunas `TIME` como `Date` em UTC. */
export const timeToText = (value: Date) => value.toISOString().slice(11, 16);

export const textToTime = (value: string) =>
  new Date(`1970-01-01T${value}:00.000Z`);

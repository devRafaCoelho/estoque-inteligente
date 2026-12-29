const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Evita que um id malformado chegue ao Postgres e vire erro interno. */
export const isUuid = (value: string) => UUID.test(value);

// Ponto de entrada de `prisma db seed`. O código fica em `src/` para ser
// compilado junto com a API e poder rodar no container.
const compiled = new URL('../dist/seed.js', import.meta.url).href;
await import(compiled);

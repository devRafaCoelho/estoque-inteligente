# ADR-0006 — Web em React + Vite + TypeScript, sem Next.js

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O web é um PWA mobile-first, atrás de login, que consome uma API separada. Next.js é pedido no mercado e foi considerado.

## Decisão
- Manter **React + Vite** e migrar para **TypeScript** de forma gradual.
- Manter MUI e o PWA (`vite-plugin-pwa`).
- Formulários com `react-hook-form` + `zodResolver` usando os schemas de `packages/contracts` (substitui Yup).
- Next.js fica para a landing page, se ela for refeita ([07-futuro.md](../07-futuro.md)).

## Alternativas consideradas
- **Next.js no app** — SSR, SEO e Server Components quase não ajudam um app atrás de login com API própria; PWA/service worker e MUI exigem configuração extra; o app nativo (Capacitor) precisa de bundle estático, o que anula boa parte do Next.
- **Reescrever do zero** — perde ~19 mil linhas que funcionam.

## Consequências
- Positivas: migração arquivo por arquivo, sem parar o app; build estático serve web e Capacitor.
- Negativas: sem prática de Next.js neste projeto (compensável na landing page).
- Revisitar se: surgir necessidade real de SSR (ex.: páginas públicas indexáveis dentro do app).

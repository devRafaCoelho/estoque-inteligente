# ADR-0002 — Reestruturar de forma incremental com Strangler Fig

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
A API legada (Express, ~14 mil linhas) e o web (~19 mil linhas) funcionam e são usados em casa. A meta é chegar a NestJS + TypeScript sem ficar meses com o app parado e sem um "big bang" arriscado. A hospedagem gratuita (Render free) limita as horas mensais de instância, o que desfavorece dois serviços sempre de pé.

## Decisão
- A API Nest vira a única porta de entrada a partir da Etapa 2.
- Rotas migradas são atendidas pelo Nest; as demais caem no **Express legado montado como fallback no mesmo processo** (um deploy, um serviço).
- Legado e Nest compartilham o mesmo banco; mudanças de schema seguem **expand/contract** enquanto os dois coexistirem.
- Cada módulo migrado mantém o contrato HTTP do legado (mesmas rotas e formato), conferido pelos testes existentes e por testes de contrato.
- O legado é removido na Etapa 6.

## Alternativas consideradas
- **Reescrever tudo e trocar de uma vez** — meses sem usar o código novo; risco alto na virada.
- **Proxy reverso para um serviço legado separado** — dois serviços no Render free (horas dobradas) e mais latência.
- **Manter Express e só migrar para TypeScript** — não atende o objetivo de praticar NestJS.

## Consequências
- Positivas: o código novo entra em uso diário desde a primeira rota; reversão simples (rota volta ao fallback).
- Negativas: convivência de dois estilos de código; cuidado com middlewares duplicados (body parser, CORS, erros), a validar num spike na Etapa 2.
- Revisitar se: o fallback no mesmo processo se mostrar inviável no spike (plano B: proxy para serviço separado).

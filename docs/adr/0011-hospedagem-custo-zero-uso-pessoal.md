# ADR-0011 — Hospedagem de custo zero enquanto o uso for pessoal

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O app é usado só em casa, sem divulgação. Manter API e banco ativos no Render gera custo mensal, o que impediu o uso diário.

## Decisão
- API no **Render free** (container Docker), web na **Vercel Hobby**, banco no **Neon free**, observabilidade no **Grafana Cloud free** e **Sentry free**, IA no **Gemini free**, e-mail pelo **Gmail SMTP**.
- Aceitar a API "dormindo" após inatividade (primeira chamada lenta). Ping opcional só em `/health`, que não consulta o banco.
- Sem staging: ambiente local + branch `dev` do Neon.

## Alternativas consideradas
- **Render pago** — custo mensal sem necessidade no uso pessoal.
- **AWS para tudo (ECS/RDS)** — sai do Always Free e custa por hora.
- **Servidor caseiro** — exposição de rede e manutenção.

## Consequências
- Positivas: uso diário sem custo.
- Negativas: cold start; limites mensais dos planos; Vercel Hobby proíbe uso comercial.
- Revisitar se: o app for vendido ([07-futuro.md](../07-futuro.md)) ou os limites forem atingidos.

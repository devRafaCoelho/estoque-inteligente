# 07 — Futuro (se o app for vendido)

Nada aqui está no roadmap atual. São os passos que passam a valer **se** o Estoque Inteligente deixar de ser uso pessoal. A versão anterior detalhava vários deles (cards T-01…T-15 em `historico/PROXIMOS-PASSOS-TECNICO.md` e modelo de receita em `historico/PROXIMOS-PASSOS-PRODUTO.md`).

## O que muda ao vender

| Tema | Por que passa a importar | Direção |
|------|--------------------------|---------|
| Hospedagem paga | Free tiers dormem e a Vercel Hobby proíbe uso comercial | API always-on (Render pago ou ECS Fargate); Vercel Pro ou CloudFront + S3 |
| Staging | Testar sem afetar usuários | Ambiente separado com branch Neon própria; reavaliar o fluxo de branches ([ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md)) |
| Domínio próprio | OAuth, e-mail e app com URLs estáveis | `app.` / `api.` / apex para landing page |
| E-mail transacional | Hoje desligado; volta assim que houver domínio, mesmo sem venda ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)) | Resend pela API HTTP, com SPF, DKIM e DMARC |
| Legal e LGPD | Obrigatório com usuários reais | Termos e Política de Privacidade, aceite versionado, exportação e exclusão de conta |
| Landing page | Aquisição | Refazer em Next.js (aqui SEO importa) |
| Pagamentos | Receita | Stripe ou Pagar.me na web; compra in-app nas lojas (exigência da Apple) |
| Lojas | Distribuição | Play Store e App Store (Capacitor já pronto); Sign in with Apple obrigatório se houver Google |
| Escala da API | Mais de uma instância | Rate limit e cache em Redis (a porta `RateLimiter` já existe); filas para jobs pesados |
| Backups | Dados de terceiros | Plano pago do Neon (restauração mais longa) ou dump agendado |

## Ideias de produto guardadas

- Mais UFs na leitura de NF-e.
- Lista colaborativa em tempo real para a casa.
- Widgets nativos (Android/iOS).
- Parcerias com mercados locais — só com opt-in, base legal LGPD e contrato.
- Planos Free / Plus / Família (simulação de receita no histórico).

Ao retomar qualquer item, ele vira spec e, se mudar a arquitetura, ADR.

# ADR-0018 — E-mail em produção adiado até existir domínio próprio

**Status:** aceita
**Data:** 2026-12-29
**Origem:** conversa de 2026-11-12, durante a spec 001

## Contexto
O [ADR-0011](./0011-hospedagem-custo-zero-uso-pessoal.md) previa e-mail pelo Gmail SMTP. Na Etapa 0, a conexão SMTP a partir do Render Free falhou, porque o plano bloqueia essas portas, e o cadastro ficava esperando o timeout do envio. Hoje o app é usado por uma pessoa só, para testes; a compra de um domínio próprio está prevista para depois.

## Decisão
Este ADR complementa o ADR-0011 apenas no item de e-mail. O restante do ADR-0011 continua valendo.

- Enquanto não houver domínio próprio, **nenhum e-mail é enviado em produção**. `SMTP_HOST` fica fora do Render.
- O envio real volta quando houver domínio, por um provedor com **API HTTP** e plano gratuito. A direção preferida é o **Resend**, confirmada numa spec própria.
- Na API Nest, o envio de e-mail fica atrás de uma interface. Até lá, a implementação usada só registra a prévia, sem enviar.

## Alternativas consideradas
- **Brevo agora, sem domínio** — funciona, mas exige conta e integração temporárias, e o remetente `@gmail.com` tende a cair em spam.
- **Render pago para liberar SMTP** — custo mensal sem necessidade no uso pessoal.

## Consequências
- Positivas: cadastro rápido; nenhuma integração provisória; custo zero mantido.
- Negativas / custos aceitos: reset de senha, convite por e-mail, boas-vindas e digest não chegam. O login com Google reduz a dependência do reset de senha.
- Revisitar se: o domínio for comprado ou o e-mail passar a ser necessário antes disso.

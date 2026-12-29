# ADR-0010 — Efeitos entre módulos por eventos de domínio com outbox

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
Confirmar uma compra atualiza estoque, gera gasto no financeiro e recalcula a lista — hoje tudo no mesmo serviço (`IntakeConfirmService`). Separar em módulos exige um jeito de disparar esses efeitos sem acoplar `inventory` a `finance` e `shopping`, e sem perder efeitos se algo falhar entre a escrita e a notificação.

## Decisão
- Escritas que geram efeitos em outros módulos publicam **eventos de domínio** (`IntakeConfirmed`, `StockOutConfirmed`).
- O evento é gravado em `outbox_events` **na mesma transação** da escrita.
- Um worker dentro da API lê eventos pendentes (disparo após commit + polling curto) e entrega aos consumidores.
- Consumidores são **idempotentes** (`processed_events` por consumidor); falhas são retentadas com contador de tentativas.
- Consistência eventual aceita: financeiro e lista podem refletir a compra alguns segundos depois.

## Alternativas consideradas
- **Chamadas síncronas entre serviços** — acoplamento direto; falha num efeito derruba a confirmação.
- **Event emitter em memória** — perde eventos se o processo cair entre o commit e o envio.
- **Fila externa (SQS) desde o início** — infraestrutura sem necessidade no volume atual; pode ser adicionada como destino do outbox depois.
- **Trigger no banco gravando o outbox** — esconde regra no banco; preferido manter o evento explícito no código.

## Consequências
- Positivas: `inventory` não conhece quem consome; nenhum efeito se perde; prática real de outbox.
- Negativas: consistência eventual; mais uma tabela e um worker para operar e observar.
- Revisitar se: o volume exigir processamento fora da API (publicar o outbox no SQS).

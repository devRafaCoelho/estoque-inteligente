# 029 — Design: Push nativo com FCM

## Estilo arquitetural
Novo canal de saída em `notifications` (hexagonal).

## Modelo de domínio
Não há.

## Contratos da API
- `POST /api/notifications/push/devices` — registra `{ token }`.
- `POST /api/notifications/push/devices/remove` — remove `{ token }`.
- `PushConfigResponse` ganha `fcmSupported`, opcional para aceitar uma API anterior.

## Banco
Tabela `push_devices` (id, user_id, token único, last_seen_at, created_at).

## Observabilidade
- Falhas de envio usam o log de push existente, sem o token.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Gateway FCM, canal e adapter nativo |
| integration | Rotas e exclusão de conta |

## Conceitos aplicados
- Ports and Adapters — `04-arquitetura.md` §4
- Aberto/fechado — `04-arquitetura.md` §2

## Decisões
1. **`FCM_SERVICE_ACCOUNT`** recebe o JSON da conta de serviço, puro ou em base64.
2. **O token OAuth do Google** é reaproveitado até perto de expirar.
3. **Aprovação** por delegação do usuário.

## Riscos
- Sem projeto Firebase, a entrega real não pode ser observada.

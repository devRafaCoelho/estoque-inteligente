# 028 — Design: App Android com Capacitor

## Estilo arquitetural
Adapters nativos em `platform/<recurso>/native.ts`, montados em `platform/native.ts`.

## Modelo de domínio
Não há.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Adapters com plugins falsos e CORS |
| manual | APK no emulador contra a API local |

## Conceitos aplicados
- Inversão de dependência — `04-arquitetura.md` §2
- Ports and Adapters — `04-arquitetura.md` §4

## Decisões
1. **Identificador** `br.com.estoqueinteligente.app`.
2. **APK de depuração**, suficiente para instalação direta.
3. **Cancelar o leitor de QR** volta à tela com a opção de ler de novo.
4. **Aprovação** por delegação do usuário.

## Riscos
- O login Google real exige um Client ID Android no Google Cloud.

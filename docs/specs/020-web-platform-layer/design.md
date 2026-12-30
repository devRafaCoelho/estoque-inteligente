# 020 — Design: Camada de plataforma do web

## Estilo arquitetural
Portas e adapters em escala pequena: uma interface por recurso e uma implementação web. É o mínimo que permite trocar a implementação no Capacitor ([ADR-0007](../../adr/0007-app-nativo-com-capacitor.md)). Um contêiner de injeção seria exagero para seis recursos.

## Modelo de domínio
Cada recurso vive em `platform/<recurso>/`, com a interface e a implementação web. `platform/index.ts` escolhe as implementações.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Implementações web com APIs do navegador simuladas |
| manual | Regra de lint |

## Conceitos aplicados
- Adapter — `04-arquitetura.md` §7 — interfaces de `platform/`.

## Decisões
1. **Leitura síncrona do armazenamento** sobre uma cópia em memória, carregada antes da primeira renderização. Assim o armazenamento assíncrono do Capacitor cabe na mesma interface.
2. **O seletor de arquivo** continua no componente na web; a interface permite que o nativo ofereça a própria captura.
3. **Aprovação** por delegação do usuário.

## Riscos
- As interfaces podem precisar de ajustes na Etapa 10.

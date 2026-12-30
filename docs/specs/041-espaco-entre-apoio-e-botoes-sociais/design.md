# 041 — Design: Espaço entre o apoio e os botões sociais

## Estilo arquitetural
**Escolha:** ajuste de apresentação no cabeçalho do layout de autenticação. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o pedido é de folga visual; não há regra de domínio nem contrato novo.
**Por que não aumentar a folga em todas as telas de `AuthSplitLayout`:** esqueci a senha e nova senha não têm botões sociais; o pedido cita só login e cadastro.
**Por que não colocar a margem nos botões sociais:** o mesmo bloco aparece em Minha conta para vincular acesso, e essa tela fica fora do pedido.

## Modelo de domínio
Não há entidade nova. Sessão, login e cadastro seguem as regras atuais.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falha de renderização do login ou do cadastro continua no `ErrorBoundary`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | a folga extra só nas telas de login e cadastro; o layout padrão permanece |
| browser | CA-01 a CA-05 no Chrome, em 390 px e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — a folga mínima de 40 px entra no roteiro do browser, e o layout padrão permanece coberto por teste.

## Decisões
1. **Folga alvo** — pelo menos 40 px entre a base do apoio e o topo dos botões sociais. Hoje são 16 px no toque e 24 px no desktop.
2. **Só login e cadastro** — `AuthSplitLayout` ganha um espaçamento opcional do cabeçalho. `LoginPage` e `RegisterPage` pedem a folga maior. Esqueci a senha e nova senha seguem o padrão atual.
3. **Cadastro nos passos seguintes** — a folga extra fica no cabeçalho da página, então o stepper também ganha o mesmo respiro abaixo do apoio. Os botões sociais continuam só no primeiro passo.
4. **Sem mudança nos botões** — tamanho, ícone no toque e divisor “ou” permanecem.

## Riscos
- Folga maior empurrar o formulário para baixo no celular — manter o título e o apoio no tamanho atual e conferir 390 px sem corte.
- Aumentar o layout padrão e alterar o reset de senha — o padrão de `AuthSplitLayout` não muda; só login e cadastro pedem a folga nova.

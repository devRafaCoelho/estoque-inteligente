# 040 — Design: Login em duas frases

## Estilo arquitetural
**Escolha:** ajuste de apresentação no copy do login e no alinhamento do cabeçalho. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o pedido é de texto e alinhamento; não há regra de domínio nem contrato novo.
**Por que não centralizar todas as telas de autenticação:** o pedido é só do login; o cadastro tem título mais longo e o stepper, e o alinhamento atual pode permanecer.
**Por que não animar cada frase em separado:** a entrada da spec 038 já cobre o bloco do cabeçalho.

## Modelo de domínio
Não há entidade nova. Sessão e login seguem as regras atuais.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falha de renderização do login continua no `ErrorBoundary`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | as duas frases do título; o apoio com quebra de linha |
| browser | CA-01 a CA-05 no Chrome, em 390 px e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — texto, quebra de linha e centro do título entram em teste e no roteiro do browser.

## Decisões
1. **Título** — duas linhas: “Tudo o que tem na sua casa.” e “Num só lugar.” O “cusa” do pedido foi lido como “sua”.
2. **Apoio** — “Entre para ver o que está acabando” numa linha e “e montar a lista de compras.” na seguinte.
3. **Alinhamento só no login** — `AuthSplitLayout` ganha um alinhamento central opcional, usado pela `LoginPage`. No desktop, o cabeçalho do formulário deixa de ficar à esquerda só nessa tela.
4. **Quebra explícita** — as frases não dependem da largura da tela para quebrar; o texto já vem partido.

## Riscos
- Título em duas linhas empurrar o formulário no celular — manter o `h5` atual e só acrescentar a segunda linha.
- Centralizar o desktop e desalinha o restante do formulário — só o cabeçalho do login fica centralizado; campos e botões seguem a largura atual.

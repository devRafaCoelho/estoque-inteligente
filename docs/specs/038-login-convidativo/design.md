# 038 — Design: Login convidativo

## Estilo arquitetural
**Escolha:** ajuste de apresentação em `AuthSplitLayout` e nos textos do login. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o pedido é de hierarquia visual e movimento na entrada; não há regra de domínio nem contrato novo.
**Por que não criar uma tela de boas-vindas:** o app é de uso pessoal e o login já concentra e-mail, Google e Apple. Uma etapa a mais atrasaria o acesso sem mudar o fluxo.
**Por que não adicionar Framer Motion:** o MUI e o CSS cobrem fade e subida; a spec 032 já respeita `prefers-reduced-motion` no shell.

## Modelo de domínio
Não há entidade nova. Sessão e login social seguem as regras atuais.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falha de renderização do login continua no `ErrorBoundary`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | textos do login; helper da animação com e sem redução de movimento |
| browser | CA-01 a CA-05 no Chrome, em 390 px e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — texto, alinhamento e redução de movimento entram em teste e no roteiro do browser.
- Adapter — `04-arquitetura.md` §7 — a preferência de movimento continua em `usePrefersReducedMotion`, já usada pelo shell.

## Decisões
1. **Textos do login** — título: “Tudo o que tem em casa, num só lugar.” Apoio: “Entre para ver o que está acabando e montar a lista de compras.”
2. **Logo centralizado no toque** — vale para login, cadastro, esqueci a senha e nova senha, porque compartilham `AuthSplitLayout`. No desktop, o logo do painel da marca também fica centralizado nessa coluna.
3. **Animação válida** — a referência usa fade e subida na boas-vindas, com atraso curto. No login, logo e título entram primeiro; o formulário entra em seguida. Sem órbita nem ilustração nova.
4. **Sem biblioteca nova** — `@keyframes` no layout de autenticação e `usePrefersReducedMotion`.
5. **Cadastro e reset** — só o logo centralizado e a mesma entrada suave do layout; os títulos atuais permanecem.

## Riscos
- Animação longa atrasar o preenchimento — limitar a duração total a 1 s e não bloquear o foco dos campos.
- Logo largo demais no centro — manter a altura atual e `maxWidth` para não estourar 390 px.

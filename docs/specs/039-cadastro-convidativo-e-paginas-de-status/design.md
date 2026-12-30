# 039 — Design: Cadastro convidativo e páginas de status

## Estilo arquitetural
**Escolha:** ajuste de apresentação no cadastro, no roteador e no limite de erro. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o pedido é de texto, rota inexistente e tela de falha; não há regra de domínio, contrato nem banco novos.
**Por que não deixar a rota curinga redirecionar ao início:** o redirecionamento esconde o erro e impede a página 404 pedida.
**Por que não colocar o 404 dentro do shell autenticado:** o endereço inexistente também acontece sem sessão; uma página cheia, no mesmo clima do login, serve aos dois casos.
**Por que não adicionar Framer Motion:** o cadastro já herda a entrada CSS de `AuthSplitLayout`; as páginas de status reutilizam o mesmo helper.

## Modelo de domínio
Não há entidade nova. Sessão, cadastro e login social seguem as regras atuais.

## Contratos da API
Nenhuma rota nova. O `404` da API continua em RFC 9457 e não muda.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova.
- `ErrorBoundary` continua chamando `reportError` e passa a renderizar a página de status em vez do bloco solto.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | textos do cadastro; destino do botão do 404 com e sem sessão; textos das páginas de status |
| browser | CA-01 a CA-08 e CA-10 no Chrome, em 390 px e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — título do cadastro, rota inexistente e redução de movimento entram em teste e no roteiro do browser.
- Observabilidade no front — `08-observabilidade.md` §12 — a falha de tela continua no `ErrorBoundary` e no Sentry, quando o DSN existir.
- Adapter — `04-arquitetura.md` §7 — a preferência de movimento continua em `usePrefersReducedMotion`.

## Decisões
1. **Textos do cadastro** — título: “Comece pelo que já tem em casa.” Apoio: “Crie sua conta para ver o que está acabando e montar a lista de compras.”
2. **Apple e Google no cadastro** — permanecem no primeiro passo. Quem chega pelo cadastro pode criar a conta pelo provedor; tirar os botões obrigaria a voltar ao login. O comportamento inerte da Apple sem Client ID não muda.
3. **Página 404** — a rota `*` deixa de redirecionar para `/dashboard` e renderiza a página “não encontrada”. Título: “Essa página não está no estoque.” Apoio: “O endereço não existe ou mudou de lugar.”
4. **Página de erro** — o fallback do `ErrorBoundary` vira uma página com o mesmo layout. Título: “Algo deu errado.” Apoio: “Não foi possível mostrar esta tela. Recarregue para continuar.” Ação principal: Recarregar. Ação secundária: ir ao início, que o guarda de sessão encaminha ao login se não houver sessão.
5. **Layout compartilhado** — as duas páginas de status usam um componente em `shared/ui`, porque o limite de erro vive em `shared/` e não pode importar `app/` nem features. O 404 fica em `app/`, junto do roteador.
6. **Visual** — logo centralizado, título em Comic Neue, apoio em Nunito, fundo do degradê já aplicado no `html`/`body`, respeito a `safe-area` e entrada curta igual à do login, desligada com redução de movimento.
7. **Lista compartilhada** — token inválido ou revogado continua na própria tela, com a mensagem atual.

## Riscos
- Rota curinga nova capturar um caminho válido — declarar `*` por último e conferir login, cadastro, lista compartilhada e rotas autenticadas.
- Página de erro depender de sessão — o fallback não lê `AuthContext`; Recarregar não exige roteador saudável, e o atalho ao início usa navegação de página inteira.

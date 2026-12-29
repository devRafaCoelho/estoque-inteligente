# 005 — Módulo de conta

**Status:** em execução
**Contexto (módulo):** conta
**Etapa:** [3](../../05-roadmap.md#etapa-3--módulos-em-camadas-conta-casa-catálogo)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0003](../../adr/0003-monorepo-com-contratos-compartilhados.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md), [ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md)

## Problema
Cadastro, login, login social, redefinição de senha, perfil e preferências ainda rodam na API legada, sem tipos nem contratos. É o primeiro grupo de rotas de negócio a migrar e define o padrão que os módulos seguintes vão repetir.

## Objetivo
O módulo `account` da API Nest atende essas rotas. Quem usa o app continua entrando com a mesma conta e a mesma sessão, sem perceber a troca.

## Requisitos funcionais
- **RF-01** — O sistema cadastra uma conta com nome, e-mail, senha e UF opcional e já devolve uma sessão.
- **RF-02** — O sistema autentica com e-mail e senha.
- **RF-03** — O sistema devolve os dados da conta autenticada.
- **RF-04** — O sistema autentica com Google e com Apple, criando a conta no primeiro acesso.
- **RF-05** — Uma conta autenticada pode vincular um login Google ou Apple.
- **RF-06** — O sistema gera um link de redefinição de senha e permite definir uma nova senha com ele.
- **RF-07** — O sistema permite editar o perfil: nome, contato, CPF, endereço, UF e avatar.
- **RF-08** — O sistema permite consultar e editar as preferências de alertas, horário silencioso e visualização da lista.
- **RF-09** — O sistema permite trocar a senha, ou criar uma numa conta que só tem login social.
- **RF-10** — Os e-mails de boas-vindas e de redefinição passam por uma interface de envio reutilizável por outros módulos. Enquanto não houver domínio próprio, a implementação só registra a prévia.
- **RF-11** — Outros módulos podem consultar dados básicos de contas por um serviço público.
- **RF-12** — Toda rota migrada tem contratos de entrada e saída em `packages/contracts`, aparece no OpenAPI e sai do legado.
- **RF-13** — Os testes do processo único e a documentação deixam de depender das rotas removidas e da reversão para o legado avulso.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado. Campos desconhecidos na entrada são descartados. As únicas diferenças são as registradas no design.
- **RN-02** — O e-mail é único e guardado em minúsculas. O cadastro aceita `firstName` ou o nome completo em `name`.
- **RN-03** — Senhas têm de 8 a 128 caracteres. Contas e sessões criadas pelo legado continuam válidas, e uma sessão emitida pelo Nest vale nas rotas legadas.
- **RN-04** — Conta excluída não entra. Uma conta sem senha recebe no login a orientação de usar o login social.
- **RN-05** — No login social, um vínculo existente leva à conta dele. Sem vínculo, o login é associado à conta de mesmo e-mail somente se o provedor confirmar que o e-mail é verificado. Sem conta correspondente, uma nova é criada.
- **RN-06** — Um login social pertence a uma única conta. Vincular de novo o mesmo login à mesma conta não altera nada.
- **RN-07** — O pedido de redefinição responde sempre igual, exista a conta ou não. O link vale 45 minutos, serve uma vez e invalida os anteriores.
- **RN-08** — Trocar uma senha existente exige a senha atual. Definir uma senha acrescenta `local` às formas de acesso.
- **RN-09** — CPF, CEP e telefone são guardados só com dígitos; texto vazio apaga o campo. Um CPF não se repete entre contas ativas.
- **RN-10** — Toda conta tem preferências. Na consulta, `pushEnabled` reflete a existência de inscrições de push.
- **RN-11** — Uma falha no envio de e-mail não desfaz nem impede a operação que o originou.

## Requisitos não funcionais
- **RNF-01** — Senhas são guardadas com bcrypt. Do token de redefinição, só o hash SHA-256 vai para o banco.
- **RNF-02** — Senha, hash, JWT, token do provedor, link de redefinição, CPF, telefone e e-mail não aparecem nos logs do Nest. Nenhuma resposta inclui o hash da senha.
- **RNF-03** — Em produção, a prévia de e-mail não grava arquivo e não registra destinatário nem conteúdo.
- **RNF-04** — O token do provedor só é aceito com assinatura, emissor, destinatário (`aud`) e validade conferidos.
- **RNF-05** — Custo mensal adicional = R$ 0. Nenhuma variável nova é obrigatória no Render.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** um e-mail livre **quando** me cadastro com `name: "Ana Souza"` **então** recebo `201` com token, `isNewUser: true` e a conta com nome e sobrenome separados. Preferências e forma de acesso `local` são criadas juntas.
- **CA-02** (RF-01, RN-01, RN-02) — **Dado** um e-mail já usado **quando** me cadastro com ele em maiúsculas **então** recebo `409` "E-mail já cadastrado". Com senha curta ou sem nome, recebo `422` "Dados inválidos" com `details` em lista.
- **CA-03** (RF-02, RN-03) — **Dado** uma conta criada pelo legado **quando** entro com a senha certa **então** recebo `200` e o token abre uma rota que continua no legado. Um token emitido pelo legado abre `GET /api/auth/me`.
- **CA-04** (RF-02, RN-01, RN-04) — **Dado** senha errada, e-mail inexistente ou conta excluída **quando** tento entrar **então** recebo `401` "Credenciais inválidas". Numa conta só com login social, recebo `401` com a orientação correspondente.
- **CA-05** (RF-03, RNF-02) — **Dado** uma sessão válida **quando** consulto minha conta **então** recebo os mesmos campos do legado, sem hash de senha. Sem token recebo `401`; com a conta excluída, `404`.
- **CA-06** (RF-04, RN-05) — **Dado** um login Google novo com e-mail livre **quando** entro **então** a conta é criada com `isNewUser: true`. No acesso seguinte entro na mesma conta com `isNewUser: false`.
- **CA-07** (RF-04, RN-05) — **Dado** uma conta local **quando** entro pelo Google com o mesmo e-mail verificado **então** o login é vinculado a ela. Com o e-mail não verificado, recebo `403` e nada é vinculado.
- **CA-08** (RF-04, RNF-04) — **Dado** um provedor sem configuração **quando** tento usá-lo **então** recebo `503`. Com token inválido, expirado ou de outro destinatário, recebo `401`.
- **CA-09** (RF-05, RN-06) — **Dado** uma sessão **quando** vinculo um login social livre **então** recebo `linked: true`; repetindo, `linked: false`; se ele for de outra conta, `409`.
- **CA-10** (RF-06, RN-07, RNF-01) — **Dado** um e-mail cadastrado e outro desconhecido **quando** peço redefinição **então** ambos recebem `200 { requested: true }`. Só o primeiro gera um link para `/resetar-senha`, e o banco guarda apenas o hash.
- **CA-11** (RF-06, RN-07, RN-08) — **Dado** um link válido **quando** defino nova senha **então** entro com ela. Reusar o link, usar um substituído ou um vencido resulta em `400`.
- **CA-12** (RF-07, RN-09) — **Dado** meu perfil **quando** envio CPF com pontuação e um campo vazio **então** o CPF fica só com dígitos e o campo vazio vira `null`. CPF de outra conta ativa resulta em `409`.
- **CA-13** (RF-08, RN-10) — **Dado** uma conta sem preferências gravadas e com uma inscrição de push **quando** consulto as preferências **então** recebo os padrões com `pushEnabled: true`. Ao alterar o horário silencioso, a resposta traz `HH:mm`.
- **CA-14** (RF-09, RN-08) — **Dado** uma conta com senha **quando** informo a senha atual errada **então** recebo `400`. Numa conta só social, defino a senha sem a atual e `local` passa a constar.
- **CA-15** (RF-10, RN-11, RNF-03) — **Dado** o ambiente de desenvolvimento **quando** me cadastro **então** a prévia do e-mail fica disponível localmente. Em produção, só o tipo da mensagem é registrado. Se o envio falhar, o cadastro e o pedido de redefinição respondem com sucesso.
- **CA-16** (RF-11) — **Dado** outro módulo **quando** pede dados de várias contas **então** recebe nome, e-mail e avatar numa única consulta, sem dados sensíveis.
- **CA-17** (RF-12, RN-01) — **Dado** cada rota migrada **quando** é chamada no processo único **então** o log indica `upstream: nest`, a resposta obedece ao contrato, a rota consta em `/api/docs-json` e não existe mais no legado.
- **CA-18** (RF-13) — **Dado** as rotas removidas **quando** rodo `pnpm verify` e `pnpm test:e2e` **então** tudo passa, e o teste de fluxo do legado mantém suas verificações.
- **CA-19** (RNF-02) — **Dado** os fluxos de cadastro, login e redefinição **quando** inspeciono os logs **então** nenhum dos dados proibidos aparece.
- **CA-20** (RN-01, RNF-05) — **Dado** o web legado sem alterações **quando** me cadastro, saio, entro, edito perfil e preferências e troco a senha **então** tudo funciona como antes.

## Fora de escopo
- Exclusão de conta (`DELETE /api/users/me`) — depende da casa e é migrada na [spec 006](../006-modulo-household/spec.md). Até lá continua no legado.
- Envio real de e-mail — [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md).
- Refresh token, revogação de sessões e limite de tentativas de login — mudariam o contrato ou o comportamento; ficam para uma spec própria.
- Configurar credenciais da Apple — a rota é migrada, mas continua respondendo `503` sem configuração.
- Inscrições de push — Etapa 6.

## Perguntas em aberto
- —

const created = (n: number) =>
  n === 1 ? '1 produto criado' : `${n} produtos criados`;

export const MANUAL_PRODUCT_STAGE_COPY = {
  title: 'Cadastro manual',
  hint: 'Adicione um ou mais produtos e salve tudo de uma vez. As quantidades passam por revisão antes de entrar no estoque.',
  addProduct: 'Adicionar produto',
  stageTitle: 'Na lista',
  stageEmptyTitle: 'Nenhum produto na lista',
  stageEmptyDescription:
    'Toque em “Adicionar produto” para incluir o primeiro item.',
  removeItem: 'Remover',
  editItem: 'Editar',
  deleteConfirmTitle: 'Remover da lista?',
  deleteConfirmDescription: (name: string) =>
    `Deseja remover “${name}” da lista antes de salvar?`,
  deleteConfirmLabel: 'Remover',
  deleteCancelLabel: 'Cancelar',
  saveAll: (n: number) =>
    n === 1 ? 'Salvar 1 produto' : `Salvar ${n} produtos`,
  saveAndReview: (n: number) =>
    n === 1
      ? 'Salvar 1 produto e revisar entrada'
      : `Salvar ${n} produtos e revisar entrada`,
  successAll: created,
  reviewNext: (n: number) =>
    `${created(n)}. Revise e confirme a entrada para somar ao estoque.`,
  partialSuccess: (ok: number, fail: number) =>
    `${ok} criado(s). ${fail} não puderam ser salvos — confira os nomes duplicados.`,
  draftError: (n: number) =>
    n === 1
      ? 'O produto foi criado sem saldo, porque não foi possível abrir a revisão da entrada. Registre a quantidade depois pela Entrada.'
      : 'Os produtos foram criados sem saldo, porque não foi possível abrir a revisão da entrada. Registre as quantidades depois pela Entrada.',
  error: 'Erro ao criar produtos',
  duplicateInStage: 'Este nome já está na lista',
};

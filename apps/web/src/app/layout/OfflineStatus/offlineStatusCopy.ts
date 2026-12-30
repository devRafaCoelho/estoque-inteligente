export const OFFLINE_STATUS_COPY = {
  offline:
    'Sem conexão. Produtos e lista mostram os últimos dados salvos, e baixas confirmadas serão enviadas depois.',
  retry: 'Tentar agora',
  pending: (count: number) =>
    count === 1
      ? '1 baixa aguardando envio'
      : `${count} baixas aguardando envio`,
  rejected: 'Baixa recusada',
  synced: (count: number) =>
    count === 1 ? 'Baixa sincronizada' : `${count} baixas sincronizadas`,
  review: 'Revisar',
  discard: 'Descartar',
  reviewError: 'Não foi possível abrir a revisão',
  discardTitle: 'Descartar esta baixa?',
  discardRejected: 'Os itens não serão descontados do estoque.',
  discardPending:
    'O app não tentará enviar de novo. Se o envio anterior chegou ao servidor, a baixa continua valendo.',
  keep: 'Manter',
};

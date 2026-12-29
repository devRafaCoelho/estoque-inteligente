import type { ParseIntent } from '../../../application/ports/text-parser.js';
import {
  PRODUCT_CATEGORIES as CATEGORIES,
  STOCK_UNITS as UNITS,
} from '../../../domain/quantity.js';

export const TEXT_SYSTEM_PROMPT =
  'Você é um extrator de itens de estoque. Responda somente JSON válido.';
export const RECEIPT_SYSTEM_PROMPT =
  'Você extrai itens de cupom/nota para estoque doméstico. Responda somente JSON válido.';

export function textPrompt(
  action: ParseIntent,
  text: string,
  productHints: readonly string[] = [],
) {
  const actionLabel =
    action === 'consume'
      ? 'consumo/baixa de estoque'
      : 'compra/entrada de estoque';
  const hints =
    productHints.length > 0
      ? `\nProdutos já cadastrados do usuário (prefira nomes próximos):\n- ${productHints.join('\n- ')}\n`
      : '';

  return `Você extrai itens de estoque doméstico a partir de texto em português do Brasil.
Tarefa: interpretar uma ${actionLabel}.

Unidades permitidas: ${UNITS.join(', ')}
Categorias permitidas: ${CATEGORIES.join(', ')}
Aliases comuns: lata→can, garrafa→bottle, pacote/pct→pack, caixa→box, litro→l, gramas→g, quilo→kg.

Responda APENAS com JSON válido, sem markdown, neste formato:
{"action":"${action}","items":[{"name":"Arroz","quantity":2,"unit":"kg","category":"grocery","unitPrice":null,"confidence":0.9}]}

Regras:
- action deve ser "${action}"
- quantity > 0
- name curto e canônico (sem "comprei", "dê baixa em") — um produto por item
- SEPARE cada produto em um objeto do array items, mesmo sem vírgulas, ponto-e-vírgula ou "e"
- Texto de ditado por voz costuma vir contínuo; trate números e "um"/"uma"/"dois" como início de novo item
- Nunca junte vários produtos no mesmo name
- "um"/"uma" sem unidade = quantity 1 e unit "un"
- se unidade não ficar clara, use "un"
- se categoria não ficar clara, use "other"
- confidence entre 0 e 1

Exemplo (voz sem vírgulas):
Entrada: "2 kg de arroz um leite 500 gramas de feijão"
Saída: {"action":"${action}","items":[{"name":"Arroz","quantity":2,"unit":"kg","category":"grocery","unitPrice":null,"confidence":0.92},{"name":"Leite","quantity":1,"unit":"un","category":"dairy","unitPrice":null,"confidence":0.9},{"name":"Feijão","quantity":500,"unit":"g","category":"grocery","unitPrice":null,"confidence":0.92}]}
${hints}
Texto do usuário:
"""${text}"""`;
}

export function receiptPrompt(productHints: readonly string[] = []) {
  const hints =
    productHints.length > 0
      ? `\nProdutos já cadastrados do usuário (prefira nomes próximos quando o cupom for ambíguo):\n- ${productHints.join('\n- ')}\n`
      : '';

  return `Você lê cupons fiscais / notas / listas de compra fotografados (português do Brasil) e extrai itens de estoque doméstico.

Unidades permitidas: ${UNITS.join(', ')}
Categorias permitidas: ${CATEGORIES.join(', ')}
Aliases: lata→can, garrafa→bottle, pacote/pct→pack, caixa→box, litro→l, gramas→g, quilo→kg.

Responda APENAS com JSON válido, sem markdown:
{"action":"add","storeName":"Nome do mercado ou null","items":[{"name":"Arroz","quantity":1,"unit":"kg","category":"grocery","unitPrice":12.9,"confidence":0.85}]}

Regras:
- action deve ser "add"
- Um produto por item; ignore totais, CNPJ, formas de pagamento e impostos
- name curto e legível (sem código de barras longo); se o cupom tiver descrição truncada, normalize
- quantity > 0; se só aparecer o valor unitário sem quantidade, use quantity 1 e unit "un"
- unitPrice: preço unitário em reais se legível, senão null
- se unidade não ficar clara, use "un"
- se categoria não ficar clara, use "other"
- confidence menor se a linha estiver borrada ou ambígua
- se a imagem for ilegível, não for um cupom/lista, ou não houver itens: {"action":"add","storeName":null,"items":[]}
${hints}`;
}

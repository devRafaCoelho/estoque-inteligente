# ADR-0009 — A imagem do cupom não é persistida

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
Depois que a foto do cupom é lida e os itens viram um rascunho, a imagem não tem mais utilidade. Hoje ela é gravada em `uploads/receipts/` e não é apagada após um parse bem-sucedido (`uploadReceipt.js`, `IntakeService.parseReceiptPhoto`); o caminho vai para `stock_intakes.media_url`, que o web não usa. O disco do Render free é apagado a cada deploy, e o plano anterior previa S3/R2 só para guardar essas imagens.

## Decisão
- A imagem é processada **em memória** e descartada ao fim da requisição. Ficam só os dados extraídos (itens, loja, metadados como tipo e tamanho).
- `media_url` deixa de ser preenchido (Etapa 0) e é removido (Etapa 4).
- Exceção permitida: no processamento assíncrono opcional (Etapa 9), a imagem pode ficar num bucket **transitório** com expiração automática de 1 dia, sendo apagada logo após o parse.

## Alternativas consideradas
- **Guardar em object storage (S3/R2)** — custo e trabalho para algo que ninguém consulta; mais dado pessoal guardado sem necessidade.

## Consequências
- Positivas: API sem estado em disco; menos dados pessoais; elimina a necessidade de storage permanente.
- Negativas: não é possível reprocessar a foto depois (o usuário tira outra foto se precisar).
- Revisitar se: surgir uma funcionalidade que precise da imagem (ex.: comprovante de garantia).

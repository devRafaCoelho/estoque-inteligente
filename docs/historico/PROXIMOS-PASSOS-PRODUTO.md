# Próximos passos — Produto

Visão de negócio, aquisição, receita e evolução de produto **além** do backlog técnico.

Detalhamento de entregas de engenharia (cards T-01…T-15): [`PROXIMOS-PASSOS-TECNICO.md`](./PROXIMOS-PASSOS-TECNICO.md).

Números em R$ / US$ são **ilustrativos** (ordem de grandeza, Brasil) — validar com cotações reais.

---

## 1. Visão

O app (PWA + API) já é utilizável. Para virar “negócio no ar” faltam sobretudo: **aquisição (LP)**, **confiança (legal/LGPD)**, **entregabilidade de e-mail**, **operação estável**, depois **monetização** e **lojas**.

---

## 2. Landing page (aquisição)

O app logado converte mal sozinho. Precisa de página pública com dor, valor, CTA e links legais.

**Recomendação de produto:** site/repo **separado** (SEO e marketing independentes).  
Fluxo: domínio apex (LP) → CTA → `app.` (produto).

Conteúdo mínimo: proposta de valor, 3–5 benefícios, print/demo, FAQ, CTA entrar/cadastrar, Privacidade e Termos. Preços quando houver plano pago.

Implementação: card **T-07** no doc técnico.

---

## 3. Modelo de receita (simulação)

| Plano | Preço / mês | Inclui (exemplo) |
|-------|-------------|------------------|
| **Free** | R$ 0 | Estoque + lista + entrada texto; limites baixos de IA/foto |
| **Plus** | R$ 12,90 | IA generosa, foto/QR, push, financeiro completo |
| **Família** | R$ 24,90 | Plus + membros da casa + shares |

Anual com desconto (~2 meses grátis) melhora caixa e retenção.

### Funil ilustrativo (mês 12)

| Métrica | Conservador | Base |
|---------|-------------|------|
| Contas acumuladas | 3.000 | 10.000 |
| MAU | 900 (30%) | 3.500 (35%) |
| Conversão paga | 4% MAU | 7% MAU |
| Assinantes | ~36 | ~245 |
| ARPU mix | ~R$ 15 | ~R$ 16 |
| **Receita / mês** | ~R$ 540 | ~R$ 3.900 |

Break-even de infra enxuta (~R$ 400–800/mês) é plausível no cenário base; salário de 1 dev exige mais escala ou B2B.

Implementação de cobrança: card **T-14** (técnico).

---

## 4. Custos para manter online (simulação)

### Early

| Rubrica | Faixa R$/mês |
|---------|--------------|
| API + Postgres | 80–300 (pago mínimo) |
| Front estático | 0–100 |
| Domínio / e-mail | 10–40 |
| SMTP transacional | 0–80 |
| IA | 50–400 |
| Monitoramento | 0–80 |
| **Total** | **~R$ 150–800** |

### Growth

| Rubrica | Faixa R$/mês |
|---------|--------------|
| API / workers | 400–2.000 |
| Postgres + backup | 200–1.200 |
| CDN / WAF | 50–400 |
| IA | 500–5.000+ |
| Push / e-mail | 50–300 |
| Lojas + tools | 50–200 |
| Gateway (% MRR) | ~3–5% |
| **Total** | **~R$ 1.500–10.000+** |

Buffer **20–30%** para picos de IA e incidentes.

---

## 5. Ideias de evolução de produto

### 5.1 Mercadinhos locais parceiros

Com **opt-in**, compartilhar com mercados próximos (CEP/bairro) resumo/lista agregada ou, com consentimento forte, lista para oferta/reserva.

Exige: finalidade clara, opt-in granular, base LGPD, contrato com parceiro, revogação, minimização, logs de acesso. Sem isso, não lançar.

### 5.2 Outras ideias

| Ideia | Valor | Complexidade |
|-------|-------|--------------|
| Mais UFs no NF-e | Menos atrito regional | Média |
| Offline parcial | Uso no mercado sem sinal | Alta |
| Dicas financeiras mais fortes | Retenção Plus | Média |
| Lista colaborativa em tempo real | Família | Média |
| B2B leve (síndico / kit casas) | Receita B2B | Alta |
| API parceiros / white-label leve | Escala | Alta |
| Ofertas / cashback com base na lista | Monetização | Alta + compliance |
| Widgets nativos iOS/Android | Hábito | Média (após RN) |

---

## 6. LGPD e confiança (visão produto)

Checklist mínimo antes de escala e parcerias:

1. Política de Privacidade e Termos públicos  
2. Aceite versionado no cadastro  
3. Preferências de comunicação (e-mail/push)  
4. Exportação / exclusão de conta  
5. Inventário de dados  
6. Parceiros: consentimento específico + contrato  
7. Canal do titular  
8. Logs de acesso a dados de parceria  

Implementação técnica do aceite/páginas: **T-05**.

---

## 7. App nas lojas (visão produto)

PWA continua válida. Lojas aumentam descoberta e confiança.

Investimentos aproximados: Apple Developer ~US$ 99/ano; Play ~US$ 25; design store; QA; port RN 2–4 meses.

Ordem de negócio sugerida: LP + legal + operação estável → monetizar (se fizer sentido) → app nativo → review nas lojas.

Detalhe de engenharia: card **T-15** (por último no backlog técnico).

---

## 8. Roadmap de fases (12–18 meses)

| Fase | Foco | Resultado |
|------|------|-----------|
| **A — Embalar** | LP, domínio, legal, e-mail sério, backups, Apple | Produto apresentável |
| **B — Monetizar** | Planos + gateway | Primeira receita |
| **C — Distribuir** | React Native + lojas | Canal stores |
| **D — Crescer** | Parcerias locais, mais UFs, offline | Diferenciação / B2B |

---

## 9. Respostas diretas

**LP no app atual?** Não — repo/site separado.  
**Código de barras / trocar nome?** Fora do roadmap (mantém Estoque Inteligente).  
**E-mail Gmail SMTP basta para testes entre amigos?** Sim, com limitação em Hotmail; para escala, provedor transacional (ver técnico T-02).

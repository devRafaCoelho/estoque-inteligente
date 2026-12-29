# Template do tasks.md

```markdown
# <NNN> — Tasks: <Título da feature>

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** <local | Neon branch dev | URL web | APK Android>
**Status geral:** em planejamento | em execução | concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-012, EI-013 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `<feat\|fix\|refactor\|test\|chore\|docs>/ei-<NNN>-<slug>` | EI-012, EI-013 | *(execução)* |

---

## <Grupo: contrato | domínio | persistência | API | web | infra | mobile>

- [ ] **EI-<NNN>. <Título curto orientado a resultado>**
  - **Atende:** CA-01 (RF-01)
  - **Camada:** contracts | api | web | infra | mobile
  - **Modo:** pair | agente
  - **Depende de:** — | EI-<NNN>
  - **Problema:** o que falta (1–2 frases).
  - **Onde:** `caminho/arquivo.ts` (novo | alterar, linhas se existir).
  - **Fix:** o que fazer (técnico, direto).
  - **Precedente:** padrão já existente no repo a seguir — ou `—`.
  - **Conceito:** — | <Conceito> — `<arquivo>` §<seção> (ver `docs/06-aprendizado.md`)
  - **Aceite:** condição objetiva de pronto.
  - **Validação:** unit | integration | contract | browser | device | manual
  - **Teste:** `caminho/arquivo.spec.ts` (criar | estender) + cenários:
    1. Dado … quando … então …
    2. …
  - **Done:** *(execução)*
  - **Resultado:** *(gate + validação: comando e pass/fail, ou o observado)*
  - **Achados:** *(— | …)*
  - **Aprendizado:** *(pair: 1–2 linhas do que foi praticado e o que ficou difícil)*

---

## Decisões tomadas
1. **<Tema>** — decisão e motivo.

## Fora de escopo
- <item> — motivo

## Follow-ups
- [>] **…** — origem (EI-<NNN>)
```

## Status

| Marca | Significado |
|-------|-------------|
| `[ ]` | A fazer |
| `[~]` | Em andamento |
| `[x]` | Implementado e validado (gate + validação do card) |
| `[!]` | Pronto ou parcial; validação falhou ou está bloqueada (motivo em Resultado) |
| `[>]` | Follow-up fora do lote, ou task adiada por decisão do usuário (motivo no card) |

## Checklist — fechar o planejamento

- [ ] Spec com status `aprovada`
- [ ] Todo CA coberto por pelo menos um card (tabela Cobertura)
- [ ] Todo card com Atende, Camada, Modo, Onde, Fix, Aceite, Validação e Teste
- [ ] Todo conceito do design com pelo menos uma task `pair`
- [ ] Dependências em ordem (nenhuma task depende de outra posterior)
- [ ] Toda task em exatamente um PR curto, e cada PR deixa a `main` funcionando
- [ ] Decisões e Fora de escopo preenchidos
- [ ] Nenhum `[x]` no planejamento

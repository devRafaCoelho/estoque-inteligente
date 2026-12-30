# 029 — Push nativo com FCM

**Status:** concluída
**Contexto (módulo):** notifications, web (platform)
**Etapa:** [10](../../05-roadmap.md#etapa-10--app-android-com-capacitor)
**ADRs relacionados:** [ADR-0007](../../adr/0007-app-nativo-com-capacitor.md), [ADR-0035](../../adr/0035-app-android-e-push-fcm.md)

## Problema
O Web Push não funciona dentro do app Android.

## Objetivo
Entregar os alertas ao app Android pelo FCM.

## Requisitos funcionais
- **RF-01** — Registrar e remover aparelhos e informar se o FCM está disponível.
- **RF-02** — Enviar alertas aos aparelhos pelo FCM.
- **RF-03** — Ativar e desativar o push no app e abrir as notificações ao tocar no aviso.
- **RF-04** — Documentar a geração do APK e a configuração do Google e do Firebase.

## Regras de negócio
- **RN-01** — O push fica ligado enquanto houver navegador ou aparelho inscrito.
- **RN-02** — Aparelhos recusados pelo FCM são removidos, e a exclusão da conta apaga todos.
- **RN-03** — Sair da conta desvincula o aparelho.

## Requisitos não funcionais
- **RNF-01** — Sem credencial válida, o FCM fica desligado e a API sobe normalmente.

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** um aparelho **quando** registrado e removido **então** o push liga e desliga
- **CA-02** (RF-02, RN-02) — **Dado** um alerta permitido **quando** entregue **então** chega ao FCM e aparelhos expirados são removidos
- **CA-03** (RNF-01) — **Dado** credencial ausente ou inválida **quando** a API sobe **então** o FCM fica indisponível
- **CA-04** (RF-03, RN-03) — **Dado** o app com Firebase **quando** a pessoa ativa o push ou sai da conta **então** o token é obtido ou descartado
- **CA-05** (RF-04) — **Dado** a documentação **quando** lida **então** explica o APK, o Google e o Firebase, e encerra a Etapa 10

## Fora de escopo
- Criação do projeto Firebase.

## Perguntas em aberto
- —

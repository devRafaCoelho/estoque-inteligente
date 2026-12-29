# ADR-0007 — App nativo com Capacitor e bundle local, sem React Native

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação (referência: projeto pet-sampas)

## Contexto
O plano anterior previa um app React Native. O web já é um app React mobile-first com câmera, QR e voz. No pet-sampas, o Capacitor foi usado apontando para o site remoto (`server.url`) porque o TanStack Start exige servidor para as server functions; isso aproxima o app da regra 4.2 da Apple ("só um site empacotado").

## Decisão
- App nativo com **Capacitor** reaproveitando `apps/web`.
- **Bundle local** (`webDir: dist`): o app carrega os arquivos do aparelho e só chama a API pela rede — possível porque a API é separada.
- Recursos nativos atrás da camada `platform/` do web (storage, câmera/QR, voz, push, login social), com implementação web e nativa.
- Android primeiro (APK instalado direto); iOS opcional.

## Alternativas consideradas
- **React Native** — reescrever todo o front (MUI não existe em RN); duas bases de UI.
- **Capacitor com `server.url` remoto** — desnecessário aqui; app não abre sem internet e fica mais exposto à regra 4.2.
- **Só PWA** — sem push confiável no iOS, sem login Google nativo, sem leitor de QR nativo.

## Consequências
- Positivas: uma base de código para web, Android e iOS; funciona offline no nível do shell.
- Negativas: cada mudança de UI exige novo build do app (aceitável sem loja); Web Push, Web Speech e login Google não funcionam na WebView, exigindo plugins.
- Revisitar se: o app precisar de desempenho nativo intenso (animações, listas enormes).

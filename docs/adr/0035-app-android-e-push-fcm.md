# ADR-0035 — App Android com Capacitor 8, plugins oficiais e push FCM em tabela própria

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [028](../specs/028-capacitor-android/spec.md)

## Contexto
O [ADR-0007](./0007-app-nativo-com-capacitor.md) escolheu Capacitor com bundle local. A camada `platform/` existe desde a Etapa 7. Falta definir versão, plugins, CORS e como o push nativo convive com o Web Push. Ainda não há projeto Firebase.

## Decisão
1. **Capacitor 8.** É a linha madura, mantida em paralelo à 9, e usa o SDK 36 e o Gradle já instalados. O projeto `apps/web/android/` é versionado.
2. **Build separado.** O modo `android` do Vite gera `dist-android/index.html` e os demais arquivos sem service worker, apontando por padrão para a API de produção. O código nativo fica num módulo carregado só nesse build.
3. **CORS.** A API sempre aceita `https://localhost` e `capacitor://localhost`, além de `CORS_ORIGIN`. A autenticação usa token no cabeçalho, sem cookies.
4. **Sessão** em `@capacitor/preferences`, com cópia em memória carregada antes da primeira tela. O backup automático do Android fica desligado para o token não sair do aparelho.
5. **Câmera e QR.** `@capacitor/camera` e o leitor em tela cheia `@capacitor/barcode-scanner`. Um plugin local apaga os arquivos temporários da foto logo após a leitura e a cada abertura do app ([ADR-0009](./0009-imagem-do-cupom-nao-e-persistida.md)).
6. **Voz** com `@capacitor-community/speech-recognition`, uma frase por toque.
7. **Login Google** com `@capgo/capacitor-social-login`, usando o mesmo Client ID web como audiência do token. O login da Apple fica oculto no Android.
8. **Push FCM.** Tabela `push_devices` e rotas próprias. `FcmChannel` é mais um canal de `notifications` e fala com a API HTTP v1 do FCM usando `jose`, sem `firebase-admin`. Sem credencial, o canal fica desligado; sem `google-services.json`, o app informa que o push está indisponível.

## Alternativas consideradas
- **Capacitor 9** — lançado há um mês e exige SDK 37 e Gradle 9.
- **Editar `CORS_ORIGIN` no Render** — passo manual fácil de esquecer.
- **Leitor ML Kit atrás da WebView** — exigiria deixar transparentes todas as camadas do layout.
- **Reaproveitar `push_subscriptions`** — obrigaria a afrouxar colunas obrigatórias do Web Push.
- **`firebase-admin`** — dependência grande para uma única chamada HTTP.

## Consequências
- Positivas: as features quase não mudam; o bundle web não carrega plugins; o app funciona sem Firebase.
- Negativas / custos aceitos: o Android grava a foto por instantes num arquivo temporário; o login Google e o push dependem de configuração externa.
- O que faria revisitar a decisão: o fim do suporte ao Capacitor 8, a chegada do iOS ou a publicação em loja.

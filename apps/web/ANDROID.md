# App Android

O app usa o mesmo código do web, empacotado com Capacitor 8. As telas ficam dentro do APK e só a API é acessada pela rede. Requer Android 8 ou superior.

## Gerar e instalar o APK

Pré-requisitos: JDK 21 (`JAVA_HOME`), Android SDK 36 (`ANDROID_HOME`) e `adb` no `PATH`.

```bash
pnpm --filter @estoque/web build:android
# ou, com o aparelho conectado:
pnpm --filter @estoque/web build:android --install
```

O arquivo sai em `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`. Para instalar sem cabo, copie o APK para o celular e autorize a instalação de fontes desconhecidas.

O build aponta para a API de produção e lê `VITE_GOOGLE_CLIENT_ID` de `apps/web/.env`. Cada mudança nas telas exige um novo APK.

### Testar contra a API local

```bash
adb reverse tcp:3001 tcp:3001
ANDROID_API_URL=http://localhost:3001 pnpm --filter @estoque/web build:android --install
```

## Login com Google

1. Descubra o SHA-1 da chave que assina o APK:

   ```bash
   cd apps/web/android && ./gradlew signingReport
   ```

2. No mesmo projeto do Google Cloud do Client ID web, crie um Client ID OAuth do tipo **Android** com o pacote `br.com.estoqueinteligente.app` e esse SHA-1.
3. Mantenha `VITE_GOOGLE_CLIENT_ID` com o Client ID **web**. O ID Android não entra em nenhuma variável.

Sem essa configuração, o login por e-mail e senha continua funcionando.

## Notificações push (Firebase)

O Firebase Cloud Messaging é gratuito. Sem ele, o app funciona e informa que o push está indisponível.

1. Crie um projeto no [console do Firebase](https://console.firebase.google.com) no plano Spark.
2. Adicione um app Android com o pacote `br.com.estoqueinteligente.app`.
3. Salve o `google-services.json` em `apps/web/android/app/`. O arquivo fica fora do git.
4. Em Configurações do projeto → Contas de serviço, gere uma chave privada.
5. Defina `FCM_SERVICE_ACCOUNT` no Render com o conteúdo do JSON, de preferência em base64:

   ```bash
   base64 -w0 chave.json
   ```

6. Gere e instale um novo APK e ative o push em Minha conta.

## Onde fica cada coisa

| Recurso                      | Implementação                                              |
| ---------------------------- | ---------------------------------------------------------- |
| Configuração                 | `capacitor.config.ts` e modo `android` em `vite.config.ts` |
| Montagem                     | `src/platform/native.ts`                                   |
| Sessão                       | `@capacitor/preferences`                                   |
| Foto e QR                    | `@capacitor/camera` e `@capacitor/barcode-scanner`         |
| Voz                          | `@capacitor-community/speech-recognition`                  |
| Google                       | `@capgo/capacitor-social-login`                            |
| Push                         | `@capacitor/push-notifications`                            |
| Limpeza de fotos temporárias | `DeviceSupportPlugin.java`                                 |

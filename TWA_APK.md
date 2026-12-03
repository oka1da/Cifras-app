# Como gerar o APK (Opção B — TWA com Bubblewrap)

O **CifraMaster** já está configurado como PWA completo (`manifest.json`, `sw.js`, ícones `192x192` e `512x512` `any` + `maskable`, e rota `/.well-known/assetlinks.json` no `app.py`).

## 1. Pré-requisitos na máquina de build
- **Node.js LTS** (`winget install OpenJS.NodeJS.LTS`)
- **Java JDK 17** (`winget install EclipseAdoptium.Temurin.17.JDK`)
- **Bubblewrap CLI**: `npm install -g @bubblewrap/cli` *(na primeira execução ele baixa automaticamente o Android SDK/Command-line Tools se você ainda não tiver)*.

## 2. Publicar o webapp atualizado em HTTPS
Suba as alterações para o seu repositório e faça deploy no Render (ou outro host HTTPS), confirmando que estes endereços respondem `200 OK`:
- `https://SEU-DOMINIO/manifest.json`
- `https://SEU-DOMINIO/sw.js`
- `https://SEU-DOMINIO/launchericon-512x512.png`
- `https://SEU-DOMINIO/icon-maskable-512x512.png`
- `https://SEU-DOMINIO/.well-known/assetlinks.json`

## 3. Inicializar e gerar o APK
Em uma pasta separada para o wrapper Android (ex.: `twa-android/`):

```powershell
mkdir twa-android
cd twa-android
bubblewrap init --manifest https://SEU-DOMINIO/manifest.json
```

Durante o `init`:
- **Package ID**: ex. `com.ciframaster.twa` (mesmo valor de `package_name` em `.well-known/assetlinks.json`).
- **Signing key**: crie uma keystore nova e anote a senha e o alias.

Depois gere o APK:

```powershell
bubblewrap build
```

O arquivo `app-release-signed.apk` será gerado na pasta.

## 4. Remover a barra do navegador (tela cheia nativa)
Descubra o SHA-256 da sua keystore:

```powershell
keytool -list -v -keystore .\android.keystore -alias android
```

Copie o hash **SHA256** (formato `AA:BB:CC:...`) para o arquivo `.well-known/assetlinks.json` no seu projeto e faça novo deploy. Assim o Android valida o domínio e abre o APK sem barra de URL do navegador.

# Mapa de Arquitetura — CifraMaster

> **Guia rápido para desenvolvedores e IAs**: consulte este arquivo antes de editar qualquer recurso para ir direto ao arquivo certo sem precisar ler o projeto inteiro.

## Visão geral

O app é 100% estático (sem etapa de build), compatível com GitHub Pages, servidor local e Capacitor/APK.
Os arquivos são carregados na ordem exata de dependência em `index.html` (`<link rel="stylesheet">` para CSS e `<script defer>` para JS compartilhando o escopo global).

---

## 1. Estrutura de HTML (`index.html`)

Contém apenas a marcação HTML semântica (~1.316 linhas):
- `#home-view` — Tela inicial (header, busca, tabs de estilos, Últimas tocadas, Playlists, dock inferior `#home-dock`)
- `#tuner-view` — Card do Afinador (grade de afinação, ponteiro, headstock SVG `#tuner-headstock-svg`, botões das cordas)
- `#reader-view` — Leitor de cifra (`#floating-top-dock`, pílula de zoom `#reader-zoom-pills`, `#cifra-content`, pop-ups `#capo-pop` / `#key-pop` / `#scroll-pop`, dock inferior `#reader-controls`)
- `#song-modal` — Modal de criação/edição de cifra e ajustador visual
- `#playlist-modal` / `#playlist-view-modal` / `#move-to-playlist-modal` — Modais de playlists
- `#account-modal` — Modal de conta Google e backup no Drive
- `#stage-mode-modal` — Modal de configuração do Modo Palco
- `#settings-modal` — Drawer lateral de Configurações (`#cfg-view-main`, `#cfg-view-home`, `#cfg-view-appearance`, `#cfg-view-autoscroll`, `#cfg-view-mic`, `#cfg-view-sync`)
- `#online-modal` / `#online-preview-modal` — Busca online de cifras e prévia com edição direta
- `#side-drawer` — Menu lateral principal
- `#toast` — Notificações flutuantes

---

## 2. Estilos (`css/`) — ordem de cascata

| Arquivo | O que estiliza |
| :--- | :--- |
| `css/base.css` | Variáveis `:root` (Dark e Light mode), reset, tipografia global, botões base |
| `css/home.css` | Layout da tela inicial, busca full-screen da home, dock inferior da home |
| `css/settings.css` | Modal **Conta** (`#account-modal`), **Configurações** (`#settings-modal`, toggles, sliders, prévia da cifra, medidor de microfone), pílula de zoom do leitor (`#reader-zoom-pills`) |
| `css/tuner.css` | Card do **Afinador**, medidor de afinação, rastro do gráfico, headstock SVG e botões de cordas |
| `css/home-sections.css` | **Últimas tocadas**, **Playlists**, modal **Modo Palco**, acordeão de playlists e **Menu lateral** (`#side-drawer`) |
| `css/reader.css` | **Leitor de cifra**, `#cifra-content`, edição direta inline, controles inferiores e pop-ups de Tom/Capo/Rolagem |
| `css/modals.css` | Modais gerais, ajustador visual de acordes, busca online, **Toast** profissional e animações globais |

---

## 3. Lógica JavaScript (`js/`) — ordem de carregamento (`defer`)

| Ordem | Arquivo | Responsabilidade e funções-chave |
| :---: | :--- | :--- |
| 1 | `js/state.js` | Constantes, chaves `localStorage`, músicas de exemplo (`EXAMPLE_SONGS`), preferências (`loadHomePrefs`, `loadSyncPrefs`, `loadMicPrefs`, `getMicAudioConstraints`, `getTunerRmsThreshold`, `getTunerA4Ratio`), objeto global `state`, helpers (`$`, `escapeHtml`, `showToast`), e gerenciador de gesto Voltar (`pushNav`, `popNav`). |
| 2 | `js/chords.js` | Motor de acordes e transposição (`normalizeLineChars`, `isChordLine`, `transposeChord`, `transposeSongContent`, cálculo de capotraste). |
| 3 | `js/storage-drive.js` | Persistência local (`loadData`, `saveData`), sincronização **Google Drive** (`connectGoogleDrive`, `pushToGoogleDriveNow`, `syncFromGoogleDrive`, `scheduleGoogleDriveSave`, `recordGoogleDriveSync`, `formatLastSyncDateTime`), modal **Conta** (`syncAccountModalUI`, `openAccountModal`), tema (`initTheme`, `toggleTheme`), preferências de fonte (`CIFRA_FONTS`, `applyFontFamily`, `loadFontPrefs`, `saveFontPrefs`) e histórico de uso recente. |
| 4 | `js/home.js` | Abertura/fechamento do menu lateral (`openSideDrawer`, `closeSideDrawer`) e renderização da **Tela inicial** (`renderHome` — Últimas tocadas, Playlists, Estilos, tabs). |
| 5 | `js/reader.js` | **Leitor de cifra** (`openSong`, `renderReader`, `closeReader`), colapso de barras, **Rolagem automática**, **Rolagem inteligente por microfone** (`toggleMicAutoScroll`, `analyzeMicFrame`), **Modo Palco** (`syncStageModeUI`, `openStageModeModal`), motor de fonte/cores/zoom (`applyFontSize`, `applyFontWeight`, `syncReaderZoomButtonsUI`, `wrapPairedLines`, `getScreenChordCols`) e gestos de pinça. |
| 6 | `js/chord-modal-and-direct-edit.js` | Diagramas SVG de acordes (`lookupChordVoicings`, `renderChordSvg`, `openChordModal`), pop-ups de **Tom / Capo / Rolagem** (`syncCtrlPops`, `openCtrlPop`, `closeCtrlPops`), e **Edição direta inline** de letra e acordes (`setDirectEditMode`, `openInlineLineEditor`, `openInlineChordPicker`, `performDirectUndo`, `performDirectRedo`). |
| 7 | `js/editor-playlists.js` | Modal de edição completa da cifra (`openSongModal`), **Ajuste fino visual de acordes** (`renderVisualAdjuster`), importação **PDF/TXT** (`handleFileImport`, `extractPdfTextExact`), e modais de **Playlists** (`openPlaylistViewModal`, `openPlaylistModal`, `openMoveToPlaylistModal`). |
| 8 | `js/online-search.js` | **Busca online de cifras**, sugestões, preview online com edição direta (`renderOnlinePreviewContent`, `loadOnlineCifraByUrl`, `performOnlineSearch`), e registro PWA (`setupPWA`). |
| 9 | `js/tuner.js` | **Afinador** completo (`TUNER_PRESETS`, `tunerState`, `detectPitchYIN`, `renderTunerControls`, `updateTunerPinUI`, `drawTunerTrail`, `tunerTick`, `startTunerMic`, `openTunerView`, `initTunerListeners`). |
| 10 | `js/settings.js` | **Configurações** (`setSettingsSection`, `syncSettingsModalUI`, `openSettingsModal`, `closeSettingsModal`, `startCfgMicTest`/`stopCfgMicTest`, `initSettingsListeners` — cobre Tela inicial, Aparência, Rolagem, Microfone e Contas/Sync). |
| 11 | `js/home-search.js` | **Busca unificada da Home** (`enterRepertoireSearchMode`, `exitRepertoireSearchMode`, `renderRepertoireSearchPopup`, `performHomeOnlineSearch`, `loadHomeStyleSongs`, `loadHomeTopSongs`, `onHomeSearchTyped`, `initHomeSearchListeners`). |
| 12 | `js/app.js` | Bloco `DOMContentLoaded`: inicialização do app e ligação dos eventos do leitor, editor de cifras, playlists e Modo Palco. |

---

## 4. Guia rápido: "Onde mexer para editar X?"

- **Cores / tema escuro e claro**: `css/base.css`
- **Tela inicial (Últimas tocadas, Playlists, Estilos)**: `css/home.css`, `css/home-sections.css`, `js/home.js`
- **Busca da Tela inicial (estilos populares, top músicas, sugestões)**: `css/home.css`, `js/home-search.js`
- **Configurações (Tela inicial, Aparência, Rolagem, Microfone, Sync)**: `index.html` (`#settings-modal`), `css/settings.css`, `js/state.js` (prefs), `js/settings.js`
- **Conta Google e Backup no Drive**: `index.html` (`#account-modal`), `css/settings.css`, `js/storage-drive.js`
- **Afinador e desenho do violão**: `index.html` (`#tuner-view`), `css/tuner.css`, `js/tuner.js`
- **Leitor, zoom `A−/A+`, rolagem e Modo Palco**: `index.html` (`#reader-view`, `#stage-mode-modal`), `css/reader.css`, `js/reader.js`
- **Edição direta de letra/acordes e diagramas**: `js/chord-modal-and-direct-edit.js`
- **Modal de editar cifra / Playlists / PDF**: `js/editor-playlists.js`
- **Busca online de cifras**: `js/online-search.js`
- **Animações e Toasts**: `css/modals.css`, `js/state.js` (`showToast`)

---

## 5. Chaves `localStorage` principais

- `ciframaster_v15_pwa_data` — repertório (`songs` e `playlists`)
- `ciframaster_theme` — tema (`dark` / `light`)
- `ciframaster_font_prefs` — fonte, tamanho, peso e cores da cifra
- `ciframaster_home_prefs` — preferências da categoria **Tela inicial**
- `ciframaster_sync_prefs` — preferências da categoria **Contas e sincronização**
- `ciframaster_mic_prefs` — preferências da categoria **Microfone**
- `ciframaster_auto_scroll_on_open` / `ciframaster_auto_scroll_delay` — preferências de **Rolagem automática**
- `ciframaster_stage_*` — configurações do **Modo Palco** (incluindo `ciframaster_stage_show_zoom`)
- `ciframaster_gdrive_*` — sessão, `fileId` e data da última sincronização (`ciframaster_gdrive_last_sync`)

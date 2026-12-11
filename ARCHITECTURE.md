# Mapa de Arquitetura — CifraMaster

> **Guia rápido para desenvolvedores e IAs**: consulte este arquivo antes de editar qualquer recurso para ir direto ao arquivo certo sem precisar ler o projeto inteiro.

## Visão geral

O front-end é 100% estático (sem etapa de build), compatível com GitHub Pages, servidor local e Capacitor/APK.
Os arquivos são carregados na ordem exata de dependência em `index.html` (`<link rel="stylesheet">` para CSS e `<script defer>` para JS compartilhando o escopo global).

Há também um **backend opcional em Python** (`app.py`, FastAPI) que serve os arquivos estáticos e faz a busca online de cifras (scraping). Ele roda no Render (`render.yaml.txt`).

### Estrutura de pastas

```
/
├── index.html            Marcação HTML de todas as telas e modais
├── css/                  Somente arquivos .css (nenhum .js aqui)
├── js/                   Toda a lógica JavaScript (12 arquivos)
├── app.py                Backend FastAPI (estáticos + API de busca online)
├── sw.js                 Service Worker (cache offline do PWA)
├── manifest.json         Manifesto do PWA
├── repertorio.json       Repertório de exemplo servido em /repertorio.json
├── requirements.txt      Dependências do backend
├── render.yaml.txt       Configuração de deploy no Render
├── *.png                 Ícones (launcher, maskable, apple-touch, favicon)
├── ARCHITECTURE.md       Este arquivo
├── CHANGELOG.md          Histórico de mudanças
├── TWA_APK.md            Guia para gerar o APK (Trusted Web Activity)
└── README.md
```

> **Regra:** a pasta `css/` contém **apenas** `.css` e a pasta `js/` contém **apenas** `.js`. Nunca criar cópias de scripts em `css/` — elas não são carregadas por ninguém e só confundem a edição.

---

## 1. Estrutura de HTML (`index.html`)

Contém apenas a marcação HTML semântica (~2.600 linhas):
- `#home-view` — Tela inicial (header com logo em onda sonora, alternador de tema e botão de Conta; busca full-screen acionada pelo dock; tabs de estilos; Meus Setlists em grade 2 colunas; Últimas tocadas em lista vertical unificada; dock inferior full-width com Menu, Buscar, Afinador e Metrônomo)
- `#tuner-view` — Card do Afinador (grade de afinação, ponteiro, headstock SVG `#tuner-headstock-svg`, botões das cordas)
- `#metronome-view` — Tela do **Metrônomo** (BPM, compasso, subdivisão, tap tempo, indicador visual de batidas)
- `#reader-view` — Leitor de cifra (`#floating-top-dock`, pílula de zoom `#reader-zoom-pills`, `#cifra-content`, pop-ups `#capo-pop` / `#key-pop` / `#scroll-pop`, dock inferior `#reader-controls`, mini-pílulas do metrônomo `#reader-metro-open-pill` / `#reader-metro-mini-pill`)
- `#song-modal` — Modal de criação/edição de cifra e ajustador visual
- `#playlist-modal` / `#playlist-view-modal` / `#move-to-playlist-modal` — Modais de playlists
- `#account-modal` — Modal de conta Google e backup no Drive
- `#stage-mode-modal` — Modal de configuração do Modo Palco
- `#settings-modal` — Drawer lateral de Configurações, com as seções `#cfg-view-main`, `#cfg-view-home`, `#cfg-view-theme`, `#cfg-view-appearance`, `#cfg-view-player`, `#cfg-view-autoscroll`, `#cfg-view-mic` e `#cfg-view-sync`
- `#online-modal` / `#online-preview-modal` — Busca online de cifras e prévia com edição direta
- `#side-drawer` — Menu lateral principal
- `#toast` — Notificações flutuantes

---

## 2. Estilos (`css/`) — ordem de cascata

| Arquivo | O que estiliza |
| :--- | :--- |
| `css/base.css` | Variáveis `:root` (tema claro e variantes do tema escuro: grafite, amoled, ardósia, carvão, alto contraste), reset, tipografia global, botões base |
| `css/home.css` | Layout da tela inicial, busca full-screen da home, dock inferior da home |
| `css/settings.css` | Modal **Conta** (`#account-modal`), **Configurações** (`#settings-modal`, toggles, sliders, prévia da cifra, medidor de microfone), pílula de zoom do leitor (`#reader-zoom-pills`) |
| `css/tuner.css` | Card do **Afinador** (medidor, rastro do gráfico, headstock SVG, botões de cordas) e tela do **Metrônomo** (`#metronome-view`) |
| `css/home-sections.css` | **Últimas tocadas**, **Playlists**, modal **Modo Palco**, acordeão de playlists e **Menu lateral** (`#side-drawer`) |
| `css/reader.css` | **Leitor de cifra**, `#cifra-content`, edição direta inline, controles inferiores, pop-ups de Tom/Capo/Rolagem e **pílulas do metrônomo no leitor** (`.reader-metro-pill`) |
| `css/modals.css` | Modais gerais, ajustador visual de acordes, busca online, **Toast** profissional e animações globais |

---

## 3. Lógica JavaScript (`js/`) — ordem de carregamento (`defer`)

| Ordem | Arquivo | Responsabilidade e funções-chave |
| :---: | :--- | :--- |
| 1 | `js/state.js` | Constantes, chaves de armazenamento, músicas de exemplo (`EXAMPLE_SONGS`), preferências (`loadHomePrefs`, `loadSyncPrefs`, `loadMicPrefs`, `PLAYER_PREFS_KEY` / preferências do player, `getMicAudioConstraints`, `getTunerRmsThreshold`, `getTunerA4Ratio`), objeto global `state`, helpers (`$`, `escapeHtml`, `showToast`), e gerenciador de gesto Voltar (`pushNav`, `popNav`). |
| 2 | `js/chords.js` | Motor de acordes e transposição (`normalizeLineChars`, `isChordLine`, `transposeChord`, `transposeSongContent`, cálculo de capotraste). |
| 3 | `js/storage-drive.js` | Persistência (`CifraMasterIDB` — **IndexedDB** como armazenamento principal, com migração automática do `localStorage`; `loadData`, `saveData`), sincronização **Google Drive** (`connectGoogleDrive`, `pushToGoogleDriveNow`, `syncFromGoogleDrive`, `scheduleGoogleDriveSave`, `recordGoogleDriveSync`, `formatLastSyncDateTime`), modal **Conta** (`syncAccountModalUI`, `openAccountModal`), **tema** (`initTheme`, `toggleTheme`, variantes do tema escuro e cor de destaque), preferências de fonte (`CIFRA_FONTS`, `applyFontFamily`, `loadFontPrefs`, `saveFontPrefs`) e histórico de uso recente. |
| 4 | `js/home.js` | Abertura/fechamento do menu lateral (`openSideDrawer`, `closeSideDrawer`), renderização da **Tela inicial** (`renderHome` — Últimas tocadas, Playlists, Estilos, tabs) e controlador do **menu ⋮ dos cards de setlist** (`window.__plMoreMenuCtl` com `open`/`close`, dentro de `bindHomeEvents`). |
| 5 | `js/reader.js` | **Leitor de cifra** (`openSongReader`, `renderReader`, `closeReader`), colapso de barras, **Rolagem automática por linha do tempo em relógio real** (`buildScrollTimeline`, `rebuildScrollTimelinePreservingProgress`, `beginScrollLoop`, `setScrollFollowMode`, `setScrollTempoMult`, `getSongBpmMeta`, `ensureSongHasBpm`, overlay `?debug=scroll`), **Rolagem inteligente por microfone** (`toggleMicAutoScroll`, `analyzeMicFrame`), **Modo Palco** (`syncStageModeUI`, `openStageModeModal`), motor de fonte/cores/zoom (`applyFontSize`, `applyFontWeight`, `syncReaderZoomButtonsUI`, `wrapPairedLines`, `getScreenChordCols`) e gestos de pinça. |
| 6 | `js/chord-modal-and-direct-edit.js` | Diagramas SVG de acordes (`lookupChordVoicings`, `renderChordSvg`, `openChordModal`), pop-ups de **Tom / Capo / Rolagem** (`syncCtrlPops`, `openCtrlPop`, `closeCtrlPops`), e **Edição direta inline** de letra e acordes (`setDirectEditMode`, `openInlineLineEditor`, `openInlineChordPicker`, `performDirectUndo`, `performDirectRedo`). |
| 7 | `js/editor-playlists.js` | Modal de edição completa da cifra (`openSongModal`), **Ajuste fino visual de acordes** (`renderVisualAdjuster`), importação **PDF/TXT** (`handleFileImport`, `extractPdfTextExact`), e modais de **Playlists** (`openPlaylistViewModal`, `openPlaylistModal`, `openMoveToPlaylistModal`, `openBulkAddToPlaylistModal`). |
| 8 | `js/online-search.js` | **Busca online de cifras**, sugestões, preview online com edição direta (`renderOnlinePreviewContent`, `loadOnlineCifraByUrl`, `performOnlineSearch`), e registro PWA (`setupPWA`). |
| 9 | `js/tuner.js` | **Afinador** (`TUNER_PRESETS`, `tunerState`, `detectPitchYIN`, `renderTunerControls`, `updateTunerPinUI`, `drawTunerTrail`, `tunerTick`, `startTunerMic`, `openTunerView`, `initTunerListeners`) **e Metrônomo** (mesmo arquivo, a partir de `metronomeState`: `loadMetronomePrefs` / `saveMetronomePrefs`, `saveMetronomeConfigToCurrentSong`, `syncMetronomeWithCurrentSong`, `syncMetronomeUI`, `setMetronomeBpm`, `scheduleMetronomeSound`, `metronomeScheduler`, `startMetronome` / `stopMetronome`, `syncMetronomeReaderBars`, `openMetronomeView`, `initMetronomeListeners`). O BPM e a configuração do metrônomo podem ser salvos por música. |
| 10 | `js/settings.js` | **Configurações** (`setSettingsSection`, `syncSettingsModalUI`, `openSettingsModal`, `closeSettingsModal`, `startCfgMicTest`/`stopCfgMicTest`, `initSettingsListeners` — cobre Tela inicial, Tema, Aparência, Player, Rolagem, Microfone e Contas/Sync). |
| 11 | `js/home-search.js` | **Busca unificada da Home** (`enterRepertoireSearchMode`, `exitRepertoireSearchMode`, `renderRepertoireSearchPopup`, `performHomeOnlineSearch`, `loadHomeStyleSongs`, `loadHomeTopSongs`, `onHomeSearchTyped`, `initHomeSearchListeners`). |
| 12 | `js/app.js` | Bloco `DOMContentLoaded`: inicialização do app e ligação dos eventos do leitor, editor de cifras, playlists, Modo Palco e atalhos do dock (incluindo abrir Afinador e Metrônomo). |

---

## 4. Backend e PWA

| Arquivo | Responsabilidade |
| :--- | :--- |
| `app.py` | FastAPI. Serve `index.html`, `manifest.json`, `sw.js`, `/css/*`, `/js/*`, ícones, `/repertorio.json`, `/privacidade`, `/termos` e `/.well-known/assetlinks.json` (APK/TWA). API: `/api/health`, `/api/google/config`, `/api/search`, `/api/top`, `/api/style`, `/api/suggest` e `/api/cifra` (busca e leitura de cifras em sites externos). |
| `sw.js` | Service Worker. Mantém o cache offline do app: a lista `ASSETS` precisa conter **todos** os `.css` e `.js` carregados pelo `index.html`, e `CACHE_NAME` (hoje `ciframaster-v175`) deve ser incrementado a cada publicação para os usuários receberem a versão nova. |
| `manifest.json` | Nome, ícones (incluindo `maskable`), `start_url` e modo `standalone` do PWA. |
| `render.yaml.txt` | Deploy no Render (`uvicorn app:app`, health check em `/api/health`). |

---

## 5. Guia rápido: "Onde mexer para editar X?"

- **Cores / tema escuro e claro / variantes do tema escuro**: `css/base.css`, `js/storage-drive.js` (`initTheme`), `index.html` (`#cfg-view-theme`)
- **Tela inicial (Últimas tocadas, Playlists, Estilos)**: `css/home.css`, `css/home-sections.css`, `js/home.js`
- **Busca da Tela inicial (estilos populares, top músicas, sugestões)**: `css/home.css`, `js/home-search.js`
- **Configurações (Tela inicial, Tema, Aparência, Player, Rolagem, Microfone, Sync)**: `index.html` (`#settings-modal`), `css/settings.css`, `js/state.js` (prefs), `js/settings.js`
- **Conta Google e Backup no Drive**: `index.html` (`#account-modal`), `css/settings.css`, `js/storage-drive.js`
- **Afinador e desenho do violão**: `index.html` (`#tuner-view`), `css/tuner.css`, `js/tuner.js`
- **Metrônomo (tela própria)**: `index.html` (`#metronome-view`), `css/tuner.css`, `js/tuner.js` (seção do metrônomo)
- **Metrônomo dentro do leitor (pílulas e barras)**: `index.html` (`#reader-metro-open-pill`, `#reader-metro-mini-pill`), `css/reader.css` (`.reader-metro-pill`), `js/tuner.js` (`syncMetronomeReaderBars`)
- **Leitor, zoom `A−/A+`, rolagem e Modo Palco**: `index.html` (`#reader-view`, `#stage-mode-modal`), `css/reader.css`, `js/reader.js`
- **Rolagem automática (linha do tempo por BPM e modo Manual)**:
  - **Linha do tempo (`buildScrollTimeline` em `js/reader.js`)**: agrupa `.cifra-row-block` em unidades (linha de acordes + letra logo abaixo, incluindo fatias de `wrapPairedLines`; seções/linhas vazias viram unidades `gap`). Cada unidade recebe `beats` (com suporte a `(Nx)`/`xN`/`bis`/`repete`, peso 2× em instrumentais, `BEATS_PER_CHORD = beatsPerBar`, letra `max(4, palavras * 1.1)` e `GAP_BEATS = 2`). Quando `song.duration` é válida (`30–1800s`), aplica `scale = (duracaoReal - INTRO_OUTRO_SEC) / totalSeconds` em todos os `tStart`/`tEnd` (com alerta de divergência no debug se `scale` sair de `0,7–1,4`). Suporta foco configurável (`FOCUS_RATIO = 0.44`) e ajuste fino de avanço/atraso por música (`song.scrollLeadSec`, padrão `0`). Mede com `offsetTop`/`offsetHeight` (nunca `getBoundingClientRect` no rAF).
  - **Loop em relógio real (`beginScrollLoop` em `js/reader.js`)**: usa `performance.now()` sem clamp de 50ms, interpola suavemente entre unidades e aplica parte inteira em `area.scrollTop` + fração via `translate3d` no `#reader-scroll-stage` (`.is-auto-scrolling`). Rolagem manual (`touchstart`/`wheel`/`pointerdown`) pausa o seguimento por ~1,5s e ressincroniza `elapsed` pelo mapeamento inverso `scrollTop → tempo`.
  - **Recálculo sem salto (`rebuildScrollTimelinePreservingProgress`)**: disparado por eventos — `renderReader`, `applyFontSize`/pinça, mudança de BPM/compasso (`js/tuner.js`), saída/salvamento da edição direta (`js/chord-modal-and-direct-edit.js`, `js/app.js`), `ResizeObserver` em `#cifra-content` (debounce 120ms) e `resize`/`orientationchange`.
  - **Modos e BPM com origem**: modo **Seguir BPM** (padrão quando `song.bpmSource` ∈ `{'cifra','deezer','manual'}`) com multiplicador `0,80×–1,20×` (`song.scrollTempoMult`), alternativa **Manual (%)**, e **Inteligente** (microfone). Estimativas (`song.bpmSource === 'estimated'`) aparecem como `~BPM` e nunca são gravadas como reais.
  - **Debug opcional**: `?debug=scroll` exibe overlay com `elapsed`, unidade atual, erro em px até o foco, `scale`, total calculado, duração real, BPM/`bpmSource`, `leadSec` e aviso se `scale` divergir de `0,7–1,4`.
- **Edição direta de letra/acordes e diagramas**: `js/chord-modal-and-direct-edit.js`
- **Modal de editar cifra / Playlists / PDF**: `js/editor-playlists.js`
- **Busca online de cifras (front-end)**: `js/online-search.js`
- **Busca online de cifras (servidor, scraping, sites aceitos)**: `app.py`
- **Cache offline / versão do PWA**: `sw.js` (`CACHE_NAME`, `ASSETS`)
- **Animações e Toasts**: `css/modals.css`, `js/state.js` (`showToast`)
- **Menu ⋮ (3 pontinhos) dos cards de setlist**: `js/home.js` (`window.__plMoreMenuCtl`), `css/home-sections.css` (`.hub-pl-more-menu`, `.is-portal`, `.is-open`, `.open-up`)
- **Pulso do card "Continuar tocando"**: `css/home-sections.css` (`.resume-card::after`, `@keyframes resumeCardPulse`)

---

## 5.1 Regras de manutenção

- **Arquivo novo = atualizar 3 lugares**: o `<link>`/`<script>` em `index.html`, a lista `ASSETS` em `sw.js` e a tabela deste documento. Subir também o `CACHE_NAME` do `sw.js`.
- **Escopo global compartilhado**: todos os `.js` usam o mesmo escopo; antes de criar uma função ou constante, procure se o nome já existe nos outros arquivos de `js/`.
- **Pastas por tipo**: `.css` só em `css/`, `.js` só em `js/`. Não deixar cópias ou versões antigas dentro do projeto.
- **Funcionalidade nova com tela própria** (como o Metrônomo): documentar aqui o ID da view no `index.html`, o CSS e o arquivo JS responsável.

---

## 5.2 Regras de performance (não reverter)

- **Menu ⋮ dos setlists é um portal no `<body>`**: dentro do card ele fica com `display: none`; ao abrir, o JS move o elemento para o `<body>` (`position: fixed`, classe `.is-portal`), posiciona pelo botão e devolve ao card ao fechar. **Não** colocar o menu de volta dentro do card nem usar classes nos ancestrais (`has-pl-menu-open`) que mudem `overflow`/`z-index` de seções inteiras: isso causa repaint da lista e travamentos na animação.
- O menu fecha ao tocar fora, ao rolar, ao redimensionar e a cada `renderHome` (menus órfãos no `<body>` são removidos).
- `will-change` só no menu aberto (`.is-portal`), nunca em elementos ocultos permanentes.
- Enquanto o menu está aberto, `body.pl-menu-active` pausa as animações infinitas da Home (pulso do "Continuar tocando" e letreiro dos nomes de setlist).
- **Toque no card de setlist**: o card só encolhe ao tocar na área do nome (`.hub-pl-mini-card:has(.hub-pl-mini-open:active)`), usando a propriedade `scale` com transição própria (`css/home-sections.css`, bloco "PRESSÃO DO CARD DE SETLIST"). **Não** aplicar `transform: scale()` no `:active` do card inteiro: o `:active` sobe dos botões internos (⋮, play) e as regras `#home-view` do `home.css` anulam a transição de `transform`, fazendo o card pular.
- **Repertório sem setlist**: os `.song-card` dentro de `.loose-hub-card` não têm animação de pressão nem de hover (`transform`/`scale` anulados em `css/home-sections.css`).
- **Sem contorno branco nos cards**: como o `--accent` do tema escuro é branco, a borda dos cards (Setlists e Repertório sem setlist) **não** muda para `--accent` em `:hover`, `.has-menu-open` ou `.has-play-open`; só `.has-active-session` mantém o destaque. O anel de foco (`outline`) também é removido dentro desses cards e do menu ⋮. Bloco "SEM CONTORNO BRANCO" em `css/home-sections.css`.
- Animações infinitas devem usar apenas `transform`/`opacity`. O pulso do "Continuar tocando" anima a opacidade de `.resume-card::after`; **não** animar `box-shadow` ou `border-color` em loop.

---

## 6. Armazenamento de dados

**Repertório (músicas e playlists):** o armazenamento principal é o **IndexedDB** (`ciframaster_db`, store `kv`), gerenciado por `CifraMasterIDB` em `js/storage-drive.js`. A chave antiga do `localStorage` (`ciframaster_v15_pwa_data`) é migrada automaticamente.

**Chaves `localStorage` principais** (preferências e estado leve):

- `ciframaster_v15_pwa_data` — repertório legado (`songs` e `playlists`), migrado para o IndexedDB
- `ciframaster_deleted_log` — registro de itens excluídos (usado no merge da sincronização com o Drive)
- `ciframaster_theme` — tema (`dark` / `light`)
- `ciframaster_theme_dark_variant` / `ciframaster_theme_light_variant` / `ciframaster_accent` — variante do tema e cor de destaque
- `ciframaster_font_prefs` — fonte, tamanho, peso e cores da cifra
- `ciframaster_home_prefs` — preferências da categoria **Tela inicial**
- `ciframaster_player_prefs` — preferências da categoria **Player**
- `ciframaster_playlist_prefs` / `ciframaster_pinned_pls` / `ciframaster_recent_playlists` — preferências, fixadas e recentes das playlists
- `ciframaster_sync_prefs` — preferências da categoria **Contas e sincronização**
- `ciframaster_mic_prefs` — preferências da categoria **Microfone**
- `ciframaster_metronome_prefs` — preferências do **Metrônomo** (BPM, compasso, subdivisão, acento, flash visual, vibração, mostrar no leitor)
- `ciframaster_auto_scroll_on_open` / `ciframaster_auto_scroll_delay` — preferências de **Rolagem automática**
- `ciframaster_resume_session` — sessão do card "Continuar tocando"
- `ciframaster_stage_*` — configurações do **Modo Palco** (incluindo `ciframaster_stage_show_zoom`)
- `ciframaster_gdrive_*` — sessão, `fileId` e data da última sincronização (`ciframaster_gdrive_last_sync`)

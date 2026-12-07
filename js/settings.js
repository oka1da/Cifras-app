'use strict';

      let currentSettingsSection = 'main';

      let cfgMicTestState = { active: false, stream: null, ctx: null, analyser: null, buf: null, rafId: null };
      function stopCfgMicTest() {
        cfgMicTestState.active = false;
        if (cfgMicTestState.rafId) { cancelAnimationFrame(cfgMicTestState.rafId); cfgMicTestState.rafId = null; }
        if (cfgMicTestState.stream) {
          cfgMicTestState.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
          cfgMicTestState.stream = null;
        }
        if (cfgMicTestState.ctx) {
          try { cfgMicTestState.ctx.close(); } catch (e) {}
          cfgMicTestState.ctx = null;
        }
        cfgMicTestState.analyser = null;
        cfgMicTestState.buf = null;
        const fill = $('cfg-mic-meter-fill');
        const btn = $('btn-cfg-mic-test');
        const st = $('cfg-mic-test-status');
        if (fill) fill.style.width = '0%';
        if (btn) btn.textContent = 'Testar';
        if (st) st.textContent = 'Verifique o sinal do microfone ao vivo';
      }
      async function startCfgMicTest() {
        if (cfgMicTestState.active) { stopCfgMicTest(); return; }
        const btn = $('btn-cfg-mic-test');
        const st = $('cfg-mic-test-status');
        const fill = $('cfg-mic-meter-fill');
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Microfone indisponível');
          }
          const stream = await navigator.mediaDevices.getUserMedia({ audio: getMicAudioConstraints() });
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          if (ctx.state === 'suspended') await ctx.resume();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          src.connect(analyser);
          cfgMicTestState = { active: true, stream, ctx, analyser, buf: new Float32Array(analyser.fftSize), rafId: null };
          if (btn) btn.textContent = 'Parar';
          if (st) st.textContent = 'Captando áudio ao vivo...';
          const tick = () => {
            if (!cfgMicTestState.active || !cfgMicTestState.analyser) return;
            cfgMicTestState.analyser.getFloatTimeDomainData(cfgMicTestState.buf);
            let sum = 0;
            for (let i = 0; i < cfgMicTestState.buf.length; i++) sum += cfgMicTestState.buf[i] * cfgMicTestState.buf[i];
            const rms = Math.sqrt(sum / cfgMicTestState.buf.length);
            const sens = (state.micPrefs && Number(state.micPrefs.sensitivity)) || 6;
            const gain = 0.5 + (sens / 10) * 1.5;
            const pct = Math.min(100, Math.round(rms * gain * 520));
            if (fill) fill.style.width = pct + '%';
            cfgMicTestState.rafId = requestAnimationFrame(tick);
          };
          cfgMicTestState.rafId = requestAnimationFrame(tick);
        } catch (err) {
          stopCfgMicTest();
          if (st) st.textContent = 'Permissão de microfone negada ou indisponível';
          showToast('Não foi possível acessar o microfone.', 'error');
        }
      }

      const PLAYER_BG_SWATCHES = [
        { hex: '', label: 'Padrão do tema' },
        { hex: '#000000', label: 'Preto puro (OLED)' },
        { hex: '#18181b', label: 'Grafite' },
        { hex: '#0f172a', label: 'Azul noturno' },
        { hex: '#1f1a16', label: 'Sépia escuro' },
        { hex: '#f7f5f0', label: 'Papel claro' }
      ];

      function updateAppearancePreviewOnly(sizeVal, weightVal) {
        const curSize = Number.isFinite(sizeVal) ? sizeVal : (state.fontSize || DEFAULT_FONT_SIZE);
        const curWeight = Number.isFinite(weightVal) ? weightVal : (state.fontWeight || DEFAULT_FONT_WEIGHT);
        const cfgPrev = $('cfg-cifra-preview');
        if (cfgPrev) {
          cfgPrev.style.fontSize = curSize + 'px';
          cfgPrev.style.fontWeight = String(curWeight);
          const lyr = cfgPrev.querySelector('.cfg-cifra-prev-lyrics');
          if (lyr) lyr.style.fontWeight = String(curWeight);
        }
        const cfgSizeVal = $('cfg-font-size-val');
        const cfgWeightVal = $('cfg-font-weight-val');
        if (cfgSizeVal) cfgSizeVal.textContent = formatPxLabel(curSize);
        if (cfgWeightVal) cfgWeightVal.textContent = String(curWeight);
        const cifraEl = $('cifra-content');
        if (cifraEl) {
          cifraEl.style.fontSize = curSize + 'px';
          cifraEl.style.fontWeight = String(curWeight);
        }
      }

      function setSettingsSection(section, animDir) {
        const prevSection = currentSettingsSection;
        currentSettingsSection = section || 'main';
        if (currentSettingsSection !== 'mic') stopCfgMicTest();
        const viewMap = {
          main: $('cfg-view-main'),
          home: $('cfg-view-home'),
          theme: $('cfg-view-theme'),
          appearance: $('cfg-view-appearance'),
          player: $('cfg-view-player'),
          autoscroll: $('cfg-view-autoscroll'),
          mic: $('cfg-view-mic'),
          sync: $('cfg-view-sync')
        };
        const backBtn = $('btn-cfg-back');
        const titleEl = $('settings-modal-title');
        const isMain = currentSettingsSection === 'main';
        Object.entries(viewMap).forEach(([key, el]) => {
          if (!el) return;
          el.classList.remove('cfg-anim-forward', 'cfg-anim-back');
          el.classList.toggle('view-hidden', key !== currentSettingsSection);
        });
        const activeEl = viewMap[currentSettingsSection];
        if (activeEl && prevSection !== currentSettingsSection) {
          const dir = animDir || (isMain ? 'back' : 'forward');
          if (dir === 'forward' || dir === 'back') {
            void activeEl.offsetWidth;
            activeEl.classList.add(dir === 'back' ? 'cfg-anim-back' : 'cfg-anim-forward');
          }
        }
        if (backBtn) backBtn.classList.toggle('view-hidden', isMain);
        const modalEl = $('settings-modal');
        const scrollerEl = modalEl && modalEl.querySelector('.drawer-content');
        if (scrollerEl) scrollerEl.scrollTop = 0;
        if (titleEl) {
          titleEl.textContent =
            currentSettingsSection === 'home'
              ? 'Tela inicial'
              : currentSettingsSection === 'theme'
                ? 'Tema'
              : currentSettingsSection === 'appearance'
                ? 'Aparência da cifra'
                : currentSettingsSection === 'player'
                  ? 'Reprodutor de cifras'
                  : currentSettingsSection === 'autoscroll'
                    ? 'Rolagem automática'
                    : currentSettingsSection === 'mic'
                      ? 'Microfone'
                      : currentSettingsSection === 'sync'
                        ? 'Contas e sincronização'
                        : 'Configurações';
        }
      }

      function syncSettingsModalUI() {
        const chk = $('cfg-auto-scroll-open');
        const delayRow = $('cfg-auto-scroll-delay-row');
        const delayVal = $('cfg-delay-val');
        const btnDec = $('btn-cfg-delay-dec');
        const btnInc = $('btn-cfg-delay-inc');
        const catSub = $('cfg-cat-autoscroll-sub');
        const enabled = !!state.autoScrollOnOpen;
        const sec = Number.isFinite(Number(state.autoScrollDelaySec))
          ? Math.max(0, Math.min(30, Math.round(Number(state.autoScrollDelaySec))))
          : 5;
        if (chk) chk.checked = enabled;
        if (delayRow) delayRow.classList.toggle('is-disabled', !enabled);
        if (delayVal) delayVal.textContent = sec + 's';
        if (btnDec) btnDec.disabled = !enabled || sec <= 0;
        if (btnInc) btnInc.disabled = !enabled || sec >= 30;
        if (catSub) {
          catSub.textContent = enabled
            ? (sec === 0 ? 'Ativada · imediato' : `Ativada · ${sec}s de espera`)
            : 'Desativada';
        }

        // Tela inicial preferences
        const hp = state.homePrefs || {
          showRecent: true,
          recentDefaultCount: 4,
          recentExpandedLimit: 10,
          showStyleTabs: true,
          showStageBtn: true,
          playlistsLimit: 3,
          looseSongsLimit: 3,
          sortMode: 'freq',
        };
        const chkRecent = $('cfg-home-show-recent');
        const showRecentSub = $('cfg-home-show-recent-sub');
        const recentCountRow = $('cfg-home-recent-count-row');
        const btnRecentCount2 = $('btn-cfg-recent-count-2');
        const btnRecentCount4 = $('btn-cfg-recent-count-4');
        const recentLimitRow = $('cfg-home-recent-limit-row');
        const recentLimitSub = $('cfg-home-recent-limit-sub');
        const recentLimitVal = $('cfg-recent-limit-val');
        const btnRecentDec = $('btn-cfg-recent-limit-dec');
        const btnRecentInc = $('btn-cfg-recent-limit-inc');
        const chkTabs = $('cfg-home-show-tabs');
        const chkStage = $('cfg-home-show-stage');
        const plLimitVal = $('cfg-pl-limit-val');
        const btnPlDec = $('btn-cfg-pl-limit-dec');
        const btnPlInc = $('btn-cfg-pl-limit-inc');
        const looseLimitVal = $('cfg-loose-limit-val');
        const btnLooseDec = $('btn-cfg-loose-limit-dec');
        const btnLooseInc = $('btn-cfg-loose-limit-inc');
        const btnSortFreq = $('btn-cfg-sort-freq');
        const btnSortAlpha = $('btn-cfg-sort-alpha');
        const showRecent = hp.showRecent !== false;
        const recentDefaultCount = Number(hp.recentDefaultCount) === 2 ? 2 : 4;
        const recentExpandedLimit = Math.max(recentDefaultCount, Math.min(20, Math.round(Number(hp.recentExpandedLimit) || 10)));
        const plLimit = Math.max(1, Math.min(10, Math.round(Number(hp.playlistsLimit) || 3)));
        const looseLimit = Math.max(1, Math.min(20, Math.round(Number(hp.looseSongsLimit) || 3)));
        const sortMode = hp.sortMode === 'alpha' ? 'alpha' : 'freq';

        if (chkRecent) chkRecent.checked = showRecent;
        if (showRecentSub) showRecentSub.textContent = `Exibe ${recentDefaultCount} cards em 2 colunas na tela inicial`;
        if (recentCountRow) recentCountRow.classList.toggle('is-disabled', !showRecent);
        if (btnRecentCount2) {
          btnRecentCount2.classList.toggle('active', recentDefaultCount === 2);
          btnRecentCount2.disabled = !showRecent;
        }
        if (btnRecentCount4) {
          btnRecentCount4.classList.toggle('active', recentDefaultCount === 4);
          btnRecentCount4.disabled = !showRecent;
        }
        if (recentLimitRow) recentLimitRow.classList.toggle('is-disabled', !showRecent);
        if (recentLimitSub) recentLimitSub.textContent = `Total exibido ao clicar em "Ver mais" (${recentDefaultCount} por padrão)`;
        if (recentLimitVal) recentLimitVal.textContent = String(recentExpandedLimit);
        if (btnRecentDec) btnRecentDec.disabled = !showRecent || recentExpandedLimit <= recentDefaultCount;
        if (btnRecentInc) btnRecentInc.disabled = !showRecent || recentExpandedLimit >= 20;
        if (chkTabs) chkTabs.checked = hp.showStyleTabs !== false;
        if (chkStage) chkStage.checked = hp.showStageBtn !== false;
        if (plLimitVal) plLimitVal.textContent = String(plLimit);
        if (btnPlDec) btnPlDec.disabled = plLimit <= 1;
        if (btnPlInc) btnPlInc.disabled = plLimit >= 10;
        if (looseLimitVal) looseLimitVal.textContent = String(looseLimit);
        if (btnLooseDec) btnLooseDec.disabled = looseLimit <= 1;
        if (btnLooseInc) btnLooseInc.disabled = looseLimit >= 20;
        if (btnSortFreq) btnSortFreq.classList.toggle('active', sortMode === 'freq');
        if (btnSortAlpha) btnSortAlpha.classList.toggle('active', sortMode === 'alpha');

        // Tema (modo + variante)
        const curThemeMode = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light' ? 'light' : 'dark';
        const curThemeVariant = document.documentElement.getAttribute('data-theme-variant')
          || (typeof getThemeVariant === 'function' ? getThemeVariant(curThemeMode) : (curThemeMode === 'light' ? 'classico' : 'grafite'));
        const btnThemeDark = $('btn-cfg-theme-dark');
        const btnThemeLight = $('btn-cfg-theme-light');
        if (btnThemeDark) btnThemeDark.classList.toggle('active', curThemeMode === 'dark');
        if (btnThemeLight) btnThemeLight.classList.toggle('active', curThemeMode === 'light');
        document.querySelectorAll('#cfg-view-theme [data-theme-pick]').forEach(btn => {
          const isMatch = btn.dataset.themeMode === curThemeMode && btn.dataset.themeVariant === curThemeVariant;
          btn.classList.toggle('is-active', isMatch);
          btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        });
        const curAccent = typeof getThemeAccent === 'function' ? getThemeAccent() : 'mono';
        document.querySelectorAll('#cfg-accent-grid [data-accent-pick]').forEach(btn => {
          const isAct = btn.dataset.accentPick === curAccent;
          btn.classList.toggle('is-active', isAct);
          btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        });

        // Contas e sincronização
        const sp = state.syncPrefs || {
          autoSyncOnEdit: true,
          syncOnOpen: true,
          syncOnResume: true,
          includePrefsInBackup: true,
          showSyncToast: true
        };
        const syncAccName = $('cfg-sync-account-name');
        const syncLastEl = $('cfg-sync-last-sync');
        const syncPill = $('cfg-sync-status-pill');
        const btnSyncNow = $('btn-cfg-sync-now');
        const btnSyncOpenAcc = $('btn-cfg-sync-open-account');
        const hasToken = !!(gdriveState.accessToken && Date.now() < gdriveState.expiresAt - 15000);
        const hasAccount = !!(hasToken || gdriveState.userEmail);

        if (syncAccName) {
          syncAccName.textContent = hasAccount
            ? (gdriveState.userName || gdriveState.userEmail || 'Conta Google')
            : 'Nenhuma conta conectada';
        }
        if (syncLastEl) {
          syncLastEl.textContent = `Última sincronização: ${formatLastSyncDateTime(gdriveState.lastSyncAt)}`;
        }
        if (syncPill) {
          syncPill.textContent = hasToken ? 'Ativado' : (hasAccount ? 'Expirada' : 'Desativado');
          syncPill.classList.toggle('is-on', hasToken);
        }
        if (btnSyncNow) btnSyncNow.classList.toggle('view-hidden', !hasToken);
        if (btnSyncOpenAcc) btnSyncOpenAcc.textContent = hasAccount ? 'Gerenciar' : 'Conectar conta';

        const chkAutoEdit = $('cfg-sync-auto-edit');
        const chkOnOpen = $('cfg-sync-on-open');
        const chkOnResume = $('cfg-sync-on-resume');
        const chkIncludePrefs = $('cfg-sync-include-prefs');
        const chkShowToast = $('cfg-sync-show-toast');
        if (chkAutoEdit) chkAutoEdit.checked = sp.autoSyncOnEdit !== false;
        if (chkOnOpen) chkOnOpen.checked = sp.syncOnOpen !== false;
        if (chkOnResume) chkOnResume.checked = sp.syncOnResume !== false;
        if (chkIncludePrefs) chkIncludePrefs.checked = sp.includePrefsInBackup !== false;
        if (chkShowToast) chkShowToast.checked = sp.showSyncToast !== false;

        // Microfone
        const mp = state.micPrefs || loadMicPrefs();
        const sens = Math.max(1, Math.min(10, Math.round(Number(mp.sensitivity) || 6)));
        const a4 = Math.max(430, Math.min(450, Math.round(Number(mp.a4Freq) || 440)));
        const sensRange = $('cfg-mic-sens');
        const sensVal = $('cfg-mic-sens-val');
        const chkRaw = $('cfg-mic-raw-audio');
        const chkGate = $('cfg-mic-ambient-gate');
        const chkSmooth = $('cfg-mic-smooth-tuner');
        const a4Val = $('cfg-mic-a4-val');
        const btnA4Dec = $('btn-cfg-mic-a4-dec');
        const btnA4Inc = $('btn-cfg-mic-a4-inc');
        if (sensRange) sensRange.value = String(sens);
        if (sensVal) sensVal.textContent = `${sens}/10`;
        if (chkRaw) chkRaw.checked = mp.disableNoiseSuppression !== false;
        if (chkGate) chkGate.checked = mp.ambientGate !== false;
        if (chkSmooth) chkSmooth.checked = mp.smoothTuner !== false;
        if (a4Val) a4Val.textContent = `${a4}Hz`;
        if (btnA4Dec) btnA4Dec.disabled = a4 <= 430;
        if (btnA4Inc) btnA4Inc.disabled = a4 >= 450;

        // Aparência da cifra (tamanho real 1:1)
        const curSize = state.fontSize || DEFAULT_FONT_SIZE;
        const curWeight = state.fontWeight || DEFAULT_FONT_WEIGHT;
        const curFamily = state.fontFamily || 'roboto';
        updateAppearancePreviewOnly(curSize, curWeight);
        const cfgSizeSlider = $('cfg-font-size-slider');
        const cfgWeightSlider = $('cfg-font-weight-slider');
        if (cfgSizeSlider && document.activeElement !== cfgSizeSlider) cfgSizeSlider.value = String(curSize);
        if (cfgWeightSlider && document.activeElement !== cfgWeightSlider) cfgWeightSlider.value = String(curWeight);

        document.querySelectorAll('#cfg-font-grid [data-cifra-font]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.cifraFont === curFamily);
        });
        ['lyrics', 'chords', 'sections'].forEach(t => {
          const dot = $('cfg-dot-color-' + t);
          if (dot) dot.style.background = getEffectiveColorForTarget(t);
        });
        document.querySelectorAll('[data-cfg-color-target]').forEach(btn => {
          const isAct = btn.dataset.cfgColorTarget === state.activeColorTarget;
          btn.classList.toggle('active', isAct);
          btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        const cfgSwRow = $('cfg-font-swatches-row');
        if (cfgSwRow) {
          const curHex = getEffectiveColorForTarget(state.activeColorTarget).toLowerCase();
          cfgSwRow.innerHTML = FONT_COLOR_PALETTE.map(hex => `
            <button type="button" class="font-swatch-btn ${curHex === hex.toLowerCase() ? 'active' : ''}" data-cfg-swatch="${hex}" style="background:${hex};" aria-label="Cor ${hex}" title="${hex}"></button>
          `).join('') + `
            <label class="font-swatch-custom" title="Escolher cor personalizada" aria-label="Cor personalizada">
              <input type="color" id="cfg-font-color-custom" value="${curHex.length === 7 ? curHex : '#ffffff'}" />
            </label>
          `;
          cfgSwRow.querySelectorAll('[data-cfg-swatch]').forEach(btn => {
            btn.addEventListener('click', () => {
              setReaderTargetColor(state.activeColorTarget, btn.dataset.cfgSwatch);
              syncSettingsModalUI();
            });
          });
          const customInp = $('cfg-font-color-custom');
          if (customInp) {
            customInp.addEventListener('input', (e) => {
              setReaderTargetColor(state.activeColorTarget, e.target.value);
              ['lyrics', 'chords', 'sections'].forEach(t => {
                const dot = $('cfg-dot-color-' + t);
                if (dot) dot.style.background = getEffectiveColorForTarget(t);
              });
            });
          }
        }

        // Formas de acordes (dentro de Aparência da cifra)
        const showDiag = state.showChordDiagrams !== false;
        const diagPos = state.chordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll';
        const diagLayout = state.chordDiagramsLayout === 'grid' ? 'grid' : 'strip';
        const chkShowDiag = $('cfg-appearance-show-diagrams');
        const diagPosRow = $('cfg-appearance-diagrams-pos-row');
        const diagLayoutRow = $('cfg-appearance-diagrams-layout-row');
        const diagLayoutSub = $('cfg-diagrams-layout-sub');
        if (chkShowDiag) chkShowDiag.checked = showDiag;
        const chkLeft = $('cfg-appearance-left-handed');
        if (chkLeft) chkLeft.checked = !!state.leftHandedChords;
        if (diagPosRow) diagPosRow.classList.toggle('is-disabled', !showDiag);
        if (diagLayoutRow) diagLayoutRow.classList.toggle('is-disabled', !showDiag || diagPos === 'fixed');
        if (diagLayoutSub) {
          diagLayoutSub.textContent = diagPos === 'fixed'
            ? 'No modo fixo no topo, as formas usam faixa compacta para liberar a letra'
            : 'Faixa horizontal rolável ou grade completa acima da cifra';
        }
        document.querySelectorAll('[data-diagrams-pos]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.diagramsPos === diagPos);
          btn.disabled = !showDiag;
        });
        document.querySelectorAll('[data-diagrams-layout]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.diagramsLayout === diagLayout);
          btn.disabled = !showDiag || diagPos === 'fixed';
        });

        // Reprodutor de cifras
        const pp = state.playerPrefs || loadPlayerPrefs();
        const curBg = (pp.bgColor || '').toLowerCase();
        const playerSwRow = $('cfg-player-bg-swatches');
        if (playerSwRow) {
          playerSwRow.innerHTML = PLAYER_BG_SWATCHES.map(sw => {
            const isDef = !sw.hex;
            const isAct = curBg === sw.hex.toLowerCase();
            const bgCss = isDef ? 'linear-gradient(135deg, var(--bg) 50%, var(--bg-elev) 50%)' : sw.hex;
            return `<button type="button" class="font-swatch-btn ${isAct ? 'active' : ''}" data-player-bg="${sw.hex}" style="background:${bgCss};" aria-label="${sw.label}" title="${sw.label}"></button>`;
          }).join('') + `
            <label class="font-swatch-custom" title="Cor personalizada do reprodutor" aria-label="Cor personalizada do reprodutor">
              <input type="color" id="cfg-player-bg-custom" value="${curBg.length === 7 ? curBg : '#18181b'}" />
            </label>
          `;
          playerSwRow.querySelectorAll('[data-player-bg]').forEach(btn => {
            btn.addEventListener('click', () => {
              state.playerPrefs = Object.assign({}, state.playerPrefs || loadPlayerPrefs(), { bgColor: btn.dataset.playerBg || '' });
              savePlayerPrefs();
              applyPlayerPrefs();
              syncSettingsModalUI();
            });
          });
          const customBgInp = $('cfg-player-bg-custom');
          if (customBgInp) {
            customBgInp.addEventListener('input', (e) => {
              state.playerPrefs = Object.assign({}, state.playerPrefs || loadPlayerPrefs(), { bgColor: e.target.value });
              savePlayerPrefs();
              applyPlayerPrefs();
            });
          }
        }
        const curBtnSize = pp.btnSize || 'normal';
        document.querySelectorAll('[data-player-size]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.playerSize === curBtnSize);
        });
        const chkPZoom = $('cfg-player-show-zoom');
        const chkPTop = $('cfg-player-show-topbar');
        const chkPFocus = $('cfg-player-show-focus');
        const chkPProg = $('cfg-player-show-progress');
        const chkPAwake = $('cfg-player-keep-awake');
        const chkPTwoCol = $('cfg-player-two-columns');
        if (chkPZoom) chkPZoom.checked = pp.showZoomBtns !== false;
        if (chkPTop) chkPTop.checked = pp.showTopBar !== false;
        if (chkPFocus) chkPFocus.checked = pp.showFocusBand !== false;
        if (chkPProg) chkPProg.checked = pp.showProgressBar !== false;
        if (chkPAwake) chkPAwake.checked = pp.keepAwakeAlways !== false;
        if (chkPTwoCol) chkPTwoCol.checked = !!pp.twoColumns;

        // Continuar tocando (dentro de Reprodutor de cifras)
        const showRes = pp.showResumeCard !== false;
        const resSize = pp.resumeCardSize || 'normal';
        const resDur = Math.max(5, Math.min(120, Math.round(Number(pp.resumeDurationMin) || 30)));
        const resAuto = pp.resumeAutoScroll !== false;
        const resDelay = Number.isFinite(Number(pp.resumeScrollDelaySec))
          ? Math.max(0, Math.min(15, Math.round(Number(pp.resumeScrollDelaySec))))
          : 3;
        const chkRes = $('cfg-player-show-resume');
        const chkResScroll = $('cfg-player-resume-scroll');
        const chkResAuto = $('cfg-player-resume-autoscroll');
        const resDurVal = $('cfg-resume-dur-val');
        const btnResDec = $('btn-cfg-resume-dur-dec');
        const btnResInc = $('btn-cfg-resume-dur-inc');
        const resDelayVal = $('cfg-resume-delay-val');
        const btnResDelayDec = $('btn-cfg-resume-delay-dec');
        const btnResDelayInc = $('btn-cfg-resume-delay-inc');
        if (chkRes) chkRes.checked = showRes;
        if (chkResScroll) { chkResScroll.checked = pp.resumeRestoreScroll !== false; chkResScroll.disabled = !showRes; }
        if (chkResAuto) { chkResAuto.checked = resAuto; chkResAuto.disabled = !showRes; }
        if (resDurVal) resDurVal.textContent = `${resDur}m`;
        if (btnResDec) btnResDec.disabled = !showRes || resDur <= 5;
        if (btnResInc) btnResInc.disabled = !showRes || resDur >= 120;
        if (resDelayVal) resDelayVal.textContent = `${resDelay}s`;
        if (btnResDelayDec) btnResDelayDec.disabled = !showRes || !resAuto || resDelay <= 0;
        if (btnResDelayInc) btnResDelayInc.disabled = !showRes || !resAuto || resDelay >= 15;
        document.querySelectorAll('[data-resume-size]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.resumeSize === resSize);
          btn.disabled = !showRes;
        });
        ['cfg-player-resume-size-row', 'cfg-player-resume-dur-row', 'cfg-player-resume-scroll-row', 'cfg-player-resume-autoscroll-row'].forEach(id => {
          const r = $(id);
          if (r) r.classList.toggle('is-disabled', !showRes);
        });
        const delayRowRes = $('cfg-player-resume-delay-row');
        if (delayRowRes) delayRowRes.classList.toggle('is-disabled', !showRes || !resAuto);
      }

      let _cfgHighlightTimer = null;
      function focusSettingsGroup(groupId) {
        const modal = $('settings-modal');
        const targetEl = groupId ? $(groupId) : null;
        if (!modal || !targetEl) return;
        const scroller = modal.querySelector('.drawer-content');
        if (_cfgHighlightTimer) {
          clearTimeout(_cfgHighlightTimer);
          _cfgHighlightTimer = null;
        }
        modal.querySelectorAll('.cfg-group-highlight').forEach(el => el.classList.remove('cfg-group-highlight'));
        const scrollToTarget = () => {
          if (scroller) {
            const sr = scroller.getBoundingClientRect();
            const tr = targetEl.getBoundingClientRect();
            const nextTop = Math.max(0, scroller.scrollTop + (tr.top - sr.top) - 10);
            scroller.scrollTo({ top: nextTop, behavior: 'smooth' });
          } else if (targetEl.scrollIntoView) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
        requestAnimationFrame(() => {
          scrollToTarget();
          void targetEl.offsetWidth;
          targetEl.classList.add('cfg-group-highlight');
        });
        setTimeout(scrollToTarget, 240);
        _cfgHighlightTimer = setTimeout(() => {
          targetEl.classList.remove('cfg-group-highlight');
          _cfgHighlightTimer = null;
        }, 2600);
      }

      function openSettingsModal(initialSection, opts) {
        setSettingsSection(initialSection || 'main', 'none');
        syncSettingsModalUI();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        const wasOpen = !!(modal && modal.classList.contains('open'));
        if (modal) modal.classList.add('open');
        if (bd) bd.classList.add('open');
        if (!wasOpen && typeof pushNav === 'function') pushNav('settings');
        const focusId = opts && opts.focusGroupId ? opts.focusGroupId : null;
        if (focusId) {
          focusSettingsGroup(focusId);
        } else if (modal) {
          const scroller = modal.querySelector('.drawer-content');
          if (scroller) scroller.scrollTop = 0;
        }
      }

      function closeSettingsModal(skipHistory) {
        stopCfgMicTest();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        const wasOpen = !!(modal && modal.classList.contains('open'));
        if (modal) modal.classList.remove('open');
        if (bd) bd.classList.remove('open');
        if (!wasOpen) return;
        if (skipHistory === 'replace') {
          if (typeof markNavReplace === 'function') markNavReplace('settings');
          return;
        }
        if (skipHistory !== true && typeof popNav === 'function') popNav('settings');
      }


function initSettingsListeners() {
      if ($('btn-cfg-cat-home')) {
        $('btn-cfg-cat-home').addEventListener('click', () => {
          setSettingsSection('home');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-theme')) {
        $('btn-cfg-cat-theme').addEventListener('click', () => {
          setSettingsSection('theme');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-theme-dark')) {
        $('btn-cfg-theme-dark').addEventListener('click', () => {
          if (typeof applyTheme === 'function') applyTheme('dark');
        });
      }
      if ($('btn-cfg-theme-light')) {
        $('btn-cfg-theme-light').addEventListener('click', () => {
          if (typeof applyTheme === 'function') applyTheme('light');
        });
      }
      document.querySelectorAll('#cfg-view-theme [data-theme-pick]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (typeof applyTheme === 'function') {
            applyTheme(btn.dataset.themeMode, btn.dataset.themeVariant);
          }
        });
      });
      document.querySelectorAll('#cfg-accent-grid [data-accent-pick]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (typeof applyThemeAccent === 'function') {
            applyThemeAccent(btn.dataset.accentPick || 'mono', false);
          }
          if (typeof scheduleGoogleDriveSave === 'function') scheduleGoogleDriveSave();
        });
      });
      if ($('btn-cfg-theme-reset')) {
        $('btn-cfg-theme-reset').addEventListener('click', () => {
          try {
            localStorage.setItem('ciframaster_theme_dark_variant', 'grafite');
            localStorage.setItem('ciframaster_theme_light_variant', 'classico');
          } catch (err) {}
          if (typeof applyThemeAccent === 'function') applyThemeAccent('mono', false);
          if (typeof applyTheme === 'function') applyTheme('dark', 'grafite', true);
        });
      }
      if ($('btn-cfg-cat-appearance')) {
        $('btn-cfg-cat-appearance').addEventListener('click', () => {
          setSettingsSection('appearance');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-player')) {
        $('btn-cfg-cat-player').addEventListener('click', () => {
          setSettingsSection('player');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-autoscroll')) {
        $('btn-cfg-cat-autoscroll').addEventListener('click', () => {
          setSettingsSection('autoscroll');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-mic')) {
        $('btn-cfg-cat-mic').addEventListener('click', () => {
          setSettingsSection('mic');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-sync')) {
        $('btn-cfg-cat-sync').addEventListener('click', () => {
          setSettingsSection('sync');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-back')) {
        $('btn-cfg-back').addEventListener('click', () => {
          setSettingsSection('main');
          syncSettingsModalUI();
        });
      }

      // Listeners da categoria Microfone
      const applyMicPrefChange = (patch, toastMsg) => {
        state.micPrefs = Object.assign({}, state.micPrefs || loadMicPrefs(), patch);
        saveMicPrefs();
        syncSettingsModalUI();
      };
      if ($('btn-cfg-mic-test')) {
        $('btn-cfg-mic-test').addEventListener('click', () => startCfgMicTest());
      }
      if ($('cfg-mic-sens')) {
        $('cfg-mic-sens').addEventListener('input', (e) => {
          const val = Math.max(1, Math.min(10, Math.round(Number(e.target.value) || 6)));
          applyMicPrefChange({ sensitivity: val });
        });
      }
      if ($('cfg-mic-raw-audio')) {
        $('cfg-mic-raw-audio').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange(
            { disableNoiseSuppression: on },
            on ? 'Cancelamento de ruído desativado (áudio puro para instrumentos).' : 'Filtros padrão do sistema ativados.'
          );
        });
      }
      if ($('cfg-mic-ambient-gate')) {
        $('cfg-mic-ambient-gate').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange({ ambientGate: on }, on ? 'Filtro de ruído ambiente ativado.' : 'Filtro de ruído ambiente desativado.');
        });
      }
      if ($('cfg-mic-smooth-tuner')) {
        $('cfg-mic-smooth-tuner').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange({ smoothTuner: on }, on ? 'Estabilização do ponteiro ativada.' : 'Modo de resposta rápida ativado.');
        });
      }
      const updateMicA4 = (delta) => {
        const cur = Math.round(Number((state.micPrefs && state.micPrefs.a4Freq) || 440));
        const next = Math.max(430, Math.min(450, cur + delta));
        applyMicPrefChange({ a4Freq: next });
      };
      if ($('btn-cfg-mic-a4-dec')) {
        $('btn-cfg-mic-a4-dec').addEventListener('click', () => updateMicA4(-1));
      }
      if ($('btn-cfg-mic-a4-inc')) {
        $('btn-cfg-mic-a4-inc').addEventListener('click', () => updateMicA4(1));
      }

      // Listeners da categoria Aparência da cifra
      if ($('cfg-font-grid')) {
        $('cfg-font-grid').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-cifra-font]');
          if (!btn) return;
          applyFontFamily(btn.dataset.cifraFont);
          saveFontPrefs();
          syncSettingsModalUI();
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      }
      if ($('cfg-font-size-slider')) {
        $('cfg-font-size-slider').addEventListener('input', (e) => {
          const v = Math.round(parseFloat(e.target.value) * 2) / 2;
          state.fontSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, v));
          state.maxAllowedFontSize = state.fontSize;
          updateAppearancePreviewOnly(state.fontSize, state.fontWeight);
        });
        $('cfg-font-size-slider').addEventListener('change', (e) => {
          applyFontSize(parseFloat(e.target.value), true);
        });
      }
      if ($('cfg-font-weight-slider')) {
        $('cfg-font-weight-slider').addEventListener('input', (e) => {
          const v = Math.round(parseInt(e.target.value, 10) / FONT_WEIGHT_STEP) * FONT_WEIGHT_STEP;
          state.fontWeight = Math.max(MIN_FONT_WEIGHT, Math.min(MAX_FONT_WEIGHT, v));
          updateAppearancePreviewOnly(state.fontSize, state.fontWeight);
        });
        $('cfg-font-weight-slider').addEventListener('change', (e) => {
          applyFontWeight(parseInt(e.target.value, 10));
        });
      }
      document.querySelectorAll('[data-cfg-color-target]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.activeColorTarget = btn.dataset.cfgColorTarget;
          syncSettingsModalUI();
        });
      });
      if ($('cfg-appearance-show-diagrams')) {
        $('cfg-appearance-show-diagrams').addEventListener('change', (e) => {
          state.showChordDiagrams = !!e.target.checked;
          saveFontPrefs();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      }
      document.querySelectorAll('[data-diagrams-pos]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.chordDiagramsPosition = btn.dataset.diagramsPos === 'fixed' ? 'fixed' : 'scroll';
          saveFontPrefs();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      });
      document.querySelectorAll('[data-diagrams-layout]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.chordDiagramsLayout = btn.dataset.diagramsLayout === 'grid' ? 'grid' : 'strip';
          saveFontPrefs();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
          if ($('online-preview-modal') && !$('online-preview-modal').classList.contains('view-hidden') && typeof renderOnlinePreviewContent === 'function') {
            renderOnlinePreviewContent();
          }
        });
      });
      if ($('cfg-appearance-left-handed')) {
        $('cfg-appearance-left-handed').addEventListener('change', (e) => {
          state.leftHandedChords = !!e.target.checked;
          saveFontPrefs();
          syncSettingsModalUI();
          if (typeof scheduleGoogleDriveSave === 'function') scheduleGoogleDriveSave();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
          if ($('online-preview-modal') && !$('online-preview-modal').classList.contains('view-hidden') && typeof renderOnlinePreviewContent === 'function') {
            renderOnlinePreviewContent();
          }
        });
      }
      if ($('btn-cfg-appearance-reset')) {
        $('btn-cfg-appearance-reset').addEventListener('click', () => {
          state.fontSize = DEFAULT_FONT_SIZE;
          state.fontWeight = DEFAULT_FONT_WEIGHT;
          state.fontColors = { lyrics: '', chords: '', sections: '' };
          state.showChordDiagrams = true;
          state.chordDiagramsPosition = 'scroll';
          state.chordDiagramsLayout = 'strip';
          state.chordDiagramsScale = 1;
          state.chordDiagramsTwoRows = false;
          state.leftHandedChords = false;
          document.documentElement.style.setProperty('--chord-diag-scale', '1');
          applyFontFamily('roboto');
          applyReaderColors();
          saveFontPrefs();
          syncFontPop();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      }

      // Listeners da categoria Reprodutor de cifras
      const applyPlayerPrefChange = (patch, toastMsg) => {
        state.playerPrefs = Object.assign({}, state.playerPrefs || loadPlayerPrefs(), patch);
        savePlayerPrefs();
        applyPlayerPrefs();
        if (typeof syncReaderTopLayout === 'function') syncReaderTopLayout();
        syncSettingsModalUI();
      };
      document.querySelectorAll('[data-player-size]').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPlayerPrefChange({ btnSize: btn.dataset.playerSize }, `Botões do reprodutor: ${btn.textContent}.`);
        });
      });
      if ($('cfg-player-show-zoom')) {
        $('cfg-player-show-zoom').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ showZoomBtns: on }, on ? 'Botões A− / A+ visíveis no reprodutor.' : 'Botões A− / A+ ocultos no reprodutor.');
        });
      }
      if ($('cfg-player-show-topbar')) {
        $('cfg-player-show-topbar').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ showTopBar: on }, on ? 'Barra superior visível.' : 'Barra superior oculta ao tocar.');
        });
      }
      if ($('cfg-player-show-focus')) {
        $('cfg-player-show-focus').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ showFocusBand: on }, on ? 'Faixa de foco ativada.' : 'Faixa de foco oculta.');
        });
      }
      if ($('cfg-player-show-progress')) {
        $('cfg-player-show-progress').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ showProgressBar: on }, on ? 'Barra de progresso visível.' : 'Barra de progresso oculta.');
        });
      }
      if ($('cfg-player-keep-awake')) {
        $('cfg-player-keep-awake').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ keepAwakeAlways: on }, on ? 'Tela permanecerá acesa ao abrir cifras.' : 'Tela só ficará acesa no Modo Palco ou rolando.');
          if (typeof syncStageWakeLock === 'function') syncStageWakeLock();
        });
      }
      if ($('cfg-player-two-columns')) {
        $('cfg-player-two-columns').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ twoColumns: on }, on ? 'Modo 2 colunas ativado em telas largas/paisagem.' : 'Modo 1 coluna ativado.');
          if (!$('reader-view').classList.contains('view-hidden') && typeof renderReader === 'function') renderReader();
        });
      }
      if ($('cfg-player-show-resume')) {
        $('cfg-player-show-resume').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ showResumeCard: on }, on ? 'Card "Continuar tocando" ativado.' : 'Card "Continuar tocando" oculto.');
          renderHome();
        });
      }
      document.querySelectorAll('[data-resume-size]').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPlayerPrefChange({ resumeCardSize: btn.dataset.resumeSize });
          renderHome();
        });
      });
      const updateResumeDuration = (delta) => {
        const cur = Math.round(Number((state.playerPrefs && state.playerPrefs.resumeDurationMin) || 30));
        const next = Math.max(5, Math.min(120, cur + delta));
        applyPlayerPrefChange({ resumeDurationMin: next });
        scheduleResumeExpiryTimer();
      };
      if ($('btn-cfg-resume-dur-dec')) {
        $('btn-cfg-resume-dur-dec').addEventListener('click', () => updateResumeDuration(-5));
      }
      if ($('btn-cfg-resume-dur-inc')) {
        $('btn-cfg-resume-dur-inc').addEventListener('click', () => updateResumeDuration(5));
      }
      if ($('cfg-player-resume-scroll')) {
        $('cfg-player-resume-scroll').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ resumeRestoreScroll: on }, on ? 'Posição da letra será restaurada.' : 'Ao retomar, iniciará no topo da cifra.');
        });
      }
      if ($('cfg-player-resume-autoscroll')) {
        $('cfg-player-resume-autoscroll').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyPlayerPrefChange({ resumeAutoScroll: on }, on ? 'Rolagem automática será retomada ao voltar.' : 'Ao retomar, a rolagem ficará pausada.');
        });
      }
      const updateResumeDelay = (delta) => {
        const cur = Number.isFinite(Number(state.playerPrefs && state.playerPrefs.resumeScrollDelaySec))
          ? Math.round(Number(state.playerPrefs.resumeScrollDelaySec))
          : 3;
        const next = Math.max(0, Math.min(15, cur + delta));
        applyPlayerPrefChange({ resumeScrollDelaySec: next });
      };
      if ($('btn-cfg-resume-delay-dec')) {
        $('btn-cfg-resume-delay-dec').addEventListener('click', () => updateResumeDelay(-1));
      }
      if ($('btn-cfg-resume-delay-inc')) {
        $('btn-cfg-resume-delay-inc').addEventListener('click', () => updateResumeDelay(1));
      }
      if ($('btn-cfg-player-reset')) {
        $('btn-cfg-player-reset').addEventListener('click', () => {
          state.playerPrefs = {
            bgColor: '',
            btnSize: 'normal',
            showZoomBtns: true,
            showTopBar: true,
            showFocusBand: true,
            showProgressBar: true,
            keepAwakeAlways: true,
            twoColumns: false,
            showResumeCard: true,
            resumeCardSize: 'normal',
            resumeDurationMin: 30,
            resumeRestoreScroll: true,
            resumeAutoScroll: true,
            resumeScrollDelaySec: 3
          };
          savePlayerPrefs();
          applyPlayerPrefs();
          syncSettingsModalUI();
          renderHome();
        });
      }

      // Listeners da categoria Contas e sincronização
      const applySyncPrefChange = (patch, toastMsg) => {
        state.syncPrefs = Object.assign({}, state.syncPrefs || loadSyncPrefs(), patch);
        saveSyncPrefs();
        syncSettingsModalUI();
      };
      if ($('btn-cfg-sync-open-account')) {
        $('btn-cfg-sync-open-account').addEventListener('click', () => {
          closeSettingsModal('replace');
          openAccountModal();
        });
      }
      if ($('btn-cfg-sync-now')) {
        $('btn-cfg-sync-now').addEventListener('click', async () => {
          const ok = await pushToGoogleDriveNow(true);
          if (!ok && hasValidGoogleToken()) {
            await syncFromGoogleDrive(true);
          }
          syncSettingsModalUI();
        });
      }
      if ($('cfg-sync-auto-edit')) {
        $('cfg-sync-auto-edit').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ autoSyncOnEdit: on }, on ? 'Sincronização automática a cada ajuste ativada.' : 'Sincronização automática pausada (use Sincronizar agora).');
        });
      }
      if ($('cfg-sync-on-open')) {
        $('cfg-sync-on-open').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ syncOnOpen: on }, on ? 'Sincronização ao abrir ativada.' : 'Sincronização ao abrir desativada.');
        });
      }
      if ($('cfg-sync-on-resume')) {
        $('cfg-sync-on-resume').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ syncOnResume: on }, on ? 'Atualização ao voltar para o app ativada.' : 'Atualização ao voltar para o app desativada.');
        });
      }
      if ($('cfg-sync-include-prefs')) {
        $('cfg-sync-include-prefs').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ includePrefsInBackup: on }, on ? 'Configurações incluídas no backup do Drive.' : 'Backup salvará apenas cifras e setlists.');
        });
      }
      if ($('cfg-sync-show-toast')) {
        $('cfg-sync-show-toast').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ showSyncToast: on }, on ? 'Notificações de sincronização ativadas.' : 'Sincronização silenciosa ativada.');
        });
      }

      // Listeners da categoria Tela inicial
      const applyHomePrefChange = (patch, toastMsg) => {
        state.homePrefs = Object.assign({}, state.homePrefs || loadHomePrefs(), patch);
        saveHomePrefs();
        syncSettingsModalUI();
        renderHome();
      };
      if ($('cfg-home-show-recent')) {
        $('cfg-home-show-recent').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyHomePrefChange({ showRecent: on }, on ? '"Últimas tocadas" visível na tela inicial.' : '"Últimas tocadas" oculto na tela inicial.');
        });
      }
      const setRecentDefaultCount = (count) => {
        const nextCount = count === 2 ? 2 : 4;
        const curExpanded = Math.round(Number((state.homePrefs && state.homePrefs.recentExpandedLimit) || 10));
        const nextExpanded = Math.max(nextCount, Math.min(20, curExpanded));
        if (nextExpanded <= nextCount) state.recentSongsExpanded = false;
        applyHomePrefChange({ recentDefaultCount: nextCount, recentExpandedLimit: nextExpanded });
      };
      if ($('btn-cfg-recent-count-2')) {
        $('btn-cfg-recent-count-2').addEventListener('click', () => setRecentDefaultCount(2));
      }
      if ($('btn-cfg-recent-count-4')) {
        $('btn-cfg-recent-count-4').addEventListener('click', () => setRecentDefaultCount(4));
      }
      const updateRecentExpandedLimit = (delta) => {
        const minCount = Number(state.homePrefs && state.homePrefs.recentDefaultCount) === 2 ? 2 : 4;
        const cur = Math.round(Number((state.homePrefs && state.homePrefs.recentExpandedLimit) || 10));
        const next = Math.max(minCount, Math.min(20, cur + delta));
        if (next <= minCount) state.recentSongsExpanded = false;
        applyHomePrefChange({ recentExpandedLimit: next });
      };
      if ($('btn-cfg-recent-limit-dec')) {
        $('btn-cfg-recent-limit-dec').addEventListener('click', () => updateRecentExpandedLimit(-2));
      }
      if ($('btn-cfg-recent-limit-inc')) {
        $('btn-cfg-recent-limit-inc').addEventListener('click', () => updateRecentExpandedLimit(2));
      }
      if ($('cfg-home-show-tabs')) {
        $('cfg-home-show-tabs').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          if (!on) state.homeTab = 'all';
          applyHomePrefChange({ showStyleTabs: on }, on ? 'Barra de estilos visível.' : 'Barra de estilos oculta.');
        });
      }
      if ($('cfg-home-show-stage')) {
        $('cfg-home-show-stage').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyHomePrefChange({ showStageBtn: on }, on ? 'Botão "Modo Palco" visível.' : 'Botão "Modo Palco" oculto.');
        });
      }
      const updatePlaylistsLimit = (delta) => {
        const cur = Math.round(Number((state.homePrefs && state.homePrefs.playlistsLimit) || 3));
        const next = Math.max(1, Math.min(10, cur + delta));
        state.playlistsPanelOpen = false;
        applyHomePrefChange({ playlistsLimit: next });
      };
      if ($('btn-cfg-pl-limit-dec')) {
        $('btn-cfg-pl-limit-dec').addEventListener('click', () => updatePlaylistsLimit(-1));
      }
      if ($('btn-cfg-pl-limit-inc')) {
        $('btn-cfg-pl-limit-inc').addEventListener('click', () => updatePlaylistsLimit(1));
      }
      const updateLooseSongsLimit = (delta) => {
        const cur = Math.round(Number((state.homePrefs && state.homePrefs.looseSongsLimit) || 3));
        const next = Math.max(1, Math.min(20, cur + delta));
        state.looseSongsExpanded = false;
        applyHomePrefChange({ looseSongsLimit: next });
      };
      if ($('btn-cfg-loose-limit-dec')) {
        $('btn-cfg-loose-limit-dec').addEventListener('click', () => updateLooseSongsLimit(-1));
      }
      if ($('btn-cfg-loose-limit-inc')) {
        $('btn-cfg-loose-limit-inc').addEventListener('click', () => updateLooseSongsLimit(1));
      }
      if ($('btn-cfg-home-reorder')) {
        $('btn-cfg-home-reorder').addEventListener('click', () => {
          enterHomeReorderMode();
        });
      }
      if ($('btn-cfg-home-order-reset')) {
        $('btn-cfg-home-order-reset').addEventListener('click', () => {
          state.homePrefs = Object.assign({}, state.homePrefs || loadHomePrefs(), { sectionOrder: HOME_SECTION_KEYS.slice() });
          saveHomePrefs();
          renderHome();
        });
      }
      if ($('btn-cfg-sort-freq')) {
        $('btn-cfg-sort-freq').addEventListener('click', () => {
          applyHomePrefChange({ sortMode: 'freq' }, 'Ordenação por mais usadas.');
        });
      }
      if ($('btn-cfg-sort-alpha')) {
        $('btn-cfg-sort-alpha').addEventListener('click', () => {
          applyHomePrefChange({ sortMode: 'alpha' }, 'Ordenação alfabética (A–Z).');
        });
      }

      if ($('drawer-settings')) {
        $('drawer-settings').addEventListener('click', () => {
          closeSideDrawer('replace');
          openSettingsModal();
        });
      }
      if ($('btn-close-settings-modal')) {
        $('btn-close-settings-modal').addEventListener('click', closeSettingsModal);
      }
      if ($('settings-backdrop')) {
        $('settings-backdrop').addEventListener('click', closeSettingsModal);
      }
      if ($('cfg-auto-scroll-open')) {
        syncSettingsModalUI();
        $('cfg-auto-scroll-open').addEventListener('change', (e) => {
          state.autoScrollOnOpen = !!e.target.checked;
          try {
            localStorage.setItem('ciframaster_auto_scroll_on_open', state.autoScrollOnOpen ? '1' : '0');
          } catch (err) {}
          syncSettingsModalUI();
        });
      }
      const updateAutoScrollDelay = (delta) => {
        const cur = Number.isFinite(Number(state.autoScrollDelaySec)) ? Math.round(Number(state.autoScrollDelaySec)) : 5;
        const next = Math.max(0, Math.min(30, cur + delta));
        state.autoScrollDelaySec = next;
        try {
          localStorage.setItem('ciframaster_auto_scroll_delay', String(next));
        } catch (err) {}
        syncSettingsModalUI();
      };
      if ($('btn-cfg-delay-dec')) {
        $('btn-cfg-delay-dec').addEventListener('click', () => updateAutoScrollDelay(-1));
      }
      if ($('btn-cfg-delay-inc')) {
        $('btn-cfg-delay-inc').addEventListener('click', () => updateAutoScrollDelay(1));
      }
}

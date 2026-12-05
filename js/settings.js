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

      function setSettingsSection(section) {
        currentSettingsSection = section || 'main';
        if (currentSettingsSection !== 'mic') stopCfgMicTest();
        const mainView = $('cfg-view-main');
        const homeView = $('cfg-view-home');
        const appView = $('cfg-view-appearance');
        const autoView = $('cfg-view-autoscroll');
        const micView = $('cfg-view-mic');
        const syncView = $('cfg-view-sync');
        const backBtn = $('btn-cfg-back');
        const titleEl = $('settings-modal-title');
        const isMain = currentSettingsSection === 'main';
        if (mainView) mainView.classList.toggle('view-hidden', !isMain);
        if (homeView) homeView.classList.toggle('view-hidden', currentSettingsSection !== 'home');
        if (appView) appView.classList.toggle('view-hidden', currentSettingsSection !== 'appearance');
        if (autoView) autoView.classList.toggle('view-hidden', currentSettingsSection !== 'autoscroll');
        if (micView) micView.classList.toggle('view-hidden', currentSettingsSection !== 'mic');
        if (syncView) syncView.classList.toggle('view-hidden', currentSettingsSection !== 'sync');
        if (backBtn) backBtn.classList.toggle('view-hidden', isMain);
        if (titleEl) {
          titleEl.textContent =
            currentSettingsSection === 'home'
              ? 'Tela inicial'
              : currentSettingsSection === 'appearance'
                ? 'Aparência da cifra'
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
          expandRecentByDefault: false,
          showStyleTabs: true,
          showStageBtn: true,
          playlistsLimit: 3,
          sortMode: 'freq',
        };
        const chkRecent = $('cfg-home-show-recent');
        const chkExpandRecent = $('cfg-home-expand-recent');
        const expandRecentRow = $('cfg-home-expand-recent-row');
        const chkTabs = $('cfg-home-show-tabs');
        const chkStage = $('cfg-home-show-stage');
        const plLimitVal = $('cfg-pl-limit-val');
        const btnPlDec = $('btn-cfg-pl-limit-dec');
        const btnPlInc = $('btn-cfg-pl-limit-inc');
        const btnSortFreq = $('btn-cfg-sort-freq');
        const btnSortAlpha = $('btn-cfg-sort-alpha');
        const showRecent = hp.showRecent !== false;
        const plLimit = Math.max(1, Math.min(10, Math.round(Number(hp.playlistsLimit) || 3)));
        const sortMode = hp.sortMode === 'alpha' ? 'alpha' : 'freq';

        if (chkRecent) chkRecent.checked = showRecent;
        if (chkExpandRecent) {
          chkExpandRecent.checked = !!hp.expandRecentByDefault;
          chkExpandRecent.disabled = !showRecent;
        }
        if (expandRecentRow) expandRecentRow.classList.toggle('is-disabled', !showRecent);
        if (chkTabs) chkTabs.checked = hp.showStyleTabs !== false;
        if (chkStage) chkStage.checked = hp.showStageBtn !== false;
        if (plLimitVal) plLimitVal.textContent = String(plLimit);
        if (btnPlDec) btnPlDec.disabled = plLimit <= 1;
        if (btnPlInc) btnPlInc.disabled = plLimit >= 10;
        if (btnSortFreq) btnSortFreq.classList.toggle('active', sortMode === 'freq');
        if (btnSortAlpha) btnSortAlpha.classList.toggle('active', sortMode === 'alpha');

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

        // Aparência da cifra
        const curSize = state.fontSize || DEFAULT_FONT_SIZE;
        const curWeight = state.fontWeight || DEFAULT_FONT_WEIGHT;
        const curFamily = state.fontFamily || 'roboto';
        const cfgPrev = $('cfg-cifra-preview');
        if (cfgPrev) {
          cfgPrev.style.fontSize = Math.min(20, Math.max(11, curSize * 0.85)) + 'px';
          cfgPrev.style.fontWeight = String(curWeight);
        }
        const cfgSizeSlider = $('cfg-font-size-slider');
        const cfgSizeVal = $('cfg-font-size-val');
        const cfgWeightSlider = $('cfg-font-weight-slider');
        const cfgWeightVal = $('cfg-font-weight-val');
        if (cfgSizeSlider) cfgSizeSlider.value = String(curSize);
        if (cfgSizeVal) cfgSizeVal.textContent = formatPxLabel(curSize);
        if (cfgWeightSlider) cfgWeightSlider.value = String(curWeight);
        if (cfgWeightVal) cfgWeightVal.textContent = String(curWeight);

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
              syncSettingsModalUI();
            });
          }
        }
      }

      function openSettingsModal(initialSection) {
        setSettingsSection(initialSection || 'main');
        syncSettingsModalUI();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        if (modal) modal.classList.add('open');
        if (bd) bd.classList.add('open');
      }

      function closeSettingsModal() {
        stopCfgMicTest();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        if (modal) modal.classList.remove('open');
        if (bd) bd.classList.remove('open');
      }


function initSettingsListeners() {
      if ($('btn-cfg-cat-home')) {
        $('btn-cfg-cat-home').addEventListener('click', () => {
          setSettingsSection('home');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-appearance')) {
        $('btn-cfg-cat-appearance').addEventListener('click', () => {
          setSettingsSection('appearance');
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
        if (toastMsg) showToast(toastMsg, 'info');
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
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      }
      if ($('cfg-font-size-slider')) {
        $('cfg-font-size-slider').addEventListener('input', (e) => {
          applyFontSize(parseFloat(e.target.value), false);
        });
        $('cfg-font-size-slider').addEventListener('change', (e) => {
          applyFontSize(parseFloat(e.target.value), true);
        });
      }
      if ($('cfg-font-weight-slider')) {
        $('cfg-font-weight-slider').addEventListener('input', (e) => {
          applyFontWeight(parseInt(e.target.value, 10));
          syncSettingsModalUI();
        });
      }
      document.querySelectorAll('[data-cfg-color-target]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.activeColorTarget = btn.dataset.cfgColorTarget;
          syncSettingsModalUI();
        });
      });
      if ($('btn-cfg-appearance-reset')) {
        $('btn-cfg-appearance-reset').addEventListener('click', () => {
          state.fontSize = DEFAULT_FONT_SIZE;
          state.fontWeight = DEFAULT_FONT_WEIGHT;
          state.fontColors = { lyrics: '', chords: '', sections: '' };
          applyFontFamily('roboto');
          applyReaderColors();
          saveFontPrefs();
          syncFontPop();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
          showToast('Aparência da cifra restaurada!', 'success');
        });
      }

      // Listeners da categoria Contas e sincronização
      const applySyncPrefChange = (patch, toastMsg) => {
        state.syncPrefs = Object.assign({}, state.syncPrefs || loadSyncPrefs(), patch);
        saveSyncPrefs();
        syncSettingsModalUI();
        if (toastMsg) showToast(toastMsg, 'info');
      };
      if ($('btn-cfg-sync-open-account')) {
        $('btn-cfg-sync-open-account').addEventListener('click', () => {
          closeSettingsModal();
          openAccountModal();
        });
      }
      if ($('btn-cfg-sync-now')) {
        $('btn-cfg-sync-now').addEventListener('click', async () => {
          showToast('Sincronizando com o Google Drive...', 'info');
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
          applySyncPrefChange({ includePrefsInBackup: on }, on ? 'Configurações incluídas no backup do Drive.' : 'Backup salvará apenas cifras e playlists.');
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
        if (toastMsg) showToast(toastMsg, 'info');
      };
      if ($('cfg-home-show-recent')) {
        $('cfg-home-show-recent').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyHomePrefChange({ showRecent: on }, on ? '"Últimas tocadas" visível na tela inicial.' : '"Últimas tocadas" oculto na tela inicial.');
        });
      }
      if ($('cfg-home-expand-recent')) {
        $('cfg-home-expand-recent').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          state.recentSongsExpanded = on;
          applyHomePrefChange({ expandRecentByDefault: on }, on ? '"Últimas tocadas" expandido em 2 colunas.' : '"Últimas tocadas" em modo compacto.');
        });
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
        state.playlistsExpanded = false;
        applyHomePrefChange({ playlistsLimit: next });
      };
      if ($('btn-cfg-pl-limit-dec')) {
        $('btn-cfg-pl-limit-dec').addEventListener('click', () => updatePlaylistsLimit(-1));
      }
      if ($('btn-cfg-pl-limit-inc')) {
        $('btn-cfg-pl-limit-inc').addEventListener('click', () => updatePlaylistsLimit(1));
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
          closeSideDrawer();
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
          showToast(state.autoScrollOnOpen ? 'Rolagem automática ao abrir ativada.' : 'Rolagem automática ao abrir desativada.');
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

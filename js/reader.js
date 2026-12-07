    // READER LOGIC
    function populateKeyAndCapoSelects() {
      const keyOptions = ALL_KEYS.map(k => `<option value="${k}">${k}</option>`).join('');
      $('ed-key').innerHTML = keyOptions;
      $('ed-trans-select').innerHTML = keyOptions;
      if (typeof SONG_TUNINGS !== 'undefined' && Array.isArray(SONG_TUNINGS)) {
        const tunOptions = SONG_TUNINGS.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`).join('');
        if ($('ed-tuning')) $('ed-tuning').innerHTML = tunOptions;
        if ($('adjust-song-tuning')) $('adjust-song-tuning').innerHTML = tunOptions;
      }
    }

    // PONTO ÚNICO DE ENTRADA DO REPRODUTOR.
    // Toda abertura de cifra (música solta, música dentro da playlist, ▶ Sequência,
    // 🔀 Aleatório, próxima/anterior e restauração do card) passa por aqui, então o
    // reprodutor sempre abre com: autorolagem rodando + card de rolagem aberto +
    // botões próxima/anterior apenas quando a origem é uma playlist.
    function getInitialTopScrollOffset() {
      return 0;
    }

    function getChordDiagramsScale() {
      const raw = Number(state.chordDiagramsScale);
      if (!Number.isFinite(raw)) return 1;
      const stepped = Math.round(raw * 20) / 20;
      return Math.max(0.6, Math.min(1, stepped));
    }

    function syncReaderTopLayout(opts) {
      const readerView = $('reader-view');
      const areaEl = $('reader-scroll-area');
      if (!readerView || !areaEl || readerView.classList.contains('view-hidden')) return;

      const scale = getChordDiagramsScale();
      document.documentElement.style.setProperty('--chord-diag-scale', String(scale));

      if (readerView.classList.contains('is-direct-edit-mode')) {
        readerView.style.removeProperty('--reader-scroll-top-pad');
        return;
      }

      const areaRect = areaEl.getBoundingClientRect();
      const topDock = $('floating-top-dock');
      const topbarHidden = readerView.classList.contains('player-hide-topbar')
        || !!(state.stageMode && state.stageCleanScreen && state.zenMode);
      let dockBottomRel = 0;
      if (topDock && !topbarHidden) {
        const dr = topDock.getBoundingClientRect();
        if (dr.height > 0) {
          dockBottomRel = Math.max(0, Math.ceil(dr.bottom - areaRect.top));
        }
      }

      const fontPx = (typeof getActiveReaderFontSize === 'function') ? getActiveReaderFontSize() : (state.fontSize || 17);
      const cifraGapPx = Math.round(12 + Math.max(0, fontPx - 10) * 0.45 + Math.max(0, scale - 0.6) * 8);
      readerView.style.setProperty('--inline-diagrams-gap', cifraGapPx + 'px');

      const fixedDiag = $('reader-chord-diagrams-fixed');
      const inlineDiag = $('reader-chord-diagrams-inline');
      const hasFixed = !!(fixedDiag && !fixedDiag.classList.contains('view-hidden'));
      const hasInline = !!(inlineDiag && !inlineDiag.classList.contains('view-hidden'));

      if (hasFixed) syncChordDiagramsTwoRows(fixedDiag);
      if (hasInline) syncChordDiagramsTwoRows(inlineDiag);

      if (hasFixed) {
        const fixedPadTop = dockBottomRel > 0 ? (dockBottomRel + 6) : 8;
        readerView.style.setProperty('--fixed-diagrams-top', fixedPadTop + 'px');
        void fixedDiag.offsetHeight;
        const fr = fixedDiag.getBoundingClientRect();
        const fixedBottomRel = Math.max(fixedPadTop + Math.round(86 * scale), Math.ceil(fr.bottom - areaRect.top));
        const totalTopPad = fixedBottomRel + cifraGapPx;
        readerView.style.setProperty('--reader-scroll-top-pad', totalTopPad + 'px');
      } else if (hasInline) {
        const inlineTopPad = dockBottomRel > 0 ? (dockBottomRel + 10) : 12;
        readerView.style.setProperty('--reader-scroll-top-pad', inlineTopPad + 'px');
      } else {
        const baseTopPad = dockBottomRel > 0 ? (dockBottomRel + cifraGapPx) : Math.max(16, cifraGapPx);
        readerView.style.setProperty('--reader-scroll-top-pad', baseTopPad + 'px');
      }

      const progTop = hasFixed
        ? Math.max(0, Math.ceil(fixedDiag.getBoundingClientRect().bottom - areaRect.top))
        : 0;
      readerView.style.setProperty('--reader-progress-top', progTop + 'px');

      if (opts && opts.resetScrollTop) {
        lastReaderScrollTop = 0;
        areaEl.scrollTop = 0;
      }
      syncReaderProgressBar();
      syncAllChordDiagramFades();
    }

    function syncReaderScrollTopButton() {
      const btn = $('btn-reader-scroll-top');
      const areaEl = $('reader-scroll-area');
      if (!btn || !areaEl) return;
      const readerHidden = !$('reader-view') || $('reader-view').classList.contains('view-hidden');
      if (readerHidden || state.directEditMode) {
        btn.classList.add('view-hidden');
        return;
      }
      const maxScroll = Math.max(0, areaEl.scrollHeight - areaEl.clientHeight);
      if (maxScroll < 180) {
        btn.classList.add('view-hidden');
        return;
      }
      const top = areaEl.scrollTop;
      const nearEnd = top >= maxScroll - 160 || (top / maxScroll) >= 0.78;
      const pausedFar = !state.isScrolling && !state.micScrollEnabled && top > 380;
      btn.classList.toggle('view-hidden', !(nearEnd || pausedFar));
    }

    let stageAutoHideTimer = null;

    function clearStageAutoHideTimer() {
      if (stageAutoHideTimer) {
        clearTimeout(stageAutoHideTimer);
        stageAutoHideTimer = null;
      }
    }

    function scheduleStageAutoHideControls() {
      clearStageAutoHideTimer();
      if (!(state.stageMode && state.stageAutoHideControls)) return;
      if (state.directEditMode || state.zenMode) return;
      const rv = $('reader-view');
      if (!rv || rv.classList.contains('view-hidden')) return;
      const delayMs = Math.max(3, Math.min(30, parseInt(state.stageAutoHideSec, 10) || 5)) * 1000;
      stageAutoHideTimer = setTimeout(() => {
        stageAutoHideTimer = null;
        if (!(state.stageMode && state.stageAutoHideControls)) return;
        if (state.directEditMode || state.zenMode) return;
        const rvNow = $('reader-view');
        if (!rvNow || rvNow.classList.contains('view-hidden')) return;
        const anyPopOpen = !!($('ctrl-pop-backdrop') && !$('ctrl-pop-backdrop').classList.contains('view-hidden'));
        const scrollOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
        if (anyPopOpen || scrollOpen) return;
        setReaderZenMode(true);
      }, delayMs);
    }

    function setReaderZenMode(enabled) {
      const next = !!enabled && !state.directEditMode;
      state.zenMode = next;
      if (next) clearStageAutoHideTimer();
      const rv = $('reader-view');
      if (rv) {
        rv.classList.toggle('is-zen-mode', next);
        rv.classList.toggle('is-stage-clean', !!(state.stageMode && state.stageCleanScreen));
      }
      syncReaderScrollTopButton();
      if (state.stageMode && state.stageCleanScreen) {
        syncReaderTopLayout();
      }
    }

    function toggleReaderZenMode() {
      setReaderZenMode(!state.zenMode);
    }

    function syncReaderProgressBar() {
      const fill = $('reader-progress-fill');
      const areaEl = $('reader-scroll-area');
      if (!fill || !areaEl) return;
      const maxScroll = Math.max(0, areaEl.scrollHeight - areaEl.clientHeight);
      const pct = maxScroll > 2 ? Math.max(0, Math.min(100, (areaEl.scrollTop / maxScroll) * 100)) : 0;
      fill.style.width = pct.toFixed(1) + '%';
      syncReaderScrollTopButton();
      if (typeof syncStageEarlyNextBanner === 'function') syncStageEarlyNextBanner(pct);
    }

    function syncChordDiagramsTwoRows(barEl) {
      if (!barEl || barEl.classList.contains('view-hidden')) return;
      const cards = barEl.querySelectorAll('.chord-mini-card');
      const count = cards.length;
      const wantTwoRows = !!state.chordDiagramsTwoRows;
      if (!wantTwoRows || count <= 2) {
        barEl.classList.remove('is-two-rows');
        barEl.style.removeProperty('--chord-diag-two-row-cols');
        return;
      }
      const scale = getChordDiagramsScale();
      const cs = window.getComputedStyle(barEl);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const availW = Math.max(200, (barEl.clientWidth || window.innerWidth || 360) - padX);
      const cardW = Math.max(44, 74 * scale);
      const gapX = Math.max(4, 8 * scale);
      const maxPerRow = Math.max(2, Math.floor((availW + gapX) / (cardW + gapX)));
      if (count > maxPerRow) {
        const cols = Math.max(maxPerRow, Math.ceil(count / 2));
        barEl.classList.remove('is-grid');
        barEl.classList.add('is-two-rows');
        barEl.style.setProperty('--chord-diag-two-row-cols', String(cols));
      } else {
        barEl.classList.remove('is-two-rows');
        barEl.style.removeProperty('--chord-diag-two-row-cols');
      }
    }

    function applyChordDiagramsTwoRows(enabled, shouldSave) {
      state.chordDiagramsTwoRows = !!enabled;
      if (shouldSave !== false) saveFontPrefs();
      if (!$('reader-view').classList.contains('view-hidden')) {
        renderReader();
      }
      if (typeof syncAdjustPop === 'function') syncAdjustPop();
    }

    function syncChordDiagramsFadeMask(barEl) {
      if (!barEl || barEl.classList.contains('view-hidden') || barEl.classList.contains('is-grid')) {
        if (barEl) barEl.classList.remove('has-overflow-left', 'has-overflow-right');
        return;
      }
      const maxL = Math.max(0, barEl.scrollWidth - barEl.clientWidth);
      barEl.classList.toggle('has-overflow-left', maxL > 6 && barEl.scrollLeft > 4);
      barEl.classList.toggle('has-overflow-right', maxL > 6 && barEl.scrollLeft < maxL - 4);
    }

    function syncAllChordDiagramFades() {
      syncChordDiagramsFadeMask($('reader-chord-diagrams-fixed'));
      syncChordDiagramsFadeMask($('reader-chord-diagrams-inline'));
      syncChordDiagramsFadeMask($('online-prev-diagrams'));
    }

    function renderReaderSongMetaBar(song) {
      const bar = $('reader-song-meta-bar');
      if (!bar) return;
      if (!song || state.directEditMode) {
        bar.innerHTML = '';
        bar.classList.add('view-hidden');
        return;
      }
      const tuningId = (song.tuning || '').trim();
      const noteText = (song.notes || '').trim();
      const parts = [];
      if (tuningId) {
        const meta = (typeof getSongTuningMeta === 'function') ? getSongTuningMeta(tuningId) : { shortLabel: tuningId, presetId: tuningId };
        parts.push(`<button type="button" class="reader-meta-chip reader-meta-chip-tuning" data-meta-tuner="${escapeHtml(meta.presetId || 'guitar_std')}" title="Abrir afinador em ${escapeHtml(meta.shortLabel)}"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v7a3 3 0 0 0 6 0V3"/><path d="M12 13v8"/><path d="M9 21h6"/></svg><span>Afinação: ${escapeHtml(meta.shortLabel)}</span></button>`);
      }
      if (noteText) {
        parts.push(`<button type="button" class="reader-meta-chip reader-meta-chip-note" data-meta-edit-note="1" title="Editar anotação rápida"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>${escapeHtml(noteText)}</span></button>`);
      }
      const refUrl = (song.refUrl || '').trim();
      if (refUrl && /^https?:\/\//i.test(refUrl)) {
        const refLbl = (typeof getRefUrlLabel === 'function') ? getRefUrlLabel(refUrl) : 'Referência';
        parts.push(`<a class="reader-meta-chip reader-meta-chip-ref" href="${escapeHtml(refUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir referência musical (${escapeHtml(refLbl)})"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg><span>${escapeHtml(refLbl)}</span></a>`);
      }
      if (!parts.length) {
        bar.innerHTML = '';
        bar.classList.add('view-hidden');
        return;
      }
      bar.innerHTML = parts.join('');
      bar.classList.remove('view-hidden');
    }

    function resumeLastSession() {
      const s = getActiveResumeSession();
      if (!s) {
        renderHome();
        return;
      }
      const pp = state.playerPrefs || loadPlayerPrefs();
      const willRestoreScroll = pp.resumeRestoreScroll !== false && Number.isFinite(Number(s.scrollTop)) && Number(s.scrollTop) > 0;
      openSongReader(s.songId, s.playlistId || null, s.playlistIdx || 0, {
        autoscroll: false,
        keepScrollMenuOpen: false,
        keepMinimized: false,
        skipInitialScrollReset: willRestoreScroll
      });
      if (s.liveKey) state.liveKey = s.liveKey;
      state.liveCapo = Number.isFinite(Number(s.liveCapo)) ? Number(s.liveCapo) : 0;
      if (Number.isFinite(Number(s.scrollSpeed))) {
        setScrollSpeed(Number(s.scrollSpeed), true);
      }
      renderReader();
      if (pp.resumeRestoreScroll !== false && Number.isFinite(Number(s.scrollTop)) && Number(s.scrollTop) > 0) {
        requestAnimationFrame(() => {
          const areaEl = $('reader-scroll-area');
          if (areaEl) areaEl.scrollTop = Number(s.scrollTop);
        });
      }
      if (pp.resumeAutoScroll !== false) {
        const delaySec = Number.isFinite(Number(pp.resumeScrollDelaySec))
          ? Math.max(0, Math.min(15, Math.round(Number(pp.resumeScrollDelaySec))))
          : 3;
        startAutoScroll(delaySec === 0, false, true, delaySec);
      }

    }

    function resumeActivePlaylistSession(plId) {
      const ses = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
      if (!ses || (plId && ses.playlistId !== plId)) {
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        return;
      }
      const pl = state.playlists.find(p => p.id === ses.playlistId);
      if (!pl) {
        if (typeof clearActivePlaylistSession === 'function') clearActivePlaylistSession();
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        return;
      }
      const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
      const idx = Math.max(0, validIds.indexOf(ses.songId));
      const targetSongId = validIds[idx] || ses.songId;
      state.sequenceEnabled = !!ses.sequenceEnabled;
      state.shuffleEnabled = !!ses.shuffleEnabled;
      openPlaylistAsPlayer(targetSongId, pl.id, idx);
      if (ses.shuffleEnabled && Array.isArray(ses.shuffleOrder) && ses.shuffleOrder.length === validIds.length) {
        state.shuffleOrder = [...ses.shuffleOrder];
        state.shufflePos = Math.max(0, Math.min(validIds.length - 1, Number(ses.shufflePos) || 0));
      }
      if (ses.liveKey) state.liveKey = ses.liveKey;
      state.liveCapo = Number.isFinite(Number(ses.liveCapo)) ? Number(ses.liveCapo) : 0;
      if (Number.isFinite(Number(ses.scrollSpeed))) {
        setScrollSpeed(Number(ses.scrollSpeed), true);
      }
      renderReader();
      if (Number.isFinite(Number(ses.scrollTop)) && Number(ses.scrollTop) > 0) {
        requestAnimationFrame(() => {
          const areaEl = $('reader-scroll-area');
          if (areaEl) areaEl.scrollTop = Number(ses.scrollTop);
        });
      }
    }

    function openSongAsPlayer(songId, playlistId, playlistIdx) {
      const stageMode = !!state.stageMode;
      const sMode = stageMode ? (state.stageScrollMode || 'padrao') : 'padrao';
      const cleanStage = !!(stageMode && state.stageCleanScreen);
      const startMin = stageMode;
      const skipCd = !!(stageMode && !state.stageWaitBeforeScroll);
      const autoStart = stageMode
        ? (sMode === 'padrao' && !!state.autoScrollOnOpen)
        : !!state.autoScrollOnOpen;
      const startSmart = stageMode && sMode === 'inteligente';
      openSongReader(songId, playlistId, playlistIdx, {
        autoscroll: autoStart,
        keepScrollMenuOpen: autoStart ? !startMin : false,
        keepMinimized: startMin,
        skipCountdown: skipCd
      });
      if (startSmart) {
        setScrollModeUI(true);
        setTimeout(() => {
          if ($('reader-view').classList.contains('view-hidden')) return;
          toggleMicAutoScroll(true);
          if (cleanStage) setReaderZenMode(true);
          else scheduleStageAutoHideControls();
        }, 80);
      }
    }

    function openPlaylistAsPlayer(songId, playlistId, playlistIdx) {
      const plp = state.playlistPrefs || loadPlaylistPrefs();
      const stageMode = !!state.stageMode;
      const sMode = stageMode ? (state.stageScrollMode || 'padrao') : 'padrao';
      const shouldScroll = stageMode
        ? (sMode === 'padrao')
        : (plp.autoScroll !== false);
      const startSmart = stageMode && sMode === 'inteligente';
      const cleanStage = !!(stageMode && state.stageCleanScreen);
      const startMin = stageMode;
      const useDelay = stageMode
        ? !!state.stageWaitBeforeScroll
        : (plp.startDelayEnabled !== false);
      const delaySec = stageMode
        ? (Number.isFinite(Number(state.autoScrollDelaySec)) ? Math.max(0, Math.round(Number(state.autoScrollDelaySec))) : 5)
        : Math.max(1, Math.min(30, Math.round(Number(plp.startDelaySec) || 5)));
      if (typeof setScrollModeUI === 'function') setScrollModeUI(startSmart);
      openSongReader(songId, playlistId, playlistIdx, {
        autoscroll: shouldScroll,
        keepScrollMenuOpen: shouldScroll ? !startMin : false,
        keepMinimized: startMin,
        skipCountdown: !useDelay || delaySec <= 0,
        customDelaySec: useDelay ? delaySec : 0
      });
      if (startSmart) {
        setTimeout(() => {
          if ($('reader-view').classList.contains('view-hidden')) return;
          toggleMicAutoScroll(true);
          if (cleanStage) setReaderZenMode(true);
          else scheduleStageAutoHideControls();
        }, 80);
      }
    }

    function openSongReader(songId, playlistId, playlistIdx, opts) {
      const song = state.songs.find(s => s.id === songId);
      if (!song) return;

      const keepHidden = !!(opts && opts.keepHidden);
      const wantScroll = !(opts && opts.autoscroll === false);
      const skipInitialScrollReset = !!(opts && opts.skipInitialScrollReset);
      const keepMinimized = !!(opts && opts.keepMinimized);
      const skipCountdown = !!(opts && opts.skipCountdown);
      const customDelaySec = (opts && typeof opts.customDelaySec === 'number') ? opts.customDelaySec : undefined;
      const cardOpen = keepMinimized ? false : !(opts && opts.keepScrollMenuOpen === false);

      stopStageNextCountdown();
      if (typeof closeStageSetlistDrawer === 'function') closeStageSetlistDrawer();
      if (typeof stopStageVisualBpmFlash === 'function') stopStageVisualBpmFlash();
      stopAutoScroll();
      recordRecentSong(song.id);
      if (playlistId) recordRecentPlaylist(playlistId);
      state.currentSongId = song.id;
      state.currentPlaylistId = playlistId || null;
      state.currentPlaylistIndex = playlistIdx || 0;
      if (playlistId && state.shuffleEnabled) {
        buildShuffleQueue(playlistId, state.currentPlaylistIndex);
      } else {
        state.shuffleOrder = [];
        state.shufflePos = 0;
      }
      state.liveKey = song.key || detectKeyFromContent(song.content);
      state.liveCapo = song.capo || 0;
      state.liveModified = false;
      state.readerDidScroll = false;
      setReaderZenMode(false);
      if (Number.isFinite(Number(song.scrollSpeed))) {
        setScrollSpeed(Number(song.scrollSpeed), true);
      }
      state.directEditMode = null;
      state.directDraftContent = null;
      state.directDirty = false;
      state.directUndoStack = [];
      state.directRedoStack = [];
      state.activeDirectChord = null;
      state.inlineEditingLineIdx = null;
      state.sessionHideDiagrams = null;
      state.sessionHideIntro = null;
      state.sessionHideTabs = null;
      state.pendingAdjustHideKind = null;
      const wasReaderOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      hidePencilPopups(true);
      syncEditButtonAppearance();

      if (typeof cancelHideAnim === 'function') cancelHideAnim($('reader-view'));
      $('home-view').classList.add('view-hidden');
      $('reader-view').classList.remove('view-hidden');
      if (!wasReaderOpen) pushNav('reader');

      if (!keepHidden && !wantScroll && !keepMinimized && !cardOpen) {
        expandControlsBar();
      }
      renderReader();
      collapseTopBar();
      fitLyricsToScreen($('cifra-content').textContent);
      syncReaderTopLayout({ resetScrollTop: !skipInitialScrollReset });
      requestAnimationFrame(() => {
        if (!$('reader-view').classList.contains('view-hidden')) {
          collapseTopBar();
          syncReaderTopLayout({ resetScrollTop: !skipInitialScrollReset });
        }
      });
      const bandEl = $('reader-focus-band');
      if (bandEl) bandEl.classList.add('active');

      if (typeof syncMetronomeWithCurrentSong === 'function') syncMetronomeWithCurrentSong(song);
      syncStageWakeLock();
      syncScrollPopPlaylistNav();
      if (wantScroll) {
        startAutoScroll(skipCountdown, cardOpen, keepMinimized, customDelaySec);
      } else if (cardOpen) {
        showScrollCardLayout();
      } else if (keepMinimized) {
        collapseControlsBar(false);
        $('reader-controls').classList.add('collapsed');
        $('floating-controls-dock').classList.add('visible');
        syncFloatingScrollControls();
        syncMiniExpandScrollButton();
        syncCountdownBadgePosition();
      }
      if (state.stageMode && state.stageCleanScreen) {
        setReaderZenMode(true);
      } else if (state.stageMode && state.stageAutoHideControls) {
        scheduleStageAutoHideControls();
      }
      if (state.stageMode && state.stageAutoFullscreen && !document.fullscreenElement) {
        const rvFs = $('reader-view');
        if (rvFs && typeof rvFs.requestFullscreen === 'function') {
          rvFs.requestFullscreen().catch(() => {});
        }
      }
    }

    function closeReader(skipHistory) {
      // Só salva em "Continuar tocando" se a cifra realmente rolou (Padrão ou Automático/Inteligente)
      const activeSong = state.songs.find(s => s.id === state.currentSongId);
      const readerVisibleNow = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      const scrollArea = $('reader-scroll-area');
      const curScrollTop = scrollArea ? Math.round(scrollArea.scrollTop) : 0;
      if (activeSong && readerVisibleNow && state.currentPlaylistId && (state.sequenceEnabled || state.shuffleEnabled || state.stageMode)) {
        if (typeof saveActivePlaylistSession === 'function') {
          saveActivePlaylistSession({
            playlistId: state.currentPlaylistId,
            songId: activeSong.id,
            playlistIdx: Number(state.currentPlaylistIndex) || 0,
            sequenceEnabled: !!state.sequenceEnabled,
            shuffleEnabled: !!state.shuffleEnabled,
            shuffleOrder: Array.isArray(state.shuffleOrder) ? [...state.shuffleOrder] : [],
            shufflePos: Number(state.shufflePos) || 0,
            liveKey: state.liveKey || activeSong.key || 'C',
            liveCapo: Number(state.liveCapo) || 0,
            scrollSpeed: Number(state.scrollSpeed) || 3,
            scrollTop: curScrollTop,
            savedAt: Date.now()
          });
        }
      }
      state.readerDidScroll = false;
      setReaderZenMode(false);
      if (typeof closeMetronomeView === 'function') {
        closeMetronomeView(true, true);
      } else if (typeof stopMetronome === 'function') {
        stopMetronome();
      }
      stopStageNextCountdown();
      if (typeof closeStageSetlistDrawer === 'function') closeStageSetlistDrawer();
      if (typeof stopStageVisualBpmFlash === 'function') stopStageVisualBpmFlash();
      releaseStageWakeLock();
      state.directEditMode = null;
      closeCtrlPops(true);
      stopMicAutoScroll(true);
      stopAutoScroll();
      $('floating-controls-dock').classList.remove('visible');
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      const rvEl = $('reader-view');
      rvEl.classList.remove('is-fullscreen', 'has-fixed-chord-diagrams');
      if ($('reader-chord-diagrams-fixed')) $('reader-chord-diagrams-fixed').classList.add('view-hidden');
      if ($('reader-chord-diagrams-inline')) $('reader-chord-diagrams-inline').classList.add('view-hidden');
      $('home-view').classList.remove('view-hidden');
      state.searchQuery = '';
      const hs = $('home-search');
      if (hs) hs.value = '';
      const hsp = $('home-search-popup');
      if (hsp) { hsp.classList.add('view-hidden'); hsp.innerHTML = ''; }
      const hsb = $('home-search-backdrop');
      if (hsb) hsb.classList.add('view-hidden');
      $('home-view').classList.remove('is-repertoire-searching');
      const homeCancel = $('home-cancel-search');
      if (homeCancel) homeCancel.classList.add('view-hidden');
      if (hs) hs.setAttribute('aria-expanded', 'false');
      if (skipHistory !== true) {
        if (typeof popNavTo === 'function') popNavTo('reader');
        else popNav('reader');
      }
      renderHome({ skipEntryAnim: true });
      if (typeof hideWithAnim === 'function' && !rvEl.classList.contains('view-hidden')) {
        hideWithAnim(rvEl, 170);
      } else {
        rvEl.classList.add('view-hidden');
      }
    }

    function renderReader() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;

      const baseKey = song.key || detectKeyFromContent(song.content);
      const baseIdx = parseKeyRoot(baseKey).idx;
      const targetIdx = parseKeyRoot(state.liveKey).idx;
      const keyShift = ((targetIdx - baseIdx) % 12 + 12) % 12;
      const capoShift = -state.liveCapo;
      const totalShift = keyShift + capoShift;

      const shapeKey = transposeKeyName(state.liveKey, capoShift);
      const sourceContent = (state.directDraftContent !== null && (state.directEditMode || state.directDirty))
        ? state.directDraftContent
        : song.content;
      const displayContent = transposeContent(sourceContent, totalShift, shapeKey);

      syncFloatingTopTitle();

      $('reader-key-val').textContent = state.liveKey || 'C';
      $('reader-capo-val').textContent = state.liveCapo > 0 ? `${state.liveCapo}ª` : '0';
      if ($('mini-key-val')) $('mini-key-val').textContent = state.liveKey || 'C';
      if ($('mini-capo-val')) $('mini-capo-val').textContent = state.liveCapo > 0 ? `C${state.liveCapo}` : 'C0';
      $('reader-capo-val').classList.toggle('view-hidden', !(state.liveCapo > 0));
      syncCtrlPops(song, baseKey);

      updateFloatingActionRowVisibility();

      // Render lines with clickable chords & paired wrapping so chords stay aligned
      function renderClickableChordSegment(seg, lineIdx, occOffset) {
        const regex = /\S+/g;
        let m, last = 0, out = '', occ = occOffset || 0;
        while ((m = regex.exec(seg)) !== null) {
          if (m.index > last) out += escapeHtml(seg.slice(last, m.index));
          const tok = m[0];
          if (isChordToken(tok)) {
            const isSelDirect = !!state.directEditMode && state.activeDirectChord &&
              state.activeDirectChord.lineIdx === lineIdx && state.activeDirectChord.occ === occ;
            out += `<span class="chord-clickable${isSelDirect ? ' direct-chord-selected' : ''}" data-line="${lineIdx}" data-occ="${occ}" data-chord="${escapeHtml(tok)}">${escapeHtml(tok)}</span>`;
            occ++;
          } else {
            out += escapeHtml(tok);
          }
          last = m.index + tok.length;
        }
        if (last < seg.length) out += escapeHtml(seg.slice(last));
        return { html: out, nextOcc: occ };
      }

      function renderSingleChordLineHtml(cleanLine, lineIdx, occOffset) {
        const startOcc = occOffset || 0;
        const mTag = cleanLine.match(/^(\s*\[[^\]]+\])(.*)$/);
        if (mTag) {
          const segRes = renderClickableChordSegment(mTag[2], lineIdx, startOcc);
          return {
            html: `<div class="chord-line"><span class="section-line stage-note-highlight">${escapeHtml(mTag[1])}</span>${segRes.html}</div>`,
            nextOcc: segRes.nextOcc
          };
        }
        const segRes = renderClickableChordSegment(cleanLine, lineIdx, startOcc);
        return {
          html: `<div class="chord-line">${segRes.html}</div>`,
          nextOcc: segRes.nextOcc
        };
      }

      function formatStageLyricHtml(lineText) {
        if (!lineText) return '&nbsp;';
        if (!(state.stageMode && state.stageHighlightNotes !== false && !state.directEditMode)) {
          return escapeHtml(lineText);
        }
        const trimmed = lineText.trim();
        if (/^\([^()]{2,90}\)$/.test(trimmed)) {
          return `<span class="stage-note-highlight">${escapeHtml(lineText)}</span>`;
        }
        if (lineText.includes('[')) {
          const parts = lineText.split(/(\[[^\]]+\])/g);
          return parts.map(part => {
            if (/^\[[^\]]+\]$/.test(part)) {
              return `<span class="stage-note-highlight">${escapeHtml(part)}</span>`;
            }
            return escapeHtml(part);
          }).join('');
        }
        return escapeHtml(lineText);
      }

      const readerViewEl = $('reader-view');
      if (readerViewEl) {
        readerViewEl.classList.toggle('is-direct-edit-mode', !!state.directEditMode);
        readerViewEl.classList.toggle('is-stage-reader', !!state.stageMode);
        readerViewEl.classList.toggle('stage-highlight-notes', !!(state.stageMode && state.stageHighlightNotes !== false));
      }
      const scrollAreaEl = $('reader-scroll-area');
      if (scrollAreaEl) scrollAreaEl.classList.toggle('is-direct-editing', !!state.directEditMode);
      if (typeof applyPlayerPrefs === 'function') applyPlayerPrefs();
      syncReaderZoomButtonsUI();
      const effectiveFontSize = getActiveReaderFontSize();
      const rawLines = displayContent.split('\n');
      const maxWrapCols = getScreenChordCols(effectiveFontSize);

      const renderedBlocks = [];
      let idxLine = 0;
      const inDirectEdit = !!state.directEditMode;
      const hiddenLineSet = new Set();
      if (!inDirectEdit) {
        const hideIntro = (typeof getEffectiveHideIntroForSong === 'function') ? getEffectiveHideIntroForSong(song) : !!song.hideIntro;
        const hideTabs = (typeof getEffectiveHideTabsForSong === 'function') ? getEffectiveHideTabsForSong(song) : !!song.hideTabs;
        if (hideIntro && typeof getIntroSoloLineIndices === 'function') {
          getIntroSoloLineIndices(displayContent).forEach(i => hiddenLineSet.add(i));
        }
        if (hideTabs && typeof getTabLineIndices === 'function') {
          getTabLineIndices(displayContent).forEach(i => hiddenLineSet.add(i));
        }
      }
      let prevWasEmpty = false;
      const pushBlock = (rawIdx, kind, innerHtml, sStart, sEnd, extraAttrs) => {
        const sliceAttrs = (typeof sStart === 'number' && typeof sEnd === 'number')
          ? ` data-slice-start="${sStart}" data-slice-end="${sEnd}"`
          : '';
        const extra = extraAttrs ? ` ${extraAttrs}` : '';
        renderedBlocks.push(`<div class="cifra-row-block" data-raw-line="${rawIdx}" data-line-kind="${kind}"${sliceAttrs}${extra}>${innerHtml}</div>`);
      };
      while (idxLine < rawLines.length) {
        if (hiddenLineSet.has(idxLine)) {
          idxLine++;
          continue;
        }
        const cleanLine = normalizeLineChars(rawLines[idxLine]);
        if (!inDirectEdit && cleanLine.trim() === '') {
          if (prevWasEmpty || renderedBlocks.length === 0) {
            idxLine++;
            continue;
          }
          prevWasEmpty = true;
        } else {
          prevWasEmpty = false;
        }
        if (/^\s*\[[^\]]+\]\s*$/.test(cleanLine)) {
          pushBlock(idxLine, 'section', `<div class="section-line stage-note-highlight">${escapeHtml(cleanLine)}</div>`);
          idxLine++;
          continue;
        }

        if (isChordLine(cleanLine)) {
          const nextLine = (idxLine + 1 < rawLines.length && !hiddenLineSet.has(idxLine + 1)) ? normalizeLineChars(rawLines[idxLine + 1]) : '';
          const hasLyricBelow = nextLine.trim() !== '' && !isChordLine(nextLine) && !/^\s*\[[^\]]+\]\s*$/.test(nextLine);
          const chordLen = cleanLine.replace(/\s+$/, '').length;
          const lyricLen = hasLyricBelow ? nextLine.replace(/\s+$/, '').length : 0;
          const longerThanScreen = chordLen > maxWrapCols || lyricLen > maxWrapCols;

          if (hasLyricBelow && longerThanScreen) {
            const pairs = wrapPairedLines(cleanLine, nextLine, maxWrapCols);
            let chordOcc = 0;
            for (const p of pairs) {
              if (p.chord.trim()) {
                const res = renderSingleChordLineHtml(p.chord, idxLine, chordOcc);
                chordOcc = res.nextOcc;
                pushBlock(idxLine, 'chord', res.html, p.start, p.end);
              } else if (inDirectEdit) {
                pushBlock(idxLine, 'chord', `<div class="chord-line">&nbsp;</div>`, p.start, p.end);
              }
              pushBlock(idxLine + 1, 'lyric', `<div>${p.lyric === '' ? '&nbsp;' : formatStageLyricHtml(p.lyric)}</div>`, p.start, p.end);
            }
            idxLine += 2;
            continue;
          }

          if (chordLen > maxWrapCols) {
            const pairs = wrapPairedLines(cleanLine, '', maxWrapCols);
            let chordOcc = 0;
            for (const p of pairs) {
              if (p.chord.trim() || inDirectEdit) {
                let cHtml = `<div class="chord-line">&nbsp;</div>`;
                if (p.chord.trim()) {
                  const res = renderSingleChordLineHtml(p.chord, idxLine, chordOcc);
                  chordOcc = res.nextOcc;
                  cHtml = res.html;
                }
                pushBlock(idxLine, 'chord', cHtml, p.start, p.end);
              }
            }
            idxLine++;
            continue;
          }

          pushBlock(idxLine, 'chord', renderSingleChordLineHtml(cleanLine, idxLine, 0).html);
          idxLine++;
          continue;
        }

        const kind = cleanLine.trim() === '' ? 'empty' : 'lyric';
        const prevRawLine = idxLine > 0 ? normalizeLineChars(rawLines[idxLine - 1]) : '';
        const prevIsChord = idxLine > 0 && isChordLine(prevRawLine);
        if (cleanLine.replace(/\s+$/, '').length > maxWrapCols) {
          const wrappedLyrics = wrapPairedLines('', cleanLine, maxWrapCols);
          wrappedLyrics.forEach((wl, wIdx) => {
            if (inDirectEdit && kind === 'lyric' && (wIdx > 0 || !prevIsChord)) {
              pushBlock(idxLine, 'chord-slot', `<div class="chord-line">&nbsp;</div>`, wl.start, wl.end, `data-for-lyric-line="${idxLine}"`);
            }
            pushBlock(idxLine, kind, `<div>${wl.lyric === '' ? '&nbsp;' : formatStageLyricHtml(wl.lyric)}</div>`, wl.start, wl.end);
          });
        } else {
          if (inDirectEdit && kind === 'lyric' && !prevIsChord) {
            pushBlock(idxLine, 'chord-slot', `<div class="chord-line">&nbsp;</div>`, undefined, undefined, `data-for-lyric-line="${idxLine}"`);
          }
          pushBlock(idxLine, kind, `<div>${cleanLine === '' ? '&nbsp;' : formatStageLyricHtml(cleanLine)}</div>`);
        }
        idxLine++;
      }

      const linesHtml = renderedBlocks.join('');

      // Renderiza formas de acordes (diagramas) no topo da cifra ou fixo na tela (respeitando Modo Palco e Ajustes)
      const fixedDiagEl = $('reader-chord-diagrams-fixed');
      const inlineDiagEl = $('reader-chord-diagrams-inline');
      const shouldShowDiagrams = !state.directEditMode && (
        (typeof getEffectiveDiagramsEnabledForSong === 'function')
          ? getEffectiveDiagramsEnabledForSong(song)
          : ((state.stageMode ? (state.stageShowChordDiagrams !== false) : (state.showChordDiagrams !== false)) && song.showChordDiagrams !== false)
      );
      const visibleDisplayContent = hiddenLineSet.size > 0
        ? rawLines.filter((_, i) => !hiddenLineSet.has(i)).join('\n')
        : displayContent;
      const diagHtml = (shouldShowDiagrams && typeof renderChordDiagramsStripHtml === 'function')
        ? renderChordDiagramsStripHtml(visibleDisplayContent)
        : '';
      const activeDiagPos = state.stageMode
        ? (state.stageChordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll')
        : (state.chordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll');
      const activeDiagLayout = state.stageMode
        ? (state.stageChordDiagramsLayout === 'grid' ? 'grid' : 'strip')
        : (state.chordDiagramsLayout === 'grid' ? 'grid' : 'strip');
      const isFixedDiag = activeDiagPos === 'fixed';
      const isGridDiag = activeDiagLayout === 'grid';
      if (diagHtml && isFixedDiag && fixedDiagEl) {
        fixedDiagEl.innerHTML = diagHtml;
        fixedDiagEl.classList.remove('view-hidden');
        if (inlineDiagEl) { inlineDiagEl.classList.add('view-hidden'); inlineDiagEl.innerHTML = ''; }
        if (readerViewEl) readerViewEl.classList.add('has-fixed-chord-diagrams');
      } else if (diagHtml && inlineDiagEl) {
        inlineDiagEl.innerHTML = diagHtml;
        inlineDiagEl.classList.toggle('is-grid', isGridDiag && !state.chordDiagramsTwoRows);
        inlineDiagEl.classList.remove('view-hidden');
        if (fixedDiagEl) { fixedDiagEl.classList.add('view-hidden'); fixedDiagEl.innerHTML = ''; }
        if (readerViewEl) readerViewEl.classList.remove('has-fixed-chord-diagrams');
      } else {
        if (fixedDiagEl) { fixedDiagEl.classList.add('view-hidden'); fixedDiagEl.innerHTML = ''; }
        if (inlineDiagEl) { inlineDiagEl.classList.add('view-hidden'); inlineDiagEl.innerHTML = ''; }
        if (readerViewEl) readerViewEl.classList.remove('has-fixed-chord-diagrams');
      }

      renderReaderSongMetaBar(song);
      activeInlineCommit = null;
      const cifraEl = $('cifra-content');
      cifraEl.innerHTML = linesHtml;
      cifraEl.classList.toggle('reader-direct-chords', state.directEditMode === 'chords');
      cifraEl.classList.toggle('reader-direct-lyrics', state.directEditMode === 'lyrics');
      renderPlacedChordsOnReader();
      cifraEl.style.fontSize = effectiveFontSize + 'px';
      cifraEl.style.fontWeight = String(state.fontWeight || 500);

      // Playlist mini nav controls
      if (state.currentPlaylistId) {
        const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
        if (pl) {
          const validSongs = pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
          const canPrev = state.currentPlaylistIndex > 0 || (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0);
          const canNext = state.shuffleEnabled ? validSongs.length > 1 : state.currentPlaylistIndex < validSongs.length - 1;
          $('mini-pl-nav-group').classList.remove('view-hidden');
          $('btn-mini-pl-prev').disabled = !canPrev;
          $('btn-mini-pl-next').disabled = !canNext;
        } else {
          $('mini-pl-nav-group').classList.add('view-hidden');
        }
      } else {
        $('mini-pl-nav-group').classList.add('view-hidden');
      }
      // card de rolagem: próxima/anterior só existem quando a origem é uma playlist
      renderStageNextBanner();
      if (typeof syncStageHeaderExtras === 'function') syncStageHeaderExtras();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
      if (typeof syncStageEarlyNextBanner === 'function') syncStageEarlyNextBanner();
      syncScrollPopPlaylistNav();
      syncReaderTopLayout();
      requestAnimationFrame(() => syncReaderTopLayout());
    }

    function buildShuffleQueue(playlistId, startIndex) {
      const pl = state.playlists.find(p => p.id === playlistId);
      if (!pl) return;
      const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
      const indices = validIds.map((_, i) => i).filter(i => i !== startIndex);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      state.shuffleOrder = (startIndex >= 0 && startIndex < validIds.length)
        ? [startIndex, ...indices]
        : indices;
      state.shufflePos = 0;
    }

    function getNextShuffleIndex(totalLen) {
      if (totalLen <= 1) return -1;
      if (!Array.isArray(state.shuffleOrder) || state.shuffleOrder.length !== totalLen) {
        buildShuffleQueue(state.currentPlaylistId, state.currentPlaylistIndex);
      }
      if (state.shufflePos + 1 < state.shuffleOrder.length) {
        state.shufflePos++;
        return state.shuffleOrder[state.shufflePos];
      }
      // Build a fresh shuffle avoiding immediate repetition of the current track
      const currentIdx = state.currentPlaylistIndex;
      const others = [];
      for (let i = 0; i < totalLen; i++) {
        if (i !== currentIdx) others.push(i);
      }
      for (let i = others.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [others[i], others[j]] = [others[j], others[i]];
      }
      state.shuffleOrder = [...others, currentIdx];
      state.shufflePos = 0;
      return state.shuffleOrder[0];
    }

    function goToPlaylistTrack(newIndex, fromShuffleStep, trackOpts) {
      if (!state.currentPlaylistId) return;
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) return;
      const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
      if (newIndex < 0 || newIndex >= validIds.length) return;
      const isAutoNext = !!(trackOpts && trackOpts.isAutoNext);
      const slideDir = (trackOpts && trackOpts.dir)
        ? trackOpts.dir
        : (newIndex >= state.currentPlaylistIndex ? 'next' : 'prev');
      const keepShuffle = state.shuffleEnabled;
      const prevOrder = [...state.shuffleOrder];
      const prevPos = state.shufflePos;
      const wasMicActive = !!state.micScrollEnabled;
      const stageMode = !!state.stageMode;
      const sMode = stageMode ? (state.stageScrollMode || 'padrao') : 'padrao';
      const wasAutoMode = (stageMode && sMode === 'inteligente') || wasMicActive || !!($('btn-mode-auto') && $('btn-mode-auto').classList.contains('active'));
      const cleanStage = !!(stageMode && state.stageCleanScreen);
      const wasMinimized = cleanStage || !!($('floating-controls-dock') && $('floating-controls-dock').classList.contains('visible'));

      const plp = state.playlistPrefs || loadPlaylistPrefs();
      const shouldScroll = wasAutoMode
        ? false
        : (stageMode ? (sMode === 'padrao') : (plp.autoScroll !== false));
      let skipCd = false;
      let customDelay = undefined;
      if (state.stageMode) {
        skipCd = !state.stageWaitBeforeScroll;
        customDelay = state.stageWaitBeforeScroll
          ? (Number.isFinite(Number(state.autoScrollDelaySec)) ? Math.max(0, Math.round(Number(state.autoScrollDelaySec))) : 5)
          : 0;
      } else {
        const useDelay = isAutoNext
          ? (plp.autoNextScrollDelay !== false)
          : (plp.startDelayEnabled !== false);
        const sec = Math.max(1, Math.min(30, Math.round(Number(plp.startDelaySec) || 5)));
        skipCd = !useDelay || sec <= 0;
        customDelay = useDelay ? sec : 0;
      }

      stopStageNextCountdown();
      if (wasMicActive) {
        stopMicAutoScroll(true);
      }
      stopAutoScroll();
      // Troca de faixa preservando o estado minimizado quando o card estava recolhido
      openSongReader(validIds[newIndex], pl.id, newIndex, {
        autoscroll: shouldScroll,
        keepScrollMenuOpen: shouldScroll ? !wasMinimized : false,
        keepMinimized: shouldScroll ? wasMinimized : false,
        skipCountdown: skipCd,
        customDelaySec: customDelay
      });

      if (wasAutoMode) {
        setScrollModeUI(true);
      }

      if (keepShuffle) {
        state.shuffleEnabled = true;
        if (fromShuffleStep && prevOrder.length === validIds.length) {
          state.shuffleOrder = prevOrder;
          state.shufflePos = prevPos;
        } else {
          buildShuffleQueue(pl.id, newIndex);
        }
        renderReader();
        if (shouldScroll && !wasMinimized) showScrollCardLayout();
      }
      fitLyricsToScreen($('cifra-content').textContent);
      refreshTitleMarquees();
      const cifraAnimEl = $('cifra-content');
      if (cifraAnimEl) {
        cifraAnimEl.classList.remove('track-slide-next', 'track-slide-prev');
        void cifraAnimEl.offsetWidth;
        const cls = slideDir === 'prev' ? 'track-slide-prev' : 'track-slide-next';
        cifraAnimEl.classList.add(cls);
        setTimeout(() => cifraAnimEl.classList.remove(cls), 280);
      }

      // Começa a cifra sempre lá de cima em ambos os modos (mesmo padrão da abertura)
      const areaEl = $('reader-scroll-area');
      if (areaEl) {
        const topOffset = getInitialTopScrollOffset(areaEl);
        lastReaderScrollTop = topOffset;
        areaEl.scrollTop = topOffset;
      }

      if (wasAutoMode) {
        setTimeout(() => {
          if ($('reader-view').classList.contains('view-hidden')) return;
          toggleMicAutoScroll(wasMinimized);
          if (!wasMinimized) showScrollCardLayout();
        }, 60);
      } else if (shouldScroll && !wasMinimized) {
        showScrollCardLayout();
      }
    }

    // CONTROLS & TOP BAR COLLAPSE / EXPAND
    let topBarCollapsed = false;
    let topBarLockUntil = 0;
    let lastReaderScrollTop = 0;

    function formatArtistAndSong(song) {
      if (!song) return '';
      const artist = (song.artist || '').trim();
      const title = (song.title || '').trim();
      if (artist && title) return `${artist} - ${title}`;
      return title || artist;
    }

    function applyMarqueeIfNeeded(boxEl, text) {
      if (!boxEl) return;
      const safeText = text || '';
      let viewport = boxEl.querySelector('.marquee-viewport');
      let track = boxEl.querySelector('.marquee-track');
      if (!viewport || !track) {
        viewport = document.createElement('span');
        viewport.className = 'marquee-viewport';
        track = document.createElement('span');
        track.className = 'marquee-track';
        viewport.appendChild(track);
        boxEl.innerHTML = '';
        boxEl.appendChild(viewport);
      }
      track.innerHTML = `<span class="marquee-copy">${escapeHtml(safeText)}</span>`;
      boxEl.classList.remove('is-overflowing');
      boxEl.style.removeProperty('--marquee-loop-dist');
      boxEl.style.removeProperty('--marquee-dur');

      requestAnimationFrame(() => {
        const firstCopy = track.querySelector('.marquee-copy');
        if (!firstCopy) return;
        const singleW = Math.ceil(firstCopy.getBoundingClientRect().width);
        const availW = Math.max(0, viewport.clientWidth - 16);
        if (singleW > availW + 2) {
          const gap = 28;
          const loopDist = singleW + gap;
          const dur = Math.max(3.2, Math.min(12, loopDist / 55)).toFixed(1) + 's';
          track.innerHTML = `<span class="marquee-copy">${escapeHtml(safeText)}</span><span class="marquee-copy">${escapeHtml(safeText)}</span>`;
          boxEl.style.setProperty('--marquee-loop-dist', loopDist + 'px');
          boxEl.style.setProperty('--marquee-dur', dur);
          boxEl.classList.add('is-overflowing');
        }
      });
    }

    function refreshTitleMarquees() {
      syncFloatingTopTitle();
    }

    function syncFloatingTopTitle() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      const keyBadge = $('floating-top-key-badge');
      if (keyBadge && song) {
        const curKey = state.liveKey || song.key || detectKeyFromContent(song.content);
        keyBadge.innerHTML = `<span style="color:var(--text-muted);">Tom:</span> <span style="color:var(--chord-color);">${escapeHtml(curKey)}</span>`;
      }
      applyMarqueeIfNeeded($('floating-top-song-title'), formatArtistAndSong(song));
    }

    function collapseTopBar() {
      topBarCollapsed = true;
      syncFloatingTopTitle();
    }
    function expandTopBar() {
      topBarCollapsed = false;
      syncFloatingTopTitle();
    }
    function collapseControlsBar(hideFloatingDock, skipPopHistory) {
      // Fecha pop-ups de forma imediata (sem timer de 160ms) para nunca esconder o card de rolagem recém-aberto
      closeCtrlPops(skipPopHistory === true, true);
      $('reader-controls').classList.add('collapsed');
      if (hideFloatingDock) {
        $('floating-controls-dock').classList.remove('visible');
      } else {
        $('floating-controls-dock').classList.add('visible');
      }
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }
    function expandControlsBar() {
      $('reader-controls').classList.remove('collapsed');
      $('floating-controls-dock').classList.remove('visible');
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }

    // Layout único do "reprodutor": só o card de rolagem na tela.
    // Usado na abertura da cifra E ao restaurar o card a partir do menu compacto,
    // para que os dois estados sejam exatamente iguais.
    function showScrollCardLayout() {
      if (state.zenMode) setReaderZenMode(false);
      collapseTopBar();
      const bd = $('ctrl-pop-backdrop');
      if (bd) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(bd);
        bd.classList.add('view-hidden');
      }
      const pop = $('scroll-pop');
      if (pop) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(pop);
        pop.classList.remove('view-hidden');
        pop.style.bottom = '18px';
        if (typeof pushNav === 'function') pushNav('ctrl-pop');
      }
      $('reader-controls').classList.add('collapsed');
      $('floating-controls-dock').classList.remove('visible');
      state.scrollPausedInDock = false;
      syncStageModeUI();
      syncScrollPopPlaylistNav();
      syncCountdownBadgePosition();
      setPlayButtonIcon(!!(state.isScrolling || state.micScrollEnabled));
      syncFloatingScrollControls();
      syncMiniExpandScrollButton();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }

    // AUTO SCROLL (SUB-PIXEL + 5s COUNTDOWN) & MODO PALCO
    let scrollCountdownTimer = null;
    let stageNextTimer = null;
    let stageWakeLock = null;

    async function requestStageWakeLock() {
      if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
      try {
        if (stageWakeLock && !stageWakeLock.released) return;
        stageWakeLock = await navigator.wakeLock.request('screen');
        stageWakeLock.addEventListener('release', () => { stageWakeLock = null; });
      } catch (e) {}
    }

    function releaseStageWakeLock() {
      if (stageWakeLock) {
        try { stageWakeLock.release(); } catch (e) {}
        stageWakeLock = null;
      }
    }

    function syncStageWakeLock() {
      const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      const pp = state.playerPrefs || (typeof loadPlayerPrefs === 'function' ? loadPlayerPrefs() : {});
      const metroOn = (typeof metronomeState !== 'undefined' && !!metronomeState.running);
      const wantAwake = metroOn || (readerOpen && (
        (state.stageMode && state.stageKeepAwake) ||
        state.isScrolling ||
        state.micScrollEnabled ||
        (pp.keepAwakeAlways !== false)
      ));
      if (wantAwake) {
        requestStageWakeLock();
      } else {
        releaseStageWakeLock();
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncStageWakeLock();
      }
    });

    function syncStageModeUI() {
      const on = !!state.stageMode;
      const homeViewEl = $('home-view');
      if (homeViewEl) homeViewEl.classList.toggle('is-stage-home', on);
      if (document.body) document.body.classList.toggle('stage-home-active', on);
      const headerPill = $('header-stage-pill');
      if (headerPill) {
        headerPill.classList.toggle('is-on', on);
        const showStage = on || !state.homePrefs || state.homePrefs.showStageBtn !== false;
        headerPill.classList.toggle('view-hidden', !showStage);
      }
      const headerBtn = $('btn-header-stage-mode');
      if (headerBtn) {
        headerBtn.classList.toggle('is-on', on);
        headerBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        headerBtn.title = on ? 'Desativar Modo Palco' : 'Ativar Modo Palco';
      }
      const badge = $('stage-modal-status-badge');
      if (badge) {
        badge.textContent = on ? 'Ativado' : 'Desativado';
        badge.classList.toggle('is-on', on);
      }
      const mainToggle = $('btn-stage-mode-toggle');
      if (mainToggle) {
        mainToggle.classList.toggle('is-on', on);
        mainToggle.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      const optList = $('stage-opt-list');
      if (optList) optList.classList.toggle('is-disabled', !on);

      const valEl = $('stage-delay-val');
      if (valEl) valEl.textContent = `${state.stageDelaySec}s`;

      const sMode = (state.stageScrollMode === 'inteligente' || state.stageScrollMode === 'pedal') ? state.stageScrollMode : 'padrao';
      document.querySelectorAll('[data-stage-scroll-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stageScrollMode === sMode);
      });
      const modeSub = $('stage-scroll-mode-sub');
      if (modeSub) {
        if (sMode === 'inteligente') modeSub.textContent = 'Acompanha os acordes tocados no violão pelo microfone';
        else if (sMode === 'pedal') modeSub.textContent = 'Sem rolagem automática — avance com pedal Bluetooth ou setas';
        else modeSub.textContent = 'Rolagem contínua automática na velocidade salva em cada cifra';
      }
      const waitRow = $('stage-wait-scroll-row');
      if (waitRow) waitRow.classList.toggle('is-disabled', sMode !== 'padrao');
      const waitBtn = $('btn-stage-wait-scroll');
      if (waitBtn) {
        waitBtn.classList.toggle('is-on', !!state.stageWaitBeforeScroll);
        waitBtn.setAttribute('aria-checked', state.stageWaitBeforeScroll ? 'true' : 'false');
      }
      const cleanBtn = $('btn-stage-clean-screen');
      if (cleanBtn) {
        cleanBtn.classList.toggle('is-on', !!state.stageCleanScreen);
        cleanBtn.setAttribute('aria-checked', state.stageCleanScreen ? 'true' : 'false');
      }
      const autoHideBtn = $('btn-stage-auto-hide');
      if (autoHideBtn) {
        autoHideBtn.classList.toggle('is-on', !!state.stageAutoHideControls);
        autoHideBtn.setAttribute('aria-checked', state.stageAutoHideControls ? 'true' : 'false');
      }
      const autoHideSecRow = $('stage-auto-hide-sec-row');
      if (autoHideSecRow) autoHideSecRow.classList.toggle('is-disabled', !state.stageAutoHideControls);
      const autoHideSecVal = $('stage-autohide-sec-val');
      if (autoHideSecVal) autoHideSecVal.textContent = `${Math.max(3, Math.min(30, parseInt(state.stageAutoHideSec, 10) || 5))}s`;
      const fsBtn = $('btn-stage-auto-fullscreen');
      if (fsBtn) {
        fsBtn.classList.toggle('is-on', !!state.stageAutoFullscreen);
        fsBtn.setAttribute('aria-checked', state.stageAutoFullscreen ? 'true' : 'false');
      }
      const boostVal = Number(state.stageFontBoost) || 0;
      document.querySelectorAll('[data-stage-font-boost]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.stageFontBoost) === boostVal);
      });
      const silentBtn = $('btn-stage-silent-toasts');
      if (silentBtn) {
        silentBtn.classList.toggle('is-on', !!state.stageSilentToasts);
        silentBtn.setAttribute('aria-checked', state.stageSilentToasts ? 'true' : 'false');
      }
      const vibBtn = $('btn-stage-vibrate-prep');
      if (vibBtn) {
        vibBtn.classList.toggle('is-on', !!state.stageVibratePrep);
        vibBtn.setAttribute('aria-checked', state.stageVibratePrep ? 'true' : 'false');
      }
      const awakeBtn = $('btn-stage-keep-awake');
      if (awakeBtn) {
        awakeBtn.classList.toggle('is-on', !!state.stageKeepAwake);
        awakeBtn.setAttribute('aria-checked', state.stageKeepAwake ? 'true' : 'false');
      }
      const loopBtn = $('btn-stage-loop-pl');
      if (loopBtn) {
        loopBtn.classList.toggle('is-on', !!state.stageLoopPlaylist);
        loopBtn.setAttribute('aria-checked', state.stageLoopPlaylist ? 'true' : 'false');
      }
      const lockBtn = $('btn-stage-lock-chords');
      if (lockBtn) {
        lockBtn.classList.toggle('is-on', !!state.stageLockChords);
        lockBtn.setAttribute('aria-checked', state.stageLockChords ? 'true' : 'false');
      }
      const highlightNotesBtn = $('btn-stage-highlight-notes');
      if (highlightNotesBtn) {
        const hlOn = state.stageHighlightNotes !== false;
        highlightNotesBtn.classList.toggle('is-on', hlOn);
        highlightNotesBtn.setAttribute('aria-checked', hlOn ? 'true' : 'false');
      }
      const bpmFlashBtn = $('btn-stage-visual-bpm-flash');
      if (bpmFlashBtn) {
        bpmFlashBtn.classList.toggle('is-on', !!state.stageVisualBpmFlash);
        bpmFlashBtn.setAttribute('aria-checked', state.stageVisualBpmFlash ? 'true' : 'false');
      }
      const earlyBannerBtn = $('btn-stage-early-next-banner');
      if (earlyBannerBtn) {
        const earlyOn = state.stageEarlyNextBanner !== false;
        earlyBannerBtn.classList.toggle('is-on', earlyOn);
        earlyBannerBtn.setAttribute('aria-checked', earlyOn ? 'true' : 'false');
      }
      const vc = state.stageVisibleControls || {};
      const optInKeys = new Set(['key', 'zoom', 'capo']);
      document.querySelectorAll('[data-stage-ctrl]').forEach(btn => {
        const k = btn.dataset.stageCtrl;
        const active = optInKeys.has(k) ? !!vc[k] : vc[k] !== false;
        btn.classList.toggle('is-on', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (!on) {
        state.stageControlsLocked = false;
        state.stageViewFilter = 'all';
      }
      const rv = $('reader-view');
      if (rv) {
        rv.classList.toggle('is-stage-reader', on);
        rv.classList.toggle('is-stage-locked', !!(on && state.stageLockChords));
        rv.classList.toggle('is-stage-clean', !!(on && state.stageCleanScreen));
        rv.classList.toggle('stage-highlight-notes', !!(on && state.stageHighlightNotes !== false));
        rv.classList.toggle('stage-hide-playpause', !!(on && vc.playPause === false));
        rv.classList.toggle('stage-hide-speed', !!(on && (vc.speed === false || state.stageScrollMode === 'pedal')));
        rv.classList.toggle('stage-hide-metronome', !!(on && vc.metronome === false));
        rv.classList.toggle('stage-hide-plnav', !!(on && vc.playlistNav === false));
        rv.classList.toggle('stage-hide-lock', !!(on && vc.lock === false));
        rv.classList.toggle('stage-hide-filter', !!(on && vc.filter === false));
        rv.classList.toggle('is-stage-controls-locked', !!(on && state.stageControlsLocked));
        rv.classList.toggle('stage-filter-lyrics', !!(on && state.stageViewFilter === 'lyrics'));
        rv.classList.toggle('stage-filter-chords', !!(on && state.stageViewFilter === 'chords'));
      }
      if (typeof syncFloatingScrollControls === 'function') syncFloatingScrollControls();
      if (typeof syncStageHeaderExtras === 'function') syncStageHeaderExtras();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
      if (typeof syncStageEarlyNextBanner === 'function') syncStageEarlyNextBanner();
      if (typeof syncStageVisualBpmFlash === 'function') syncStageVisualBpmFlash();
      const showStageDiag = state.stageShowChordDiagrams !== false;
      const stageDiagPos = state.stageChordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll';
      const stageDiagLayout = state.stageChordDiagramsLayout === 'grid' ? 'grid' : 'strip';
      const stageDiagBtn = $('btn-stage-show-diagrams');
      const stagePosRow = $('stage-diagrams-pos-row');
      const stageLayoutRow = $('stage-diagrams-layout-row');
      const stageLayoutSub = $('stage-diagrams-layout-sub');
      if (stageDiagBtn) {
        stageDiagBtn.classList.toggle('is-on', showStageDiag);
        stageDiagBtn.setAttribute('aria-checked', showStageDiag ? 'true' : 'false');
      }
      if (stagePosRow) stagePosRow.classList.toggle('is-disabled', !showStageDiag);
      if (stageLayoutRow) stageLayoutRow.classList.toggle('is-disabled', !showStageDiag || stageDiagPos === 'fixed');
      if (stageLayoutSub) {
        stageLayoutSub.textContent = stageDiagPos === 'fixed'
          ? 'No modo fixo no topo, as formas usam faixa compacta para liberar a letra'
          : 'Faixa horizontal rolável ou grade completa acima da cifra';
      }
      document.querySelectorAll('[data-stage-diagrams-pos]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stageDiagramsPos === stageDiagPos);
        btn.disabled = !showStageDiag;
      });
      document.querySelectorAll('[data-stage-diagrams-layout]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stageDiagramsLayout === stageDiagLayout);
        btn.disabled = !showStageDiag || stageDiagPos === 'fixed';
      });
      if (typeof syncReaderZoomButtonsUI === 'function') syncReaderZoomButtonsUI();
    }

    function openStageModeModal() {
      syncStageModeUI();
      const modal = $('stage-mode-modal');
      if (modal) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
        const wasOpen = !modal.classList.contains('view-hidden');
        modal.classList.remove('view-hidden');
        if (!wasOpen) pushNav('stage-mode-modal');
      }
    }

    function closeStageModeModal(skipHistory) {
      const modal = $('stage-mode-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) {
        if (state.stageMode && typeof navStack !== 'undefined' && navStack[navStack.length - 1] === 'stage-mode-modal' && !navStack.includes('stage-home')) {
          navStack[navStack.length - 1] = 'stage-home';
          try { history.replaceState({ cmNav: 'stage-home' }, ''); } catch (e) {}
          if (typeof stageHomeNavArmed !== 'undefined') stageHomeNavArmed = true;
        } else {
          popNav('stage-mode-modal');
        }
      }
    }

    function setStageDelaySec(sec) {
      const clamped = Math.max(3, Math.min(60, parseInt(sec, 10) || 10));
      state.stageDelaySec = clamped;
      try { localStorage.setItem('ciframaster_stage_delay', String(clamped)); } catch (err) {}
      syncStageModeUI();
    }

    function getNextStageTrackTarget() {
      if (!state.currentPlaylistId) return null;
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) return null;
      const validSongs = pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      if (state.shuffleEnabled) {
        if (validSongs.length > 1) return { mode: 'shuffle', validSongs };
        return null;
      }
      const nextIdx = state.currentPlaylistIndex + 1;
      if (nextIdx < validSongs.length && validSongs[nextIdx]) {
        return { mode: 'seq', nextIdx, validSongs };
      }
      if (state.stageLoopPlaylist && validSongs.length > 1) {
        return { mode: 'seq', nextIdx: 0, validSongs };
      }
      return null;
    }

    function peekNextStageSong() {
      const target = getNextStageTrackTarget();
      if (!target) return null;
      if (target.mode === 'shuffle') {
        if (Array.isArray(state.shuffleOrder) && state.shuffleOrder.length === target.validSongs.length && state.shufflePos + 1 < state.shuffleOrder.length) {
          const idx = state.shuffleOrder[state.shufflePos + 1];
          const song = target.validSongs[idx];
          if (song) return { song, nextIdx: idx, mode: 'shuffle' };
        }
        return { song: null, nextIdx: -1, mode: 'shuffle' };
      }
      const song = target.validSongs[target.nextIdx];
      return song ? { song, nextIdx: target.nextIdx, mode: 'seq' } : null;
    }

    function getStagePrepAlerts(nextSong) {
      const alerts = [];
      if (!nextSong) return alerts;
      const curSong = state.songs.find(s => s.id === state.currentSongId) || null;
      const curCapo = Number(state.liveCapo || 0);
      const nextCapo = Number(nextSong.capo || 0);
      if (nextCapo !== curCapo) {
        alerts.push({
          warn: true,
          short: nextCapo > 0 ? `Capo ${nextCapo}ª` : 'Sem capo',
          text: nextCapo > 0 ? `Colocar Capo na ${nextCapo}ª casa` : 'Retirar capotraste'
        });
      } else if (nextCapo > 0) {
        alerts.push({ warn: false, short: `Capo ${nextCapo}ª`, text: `Mantém Capo ${nextCapo}ª` });
      }
      const curTun = (curSong && curSong.tuning ? String(curSong.tuning) : '').trim();
      const nextTun = (nextSong.tuning ? String(nextSong.tuning) : '').trim();
      if (nextTun !== curTun) {
        const meta = (typeof getSongTuningMeta === 'function') ? getSongTuningMeta(nextTun) : { shortLabel: nextTun || 'Padrão' };
        alerts.push({
          warn: true,
          short: meta.shortLabel,
          text: nextTun ? `Mudar afinação → ${meta.shortLabel}` : 'Voltar para afinação Padrão'
        });
      } else if (nextTun) {
        const meta = (typeof getSongTuningMeta === 'function') ? getSongTuningMeta(nextTun) : { shortLabel: nextTun };
        alerts.push({ warn: false, short: meta.shortLabel, text: `Mantém ${meta.shortLabel}` });
      }
      return alerts;
    }

    function renderStageNextBanner() {
      const banner = $('stage-next-banner');
      if (!banner) return;
      if (state.directEditMode || !state.currentPlaylistId) {
        banner.classList.add('view-hidden');
        banner.innerHTML = '';
        return;
      }
      const peek = peekNextStageSong();
      if (!peek || !peek.song) {
        banner.classList.add('view-hidden');
        banner.innerHTML = '';
        return;
      }
      const nextSong = peek.song;
      const alerts = getStagePrepAlerts(nextSong);
      const hasWarn = alerts.some(a => a.warn);
      banner.classList.toggle('has-prep-alert', hasWarn);
      const pillsHtml = alerts.map(a => `
        <span class="stage-prep-pill ${a.warn ? 'is-warn' : ''}">${a.warn ? '⚠ ' : ''}${escapeHtml(a.text)}</span>
      `).join('');
      banner.innerHTML = `
        <div class="stage-next-info">
          <span class="stage-next-kicker">${state.stageMode ? 'Próxima no Modo Palco' : 'Próxima do setlist'}</span>
          <div class="stage-next-title-row">
            <span class="stage-next-title">${escapeHtml(nextSong.title)}</span>
            <span class="stage-next-key">${escapeHtml(nextSong.key || 'C')}</span>
          </div>
          ${nextSong.artist ? `<span class="stage-next-artist">${escapeHtml(nextSong.artist)}</span>` : ''}
          ${pillsHtml ? `<div class="stage-next-alerts">${pillsHtml}</div>` : ''}
        </div>
        <span class="stage-next-go" aria-hidden="true">
          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>
        </span>
      `;
      banner.classList.remove('view-hidden');
    }

    function stopStageNextCountdown() {
      if (stageNextTimer) {
        clearInterval(stageNextTimer);
        stageNextTimer = null;
      }
      const badge = $('stage-countdown-badge');
      if (badge) badge.classList.remove('visible');
      if (typeof syncStageEarlyNextBanner === 'function') syncStageEarlyNextBanner();
    }

    // === MODO PALCO: CABEÇALHO, GAVETA DE REPERTÓRIO, CADEADO, FILTRO, BANNER ANTECIPADO E BPM VISUAL ===
    let stageVisualBpmTimer = null;
    let stageVisualBpmPulseTimeout = null;

    function syncStageHeaderExtras() {
      const posBtn = $('btn-stage-setlist-pos');
      const lockBtn = $('btn-stage-lock-controls');
      const on = !!state.stageMode && !state.directEditMode;
      const vc = state.stageVisibleControls || {};

      if (posBtn) {
        const pl = (on && state.currentPlaylistId)
          ? state.playlists.find(p => p.id === state.currentPlaylistId)
          : null;
        const validSongs = pl ? pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean) : [];
        if (pl && validSongs.length > 0) {
          const curIdx = Math.max(0, Math.min(validSongs.length - 1, Number(state.currentPlaylistIndex) || 0));
          posBtn.textContent = `${curIdx + 1}/${validSongs.length} ▾`;
          posBtn.classList.remove('view-hidden');
        } else {
          posBtn.classList.add('view-hidden');
          closeStageSetlistDrawer();
        }
      }

      if (lockBtn) {
        const showLock = on && vc.lock !== false;
        lockBtn.classList.toggle('view-hidden', !showLock);
        const locked = !!(on && state.stageControlsLocked);
        lockBtn.classList.toggle('is-locked', locked);
        lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
        lockBtn.title = locked ? 'Destravar ajustes (Tom, Capo e Fonte)' : 'Travar ajustes (Tom, Capo e Fonte)';
        const icoUnlocked = lockBtn.querySelector('.stage-lock-ico-unlocked');
        const icoLocked = lockBtn.querySelector('.stage-lock-ico-locked');
        if (icoUnlocked) icoUnlocked.classList.toggle('view-hidden', locked);
        if (icoLocked) icoLocked.classList.toggle('view-hidden', !locked);
      }

      const rv = $('reader-view');
      if (rv) {
        rv.classList.toggle('is-stage-controls-locked', !!(on && state.stageControlsLocked));
      }
    }

    function renderStageSetlistDrawer() {
      const drawer = $('stage-setlist-drawer');
      const listEl = $('stage-setlist-drawer-list');
      const nameEl = $('stage-setlist-drawer-name');
      if (!drawer || !listEl) return;
      const pl = state.currentPlaylistId ? state.playlists.find(p => p.id === state.currentPlaylistId) : null;
      if (!pl) {
        listEl.innerHTML = '';
        return;
      }
      if (nameEl) nameEl.textContent = pl.name || 'Setlist';
      const validSongs = pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const curIdx = Number(state.currentPlaylistIndex) || 0;
      listEl.innerHTML = validSongs.map((s, idx) => {
        const isCurrent = idx === curIdx && s.id === state.currentSongId;
        const keyTxt = s.key || 'C';
        const capoTxt = Number(s.capo || 0) > 0 ? `C${s.capo}` : '';
        return `
          <button type="button" class="stage-setlist-item${isCurrent ? ' is-current' : ''}" data-stage-jump-idx="${idx}" role="listitem">
            <span class="stage-setlist-item-num">${idx + 1}</span>
            <span class="stage-setlist-item-info">
              <span class="stage-setlist-item-title">${escapeHtml(s.title)}</span>
              ${s.artist ? `<span class="stage-setlist-item-sub">${escapeHtml(s.artist)}</span>` : ''}
            </span>
            <span class="stage-setlist-item-meta">
              <span class="stage-setlist-item-tag">${escapeHtml(keyTxt)}</span>
              ${capoTxt ? `<span class="stage-setlist-item-tag">${escapeHtml(capoTxt)}</span>` : ''}
            </span>
          </button>
        `;
      }).join('');
      listEl.querySelectorAll('[data-stage-jump-idx]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.stageJumpIdx, 10);
          closeStageSetlistDrawer();
          if (Number.isFinite(idx) && typeof goToPlaylistTrack === 'function') {
            goToPlaylistTrack(idx, false);
          }
        });
      });
    }

    function closeStageSetlistDrawer() {
      const drawer = $('stage-setlist-drawer');
      const posBtn = $('btn-stage-setlist-pos');
      if (drawer) drawer.classList.add('view-hidden');
      if (posBtn) posBtn.setAttribute('aria-expanded', 'false');
    }

    function toggleStageSetlistDrawer(forceOpen) {
      const drawer = $('stage-setlist-drawer');
      const posBtn = $('btn-stage-setlist-pos');
      if (!drawer || !state.stageMode) return;
      const isOpen = !drawer.classList.contains('view-hidden');
      const next = typeof forceOpen === 'boolean' ? forceOpen : !isOpen;
      if (next) {
        renderStageSetlistDrawer();
        drawer.classList.remove('view-hidden');
        if (posBtn) posBtn.setAttribute('aria-expanded', 'true');
        const activeItem = drawer.querySelector('.stage-setlist-item.is-current');
        if (activeItem && typeof activeItem.scrollIntoView === 'function') {
          activeItem.scrollIntoView({ block: 'center', behavior: 'instant' });
        }
      } else {
        closeStageSetlistDrawer();
      }
    }

    function isStageControlsLocked() {
      return !!(state.stageMode && state.stageControlsLocked);
    }

    function toggleStageControlsLock() {
      if (!state.stageMode) return;
      state.stageControlsLocked = !state.stageControlsLocked;
      syncStageHeaderExtras();
      if (typeof showReaderZoomBadge === 'function') {
        showReaderZoomBadge(state.stageControlsLocked ? 'Ajustes travados' : 'Ajustes destravados');
      }
      if (typeof cmHaptic === 'function') cmHaptic(10);
    }

    function syncStageViewFilterUI() {
      const btn = $('btn-stage-view-filter');
      const lbl = $('stage-view-filter-label');
      const rv = $('reader-view');
      const on = !!state.stageMode && !state.directEditMode;
      const vc = state.stageVisibleControls || {};
      const mode = (state.stageViewFilter === 'lyrics' || state.stageViewFilter === 'chords') ? state.stageViewFilter : 'all';
      if (rv) {
        rv.classList.toggle('stage-filter-lyrics', on && mode === 'lyrics');
        rv.classList.toggle('stage-filter-chords', on && mode === 'chords');
      }
      if (btn) {
        btn.classList.toggle('view-hidden', !(on && vc.filter !== false));
        btn.classList.toggle('is-filtered', mode !== 'all');
      }
      if (lbl) {
        lbl.textContent = mode === 'lyrics' ? 'Só Letra' : (mode === 'chords' ? 'Só Acordes' : 'Tudo');
      }
    }

    function cycleStageViewFilter() {
      if (!state.stageMode) return;
      const order = ['all', 'lyrics', 'chords'];
      const curIdx = order.indexOf(state.stageViewFilter);
      state.stageViewFilter = order[(curIdx + 1) % order.length];
      syncStageViewFilterUI();
      if (typeof syncReaderTopLayout === 'function') syncReaderTopLayout();
      if (typeof showReaderZoomBadge === 'function') {
        const label = state.stageViewFilter === 'lyrics' ? 'Só Letra' : (state.stageViewFilter === 'chords' ? 'Só Acordes' : 'Letra + Acordes');
        showReaderZoomBadge(label);
      }
    }

    function syncStageEarlyNextBanner(scrollPct) {
      const banner = $('stage-early-next-banner');
      const textEl = $('stage-early-next-text');
      if (!banner || !textEl) return;
      const rv = $('reader-view');
      const readerOpen = !!(rv && !rv.classList.contains('view-hidden'));
      if (!readerOpen || !state.stageMode || state.directEditMode || state.stageEarlyNextBanner === false || !state.currentPlaylistId) {
        banner.classList.add('view-hidden');
        return;
      }
      const peek = peekNextStageSong();
      if (!peek || !peek.song) {
        banner.classList.add('view-hidden');
        return;
      }
      let pct = typeof scrollPct === 'number' ? scrollPct : null;
      if (pct === null) {
        const areaEl = $('reader-scroll-area');
        if (areaEl) {
          const maxScroll = Math.max(0, areaEl.scrollHeight - areaEl.clientHeight);
          pct = maxScroll > 2 ? (areaEl.scrollTop / maxScroll) * 100 : 0;
        } else {
          pct = 0;
        }
      }
      const shouldShow = pct >= 85 || !!stageNextTimer;
      if (!shouldShow) {
        banner.classList.add('view-hidden');
        return;
      }
      const nextSong = peek.song;
      const nextKey = nextSong.key || 'C';
      const nextCapoNum = Number(nextSong.capo || 0);
      const nextCapoTxt = nextCapoNum > 0 ? `Capo: ${nextCapoNum}ª` : 'Sem capo';
      textEl.innerHTML = `<strong>A seguir:</strong> ${escapeHtml(nextSong.title)} • Tom: <strong>${escapeHtml(nextKey)}</strong> • ${escapeHtml(nextCapoTxt)}`;
      banner.classList.remove('view-hidden');
    }

    function stopStageVisualBpmFlash() {
      if (stageVisualBpmTimer) {
        clearInterval(stageVisualBpmTimer);
        stageVisualBpmTimer = null;
      }
      if (stageVisualBpmPulseTimeout) {
        clearTimeout(stageVisualBpmPulseTimeout);
        stageVisualBpmPulseTimeout = null;
      }
      const edges = $('stage-bpm-flash-edges');
      if (edges) edges.classList.remove('is-pulsing');
    }

    function startStageVisualBpmFlash() {
      stopStageVisualBpmFlash();
      const rv = $('reader-view');
      if (!rv || rv.classList.contains('view-hidden')) return;
      if (!(state.stageMode && state.stageVisualBpmFlash && state.isScrolling)) return;
      const edges = $('stage-bpm-flash-edges');
      if (!edges) return;
      const song = state.songs.find(s => s.id === state.currentSongId);
      const rawBpm = Number((song && song.bpm) || (typeof metronomeState !== 'undefined' && metronomeState.bpm) || 100);
      const bpm = Number.isFinite(rawBpm) ? Math.max(40, Math.min(240, rawBpm)) : 100;
      const intervalMs = Math.round(60000 / bpm);
      const triggerPulse = () => {
        if (!(state.stageMode && state.stageVisualBpmFlash && state.isScrolling)) {
          stopStageVisualBpmFlash();
          return;
        }
        edges.classList.add('is-pulsing');
        if (stageVisualBpmPulseTimeout) clearTimeout(stageVisualBpmPulseTimeout);
        stageVisualBpmPulseTimeout = setTimeout(() => {
          edges.classList.remove('is-pulsing');
        }, Math.min(130, Math.round(intervalMs * 0.25)));
      };
      triggerPulse();
      stageVisualBpmTimer = setInterval(triggerPulse, intervalMs);
    }

    function syncStageVisualBpmFlash() {
      const rv = $('reader-view');
      const readerOpen = !!(rv && !rv.classList.contains('view-hidden'));
      if (readerOpen && state.stageMode && state.stageVisualBpmFlash && state.isScrolling) {
        startStageVisualBpmFlash();
      } else {
        stopStageVisualBpmFlash();
      }
    }

    function syncPlaylistSettingsModalUI() {
      const plp = state.playlistPrefs || loadPlaylistPrefs();
      const autoScroll = plp.autoScroll !== false;
      const startDelay = plp.startDelayEnabled !== false;
      const startDelaySec = Math.max(1, Math.min(30, Math.round(Number(plp.startDelaySec) || 5)));
      const autoNext = plp.autoNext !== false;
      const autoNextDelaySec = Number.isFinite(Number(plp.autoNextDelaySec))
        ? Math.max(0, Math.min(60, Math.round(Number(plp.autoNextDelaySec))))
        : 5;
      const autoNextScrollDelay = plp.autoNextScrollDelay !== false;

      const setSw = (id, on) => {
        const el = $(id);
        if (!el) return;
        el.classList.toggle('is-on', !!on);
        el.setAttribute('aria-checked', on ? 'true' : 'false');
      };

      setSw('btn-pl-cfg-autoscroll', autoScroll);
      setSw('btn-pl-cfg-start-delay', startDelay);
      setSw('btn-pl-cfg-autonext', autoNext);
      setSw('btn-pl-cfg-autonext-scroll-delay', autoNextScrollDelay);

      const startSecVal = $('pl-cfg-start-delay-val');
      if (startSecVal) startSecVal.textContent = `${startDelaySec}s`;
      const autoNextVal = $('pl-cfg-autonext-delay-val');
      if (autoNextVal) autoNextVal.textContent = `${autoNextDelaySec}s`;

      const startDelayRow = $('pl-cfg-start-delay-row');
      const startDelaySecRow = $('pl-cfg-start-delay-sec-row');
      const autoNextRow = $('pl-cfg-autonext-row');
      const autoNextDelayRow = $('pl-cfg-autonext-delay-row');
      const autoNextScrollDelayRow = $('pl-cfg-autonext-scroll-delay-row');

      if (startDelayRow) startDelayRow.classList.toggle('is-disabled', !autoScroll);
      if (startDelaySecRow) startDelaySecRow.classList.toggle('is-disabled', !autoScroll || (!startDelay && !(autoNext && autoNextScrollDelay)));
      if (autoNextRow) autoNextRow.classList.toggle('is-disabled', !autoScroll);
      if (autoNextDelayRow) autoNextDelayRow.classList.toggle('is-disabled', !autoScroll || !autoNext);
      if (autoNextScrollDelayRow) autoNextScrollDelayRow.classList.toggle('is-disabled', !autoScroll || !autoNext);

      if ($('btn-pl-cfg-start-delay-down')) $('btn-pl-cfg-start-delay-down').disabled = !autoScroll || startDelaySec <= 1;
      if ($('btn-pl-cfg-start-delay-up')) $('btn-pl-cfg-start-delay-up').disabled = !autoScroll || startDelaySec >= 30;
      if ($('btn-pl-cfg-autonext-delay-down')) $('btn-pl-cfg-autonext-delay-down').disabled = !autoScroll || !autoNext || autoNextDelaySec <= 0;
      if ($('btn-pl-cfg-autonext-delay-up')) $('btn-pl-cfg-autonext-delay-up').disabled = !autoScroll || !autoNext || autoNextDelaySec >= 60;
    }

    function openPlaylistSettingsModal() {
      syncPlaylistSettingsModalUI();
      const modal = $('playlist-settings-modal');
      if (modal) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
        const wasOpen = !modal.classList.contains('view-hidden');
        modal.classList.remove('view-hidden');
        if (!wasOpen && typeof pushNav === 'function') pushNav('playlist-settings-modal');
      }
    }

    function closePlaylistSettingsModal(skipHistory) {
      const modal = $('playlist-settings-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('playlist-settings-modal');
    }

    function startStageNextCountdown() {
      const plp = state.playlistPrefs || loadPlaylistPrefs();
      const allowedByStage = !!state.stageMode;
      const allowedByPl = !!(state.currentPlaylistId && plp.autoNext !== false);
      if (!allowedByStage && !allowedByPl) return false;
      if (stageNextTimer) return true;
      const target = getNextStageTrackTarget();
      if (!target) return false;

      const advanceNow = () => {
        const freshTarget = getNextStageTrackTarget();
        if (!freshTarget) {
          stopAutoScroll();
          return;
        }
        if (freshTarget.mode === 'shuffle') {
          const nextIdx = getNextShuffleIndex(freshTarget.validSongs.length);
          if (nextIdx !== -1 && freshTarget.validSongs[nextIdx]) {
            showToast(`Aleatório → ${freshTarget.validSongs[nextIdx].title}`);
            goToPlaylistTrack(nextIdx, true, { isAutoNext: true });
          }
        } else {
          if (freshTarget.validSongs[freshTarget.nextIdx]) {
            showToast(`Próxima → ${freshTarget.validSongs[freshTarget.nextIdx].title}`);
          }
          goToPlaylistTrack(freshTarget.nextIdx, false, { isAutoNext: true });
        }
        syncScrollPopPlaylistNav();
      };

      const delaySec = allowedByStage
        ? Math.max(1, parseInt(state.stageDelaySec, 10) || 10)
        : (Number.isFinite(Number(plp.autoNextDelaySec)) ? Math.max(0, Math.min(60, Math.round(Number(plp.autoNextDelaySec)))) : 5);

      if (delaySec <= 0) {
        advanceNow();
        return true;
      }

      const badge = $('stage-countdown-badge');
      const numEl = $('stage-countdown-num');
      const lblEl = $('stage-countdown-label');
      const alertEl = $('stage-countdown-alert');
      if (!badge || !numEl) return false;

      const peek = peekNextStageSong();
      if (lblEl) {
        lblEl.textContent = (peek && peek.song)
          ? `Próxima: ${peek.song.title}`
          : 'Próxima em';
      }
      if (alertEl) {
        const warns = (peek && peek.song) ? getStagePrepAlerts(peek.song).filter(a => a.warn) : [];
        if (warns.length) {
          alertEl.textContent = '⚠ ' + warns.map(w => w.short).join(' · ');
          alertEl.classList.remove('view-hidden');
          if (state.stageMode && state.stageVibratePrep && navigator.vibrate) {
            try { navigator.vibrate([60, 80, 60]); } catch (e) {}
          }
        } else {
          alertEl.textContent = '';
          alertEl.classList.add('view-hidden');
        }
      }

      let remaining = delaySec;
      numEl.textContent = `${remaining}s`;
      badge.classList.add('visible');
      syncCountdownBadgePosition();
      if (typeof syncStageEarlyNextBanner === 'function') syncStageEarlyNextBanner();

      stageNextTimer = setInterval(() => {
        const curPlp = state.playlistPrefs || loadPlaylistPrefs();
        const stillAllowed = !!state.stageMode || !!(state.currentPlaylistId && curPlp.autoNext !== false);
        if (!stillAllowed || $('reader-view').classList.contains('view-hidden')) {
          stopStageNextCountdown();
          return;
        }
        remaining--;
        if (remaining > 0) {
          numEl.textContent = `${remaining}s`;
        } else {
          stopStageNextCountdown();
          advanceNow();
        }
      }, 1000);
      return true;
    }

    function formatScrollSpeedLabel(val) {
      const n = Math.round((Number(val) || 1) * 2) / 2;
      return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
    }

    function getScrollPxPerFrame(speedVal) {
      const s = Math.max(1, Math.min(10, Number(speedVal) || 3));
      const lo = Math.floor(s);
      const hi = Math.min(10, Math.ceil(s));
      const frac = s - lo;
      const baseLo = SCROLL_SPEEDS[lo] || 0.30;
      const baseHi = SCROLL_SPEEDS[hi] || baseLo;
      const interp = baseLo + (baseHi - baseLo) * frac;
      const curFont = (typeof getActiveReaderFontSize === 'function') ? getActiveReaderFontSize() : (state.fontSize || 17);
      const fontRatio = Math.max(0.7, Math.min(1.55, curFont / 17));
      return interp * fontRatio;
    }

    let _songSpeedSaveTimer = null;
    function setScrollSpeed(val, skipSongPersist) {
      const num = parseFloat(String(val).replace(',', '.'));
      const rounded = Number.isFinite(num) ? Math.round(num * 2) / 2 : 3;
      const clamped = Math.max(1, Math.min(10, rounded));
      state.scrollSpeed = clamped;
      const label = formatScrollSpeedLabel(clamped);
      if ($('scroll-speed')) $('scroll-speed').value = String(clamped);
      if ($('scroll-speed-val')) $('scroll-speed-val').textContent = label;
      if ($('mini-speed-val')) $('mini-speed-val').textContent = label;
      if (!skipSongPersist && state.currentSongId) {
        const curSong = state.songs.find(s => s.id === state.currentSongId);
        if (curSong && curSong.scrollSpeed !== clamped) {
          curSong.scrollSpeed = clamped;
          if (typeof touchSong === 'function') touchSong(curSong);
          clearTimeout(_songSpeedSaveTimer);
          _songSpeedSaveTimer = setTimeout(() => {
            saveData();
          }, 700);
        }
      }
    }

    // ===== MICROPHONE CHORD FOLLOWER (chroma / pitch-class based) =====
    // A strummed chord is polyphonic, so instead of guessing a single pitch we build a
    // 12-bin chromagram from the FFT and compare it with the notes of the expected chords.
    // The sounding pitch accounts for the capo (shapes shown + capo = what the mic hears).
    let micCtx = null;
    let micStream = null;
    let micAnalyser = null;
    let micFreqBuf = null;
    let micTimeBuf = null;
    let micRafId = null;
    let micTargetScrollTop = null;
    let micCenterRafId = null;
    let micLastAnalysis = 0;
    let micChroma = new Float32Array(12);
    let micBassChroma = new Float32Array(12);
    let micBassStrength = 0;
    let micNoiseFloor = 0.004;
    let micPrevLvl = 0;
    let micOnsetFrames = 0;
    let micStartedAt = 0;
    let micUserScrollUntil = 0;
    let micChordEls = [];
    let micChordInfo = [];
    let seqChordIndex = 0;
    let seqWaitingStart = true;
    let seqLastAdvanceTime = 0;
    let seqAvgChordMs = 2600;
    let seqHold = { idx: -1, frames: 0 };
    let seqGlideRafId = null;
    let seqLastGlideFrame = 0;

    const MIC_ANALYSIS_MS = 45;

    // Chord quality -> intervals (semitones from root) with weights
    function chordIntervals(core) {
      const q = core.replace(/^[A-G][#b]?/, '').split('/')[0].toLowerCase();
      let iv;
      if (/^dim|^°|^º/.test(q)) iv = [[0, 1], [3, 0.8], [6, 0.8]];
      else if (/^(m(?!aj)|min|-)/.test(q)) {
        const fifth = /b5|5-|dim/.test(q) ? 6 : 7;
        iv = [[0, 1], [3, 0.85], [fifth, 0.8]];
      }
      else if (/^aug|^\+/.test(q)) iv = [[0, 1], [4, 0.8], [8, 0.8]];
      else if (/^sus2/.test(q)) iv = [[0, 1], [2, 0.75], [7, 0.8]];
      else if (/^sus|^4|sus4|\(4\)/.test(q)) iv = [[0, 1], [5, 0.75], [7, 0.8]];
      else if (/^5/.test(q)) iv = [[0, 1], [7, 0.9]];
      else iv = [[0, 1], [4, 0.85], [7, 0.8]];
      if (/maj7|7m|7\+|∆/.test(q)) iv.push([11, 0.45]);
      else if (/7/.test(q)) iv.push([10, 0.45]);
      if (/9/.test(q)) iv.push([2, 0.3]);
      if (/6/.test(q)) iv.push([9, 0.3]);
      return iv;
    }

    function buildChordTemplate(chordText) {
      const { core } = stripChordWrap(chordText || '');
      const m = core.match(/^([A-G][#b]?)/);
      if (!m) return null;
      const capo = state.liveCapo || 0;
      const root = (noteToIndex(m[1]) + capo + 120) % 12;
      const tpl = new Float32Array(12);
      const mask = new Uint8Array(12);
      const ivs = chordIntervals(core);
      ivs.forEach(([semi, w]) => {
        const pc = (root + semi) % 12;
        tpl[pc] += w;
        mask[pc] = 1;
      });
      let bassPc = root;
      const bass = core.split('/')[1];
      if (bass) {
        const bm = bass.match(/^([A-G][#b]?)/);
        if (bm) {
          bassPc = (noteToIndex(bm[1]) + capo + 120) % 12;
          tpl[bassPc] += 0.55;
          mask[bassPc] = 1;
        }
      }
      let n = 0;
      for (let i = 0; i < 12; i++) n += tpl[i] * tpl[i];
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < 12; i++) tpl[i] /= n;
      return { tpl, mask, root, bassPc, name: core };
    }

    function isIntroOrSoloBlockText(text) {
      const t = normalizeLineChars(text || '').trim();
      if (!t) return false;
      if (/^\[\s*(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio|tab\s*-?\s*(?:intro|solo))\b[^\]]*\]/i.test(t)) return true;
      if (/^(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio)(?:\s*\d*)?\s*:/i.test(t)) return true;
      return false;
    }

    function refreshMicChordCache() {
      const cifraEl = $('cifra-content');
      if (!cifraEl) { micChordEls = []; micChordInfo = []; return; }
      const allChords = Array.from(cifraEl.querySelectorAll('.chord-clickable'));
      allChords.forEach(el => el.classList.remove('chord-mic-ignored'));

      if (!state.micSkipIntroSolos) {
        micChordEls = allChords;
        micChordInfo = micChordEls.map(el => buildChordTemplate(el.dataset.chord || el.textContent));
        return;
      }

      const blocks = Array.from(cifraEl.querySelectorAll('.cifra-row-block'));
      const kept = [];
      let skippingIntro = false;
      for (const blk of blocks) {
        const kind = blk.dataset.lineKind || '';
        const txt = (blk.textContent || '').trim();
        if (isIntroOrSoloBlockText(txt)) {
          skippingIntro = true;
          blk.querySelectorAll('.chord-clickable').forEach(el => el.classList.add('chord-mic-ignored'));
          continue;
        }
        if (skippingIntro) {
          if (kind === 'empty' || kind === 'lyric' || (kind === 'section' && txt)) {
            skippingIntro = false;
          } else {
            blk.querySelectorAll('.chord-clickable').forEach(el => el.classList.add('chord-mic-ignored'));
            continue;
          }
        }
        blk.querySelectorAll('.chord-clickable').forEach(el => kept.push(el));
      }
      micChordEls = kept.length > 0 ? kept : allChords;
      if (kept.length === 0) allChords.forEach(el => el.classList.remove('chord-mic-ignored'));
      micChordInfo = micChordEls.map(el => buildChordTemplate(el.dataset.chord || el.textContent));
    }

    function chordScore(info) {
      if (!info) return 0;
      let pos = 0;
      let nonChordSum = 0;
      for (let i = 0; i < 12; i++) {
        pos += info.tpl[i] * micChroma[i];
        if (!info.mask[i]) nonChordSum += micChroma[i];
      }

      // Penaliza notas fortes fora do acorde (ex.: G forte ao testar Bm)
      let score = pos - 0.16 * nonChordSum;

      // Ancoragem pelo grave do violão (70–230 Hz): diferencia G↔Bm, C↔Em, D↔F#m, C↔Am, etc.
      if (micBassStrength > 0.08) {
        const bassRoot = micBassChroma[info.bassPc];
        let maxForeignBass = 0;
        for (let i = 0; i < 12; i++) {
          if (!info.mask[i] && micBassChroma[i] > maxForeignBass) {
            maxForeignBass = micBassChroma[i];
          }
        }
        score += 0.22 * bassRoot;
        if (info.bassPc !== info.root) score += 0.06 * micBassChroma[info.root];
        score -= 0.24 * maxForeignBass;
      }

      // Guarda de tônica ausente: impede acorde sem tônica real vencer só por notas compartilhadas
      if (micChroma[info.root] < 0.15 && micBassChroma[info.bassPc] < 0.15) {
        score -= 0.14;
      }
      return score;
    }

    function countSharedNotes(a, b) {
      if (!a || !b || !a.mask || !b.mask) return 0;
      let shared = 0;
      for (let i = 0; i < 12; i++) {
        if (a.mask[i] && b.mask[i]) shared++;
      }
      return shared;
    }

    function distinctNotesPresence(curInfo, candInfo) {
      if (!curInfo || !candInfo || !curInfo.mask || !candInfo.mask) return 1;
      let maxDistinct = 0;
      let foundDistinct = false;
      for (let i = 0; i < 12; i++) {
        if (candInfo.mask[i] && !curInfo.mask[i]) {
          foundDistinct = true;
          const v = Math.max(micChroma[i], micBassChroma[i]);
          if (v > maxDistinct) maxDistinct = v;
        }
      }
      return foundDistinct ? maxDistinct : 1;
    }

    // Next index (after `from`) whose chord is different from chord at `from`
    function nextDistinctIdx(from) {
      const cur = micChordInfo[from];
      for (let i = from + 1; i < micChordInfo.length; i++) {
        const c = micChordInfo[i];
        if (!c) continue;
        if (!cur || c.name !== cur.name) return i;
      }
      return -1;
    }

    function computeChroma() {
      micAnalyser.getFloatFrequencyData(micFreqBuf);
      const sr = micCtx.sampleRate;
      const binHz = sr / micAnalyser.fftSize;
      const lo = Math.max(2, Math.floor(70 / binHz));
      const hi = Math.min(micFreqBuf.length - 2, Math.ceil(1350 / binHz));
      const raw = new Float32Array(12);
      const rawBass = new Float32Array(12);
      let totalBassMag = 0;
      let totalAllMag = 0;

      for (let b = lo; b <= hi; b++) {
        const db = micFreqBuf[b];
        if (db < -88) continue;
        const dbPrev = micFreqBuf[b - 1];
        const dbNext = micFreqBuf[b + 1];
        // Mantém apenas picos espectrais locais (parciais harmônicas), ignorando ruído de banda larga
        if (db < dbPrev || db < dbNext) continue;

        // Interpolação parabólica de 3 pontos para precisão sub-Hz nos graves do violão
        const denom = dbPrev - 2 * db + dbNext;
        const delta = denom !== 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (dbPrev - dbNext) / denom)) : 0;
        const f = (b + delta) * binHz;
        if (f < 70 || f > 1350) continue;

        const mag = Math.pow(10, db / 20);
        const midi = 69 + 12 * Math.log2(f / 440);
        const pc = ((Math.round(midi) % 12) + 12) % 12;
        const energy = Math.pow(mag, 1.5);

        // Atenua médios-agudos (>420 Hz) para voz cantada e 3ª harmônica não dominarem o acorde
        const w = f < 230 ? 1.35 : (f < 420 ? 1.0 : 420 / f);
        raw[pc] += energy * w;
        totalAllMag += energy;

        // Registro grave dedicado (70–230 Hz: bordões do violão ancoram a tônica/baixo)
        if (f <= 230) {
          rawBass[pc] += energy;
          totalBassMag += energy;
        }
      }

      let n = 0;
      for (let i = 0; i < 12; i++) { raw[i] = Math.sqrt(raw[i]); n += raw[i] * raw[i]; }
      n = Math.sqrt(n);
      if (n <= 0) return false;

      const alpha = micOnsetFrames > 0 ? 0.72 : 0.45;
      for (let i = 0; i < 12; i++) micChroma[i] = micChroma[i] * (1 - alpha) + (raw[i] / n) * alpha;
      let n2 = 0;
      for (let i = 0; i < 12; i++) n2 += micChroma[i] * micChroma[i];
      n2 = Math.sqrt(n2) || 1;
      for (let i = 0; i < 12; i++) micChroma[i] /= n2;

      let nb = 0;
      for (let i = 0; i < 12; i++) { rawBass[i] = Math.sqrt(rawBass[i]); nb += rawBass[i] * rawBass[i]; }
      nb = Math.sqrt(nb);
      if (nb > 0) {
        for (let i = 0; i < 12; i++) micBassChroma[i] = micBassChroma[i] * (1 - alpha) + (rawBass[i] / nb) * alpha;
        let nb2 = 0;
        for (let i = 0; i < 12; i++) nb2 += micBassChroma[i] * micBassChroma[i];
        nb2 = Math.sqrt(nb2) || 1;
        for (let i = 0; i < 12; i++) micBassChroma[i] /= nb2;
        micBassStrength = totalAllMag > 0 ? Math.min(1, totalBassMag / totalAllMag) : 0;
      } else {
        for (let i = 0; i < 12; i++) micBassChroma[i] *= (1 - alpha);
        micBassStrength *= (1 - alpha);
      }
      return true;
    }

    function micLevel() {
      micAnalyser.getFloatTimeDomainData(micTimeBuf);
      let s = 0;
      for (let i = 0; i < micTimeBuf.length; i++) s += micTimeBuf[i] * micTimeBuf[i];
      return Math.sqrt(s / micTimeBuf.length);
    }

    function clearActiveNoteHighlights() {
      const cifraEl = $('cifra-content');
      if (!cifraEl) return;
      cifraEl.querySelectorAll('.chord-clickable.active-played, .chord-clickable.next-expected').forEach(el => {
        el.classList.remove('active-played', 'next-expected');
      });
    }

    function getScrollTopForElementCenter(el) {
      const area = $('reader-scroll-area');
      if (!area || !el) return 0;
      const areaRect = area.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const fixedDiag = $('reader-chord-diagrams-fixed');
      const topDock = $('floating-top-dock');
      let safeTopY = areaRect.top + 64;
      if (topDock && !$('reader-view').classList.contains('player-hide-topbar')) {
        safeTopY = Math.max(safeTopY, topDock.getBoundingClientRect().bottom + 24);
      }
      if (fixedDiag && !fixedDiag.classList.contains('view-hidden')) {
        safeTopY = Math.max(safeTopY, fixedDiag.getBoundingClientRect().bottom + 28);
      }
      const desiredY = Math.max(safeTopY, areaRect.top + areaRect.height * 0.38);
      const delta = (elRect.top + elRect.height / 2) - desiredY;
      const maxScroll = Math.max(0, area.scrollHeight - area.clientHeight);
      return Math.max(0, Math.min(maxScroll, area.scrollTop + delta));
    }

    function smoothCenterStep() {
      const area = $('reader-scroll-area');
      if (!state.micScrollEnabled || micTargetScrollTop === null || !area || performance.now() < micUserScrollUntil) {
        micCenterRafId = null;
        return;
      }
      const diff = micTargetScrollTop - area.scrollTop;
      if (Math.abs(diff) <= 0.8) {
        area.scrollTop = micTargetScrollTop;
        micTargetScrollTop = null;
        micCenterRafId = null;
        return;
      }
      area.scrollTop += diff * 0.12;
      micCenterRafId = requestAnimationFrame(smoothCenterStep);
    }

    // Glide toward the next chord at the pace the musician has been playing
    function seqGlideLoop(now) {
      if (!state.micScrollEnabled) { seqGlideRafId = null; return; }
      const dt = Math.min(100, now - (seqLastGlideFrame || now));
      seqLastGlideFrame = now;
      const area = $('reader-scroll-area');
      if (!seqWaitingStart && micTargetScrollTop === null && area && now >= micUserScrollUntil) {
        const cur = micChordEls[seqChordIndex];
        const nIdx = nextDistinctIdx(seqChordIndex);
        const next = nIdx >= 0 ? micChordEls[nIdx] : null;
        if (cur && next) {
          const from = getScrollTopForElementCenter(cur);
          const to = getScrollTopForElementCenter(next);
          if (to > from + 4) {
            const elapsed = now - seqLastAdvanceTime;
            // Never go past ~85% of the way: the rest happens when the next chord is heard
            const progress = Math.min(0.85, elapsed / Math.max(900, seqAvgChordMs));
            const target = from + (to - from) * progress;
            if (target > area.scrollTop) {
              const step = Math.max(0.15, (target - area.scrollTop) * Math.min(1, dt / 220));
              area.scrollTop = Math.min(target, area.scrollTop + step);
            }
          }
        }
      }
      seqGlideRafId = requestAnimationFrame(seqGlideLoop);
    }

    function syncAutoScrollOptsUI() {
      const skipBtn = $('btn-auto-skip-intro');
      const strictBtn = $('btn-auto-strict-seq');
      if (skipBtn) {
        skipBtn.classList.toggle('active', !!state.micSkipIntroSolos);
        skipBtn.setAttribute('aria-pressed', state.micSkipIntroSolos ? 'true' : 'false');
      }
      if (strictBtn) {
        strictBtn.classList.toggle('active', !!state.micStrictSeq);
        strictBtn.setAttribute('aria-pressed', state.micStrictSeq ? 'true' : 'false');
      }
    }

    function setScrollModeUI(isAuto) {
      const btnPadrao = $('btn-mode-padrao');
      const btnAuto = $('btn-mode-auto');
      const speedBox = $('scroll-speed-box');
      const autoBadge = $('mic-cadence-badge');
      const autoOpts = $('scroll-auto-opts');
      if (btnPadrao) btnPadrao.classList.toggle('active', !isAuto);
      if (btnAuto) btnAuto.classList.toggle('active', !!isAuto);
      if (speedBox) speedBox.classList.toggle('view-hidden', !!isAuto);
      if (autoBadge) autoBadge.classList.toggle('view-hidden', !isAuto);
      if (autoOpts) autoOpts.classList.toggle('view-hidden', !isAuto);
      if (isAuto) syncAutoScrollOptsUI();
      syncFloatingScrollControls();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }

    function updateSeqBadge(heard) {
      const badge = $('mic-cadence-badge');
      const txtEl = $('mic-cadence-text');
      if (!badge || !txtEl) return;
      const name = (i) => (micChordEls[i] ? (micChordEls[i].dataset.chord || micChordEls[i].textContent || '').trim() : '');
      if (!micChordEls.length) { txtEl.textContent = 'Sem acordes'; return; }
      const calibrating = performance.now() - micStartedAt < 900;
      if (calibrating) { txtEl.textContent = 'Calibrando...'; return; }
      if (seqWaitingStart) {
        txtEl.textContent = `Toque ${name(0)}`;
      } else {
        const n = nextDistinctIdx(seqChordIndex);
        txtEl.textContent = `${name(seqChordIndex)} → ${n >= 0 ? name(n) : 'Fim'}`;
      }
      badge.classList.toggle('hearing', !!heard);
    }

    function markExpected() {
      micChordEls.forEach(el => el.classList.remove('next-expected'));
      const n = seqWaitingStart ? 0 : nextDistinctIdx(seqChordIndex);
      if (n >= 0 && micChordEls[n] && (seqWaitingStart || n !== seqChordIndex)) {
        if (!seqWaitingStart) micChordEls[n].classList.add('next-expected');
      }
    }

    function activateSequentialChord(targetIdx, now, centerNow) {
      if (targetIdx < 0 || targetIdx >= micChordEls.length) return;
      if (!seqWaitingStart && seqLastAdvanceTime) {
        const gap = now - seqLastAdvanceTime;
        if (gap > 400 && gap < 9000) seqAvgChordMs = seqAvgChordMs * 0.7 + gap * 0.3;
      }
      seqChordIndex = targetIdx;
      seqWaitingStart = false;
      seqLastAdvanceTime = now;
      seqHold = { idx: -1, frames: 0 };
      micChordEls.forEach(el => el.classList.remove('active-played'));
      const el = micChordEls[targetIdx];
      el.classList.add('active-played');
      markExpected();
      if (centerNow !== false && now >= micUserScrollUntil) {
        micTargetScrollTop = getScrollTopForElementCenter(el);
        if (!micCenterRafId) micCenterRafId = requestAnimationFrame(smoothCenterStep);
      }
      if (!seqGlideRafId) {
        seqLastGlideFrame = performance.now();
        seqGlideRafId = requestAnimationFrame(seqGlideLoop);
      }
      updateSeqBadge(true);
      const plpMic = state.playlistPrefs || loadPlaylistPrefs();
      const canAutoNextMic = !!state.stageMode || !!(state.currentPlaylistId && plpMic.autoNext !== false);
      if (canAutoNextMic && nextDistinctIdx(targetIdx) === -1) {
        startStageNextCountdown();
      } else if (stageNextTimer && nextDistinctIdx(targetIdx) !== -1) {
        stopStageNextCountdown();
      }
    }

    // Decide whether the heard chroma confirms a move to an upcoming chord
    function processChroma(now) {
      if (!micChordInfo.length) return;
      if (seqWaitingStart) {
        const s0 = chordScore(micChordInfo[0]);
        if (s0 > 0.56) {
          seqHold = seqHold.idx === 0 ? { idx: 0, frames: seqHold.frames + 1 } : { idx: 0, frames: 1 };
          if (seqHold.frames >= 3) activateSequentialChord(0, now);
        } else seqHold = { idx: -1, frames: 0 };
        return;
      }
      const curInfo = micChordInfo[seqChordIndex];
      const curScore = chordScore(curInfo);
      const curLine = parseInt((micChordEls[seqChordIndex] && micChordEls[seqChordIndex].dataset.line) || '0', 10);
      const elapsedSinceAdvance = now - seqLastAdvanceTime;
      // Check immediate next chord; allow at most 1 missed chord (max 1 line down) only after a clear pause without match
      const allowLineRecovery = (!state.micStrictSeq && elapsedSinceAdvance > 900) || elapsedSinceAdvance > 1400;
      const maxCands = allowLineRecovery ? 2 : 1;
      const cands = [];
      let p = seqChordIndex;
      for (let k = 0; k < maxCands; k++) {
        p = nextDistinctIdx(p);
        if (p < 0) break;
        if (k === 1) {
          const candLine = parseInt((micChordEls[p] && micChordEls[p].dataset.line) || '0', 10);
          if (candLine - curLine > 4) break;
        }
        cands.push(p);
      }
      let best = -1, bestScore = 0, bestRank = 0;
      const hasOnset = micOnsetFrames > 0;
      cands.forEach((idx, rank) => {
        const candInfo = micChordInfo[idx];
        const s = chordScore(candInfo);
        const shared = countSharedNotes(curInfo, candInfo);
        const isConfusable = shared >= 2;
        const need = (rank === 0 ? (hasOnset ? 0.50 : 0.54) : 0.64);
        const margin = (rank === 0 ? (hasOnset ? 0.045 : 0.065) : 0.11) + (isConfusable ? 0.045 : 0);
        // Para acordes com 2+ notas em comum (ex.: G→Bm, C→Em, D→F#m, C→Am), exige a nota diferenciadora presente
        if (isConfusable && distinctNotesPresence(curInfo, candInfo) < 0.24) return;
        if (s > need && s > curScore + margin && s > bestScore) { best = idx; bestScore = s; bestRank = rank; }
      });
      if (best < 0) { seqHold = { idx: -1, frames: 0 }; return; }
      seqHold = seqHold.idx === best ? { idx: best, frames: seqHold.frames + 1 } : { idx: best, frames: 1 };
      const framesNeeded = rankFramesNeeded(bestRank, hasOnset);
      const cooldown = Math.max(600, Math.min(1100, seqAvgChordMs * 0.45));
      if (seqHold.frames >= framesNeeded && elapsedSinceAdvance > cooldown) {
        activateSequentialChord(best, now);
      }
    }

    function rankFramesNeeded(bestRank, hasOnset) {
      if (bestRank === 0) return hasOnset ? 3 : 4;
      return 6;
    }

    function analyzeMicFrame(now) {
      if (!state.micScrollEnabled || !micAnalyser) return;
      micRafId = requestAnimationFrame(analyzeMicFrame);
      if (now - micLastAnalysis < MIC_ANALYSIS_MS) return;
      micLastAnalysis = now;
      if (!micChordEls.length || !micChordEls[0].isConnected) refreshMicChordCache();

      const lvl = micLevel();
      if (now - micStartedAt < 900) {
        // Calibrate the room noise before listening
        micNoiseFloor = Math.max(0.002, micNoiseFloor * 0.8 + lvl * 0.2);
        updateSeqBadge(false);
        return;
      }
      const gate = Math.min(0.025, Math.max(0.006, micNoiseFloor * 1.8));
      if (lvl > micPrevLvl * 1.65 && lvl > gate * 1.4) {
        micOnsetFrames = 3;
      }
      micPrevLvl = micPrevLvl * 0.7 + lvl * 0.3;
      if (lvl < gate) {
        // Slowly adapt to a quieter/louder room during silence
        micNoiseFloor = micNoiseFloor * 0.98 + lvl * 0.02;
        seqHold = { idx: -1, frames: 0 };
        updateSeqBadge(false);
        return;
      }
      if (computeChroma()) processChroma(now);
      if (micOnsetFrames > 0) micOnsetFrames--;
      updateSeqBadge(true);
    }

    function resetSequentialTrackingToStart() {
      refreshMicChordCache();
      seqChordIndex = 0;
      seqWaitingStart = true;
      seqLastAdvanceTime = 0;
      seqHold = { idx: -1, frames: 0 };
      micChroma = new Float32Array(12);
      micBassChroma = new Float32Array(12);
      micBassStrength = 0;
      clearActiveNoteHighlights();
      const area = $('reader-scroll-area');
      if (area) {
        if (micChordEls[0]) {
          micChordEls[0].classList.add('next-expected');
        }
        const topOffset = getInitialTopScrollOffset(area);
        lastReaderScrollTop = topOffset;
        area.scrollTop = topOffset;
      }
      micTargetScrollTop = null;
      updateSeqBadge(false);
    }

    // Tap a chord while the mic is on to tell the follower where you are
    function micResyncToChord(el) {
      refreshMicChordCache();
      const idx = micChordEls.indexOf(el);
      if (idx < 0) return;
      micUserScrollUntil = 0;
      activateSequentialChord(idx, performance.now());
      showToast(`Seguindo a partir de ${(el.dataset.chord || '').trim()}`);
    }

    function pauseMicForUserScroll() {
      if (!state.micScrollEnabled) return;
      micUserScrollUntil = performance.now() + 2500;
      micTargetScrollTop = null;
    }

    function stopMicAutoScroll(silent) {
      const wasOn = state.micScrollEnabled;
      state.micScrollEnabled = false;
      state.detectedBpm = 0;
      micTargetScrollTop = null;
      seqChordIndex = 0;
      seqWaitingStart = true;
      [micRafId, micCenterRafId, seqGlideRafId].forEach(id => id && cancelAnimationFrame(id));
      micRafId = micCenterRafId = seqGlideRafId = null;
      if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
      if (micCtx) { micCtx.close().catch(() => {}); micCtx = null; }
      micAnalyser = null;
      micChordEls = [];
      micChordInfo = [];
      clearActiveNoteHighlights();
      const badge = $('mic-cadence-badge');
      if (badge) { badge.classList.remove('hearing'); }
      setScrollModeUI(false);
      if (!state.isScrolling) setPlayButtonIcon(false);
      syncScrollPopPlaylistNav();
      const dot = $('scroll-pulse-dot');
      if (dot && !state.isScrolling) dot.classList.remove('active');
    }

    async function toggleMicAutoScroll(keepDockOpen) {
      if (state.micScrollEnabled) { stopMicAutoScroll(false); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Microfone não suportado neste navegador.');
        return;
      }
      try {
        stopAutoScroll();
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: getMicAudioConstraints()
        });
        micCtx = new AudioCtx();
        if (micCtx.state === 'suspended') await micCtx.resume();
        const source = micCtx.createMediaStreamSource(micStream);
        const gainNode = micCtx.createGain();
        const sens = (state.micPrefs && Number(state.micPrefs.sensitivity)) || 6;
        gainNode.gain.value = 0.5 + (sens / 10) * 1.5;
        // Gentle high-pass removes rumble/handling noise below the guitar's low E
        const hp = micCtx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = (state.micPrefs && state.micPrefs.ambientGate !== false) ? 75 : 55;
        micAnalyser = micCtx.createAnalyser();
        micAnalyser.fftSize = 8192; // ~5Hz resolution: enough to separate low notes
        micAnalyser.smoothingTimeConstant = 0.5;
        micFreqBuf = new Float32Array(micAnalyser.frequencyBinCount);
        micTimeBuf = new Float32Array(2048);
        source.connect(gainNode);
        gainNode.connect(hp);
        hp.connect(micAnalyser);

        state.micScrollEnabled = true;
        micStartedAt = performance.now();
        micLastAnalysis = 0;
        micNoiseFloor = 0.004;
        micUserScrollUntil = 0;
        setScrollModeUI(true);
        setPlayButtonIcon(true);
        resetSequentialTrackingToStart();
        if (!micChordEls.length) {
          stopMicAutoScroll(true);
          showToast('Essa cifra não tem acordes para seguir.');
          return;
        }
        state.readerDidScroll = true;
        $('scroll-pulse-dot').classList.add('active');
        syncStageWakeLock();
        if (typeof syncStageVisualBpmFlash === 'function') syncStageVisualBpmFlash();
        collapseTopBar();
        const cardWasOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
        if (cardWasOpen) {
          // card aberto: só recolhe a barra do topo, o card continua na tela
          $('reader-controls').classList.add('collapsed');
          $('floating-controls-dock').classList.remove('visible');
        } else {
          collapseControlsBar(!keepDockOpen);
          if (keepDockOpen) {
            $('reader-controls').classList.add('collapsed');
            $('floating-controls-dock').classList.add('visible');
          }
        }
        syncFloatingScrollControls();
        syncMiniExpandScrollButton();
        syncScrollPopPlaylistNav();
        showToast('Fique em silêncio 1s e toque o primeiro acorde. Toque num acorde para reposicionar.');
        micRafId = requestAnimationFrame(analyzeMicFrame);
      } catch (err) {
        stopMicAutoScroll(true);
        showToast('Permissão de microfone negada ou indisponível.');
      }
    }

function beginScrollLoop() {
      state.readerDidScroll = true;
      state.scrollAccumulator = 0;
      state.lastFrameTime = performance.now();

      function step(now) {
        if (!state.isScrolling) return;
        const dt = Math.min(100, now - state.lastFrameTime);
        state.lastFrameTime = now;
        const pxPerFrame = getScrollPxPerFrame(state.scrollSpeed);
        state.scrollAccumulator += pxPerFrame * (dt / 16.6667);

        const area = $('reader-scroll-area');
        if (state.scrollAccumulator >= 1) {
          const move = Math.floor(state.scrollAccumulator);
          state.scrollAccumulator -= move;
          area.scrollTop += move;
        }

        const maxScroll = Math.max(0, area.scrollHeight - area.clientHeight);
        const atBottom = area.scrollTop >= Math.max(0, maxScroll - 2);
        if (atBottom) {
          if (state.rafId) cancelAnimationFrame(state.rafId);
          state.rafId = null;
          state.scrollAccumulator = 0;
          if (state.stageMode) {
            if (startStageNextCountdown()) return;
            stopAutoScroll();
            return;
          }
          const plpEnd = state.playlistPrefs || loadPlaylistPrefs();
          if (state.currentPlaylistId && plpEnd.autoNext !== false) {
            if (startStageNextCountdown()) return;
          }
          stopAutoScroll();
          return;
        }
        state.rafId = requestAnimationFrame(step);
      }
      state.rafId = requestAnimationFrame(step);
    }


    function syncFloatingScrollControls() {
      const vc = state.stageVisibleControls || {};
      const miniKeyGroup = $('mini-key-group');
      if (miniKeyGroup) {
        miniKeyGroup.classList.toggle('view-hidden', !(state.stageMode && vc.key === true));
        const kVal = $('mini-key-val');
        if (kVal) kVal.textContent = state.liveKey || 'C';
      }
      const miniCapoGroup = $('mini-capo-group');
      if (miniCapoGroup) {
        miniCapoGroup.classList.toggle('view-hidden', !(state.stageMode && vc.capo === true));
        const cVal = $('mini-capo-val');
        if (cVal) cVal.textContent = state.liveCapo > 0 ? `C${state.liveCapo}` : 'C0';
      }
      const miniZoomGroup = $('mini-zoom-group');
      if (miniZoomGroup) {
        miniZoomGroup.classList.toggle('view-hidden', !(state.stageMode && vc.zoom === true));
        const zVal = $('mini-zoom-val');
        if (zVal) zVal.textContent = String(Math.round(getActiveReaderFontSize()));
      }
      const miniSpeedGroup = document.querySelector('#floating-controls-dock .mini-speed-group');
      if (miniSpeedGroup) {
        const isAutoMode = !!(state.micScrollEnabled || ($('btn-mode-auto') && $('btn-mode-auto').classList.contains('active')));
        const isPedalMode = !!(state.stageMode && state.stageScrollMode === 'pedal');
        miniSpeedGroup.classList.toggle('view-hidden', isAutoMode || isPedalMode);
      }
      const pauseBtn = $('btn-mini-pause-scroll');
      if (!pauseBtn) return;
      const active = !!(state.isScrolling || state.micScrollEnabled);
      // O botão play/pause faz parte do menu compacto: enquanto o menu estiver na tela
      // ele precisa continuar visível, senão o menu "some" ao retomar a rolagem.
      const dockVisible = !!($('floating-controls-dock') && $('floating-controls-dock').classList.contains('visible'));
      const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      const showPause = active || !!state.scrollPausedInDock || (dockVisible && readerOpen);
      pauseBtn.classList.toggle('view-hidden', !showPause);
      if (active) {
        pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
        pauseBtn.setAttribute('aria-label', 'Pausar rolagem');
        pauseBtn.title = 'Pausar rolagem';
      } else {
        pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="margin-left: 2px;"><path d="M8 5v14l11-7z"/></svg>';
        pauseBtn.setAttribute('aria-label', 'Retomar rolagem');
        pauseBtn.title = 'Retomar rolagem';
      }
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }

    function setPlayButtonIcon(isPlaying) {
      const btn = $('btn-toggle-scroll');
      if (btn) {
        if (isPlaying) {
          btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
          btn.setAttribute('aria-label', 'Pausar rolagem');
          btn.title = 'Pausar rolagem';
        } else {
          btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" style="margin-left: 2px;"><path d="M8 5v14l11-7z"/></svg>';
          btn.setAttribute('aria-label', 'Iniciar rolagem');
          btn.title = 'Iniciar rolagem';
        }
      }
      syncFloatingScrollControls();
    }

    function syncCountdownBadgePosition() {
      const pop = $('scroll-pop');
      const popOpen = !!(pop && !pop.classList.contains('view-hidden') && !pop.classList.contains('is-closing'));
      const bottomPx = popOpen ? Math.max(116, Math.round(window.innerHeight - pop.getBoundingClientRect().top + 8)) : null;
      ['scroll-countdown-badge', 'stage-countdown-badge'].forEach((id) => {
        const badge = $(id);
        if (!badge) return;
        if (popOpen) {
          badge.style.bottom = bottomPx + 'px';
          badge.classList.add('aligned-with-scroll-card');
        } else {
          badge.style.bottom = '';
          badge.classList.remove('aligned-with-scroll-card');
        }
      });
    }

    function syncScrollPopPlaylistNav() {
      const navRow = $('scroll-deck-nav-row');
      const prevBtn = $('btn-scroll-pl-prev');
      const nextBtn = $('btn-scroll-pl-next');
      if (!navRow) return;
      const isAutoScrollActive = !!(state.isScrolling || state.micScrollEnabled);
      const hasPl = !!(state.currentPlaylistId && isAutoScrollActive);
      navRow.classList.toggle('view-hidden', !hasPl);
      if (!hasPl) return;
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) { navRow.classList.add('view-hidden'); return; }
      const validSongs = pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const canPrev = state.currentPlaylistIndex > 0 || (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0);
      const canNext = state.shuffleEnabled ? validSongs.length > 1 : state.currentPlaylistIndex < validSongs.length - 1;
      if (prevBtn) prevBtn.disabled = !canPrev;
      if (nextBtn) nextBtn.disabled = !canNext;
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (typeof syncStageViewFilterUI === 'function') syncStageViewFilterUI();
    }

    function syncMiniExpandScrollButton() {
      const expBtn = $('btn-mini-expand-scroll-menu');
      if (!expBtn) return;
      const dockVisible = $('floating-controls-dock') && $('floating-controls-dock').classList.contains('visible');
      const isAutoMode = $('btn-mode-auto') && $('btn-mode-auto').classList.contains('active');
      const show = !!dockVisible;
      if (expBtn) expBtn.classList.toggle('view-hidden', !show);
    }

    function startAutoScroll(skipCountdown, keepScrollMenuOpen, keepDockOpen, customDelaySec) {
      // Preserva o estado de UI de onde o play foi disparado:
      // card aberto -> card continua aberto; card fechado/menu compacto -> menu continua na tela.
      const cardWasOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
      const dockWasVisible = !!($('floating-controls-dock') && $('floating-controls-dock').classList.contains('visible'));
      if (cardWasOpen) { keepScrollMenuOpen = true; keepDockOpen = false; }
      else if (dockWasVisible) { keepDockOpen = true; }
      const wasRunning = !!state.isScrolling;
      if (!wasRunning) {
        state.scrollPausedInDock = false;
        state.isScrolling = true;
        $('scroll-pulse-dot').classList.add('active');
        syncStageWakeLock();
        if (typeof syncStageVisualBpmFlash === 'function') syncStageVisualBpmFlash();
        collapseTopBar();
        // keepDockOpen: retomar pelo menu compacto NÃO pode esconder o menu
        collapseControlsBar(!keepScrollMenuOpen && !keepDockOpen, !!keepScrollMenuOpen);

        clearInterval(scrollCountdownTimer);
        scrollCountdownTimer = null;
        const badge = $('scroll-countdown-badge');
        badge.classList.remove('visible');

        const rawDelay = (typeof customDelaySec !== 'undefined' && Number.isFinite(Number(customDelaySec)))
          ? Number(customDelaySec)
          : Number(state.autoScrollDelaySec);
        const delaySec = Number.isFinite(rawDelay)
          ? Math.max(0, Math.min(30, Math.round(rawDelay)))
          : 5;

        if (skipCountdown || delaySec <= 0) {
          beginScrollLoop();
        } else {
          let remaining = delaySec;
          const numEl = $('countdown-num');
          numEl.textContent = remaining;
          badge.classList.add('visible');

          scrollCountdownTimer = setInterval(() => {
            if (!state.isScrolling) {
              clearInterval(scrollCountdownTimer);
              scrollCountdownTimer = null;
              badge.classList.remove('visible');
              return;
            }
            remaining--;
            if (remaining > 0) {
              numEl.textContent = remaining;
            } else {
              clearInterval(scrollCountdownTimer);
              scrollCountdownTimer = null;
              badge.classList.remove('visible');
              beginScrollLoop();
            }
          }, 1000);
        }
      }
      if (keepScrollMenuOpen) {
        showScrollCardLayout();
      } else {
        if (keepDockOpen) {
          $('reader-controls').classList.add('collapsed');
          $('floating-controls-dock').classList.add('visible');
        }
        setPlayButtonIcon(true);
        syncFloatingScrollControls();
        syncMiniExpandScrollButton();
        syncScrollPopPlaylistNav();
        syncCountdownBadgePosition();
      }
    }

    function stopAutoScroll() {
      state.isScrolling = false;
      state.scrollAccumulator = 0;
      if (scrollCountdownTimer) {
        clearInterval(scrollCountdownTimer);
        scrollCountdownTimer = null;
      }
      $('scroll-countdown-badge').classList.remove('visible');
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null;
      setPlayButtonIcon(false);
      syncScrollPopPlaylistNav();
      $('scroll-pulse-dot').classList.remove('active');
      if (typeof stopStageVisualBpmFlash === 'function') stopStageVisualBpmFlash();
      syncStageWakeLock();
    }

    // Restaura o card de rolagem a partir do menu compacto (botão ↑ do dock).
    // Volta exatamente ao estado de abertura: card aberto + próxima/anterior
    // (somente quando tocando uma playlist) e mais nada na tela.
    function restoreScrollCard() {
      state.scrollPausedInDock = false;
      showScrollCardLayout();
    }

    // FONT SIZE & WEIGHT ENGINE
    const DEFAULT_FONT_SIZE = 17;
    const DEFAULT_FONT_WEIGHT = 500;
    const MIN_FONT_SIZE = 10;
    const MAX_FONT_SIZE = 28;
    const MIN_FONT_WEIGHT = 100;
    const MAX_FONT_WEIGHT = 700;
    const FONT_WEIGHT_STEP = 50;

    const FONT_COLOR_PALETTE = [
      '#ffffff', '#d4d4d8', '#a1a1aa', '#52525b', '#09090b',
      '#fbbf24', '#fb923c', '#f87171', '#38bdf8', '#34d399', '#a78bfa'
    ];
    let fontLivePillTimer = null;

    function showFontLivePill(text) {
      const pill = $('font-live-pill');
      if (!pill) return;
      pill.textContent = text;
      pill.classList.remove('view-hidden');
      if (fontLivePillTimer) clearTimeout(fontLivePillTimer);
      fontLivePillTimer = setTimeout(() => {
        pill.classList.add('view-hidden');
      }, 750);
    }

    function getEffectiveColorForTarget(target) {
      if (state.fontColors && state.fontColors[target]) return state.fontColors[target];
      const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';
      if (target === 'lyrics') return isLight ? '#3f3f46' : '#d4d4d8';
      if (target === 'chords') return isLight ? '#09090b' : '#ffffff';
      return isLight ? '#52525b' : '#a1a1aa';
    }

    function applyReaderColors() {
      const rootStyle = document.documentElement.style;
      const c = state.fontColors || {};
      if (c.lyrics) rootStyle.setProperty('--user-lyrics-color', c.lyrics);
      else rootStyle.removeProperty('--user-lyrics-color');
      if (c.chords) rootStyle.setProperty('--user-chord-color', c.chords);
      else rootStyle.removeProperty('--user-chord-color');
      if (c.sections) rootStyle.setProperty('--user-section-color', c.sections);
      else rootStyle.removeProperty('--user-section-color');
    }

    function setReaderTargetColor(target, hex) {
      if (!state.fontColors) state.fontColors = { lyrics: '', chords: '', sections: '' };
      state.fontColors[target] = hex || '';
      applyReaderColors();
      saveFontPrefs();
      syncFontPop();
    }

    const DEFAULT_DIAGRAM_SCALE = 1;
    const MIN_DIAGRAM_SCALE = 0.6;
    const MAX_DIAGRAM_SCALE = 1;
    const DIAGRAM_SCALE_STEP = 0.05;

    function formatDiagramScaleLabel(scale) {
      return Math.round(scale * 100) + '%';
    }

    function applyChordDiagramsScale(scale, shouldSave) {
      const raw = Number(scale);
      const stepped = Number.isFinite(raw) ? Math.round(raw / DIAGRAM_SCALE_STEP) * DIAGRAM_SCALE_STEP : DEFAULT_DIAGRAM_SCALE;
      const clamped = Math.max(MIN_DIAGRAM_SCALE, Math.min(MAX_DIAGRAM_SCALE, Math.round(stepped * 100) / 100));
      state.chordDiagramsScale = clamped;
      document.documentElement.style.setProperty('--chord-diag-scale', String(clamped));
      if (shouldSave !== false) saveFontPrefs();
      syncReaderZoomButtonsUI();
      if (!$('reader-view').classList.contains('view-hidden')) {
        syncReaderTopLayout();
        requestAnimationFrame(() => syncReaderTopLayout());
      }
    }

    function syncReaderZoomButtonsUI() {
      const btnReset = $('btn-reader-zoom-reset');
      const btnDown = $('btn-reader-zoom-down');
      const btnUp = $('btn-reader-zoom-up');
      const valEl = $('adjust-font-size-val');
      const sz = state.fontSize || DEFAULT_FONT_SIZE;
      const isDefaultSize = Math.abs(sz - DEFAULT_FONT_SIZE) < 0.01;
      if (valEl) valEl.textContent = formatPxLabel(sz);
      const miniZoomVal = $('mini-zoom-val');
      if (miniZoomVal) miniZoomVal.textContent = String(Math.round(getActiveReaderFontSize()));
      if (btnReset) btnReset.classList.toggle('view-hidden', isDefaultSize);
      if (btnDown) btnDown.disabled = sz <= MIN_FONT_SIZE;
      if (btnUp) btnUp.disabled = sz >= MAX_FONT_SIZE;

      const dScale = getChordDiagramsScale();
      const isDefaultDiag = Math.abs(dScale - DEFAULT_DIAGRAM_SCALE) < 0.005;
      const dReset = $('btn-diagram-zoom-reset');
      const dDown = $('btn-diagram-zoom-down');
      const dUp = $('btn-diagram-zoom-up');
      const dVal = $('adjust-diagram-size-val');
      if (dVal) dVal.textContent = formatDiagramScaleLabel(dScale);
      if (dReset) dReset.classList.toggle('view-hidden', isDefaultDiag);
      if (dDown) dDown.disabled = dScale <= MIN_DIAGRAM_SCALE + 0.001;
      if (dUp) dUp.disabled = dScale >= MAX_DIAGRAM_SCALE - 0.001;
    }

    function applyFontSize(size, shouldRender) {
      const clamped = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round((Number(size) || DEFAULT_FONT_SIZE) * 2) / 2));
      state.fontSize = clamped;
      state.maxAllowedFontSize = clamped;
      const cifraEl = $('cifra-content');
      if (cifraEl) cifraEl.style.fontSize = getActiveReaderFontSize() + 'px';
      saveFontPrefs();
      syncFontPop();
      syncReaderZoomButtonsUI();
      if (shouldRender && typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
      if (!$('reader-view').classList.contains('view-hidden')) {
        if (shouldRender) {
          renderReader();
        } else {
          syncReaderTopLayout();
        }
      }
    }

    function applyFontWeight(weight) {
      const raw = Number(weight);
      const stepped = Number.isFinite(raw) ? Math.round(raw / FONT_WEIGHT_STEP) * FONT_WEIGHT_STEP : DEFAULT_FONT_WEIGHT;
      const clamped = Math.max(MIN_FONT_WEIGHT, Math.min(MAX_FONT_WEIGHT, stepped));
      state.fontWeight = clamped;
      const cifraEl = $('cifra-content');
      if (cifraEl) cifraEl.style.fontWeight = String(clamped);
      saveFontPrefs();
      syncFontPop();
    }

    function formatPxLabel(val) {
      return String(val).replace('.', ',') + 'px';
    }

    function syncFontPop() {
      const sizeSlider = $('font-size-slider');
      const weightSlider = $('font-weight-slider');
      if (sizeSlider) sizeSlider.value = String(state.fontSize);
      if (weightSlider) weightSlider.value = String(state.fontWeight);

      ['lyrics', 'chords', 'sections'].forEach(t => {
        const dot = $('dot-color-' + t);
        if (dot) dot.style.background = getEffectiveColorForTarget(t);
      });

      document.querySelectorAll('[data-color-target]').forEach(btn => {
        const isAct = btn.dataset.colorTarget === state.activeColorTarget;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });

      const swRow = $('font-swatches-row');
      if (swRow) {
        const curHex = getEffectiveColorForTarget(state.activeColorTarget).toLowerCase();
        swRow.innerHTML = FONT_COLOR_PALETTE.map(hex => `
          <button type="button" class="font-swatch-btn ${curHex === hex.toLowerCase() ? 'active' : ''}" data-font-swatch="${hex}" style="background:${hex};" aria-label="Cor ${hex}" title="${hex}"></button>
        `).join('') + `
          <label class="font-swatch-custom" title="Escolher cor personalizada" aria-label="Cor personalizada">
            <input type="color" id="font-color-custom" value="${curHex.length === 7 ? curHex : '#ffffff'}" />
          </label>
        `;
        swRow.querySelectorAll('[data-font-swatch]').forEach(btn => {
          btn.addEventListener('click', () => {
            setReaderTargetColor(state.activeColorTarget, btn.dataset.fontSwatch);
          });
        });
        const customInp = $('font-color-custom');
        if (customInp) {
          customInp.addEventListener('input', (e) => {
            setReaderTargetColor(state.activeColorTarget, e.target.value);
          });
        }
      }

      const resetBtn = $('btn-font-reset-icon');
      if (resetBtn) {
        const hasColors = !!(state.fontColors && (state.fontColors.lyrics || state.fontColors.chords || state.fontColors.sections));
        const isDefault = Math.abs(state.fontSize - DEFAULT_FONT_SIZE) < 0.01 && Number(state.fontWeight) === DEFAULT_FONT_WEIGHT && !hasColors;
        resetBtn.disabled = isDefault;
      }
    }

    function getActiveReaderFontSize() {
      const base = state.fontSize || DEFAULT_FONT_SIZE;
      if (state.directEditMode) {
        return Math.max(11.5, Math.round((base - 3) * 2) / 2);
      }
      const stageBoost = state.stageMode ? (Number(state.stageFontBoost) || 0) : 0;
      return Math.min(32, base + stageBoost);
    }

    function getScreenChordCols(fontSizePx) {
      const area = $('reader-scroll-area');
      const sidePad = state.directEditMode ? 84 : 36;
      const availW = Math.max(200, (area && area.clientWidth ? area.clientWidth : (window.innerWidth || 360)) - sidePad);
      const charW = Math.max(6.2, (fontSizePx || getActiveReaderFontSize()) * 0.60);
      return Math.max(18, Math.floor(availW / charW) - 2);
    }

    function fitLyricsToScreen(contentText) {
      const area = $('reader-scroll-area');
      const cifraEl = $('cifra-content');
      if (!area || !cifraEl) return;

      const activeSize = getActiveReaderFontSize();
      state.maxAllowedFontSize = state.fontSize || DEFAULT_FONT_SIZE;
      cifraEl.style.fontSize = activeSize + 'px';
      cifraEl.style.fontWeight = String(state.fontWeight || DEFAULT_FONT_WEIGHT);
    }

    // Paired chord + lyric line wrapper so chords stay aligned over their exact syllables
    function wrapPairedLines(chordLine, lyricLine, maxCols) {
      const cClean = normalizeLineChars(chordLine || '').replace(/\s+$/, '');
      const lClean = normalizeLineChars(lyricLine || '').replace(/\s+$/, '');
      const len = Math.max(cClean.length, lClean.length);
      if (len <= maxCols) {
        return [{ chord: cClean, lyric: lClean, start: 0, end: len }];
      }

      const cPad = cClean.padEnd(len, ' ');
      const lPad = lClean.padEnd(len, ' ');
      const hasLyric = lClean.trim().length > 0;
      const hasChord = cClean.trim().length > 0;
      const pairs = [];
      let start = 0;

      while (start < len) {
        if (len - start <= maxCols) {
          pairs.push({
            chord: cPad.slice(start).replace(/\s+$/, ''),
            lyric: lPad.slice(start).replace(/\s+$/, ''),
            start,
            end: len
          });
          break;
        }

        const limit = start + maxCols;
        let breakPos = -1;

        if (hasLyric) {
          // 1) Melhor caso: espaço na letra E fora de um acorde (não corta palavra nem acorde)
          for (let k = limit; k > start; k--) {
            if (lPad[k] === ' ' && (!hasChord || cPad[k] === ' ' || cPad[k - 1] === ' ')) {
              breakPos = k;
              break;
            }
          }
          // 2) Segundo caso: qualquer espaço na letra para nunca cortar uma palavra ao meio
          if (breakPos === -1) {
            for (let k = limit; k > start; k--) {
              if (lPad[k] === ' ') {
                breakPos = k;
                break;
              }
            }
          }
          // 3) Terceiro caso: se a linha de letra não tem espaços (ex.: linha só de acordes longa), quebra entre acordes
          if (breakPos === -1 && hasChord) {
            for (let k = limit; k > start; k--) {
              if (cPad[k] === ' ' && cPad[k - 1] !== ' ') {
                breakPos = k;
                break;
              }
            }
          }
        } else {
          // Linha apenas de acordes: quebra apenas entre acordes (após um token de acorde completo)
          for (let k = limit; k > start; k--) {
            if (cPad[k] === ' ' && cPad[k - 1] !== ' ') {
              breakPos = k;
              break;
            }
          }
        }

        const splitAt = breakPos !== -1 ? breakPos : limit;
        const cChunk = cPad.slice(start, splitAt).replace(/\s+$/, '');
        const lChunk = lPad.slice(start, splitAt).replace(/\s+$/, '');
        if (cChunk || lChunk) {
          pairs.push({ chord: cChunk, lyric: lChunk, start, end: splitAt });
        }

        start = splitAt;
        while (start < len && cPad[start] === ' ' && lPad[start] === ' ') {
          start++;
        }
      }
      return pairs.length ? pairs : [{ chord: cClean, lyric: lClean, start: 0, end: len }];
    }

    let _zoomBadgeTimer = null;
    function showReaderZoomBadge(label) {
      const badge = $('zoom-badge');
      if (!badge) return;
      badge.textContent = label;
      badge.classList.add('visible');
      clearTimeout(_zoomBadgeTimer);
      _zoomBadgeTimer = setTimeout(() => {
        badge.classList.remove('visible');
      }, 950);
    }

    function setupReaderGestures() {
      const area = $('reader-scroll-area');
      const cifraEl = $('cifra-content');
      let pinchStartDist = 0;
      let pinchStartFont = 17;
      let pinchActive = false;
      let swipeStartX = 0;
      let swipeStartY = 0;
      let swipeLock = ''; // 'x' | 'y' | ''
      let isSwiping = false;

      const resetSwipeTransform = (animated) => {
        if (!cifraEl) return;
        cifraEl.style.transition = animated ? 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease' : '';
        cifraEl.style.transform = '';
        cifraEl.style.opacity = '';
        if (animated) {
          setTimeout(() => { if (cifraEl) cifraEl.style.transition = ''; }, 210);
        }
      };

      area.addEventListener('touchstart', (e) => {
        state.scrollAccumulator = 0;
        if (state.micScrollEnabled) pauseMicForUserScroll();
        if (e.touches.length === 2 && !state.directEditMode) {
          isSwiping = false;
          swipeLock = '';
          resetSwipeTransform(false);
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartFont = state.fontSize || DEFAULT_FONT_SIZE;
          pinchActive = pinchStartDist > 12;
        } else if (e.touches.length === 1 && state.currentPlaylistId && !state.directEditMode && !e.target.closest('.chord-diagrams-bar')) {
          swipeStartX = e.touches[0].clientX;
          swipeStartY = e.touches[0].clientY;
          swipeLock = '';
          isSwiping = true;
        }
      }, { passive: true });

      area.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && pinchActive && pinchStartDist > 12) {
          e.preventDefault();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const ratio = dist / pinchStartDist;
          const rawNext = pinchStartFont * ratio;
          const nextSize = Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round(rawNext * 2) / 2));
          if (Math.abs(nextSize - (state.fontSize || DEFAULT_FONT_SIZE)) >= 0.49) {
            state.fontSize = nextSize;
            state.maxAllowedFontSize = nextSize;
            if (cifraEl) cifraEl.style.fontSize = getActiveReaderFontSize() + 'px';
            syncReaderZoomButtonsUI();
            syncReaderTopLayout();
          }
          showReaderZoomBadge(formatPxLabel(state.fontSize));
          return;
        }
        if (isSwiping && e.touches.length === 1 && state.currentPlaylistId && cifraEl) {
          const dx = e.touches[0].clientX - swipeStartX;
          const dy = e.touches[0].clientY - swipeStartY;
          if (!swipeLock && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
            swipeLock = Math.abs(dx) > Math.abs(dy) * 1.35 ? 'x' : 'y';
          }
          if (swipeLock === 'x') {
            const damped = Math.max(-72, Math.min(72, dx * 0.38));
            const alpha = Math.max(0.65, 1 - Math.abs(damped) / 220);
            cifraEl.style.transition = 'none';
            cifraEl.style.transform = `translateX(${damped.toFixed(1)}px)`;
            cifraEl.style.opacity = alpha.toFixed(2);
          }
        }
      }, { passive: false });

      area.addEventListener('touchend', (e) => {
        if (pinchActive && e.touches.length < 2) {
          pinchActive = false;
          pinchStartDist = 0;
          applyFontSize(state.fontSize || DEFAULT_FONT_SIZE, true);
          showReaderZoomBadge(formatPxLabel(state.fontSize));
          return;
        }
        if (isSwiping && e.changedTouches.length === 1 && state.currentPlaylistId) {
          const dx = e.changedTouches[0].clientX - swipeStartX;
          const dy = e.changedTouches[0].clientY - swipeStartY;
          const didTrigger = Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.5;
          if (didTrigger) {
            resetSwipeTransform(false);
            const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
            const validSongs = pl ? pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean) : [];
            if (dx < 0) {
              if (state.shuffleEnabled && validSongs.length > 1) {
                const nextIdx = getNextShuffleIndex(validSongs.length);
                if (nextIdx !== -1 && validSongs[nextIdx]) {
                  showToast(`Aleatório → ${validSongs[nextIdx].title}`);
                  goToPlaylistTrack(nextIdx, true, { dir: 'next' });
                }
              } else {
                goToPlaylistTrack(state.currentPlaylistIndex + 1, false, { dir: 'next' });
              }
            } else {
              if (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0) {
                state.shufflePos--;
                const prevIdx = state.shuffleOrder[state.shufflePos];
                if (validSongs[prevIdx]) showToast(`Aleatório ← ${validSongs[prevIdx].title}`);
                goToPlaylistTrack(prevIdx, true, { dir: 'prev' });
              } else {
                goToPlaylistTrack(state.currentPlaylistIndex - 1, false, { dir: 'prev' });
              }
            }
          } else {
            resetSwipeTransform(true);
          }
        } else {
          resetSwipeTransform(true);
        }
        isSwiping = false;
        swipeLock = '';
      }, { passive: true });

      area.addEventListener('touchcancel', () => {
        pinchActive = false;
        pinchStartDist = 0;
        isSwiping = false;
        swipeLock = '';
        resetSwipeTransform(true);
      }, { passive: true });

      area.addEventListener('wheel', (e) => {
        if (e.ctrlKey) {
          e.preventDefault();
          return;
        }
        state.scrollAccumulator = 0;
        pauseMicForUserScroll();
      }, { passive: false });

      area.addEventListener('scroll', () => {
        const currentTop = area.scrollTop;
        const now = performance.now();
        if (now >= topBarLockUntil) {
          if (!topBarCollapsed && currentTop > 30 && currentTop - lastReaderScrollTop > 8) {
            collapseTopBar();
          }
        }
        lastReaderScrollTop = Math.max(0, currentTop);
        syncReaderProgressBar();
      }, { passive: true });

      // MODO ZEN: 1 toque rápido em área neutra da cifra alterna barras (leitura 100% limpa)
      let zenTapStartX = 0;
      let zenTapStartY = 0;
      let zenTapMoved = false;
      area.addEventListener('pointerdown', (e) => {
        zenTapStartX = e.clientX;
        zenTapStartY = e.clientY;
        zenTapMoved = false;
      }, { passive: true });
      area.addEventListener('pointermove', (e) => {
        if (Math.hypot(e.clientX - zenTapStartX, e.clientY - zenTapStartY) > 10) {
          zenTapMoved = true;
        }
      }, { passive: true });
      area.addEventListener('click', (e) => {
        if (zenTapMoved || state.directEditMode) return;
        const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
        if (sel) return;
        if (e.target.closest('button, a, input, select, .chord-diagrams-bar, #stage-next-banner, #stage-early-next-banner, #stage-setlist-drawer, .reader-song-meta-bar')) return;
        const stageDrawer = $('stage-setlist-drawer');
        if (stageDrawer && !stageDrawer.classList.contains('view-hidden')) {
          closeStageSetlistDrawer();
          return;
        }
        const chordHit = e.target.closest('.chord-clickable');
        if (chordHit) {
          const lockedStage = !!(state.stageMode && state.stageLockChords && !state.micScrollEnabled);
          if (!lockedStage) return;
        }
        const anyPopOpen = !!($('ctrl-pop-backdrop') && !$('ctrl-pop-backdrop').classList.contains('view-hidden'));
        if (anyPopOpen) return;
        if (state.stageMode) {
          if (state.zenMode) {
            closeCtrlPops(true, true);
            $('reader-controls').classList.add('collapsed');
            $('floating-controls-dock').classList.add('visible');
            setReaderZenMode(false);
            syncFloatingScrollControls();
            syncMiniExpandScrollButton();
            syncCountdownBadgePosition();
            scheduleStageAutoHideControls();
          } else {
            closeCtrlPops(true, true);
            setReaderZenMode(true);
          }
          return;
        }
        const dockHidden = $('reader-controls') && $('reader-controls').classList.contains('collapsed');
        const miniHidden = !$('floating-controls-dock') || !$('floating-controls-dock').classList.contains('visible');
        const scrollHidden = !$('scroll-pop') || $('scroll-pop').classList.contains('view-hidden');
        if (!state.zenMode && dockHidden && miniHidden && scrollHidden) {
          if (state.isScrolling || state.micScrollEnabled) showScrollCardLayout();
          else expandControlsBar();
          return;
        }
        toggleReaderZenMode();
      });

      const miniDockEl = $('floating-controls-dock');
      if (miniDockEl) {
        miniDockEl.addEventListener('pointerdown', () => {
          if (state.stageMode && state.stageAutoHideControls && !state.zenMode) {
            scheduleStageAutoHideControls();
          }
        }, { passive: true });
      }

      ['reader-chord-diagrams-fixed', 'reader-chord-diagrams-inline'].forEach(id => {
        const bar = $(id);
        if (bar) {
          bar.addEventListener('scroll', () => syncChordDiagramsFadeMask(bar), { passive: true });
        }
      });
    }


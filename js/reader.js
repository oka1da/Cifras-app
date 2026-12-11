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

    // [FIX auto-rolagem] Reconstrução agendada (com debounce) da timeline de rolagem.
    // Fica no escopo global para poder ser chamada por layout, ResizeObserver e transições.
    let _lastReaderTopPadValue = null;
    let _scrollTimelineRebuildTimer = null;
    const SCROLL_PADDING_TRANSITION_MS = 220;
    function scheduleScrollTimelineRebuild(delayMs) {
      const rv = document.getElementById('reader-view');
      if (!rv || rv.classList.contains('view-hidden')) return;
      const wait = Number.isFinite(delayMs) ? delayMs : 120;
      clearTimeout(_scrollTimelineRebuildTimer);
      _scrollTimelineRebuildTimer = setTimeout(() => {
        _scrollTimelineRebuildTimer = null;
        if (typeof rebuildScrollTimelinePreservingProgress === 'function') {
          rebuildScrollTimelinePreservingProgress();
        }
      }, wait);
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
        || readerView.classList.contains('hide-reader-header')
        || !!(state.stageMode && state.stageCleanScreen && state.zenMode);
      let dockBottomRel = 0;
      if (topDock && !topbarHidden) {
        const dr = topDock.getBoundingClientRect();
        if (dr.height > 0) {
          dockBottomRel = Math.max(0, Math.ceil(dr.bottom));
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
        const fixedPadTop = dockBottomRel > 0 ? (dockBottomRel + 8) : 8;
        readerView.style.setProperty('--fixed-diagrams-top', fixedPadTop + 'px');
        void fixedDiag.offsetHeight;
        const fr = fixedDiag.getBoundingClientRect();
        const fixedBottomRel = Math.max(fixedPadTop + Math.round(86 * scale), Math.ceil(fr.bottom));
        const totalTopPad = fixedBottomRel + cifraGapPx;
        readerView.style.setProperty('--reader-scroll-top-pad', totalTopPad + 'px');
      } else if (hasInline) {
        const inlineTopPad = dockBottomRel > 0 ? (dockBottomRel + 10) : 12;
        readerView.style.setProperty('--reader-scroll-top-pad', inlineTopPad + 'px');
      } else {
        const baseTopPad = dockBottomRel > 0 ? (dockBottomRel + cifraGapPx) : Math.max(16, cifraGapPx);
        readerView.style.setProperty('--reader-scroll-top-pad', baseTopPad + 'px');
      }

      readerView.style.setProperty('--reader-progress-top', '0px');

      // [FIX auto-rolagem] Se o espaço do topo mudou, as posições guardadas na timeline ficaram velhas.
      // Agenda nova medição para depois da transição de padding (0.18s) do #reader-scroll-area.
      const newTopPad = readerView.style.getPropertyValue('--reader-scroll-top-pad');
      if (newTopPad !== _lastReaderTopPadValue) {
        _lastReaderTopPadValue = newTopPad;
        scheduleScrollTimelineRebuild(SCROLL_PADDING_TRANSITION_MS);
      }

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
      if (readerHidden || state.directEditMode || state.stageMode) {
        btn.classList.add('view-hidden');
        btn.classList.remove('is-above-pop');
        btn.style.bottom = '';
        return;
      }
      const maxScroll = Math.max(0, areaEl.scrollHeight - areaEl.clientHeight);
      if (maxScroll < 180) {
        btn.classList.add('view-hidden');
        btn.classList.remove('is-above-pop');
        btn.style.bottom = '';
        return;
      }
      const top = areaEl.scrollTop;
      const nearEnd = top >= maxScroll - 160 || (top / maxScroll) >= 0.78;
      const pausedFar = !state.isScrolling && !state.micScrollEnabled && top > 380;
      const showBtn = nearEnd || pausedFar;
      btn.classList.toggle('view-hidden', !showBtn);
      if (!showBtn) {
        btn.classList.remove('is-above-pop');
        btn.style.bottom = '';
        return;
      }

      const updateScrollTopPos = () => {
        const b = $('btn-reader-scroll-top');
        if (!b || b.classList.contains('view-hidden')) return;
        if (state.zenMode) {
          b.classList.remove('is-above-pop');
          b.style.bottom = '';
          return;
        }
        const popIds = ['scroll-pop', 'key-pop', 'capo-pop', 'adjust-pop', 'adjust-scope-pop', 'font-pop', 'restore-confirm-pop'];
        let activePop = null;
        for (const pid of popIds) {
          const pEl = $(pid);
          if (pEl && !pEl.classList.contains('view-hidden') && !pEl.classList.contains('is-closing')) {
            activePop = pEl;
            break;
          }
        }
        if (activePop) {
          b.classList.add('is-above-pop');
          const rect = activePop.getBoundingClientRect();
          let desiredBottom;
          if (activePop.style.top && rect.height > 0) {
            desiredBottom = Math.round(window.innerHeight - rect.top + 10);
          } else {
            const popBottom = parseFloat(activePop.style.bottom) || parseFloat(window.getComputedStyle(activePop).bottom) || 18;
            const popH = activePop.offsetHeight || Math.round(rect.height) || 110;
            desiredBottom = Math.round(popBottom + popH + 10);
          }
          const maxBottom = Math.max(84, window.innerHeight - 90);
          b.style.bottom = Math.min(maxBottom, Math.max(14, desiredBottom)) + 'px';
          return;
        }
        b.classList.remove('is-above-pop');

        const fd = $('floating-controls-dock');
        if (fd && fd.classList.contains('visible')) {
          let minTop = Infinity;
          fd.querySelectorAll('.floating-dock-main-row > *, .floating-dock-extras-row > *').forEach(el => {
            if (el.offsetParent === null || el.classList.contains('view-hidden')) return;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.top < minTop) minTop = r.top;
          });
          if (minTop < Infinity) {
            b.style.bottom = Math.max(14, Math.round(window.innerHeight - minTop + 10)) + 'px';
            return;
          }
        }

        const rc = $('reader-controls');
        if (rc && !rc.classList.contains('collapsed')) {
          let minTop = Infinity;
          rc.querySelectorAll('.ctrl-row').forEach(row => {
            if (row.offsetParent === null || row.classList.contains('view-hidden')) return;
            const r = row.getBoundingClientRect();
            if (r.height > 0 && r.top < minTop) minTop = r.top;
          });
          if (minTop < Infinity) {
            b.style.bottom = Math.max(14, Math.round(window.innerHeight - minTop + 10)) + 'px';
            return;
          }
        }

        b.style.bottom = '';
      };

      updateScrollTopPos();
      requestAnimationFrame(updateScrollTopPos);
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

    let headerRevealedScrollTop = 0;

    function setReaderHeaderRevealed(revealed) {
      const rv = $('reader-view');
      if (!rv) return;
      const canReveal = !state.stageMode
        && rv.classList.contains('hide-reader-header-on-scroll')
        && rv.classList.contains('is-scrolled-down')
        && !state.isScrolling
        && !state.micScrollEnabled;
      const next = !!revealed && canReveal;
      if (rv.classList.contains('is-header-revealed') === next) return;
      rv.classList.toggle('is-header-revealed', next);
      if (next) {
        const sa = $('reader-scroll-area');
        headerRevealedScrollTop = sa ? sa.scrollTop : 0;
      }
      if (typeof syncReaderTopLayout === 'function') syncReaderTopLayout();
    }

    function showCompactControlsBar() {
      if (!state.isScrolling && !state.micScrollEnabled) {
        expandControlsBar();
        return;
      }
      state.compactControlsActive = true;
      state.restoreCompactOnWake = false;
      state.restoreCardOnWake = null;
      state.restoreExpandedScrollOnWake = false;
      if ($('reader-controls')) $('reader-controls').classList.add('collapsed');
      if ($('floating-controls-dock')) $('floating-controls-dock').classList.add('visible');
      syncFloatingScrollControls();
      syncMiniExpandScrollButton();
      syncCountdownBadgePosition();
      syncReaderScrollTopButton();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
    }

    function setReaderZenMode(enabled) {
      const next = !!enabled && !state.directEditMode;
      const wasZen = !!state.zenMode;
      state.zenMode = next;
      if (next) {
        clearStageAutoHideTimer();
        setReaderHeaderRevealed(false);
        if (!state.stageMode && !state.restoreCardOnWake && !state.restoreCompactOnWake) {
          const compactVisible = !!($('floating-controls-dock') && $('floating-controls-dock').classList.contains('visible'))
            && !!($('reader-controls') && $('reader-controls').classList.contains('collapsed'));
          if (compactVisible) {
            state.restoreCompactOnWake = true;
          }
        }
      } else if (wasZen && !state.stageMode && !state.isScrolling && !state.micScrollEnabled) {
        setReaderHeaderRevealed(true);
      }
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
      const curKey = state.liveKey || song.key || detectKeyFromContent(song.content) || 'C';
      const activeCapo = Number(state.liveCapo || 0);
      const shapeKey = activeCapo > 0 && typeof transposeKeyName === 'function'
        ? transposeKeyName(curKey, -activeCapo)
        : '';
      const tuningId = (song.tuning || '').trim();
      const noteText = (song.notes || '').trim();
      const songBpm = (typeof getSongBpm === 'function') ? getSongBpm(song) : (Number(song.bpm) >= 30 && Number(song.bpm) <= 240 ? Math.round(Number(song.bpm)) : 0);
      const parts = [];

      // Tom sempre junto com a cifra, no estilo limpo do Cifra Club
      const shapeSuffix = shapeKey
        ? ` <span class="reader-meta-key-shape">(forma dos acordes no tom de <strong>${escapeHtml(shapeKey)}</strong>)</span>`
        : '';
      parts.push(`<div class="reader-meta-key-line" title="Tom atual da cifra"><span class="reader-meta-key-label">Tom:</span> <span class="reader-meta-key-val">${escapeHtml(curKey)}</span>${shapeSuffix}</div>`);

      if (activeCapo > 0) {
        parts.push(`<div class="reader-meta-capo-line" title="Capotraste ativo na cifra"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4v16"/><path d="M12 4v16"/><path d="M18 4v16"/><rect x="3.5" y="10" width="17" height="4" rx="2" fill="currentColor" stroke="none"/></svg><span>Capotraste na ${activeCapo}ª casa</span></div>`);
      }

      const chips = [];
      if (songBpm) {
        const bpmMeta = (typeof getSongBpmMeta === 'function') ? getSongBpmMeta(song) : { bpm: songBpm, source: 'cifra', isReal: true };
        const bpmPrefix = bpmMeta.isReal ? '' : '~';
        const bpmTitle = bpmMeta.isReal
          ? `BPM da música (${bpmMeta.source})`
          : 'BPM estimado por estilo (ajuste no metrônomo para definir o real)';
        chips.push(`<span class="reader-meta-chip reader-meta-chip-bpm${bpmMeta.isReal ? '' : ' is-estimated'}" title="${escapeHtml(bpmTitle)}"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14L15 4H9L5 20Z"/><path d="M12 16 17 7"/></svg><span>${bpmPrefix}${bpmMeta.bpm} BPM</span></span>`);
      }
      if (tuningId) {
        const meta = (typeof getSongTuningMeta === 'function') ? getSongTuningMeta(tuningId) : { shortLabel: tuningId, presetId: tuningId };
        chips.push(`<button type="button" class="reader-meta-chip reader-meta-chip-tuning" data-meta-tuner="${escapeHtml(meta.presetId || 'guitar_std')}" title="Abrir afinador em ${escapeHtml(meta.shortLabel)}"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v7a3 3 0 0 0 6 0V3"/><path d="M12 13v8"/><path d="M9 21h6"/></svg><span>Afinação: ${escapeHtml(meta.shortLabel)}</span></button>`);
      }
      if (noteText) {
        chips.push(`<button type="button" class="reader-meta-chip reader-meta-chip-note" data-meta-edit-note="1" title="Editar anotação rápida"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>${escapeHtml(noteText)}</span></button>`);
      }
      const refUrl = (song.refUrl || '').trim();
      if (refUrl && /^https?:\/\//i.test(refUrl)) {
        const refLbl = (typeof getRefUrlLabel === 'function') ? getRefUrlLabel(refUrl) : 'Referência';
        chips.push(`<a class="reader-meta-chip reader-meta-chip-ref" href="${escapeHtml(refUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir referência musical (${escapeHtml(refLbl)})"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg><span>${escapeHtml(refLbl)}</span></a>`);
      }
      if (chips.length) {
        parts.push(`<div class="reader-meta-chips-row">${chips.join('')}</div>`);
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

    function resumePlaylistFromSnapshot(plId, ses) {
      const targetPlId = plId || (ses && ses.playlistId);
      const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(targetPlId) : state.playlists.find(p => p.id === targetPlId);
      if (!pl) return false;
      const validIds = getPlayablePlaylistSongIds(pl);
      if (!validIds.length) return false;
      const idx = (ses && ses.songId && validIds.includes(ses.songId))
        ? validIds.indexOf(ses.songId)
        : Math.max(0, Math.min(validIds.length - 1, Number(ses && ses.playlistIdx) || 0));
      const targetSongId = validIds[idx] || validIds[0];
      const useShuf = !!(ses && ses.shuffleEnabled);
      state.sequenceEnabled = !useShuf;
      state.shuffleEnabled = useShuf;
      openPlaylistAsPlayer(targetSongId, pl.id, idx);
      if (useShuf && ses && Array.isArray(ses.shuffleOrder) && ses.shuffleOrder.length === validIds.length) {
        state.shuffleOrder = [...ses.shuffleOrder];
        const pos = state.shuffleOrder.indexOf(idx);
        state.shufflePos = pos >= 0 ? pos : Math.max(0, Math.min(validIds.length - 1, Number(ses.shufflePos) || 0));
      }
      if (ses && ses.liveKey) state.liveKey = ses.liveKey;
      if (ses && Number.isFinite(Number(ses.liveCapo))) state.liveCapo = Number(ses.liveCapo);
      if (ses && Number.isFinite(Number(ses.scrollSpeed))) {
        setScrollSpeed(Number(ses.scrollSpeed), true);
      }
      renderReader();
      if (ses && Number.isFinite(Number(ses.scrollTop)) && Number(ses.scrollTop) > 0) {
        requestAnimationFrame(() => {
          const areaEl = $('reader-scroll-area');
          if (areaEl) areaEl.scrollTop = Number(ses.scrollTop);
        });
      }
      return true;
    }

    function resumeActivePlaylistSession(plId) {
      const ses = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
      if (!ses || (plId && ses.playlistId !== plId)) {
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        return;
      }
      if (!resumePlaylistFromSnapshot(ses.playlistId, ses)) {
        if (typeof clearActivePlaylistSession === 'function') clearActivePlaylistSession();
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
      }
    }

    function openSongAsPlayer(songId, playlistId, playlistIdx) {
      state.sequenceEnabled = false;
      state.shuffleEnabled = false;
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
      stopAutoScroll();
      const isQueuePlayback = (typeof QUEUE_PLAYLIST_ID !== 'undefined' && playlistId === QUEUE_PLAYLIST_ID);
      const isSetlistPlayback = !!(playlistId && !isQueuePlayback && (state.sequenceEnabled || state.shuffleEnabled));
      if (isQueuePlayback) {
        const curQ = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
        if (curQ && typeof recordRecentQueuePlayback === 'function') {
          recordRecentQueuePlayback(curQ, state.shuffleEnabled ? 'shuf' : 'seq');
        }
        if (typeof recordStyleUsage === 'function') recordStyleUsage(song.style || 'Outros');
      } else if (isSetlistPlayback) {
        if (typeof recordRecentPlaylistPlayback === 'function') {
          recordRecentPlaylistPlayback(playlistId, state.shuffleEnabled ? 'shuf' : 'seq');
        }
        recordRecentPlaylist(playlistId);
        if (typeof recordStyleUsage === 'function') recordStyleUsage(song.style || 'Outros');
      } else {
        recordRecentSong(song.id);
        if (playlistId) recordRecentPlaylist(playlistId);
      }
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
      state.restoreExpandedScrollOnWake = false;
      state.restoreCardOnWake = null;
      state.restoreCompactOnWake = false;
      state.compactControlsActive = keepMinimized;
      if ($('reader-view')) $('reader-view').classList.remove('is-header-revealed');
      setReaderZenMode(false);
      if (Number.isFinite(Number(song.scrollSpeed))) {
        setScrollSpeed(Number(song.scrollSpeed), true, !song.scrollSpeedPct);
      }
      // Reseta relógio da rolagem ao trocar de música e aplica modo padrão (Seguir BPM quando o BPM for real)
      state.scrollPausedElapsed = 0;
      state.scrollClockStart = 0;
      state.scrollManualPauseUntil = 0;
      state.scrollManualPointerDown = false;
      state.scrollManualPendingSync = false;
      state.scrollSmoothedPos = null;
      state.scrollCurrentUnitIdx = 0;
      state.scrollTimeline = null;
      state.scrollModeManuallyChosen = false;
      const initBpmMeta = (typeof getSongBpmMeta === 'function') ? getSongBpmMeta(song) : { isReal: false };
      const savedTempoMult = Number(song.scrollTempoMult);
      state.scrollTempoMult = Number.isFinite(savedTempoMult)
        ? clampScrollTempoMult(savedTempoMult)
        : 1.0;
      if (song.scrollMode === 'manual') {
        state.scrollFollowBpm = false;
      } else if (song.scrollMode === 'bpm') {
        state.scrollFollowBpm = true;
      } else {
        state.scrollFollowBpm = !!initBpmMeta.isReal;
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
      state.sessionHideChords = null;
      state.sessionHideSections = null;
      state.sessionHideHeader = null;
      state.sessionHideHeaderOnScroll = null;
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
      setTimeout(() => {
        if (!$('reader-view').classList.contains('view-hidden')) {
          syncReaderTopLayout();
          // [FIX auto-rolagem] Re-mede a timeline depois que o layout do topo assentou
          scheduleScrollTimelineRebuild();
        }
      }, 240);
      const bandEl = $('reader-focus-band');
      if (bandEl) bandEl.classList.add('active');

      if (typeof syncMetronomeWithCurrentSong === 'function') syncMetronomeWithCurrentSong(song);
      ensureSongHasBpm(song);
      if (typeof syncScrollControlDisplay === 'function') syncScrollControlDisplay();
      if (typeof rebuildScrollTimelinePreservingProgress === 'function') rebuildScrollTimelinePreservingProgress({ resetToStart: !skipInitialScrollReset });
      syncStageWakeLock();
      syncScrollPopPlaylistNav();
      if (state.stageMode) {
        const sp = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : { scrollMode: 'padrao', startDelaySec: 3, startDelayAllTracks: true });
        const sMode = sp.scrollMode || 'padrao';
        if (sMode === 'inteligente') {
          if (typeof toggleMicAutoScroll === 'function' && !state.micScrollEnabled) {
            toggleMicAutoScroll(true);
          }
        } else if (sMode === 'padrao' && wantScroll && sp.autoStartScroll !== false) {
          const isAutoOrTrackChange = !!(opts && opts.fromTrackChange);
          const applyDelay = sp.startDelaySec > 0 && (!isAutoOrTrackChange || sp.startDelayAllTracks !== false);
          const dSec = applyDelay ? sp.startDelaySec : 0;
          startAutoScroll(dSec <= 0, false, false, dSec);
        }
        if (typeof syncStageHudBar === 'function') syncStageHudBar();
      } else {
        if (wantScroll) {
          startAutoScroll(skipCountdown, cardOpen, keepMinimized, customDelaySec);
        } else if (cardOpen) {
          showScrollCardLayout();
        } else if (keepMinimized) {
          collapseControlsBar(false);
          showCompactControlsBar();
        }
      }
    }

    function closeReader(skipHistory) {
      // Só salva em "Continuar tocando" se a cifra realmente rolou (Padrão ou Automático/Inteligente)
      const activeSong = state.songs.find(s => s.id === state.currentSongId);
      const readerVisibleNow = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      const scrollArea = $('reader-scroll-area');
      const curScrollTop = scrollArea ? Math.round(scrollArea.scrollTop) : 0;
      if (activeSong && readerVisibleNow && state.currentPlaylistId && (state.sequenceEnabled || state.shuffleEnabled)) {
        const sesSnap = {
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
        };
        if (typeof saveActivePlaylistSession === 'function') {
          saveActivePlaylistSession(sesSnap);
        }
        if (typeof saveRecentEntryResumeState === 'function') {
          const isQ = (typeof QUEUE_PLAYLIST_ID !== 'undefined' && state.currentPlaylistId === QUEUE_PLAYLIST_ID);
          if (isQ) {
            const curQ = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
            if (curQ && curQ.queueId) {
              saveRecentEntryResumeState('queue', curQ.queueId, sesSnap);
            }
          } else {
            saveRecentEntryResumeState('playlist', state.currentPlaylistId, sesSnap);
          }
        }
      }
      state.readerDidScroll = false;
      state.restoreExpandedScrollOnWake = false;
      state.restoreCardOnWake = null;
      state.restoreCompactOnWake = false;
      state.compactControlsActive = false;
      if ($('reader-view')) $('reader-view').classList.remove('is-header-revealed');
      setReaderZenMode(false);
      if (typeof closeMetronomeView === 'function') {
        closeMetronomeView(true, true);
      } else if (typeof stopMetronome === 'function') {
        stopMetronome();
      }
      stopStageNextCountdown();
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

      const inDirectEditMode = !!state.directEditMode;
      const effectiveSimp = !inDirectEditMode && (
        typeof getEffectiveSimplifyForSong === 'function'
          ? getEffectiveSimplifyForSong(song)
          : (song.activeVersionType === 'simplified' ? true : (song.useSimplified === true || (song.useSimplified !== false && !!state.simplifyAll)))
      );
      const isDownloadedSimp = song.activeVersionType === 'simplified';
      const rawSavedMain = (isDownloadedSimp && !effectiveSimp && !inDirectEditMode && song.altVersions && song.altVersions.main && song.altVersions.main.content)
        ? song.altVersions.main
        : null;
      const savedMain = (rawSavedMain && rawSavedMain.content.trim() !== String(song.content || '').trim())
        ? rawSavedMain
        : null;
      const useSimplified = !inDirectEditMode && !isDownloadedSimp && effectiveSimp;
      const rawSavedSimp = (useSimplified && song.altVersions && song.altVersions.simplified && song.altVersions.simplified.content)
        ? song.altVersions.simplified
        : null;
      const savedSimp = (rawSavedSimp && rawSavedSimp.content.trim() !== String(song.content || '').trim())
        ? rawSavedSimp
        : null;

      let effectiveSourceContent = (state.directDraftContent !== null && (state.directEditMode || state.directDirty))
        ? state.directDraftContent
        : song.content;
      const baseKey = song.key || detectKeyFromContent(song.content);
      const userKeyShift = ((parseKeyRoot(state.liveKey).idx - parseKeyRoot(baseKey).idx) % 12 + 12) % 12;
      const capoShift = -state.liveCapo;
      let totalShift = userKeyShift + capoShift;
      let shapeKey = transposeKeyName(state.liveKey, capoShift);

      if (savedMain) {
        effectiveSourceContent = savedMain.content;
        const mainKey = savedMain.key || detectKeyFromContent(savedMain.content) || baseKey;
        shapeKey = transposeKeyName(mainKey, totalShift);
      } else if (savedSimp) {
        effectiveSourceContent = savedSimp.content;
        const simpKey = savedSimp.key || detectKeyFromContent(savedSimp.content) || baseKey;
        shapeKey = transposeKeyName(simpKey, totalShift);
      }

      let displayContent = transposeContent(effectiveSourceContent, totalShift, shapeKey);
      if (useSimplified && !savedSimp && typeof simplifyCifraContent === 'function') {
        displayContent = simplifyCifraContent(displayContent);
      }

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
            html: `<div class="chord-line"><span class="section-line">${escapeHtml(mTag[1])}</span>${segRes.html}</div>`,
            nextOcc: segRes.nextOcc
          };
        }
        const segRes = renderClickableChordSegment(cleanLine, lineIdx, startOcc);
        return {
          html: `<div class="chord-line">${segRes.html}</div>`,
          nextOcc: segRes.nextOcc
        };
      }

      const readerViewEl = $('reader-view');
      if (readerViewEl) {
        readerViewEl.classList.toggle('is-direct-edit-mode', !!state.directEditMode);
        readerViewEl.classList.toggle('is-stage-reader', !!state.stageMode);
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
        const hideChords = (typeof getEffectiveHideChordsForSong === 'function') ? getEffectiveHideChordsForSong(song) : !!song.hideChords;
        const hideSections = (typeof getEffectiveHideSectionsForSong === 'function') ? getEffectiveHideSectionsForSong(song) : !!song.hideSections;
        if (hideIntro && typeof getIntroSoloLineIndices === 'function') {
          getIntroSoloLineIndices(displayContent).forEach(i => hiddenLineSet.add(i));
        }
        if (hideTabs && typeof getTabLineIndices === 'function') {
          getTabLineIndices(displayContent).forEach(i => hiddenLineSet.add(i));
        }
        if (hideChords || hideSections) {
          rawLines.forEach((rawLn, i) => {
            if (hiddenLineSet.has(i)) return;
            const cl = normalizeLineChars(rawLn);
            if (hideSections && /^\s*\[[^\]]+\]\s*$/.test(cl)) {
              hiddenLineSet.add(i);
            } else if (hideChords && isChordLine(cl)) {
              hiddenLineSet.add(i);
            }
          });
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
          pushBlock(idxLine, 'section', `<div class="section-line">${escapeHtml(cleanLine)}</div>`);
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
              pushBlock(idxLine + 1, 'lyric', `<div>${p.lyric === '' ? '&nbsp;' : escapeHtml(p.lyric)}</div>`, p.start, p.end);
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
            pushBlock(idxLine, kind, `<div>${wl.lyric === '' ? '&nbsp;' : escapeHtml(wl.lyric)}</div>`, wl.start, wl.end);
          });
        } else {
          if (inDirectEdit && kind === 'lyric' && !prevIsChord) {
            pushBlock(idxLine, 'chord-slot', `<div class="chord-line">&nbsp;</div>`, undefined, undefined, `data-for-lyric-line="${idxLine}"`);
          }
          pushBlock(idxLine, kind, `<div>${cleanLine === '' ? '&nbsp;' : escapeHtml(cleanLine)}</div>`);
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

      if (readerViewEl) {
        const hideHeader = (typeof getEffectiveHideHeaderForSong === 'function') ? getEffectiveHideHeaderForSong(song) : false;
        const hideHeaderScroll = (typeof getEffectiveHideHeaderOnScrollForSong === 'function') ? getEffectiveHideHeaderOnScrollForSong(song) : false;
        readerViewEl.classList.toggle('hide-reader-header', !!hideHeader);
        readerViewEl.classList.toggle('hide-reader-header-on-scroll', !hideHeader && !!hideHeaderScroll);
        if (!hideHeaderScroll) readerViewEl.classList.remove('is-scrolled-down', 'is-header-revealed');
        requestAnimationFrame(() => syncReaderTopLayout());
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
        const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
        if (pl) {
          const validSongs = getPlayablePlaylistSongs(pl);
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
      if (typeof syncStageHudBar === 'function') syncStageHudBar();
      syncScrollPopPlaylistNav();
      syncReaderTopLayout();
      if (typeof rebuildScrollTimelinePreservingProgress === 'function') rebuildScrollTimelinePreservingProgress();
      requestAnimationFrame(() => {
        syncReaderTopLayout();
        if (typeof rebuildScrollTimelinePreservingProgress === 'function') rebuildScrollTimelinePreservingProgress();
      });
    }

    function buildShuffleQueue(playlistId, startIndex) {
      const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(playlistId) : state.playlists.find(p => p.id === playlistId);
      if (!pl) return;
      const validIds = getPlayablePlaylistSongIds(pl);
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
      const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) return;
      const validIds = getPlayablePlaylistSongIds(pl);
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
        skipCd = true;
        customDelay = 0;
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
        customDelaySec: customDelay,
        fromTrackChange: true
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
          const dur = Math.max(7.5, Math.min(24, loopDist / 24)).toFixed(1) + 's';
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
      applyMarqueeIfNeeded($('floating-top-song-title'), formatArtistAndSong(song));
      if (typeof syncReaderAddPlBtn === 'function') syncReaderAddPlBtn();
      if (typeof syncReaderFavBtn === 'function') syncReaderFavBtn();
    }

    function collapseTopBar() {
      topBarCollapsed = true;
      syncFloatingTopTitle();
    }
    function expandTopBar() {
      topBarCollapsed = false;
      syncFloatingTopTitle();
    }
    function getDockAnchorBottomPx() {
      const dockEl = document.querySelector('.reader-dock');
      const rc = $('reader-controls');
      const rcBottom = rc ? (parseFloat(window.getComputedStyle(rc).bottom) || 10) : 10;
      const dockH = (dockEl && dockEl.offsetHeight > 0) ? dockEl.offsetHeight : 56;
      return Math.max(76, Math.round(rcBottom + dockH + 10));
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
      syncReaderScrollTopButton();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
    }
    function expandControlsBar() {
      state.compactControlsActive = false;
      state.restoreCompactOnWake = false;
      state.restoreCardOnWake = null;
      state.restoreExpandedScrollOnWake = false;
      $('reader-controls').classList.remove('collapsed');
      $('floating-controls-dock').classList.remove('visible');
      syncReaderScrollTopButton();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
    }

    // Layout único do "reprodutor": card grande de rolagem ancorado acima da dock sempre visível.
    // Permite tocar nos botões da dock e clicar fora para ocultar os menus quando tocando.
    function showScrollCardLayout() {
      if (state.zenMode) setReaderZenMode(false);
      collapseTopBar();
      const pop = $('scroll-pop');
      const wasPopOpen = !!(pop && !pop.classList.contains('view-hidden') && !pop.classList.contains('is-closing'));
      $('reader-controls').classList.remove('collapsed');
      $('floating-controls-dock').classList.remove('visible');
      const bd = $('ctrl-pop-backdrop');
      if (bd) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(bd);
        bd.classList.remove('view-hidden');
        bd.classList.toggle('is-scroll-playing', !!(state.isScrolling || state.micScrollEnabled));
      }
      if (pop) {
        if (typeof cancelHideAnim === 'function') cancelHideAnim(pop);
        pop.classList.remove('view-hidden');
        pop.style.bottom = getDockAnchorBottomPx() + 'px';
        if (!wasPopOpen && typeof pushNav === 'function') pushNav('ctrl-pop');
      }
      const scrollBtn = $('btn-open-scroll-pop');
      if (scrollBtn) scrollBtn.classList.add('active');
      state.scrollPausedInDock = false;
      state.restoreExpandedScrollOnWake = false;
      state.restoreCardOnWake = null;
      state.restoreCompactOnWake = false;
      syncStageModeUI();
      if (typeof setScrollModeUI === 'function') setScrollModeUI(!!state.micScrollEnabled);
      syncScrollPopPlaylistNav();
      syncScrollSpeedSuggestionUI();
      if (typeof updateFloatingActionRowVisibility === 'function') updateFloatingActionRowVisibility();
      syncCountdownBadgePosition();
      requestAnimationFrame(() => {
        syncCountdownBadgePosition();
        syncScrollSpeedSuggestionUI();
      });
      setPlayButtonIcon(!!(state.isScrolling || state.micScrollEnabled));
      syncFloatingScrollControls();
      syncMiniExpandScrollButton();
      syncReaderScrollTopButton();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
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
      const showStageTutorial = !!on;
      const heroToggleCard = $('stage-hero-toggle-card');
      const heroTutorialCard = $('stage-hero-tutorial-card');
      if (heroToggleCard) heroToggleCard.classList.toggle('view-hidden', showStageTutorial);
      if (heroTutorialCard) heroTutorialCard.classList.toggle('view-hidden', !showStageTutorial);
      const optList = $('stage-opt-list');
      if (optList) optList.classList.toggle('is-disabled', !on);

      const sp = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : {
        scrollMode: 'padrao', keepAwake: true, hideRecent: false, autoStartScroll: true,
        startDelaySec: 3, startDelayAllTracks: true, nextSongDelaySec: 5, showNextPrepAlert: true
      });
      const autoStartBtn = $('btn-stage-auto-start-scroll');
      if (autoStartBtn) {
        const autoOn = sp.autoStartScroll !== false;
        autoStartBtn.classList.toggle('is-on', autoOn);
        autoStartBtn.setAttribute('aria-checked', autoOn ? 'true' : 'false');
      }
      const sMode = (sp.scrollMode === 'inteligente' || sp.scrollMode === 'pedal') ? sp.scrollMode : 'padrao';
      document.querySelectorAll('[data-stage-scroll-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stageScrollMode === sMode);
      });
      const modeSub = $('stage-scroll-mode-sub');
      if (modeSub) {
        if (sMode === 'inteligente') modeSub.textContent = 'Acompanha os acordes tocados no violão pelo microfone em tempo real.';
        else if (sMode === 'pedal') modeSub.textContent = 'Sem rolagem automática — avance e volte usando pedal Bluetooth ou setas.';
        else modeSub.textContent = 'Rolagem automática contínua pela velocidade (1 a 10) salva em cada cifra.';
      }
      const padraoOpts = $('stage-padrao-opts');
      const intOpts = $('stage-inteligente-opts');
      const pedalOpts = $('stage-pedal-opts');
      if (padraoOpts) padraoOpts.classList.toggle('view-hidden', sMode !== 'padrao');
      if (intOpts) intOpts.classList.toggle('view-hidden', sMode !== 'inteligente');
      if (pedalOpts) pedalOpts.classList.toggle('view-hidden', sMode !== 'pedal');
      const skipIntroBtn = $('btn-stage-mic-skip-intro');
      if (skipIntroBtn) {
        const sk = !!state.micSkipIntroSolos;
        skipIntroBtn.classList.toggle('is-on', sk);
        skipIntroBtn.setAttribute('aria-checked', sk ? 'true' : 'false');
      }
      const strictSeqBtn = $('btn-stage-mic-strict-seq');
      if (strictSeqBtn) {
        const st = state.micStrictSeq !== false;
        strictSeqBtn.classList.toggle('is-on', st);
        strictSeqBtn.setAttribute('aria-checked', st ? 'true' : 'false');
      }
      const startDelayVal = $('stage-start-delay-val');
      if (startDelayVal) startDelayVal.textContent = `${sp.startDelaySec}s`;
      const startDelayAllBtn = $('btn-stage-start-delay-all');
      if (startDelayAllBtn) {
        const allOn = sp.startDelayAllTracks !== false;
        startDelayAllBtn.classList.toggle('is-on', allOn);
        startDelayAllBtn.setAttribute('aria-checked', allOn ? 'true' : 'false');
      }
      const nextDelayVal = $('stage-next-delay-val');
      if (nextDelayVal) nextDelayVal.textContent = `${sp.nextSongDelaySec}s`;
      const prepAlertBtn = $('btn-stage-prep-alert');
      if (prepAlertBtn) {
        const prepOn = sp.showNextPrepAlert !== false;
        prepAlertBtn.classList.toggle('is-on', prepOn);
        prepAlertBtn.setAttribute('aria-checked', prepOn ? 'true' : 'false');
      }
      const awakeBtn = $('btn-stage-keep-awake');
      if (awakeBtn) {
        awakeBtn.classList.toggle('is-on', !!state.stageKeepAwake);
        awakeBtn.setAttribute('aria-checked', state.stageKeepAwake ? 'true' : 'false');
      }
      const showRecentBtn = $('btn-stage-show-recent');
      if (showRecentBtn) {
        const showRec = !state.stageHideRecent;
        showRecentBtn.classList.toggle('is-on', showRec);
        showRecentBtn.setAttribute('aria-checked', showRec ? 'true' : 'false');
      }
      const speedValEl = $('stage-speed-val');
      if (speedValEl) {
        speedValEl.textContent = (typeof formatScrollSpeedLabel === 'function')
          ? formatScrollSpeedLabel(state.scrollSpeed || 3)
          : String(Number(state.scrollSpeed || 3).toFixed(1));
      }

      const rv = $('reader-view');
      if (rv) {
        rv.classList.toggle('is-stage-reader', on);
        // Remove classes antigas para manter estado limpo dentro e fora do Modo Palco
        rv.classList.remove(
          'is-stage-locked', 'is-stage-clean', 'stage-highlight-notes',
          'stage-hide-playpause', 'stage-hide-speed', 'stage-hide-metronome',
          'stage-hide-plnav', 'stage-hide-lock', 'stage-hide-filter',
          'is-stage-controls-locked', 'stage-filter-lyrics', 'stage-filter-chords'
        );
      }
      if (typeof syncStageHudBar === 'function') syncStageHudBar();
      if (typeof syncFloatingScrollControls === 'function') syncFloatingScrollControls();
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
      const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) return null;
      const validSongs = getPlayablePlaylistSongs(pl);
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
    }

    // === MODO PALCO: SINCRONIZAÇÃO DOS CONTROLES EM FORMATO _| ===
    function syncStageHudBar() {
      const sp = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : { scrollMode: 'padrao' });
      const sMode = sp.scrollMode || 'padrao';
      const playBtn = $('btn-stage-hud-playpause');
      const prevBtn = $('btn-stage-hud-prev');
      const nextBtn = $('btn-stage-hud-next');
      const speedRow = $('stage-hud-speed-row');
      const speedGroup = $('stage-hud-speed-group');
      const speedHudVal = $('stage-hud-speed-val');
      const speedValEl = $('stage-speed-val');
      const speedLabel = (typeof getActiveScrollControlLabel === 'function')
        ? getActiveScrollControlLabel()
        : ((typeof formatScrollSpeedLabel === 'function')
          ? formatScrollSpeedLabel(state.scrollSpeed || 30)
          : String(Number(state.scrollSpeed || 30).toFixed(1)));
      if (speedValEl) speedValEl.textContent = speedLabel;
      if (speedHudVal) speedHudVal.textContent = speedLabel;
      if (speedRow) speedRow.classList.toggle('view-hidden', sMode !== 'padrao');
      if (speedGroup) speedGroup.classList.toggle('view-hidden', sMode !== 'padrao');

      const curSong = state.songs.find(s => s.id === state.currentSongId);
      const baseKey = curSong ? (curSong.key || detectKeyFromContent(curSong.content)) : 'C';
      const baseCapo = curSong ? Number(curSong.capo || 0) : 0;

      const sideKeyVal = $('stage-side-key-val');
      if (sideKeyVal) sideKeyVal.textContent = state.liveKey || 'C';
      const keyResetBtn = $('btn-stage-key-reset');
      if (keyResetBtn) {
        const keyChanged = !!(curSong && (state.liveKey || baseKey) !== baseKey);
        keyResetBtn.classList.toggle('view-hidden', !keyChanged);
      }

      const sideCapoVal = $('stage-side-capo-val');
      const capoNum = Number(state.liveCapo || 0);
      if (sideCapoVal) sideCapoVal.textContent = String(capoNum);
      const capoResetBtn = $('btn-stage-capo-reset');
      if (capoResetBtn) {
        const capoChanged = !!(curSong && capoNum !== baseCapo);
        capoResetBtn.classList.toggle('view-hidden', !capoChanged);
      }
      if (playBtn) {
        const active = !!(state.isScrolling || state.micScrollEnabled);
        if (active) {
          playBtn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
          playBtn.setAttribute('aria-label', 'Pausar rolagem');
          playBtn.title = 'Pausar rolagem';
        } else {
          playBtn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" style="margin-left:2px;"><path d="M8 5v14l11-7z"/></svg>';
          playBtn.setAttribute('aria-label', 'Iniciar rolagem');
          playBtn.title = 'Iniciar rolagem';
        }
      }
      if (prevBtn && nextBtn) {
        let canPrev = false;
        let canNext = false;
        if (state.currentPlaylistId) {
          const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
          if (pl) {
            const validSongs = getPlayablePlaylistSongs(pl);
            canPrev = state.currentPlaylistIndex > 0 || (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0);
            canNext = state.shuffleEnabled ? validSongs.length > 1 : state.currentPlaylistIndex < validSongs.length - 1;
          }
        }
        prevBtn.disabled = !canPrev;
        nextBtn.disabled = !canNext;
      }
    }

    function syncPlaylistSettingsModalUI() {
      const plp = state.playlistPrefs || loadPlaylistPrefs();
      const cardLayout = (plp.cardLayout === 'list' || plp.cardLayout === 'compact') ? plp.cardLayout : 'grid';
      const showCover = plp.showCover !== false;
      const rotateCover = plp.rotateCover !== false;
      const showQueueBtn = plp.showQueueBtn !== false;
      const showDuration = plp.showDuration !== false;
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

      document.querySelectorAll('#pl-cfg-layout-group [data-pl-layout]').forEach(btn => {
        const isAct = btn.dataset.plLayout === cardLayout;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
      const layoutSub = $('pl-cfg-layout-sub');
      if (layoutSub) {
        if (cardLayout === 'list') layoutSub.textContent = '1 por linha com capa à esquerda, + Fila e Play retangular';
        else if (cardLayout === 'compact') layoutSub.textContent = '1 por linha sem capa para ver mais setlists de uma vez';
        else layoutSub.textContent = '2 cards por linha com capa quadrada e Play circular';
      }
      setSw('btn-pl-cfg-show-cover', showCover);
      setSw('btn-pl-cfg-rotate-cover', rotateCover);
      setSw('btn-pl-cfg-show-queue', showQueueBtn);
      setSw('btn-pl-cfg-show-duration', showDuration);

      const isCompact = cardLayout === 'compact';
      const isGrid = cardLayout === 'grid';
      if ($('pl-cfg-show-cover-row')) $('pl-cfg-show-cover-row').classList.toggle('is-disabled', isCompact);
      if ($('pl-cfg-rotate-cover-row')) $('pl-cfg-rotate-cover-row').classList.toggle('is-disabled', isCompact || !showCover);
      if ($('pl-cfg-show-queue-row')) $('pl-cfg-show-queue-row').classList.toggle('is-disabled', isGrid);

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

    function syncReaderAddPlBtn() {
      const btn = $('btn-reader-add-pl');
      if (!btn) return;
      const sid = state.currentSongId;
      const inAnyPl = !!(sid && Array.isArray(state.playlists) && state.playlists.some(pl => Array.isArray(pl.songIds) && pl.songIds.includes(sid)));
      const showPlus = !!(sid && !inAnyPl && !state.stageMode);
      btn.classList.toggle('view-hidden', !showPlus);
    }

    function syncReaderFavBtn() {
      const btn = $('btn-reader-fav');
      if (!btn) return;
      const sid = state.currentSongId;
      const isFav = !!(sid && typeof isFavoriteSong === 'function' && isFavoriteSong(sid));
      btn.classList.toggle('is-fav', isFav);
      btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      btn.title = isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
      btn.setAttribute('aria-label', isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
    }

    function syncRecentSettingsModalUI() {
      const hp = state.homePrefs || loadHomePrefs();
      const showRecent = hp.showRecent !== false;
      const layout = (hp.recentLayout === 'grid' || hp.recentLayout === 'compact') ? hp.recentLayout : 'list';
      const defCnt = Number(hp.recentDefaultCount) === 2 ? 2 : (Number(hp.recentDefaultCount) === 6 ? 6 : 4);
      const maxLim = Math.max(defCnt, Math.min(20, Math.round(Number(hp.recentExpandedLimit) || 10)));
      const validFilters = ['all', 'songs', 'playlists', 'queues'];
      const recFilter = validFilters.includes(hp.recentFilter)
        ? hp.recentFilter
        : (hp.recentShowCollections === false ? 'songs' : 'all');
      const showMeta = hp.recentShowMeta !== false;

      const setSw = (id, on) => {
        const el = $(id);
        if (!el) return;
        el.classList.toggle('is-on', !!on);
        el.setAttribute('aria-checked', on ? 'true' : 'false');
      };
      setSw('btn-recent-cfg-show', showRecent);
      setSw('btn-recent-cfg-meta', showMeta);

      if ($('recent-cfg-layout-section')) $('recent-cfg-layout-section').classList.toggle('is-disabled', !showRecent);
      if ($('recent-cfg-content-section')) $('recent-cfg-content-section').classList.toggle('is-disabled', !showRecent);

      document.querySelectorAll('#recent-cfg-layout-group [data-recent-layout]').forEach(btn => {
        const isAct = btn.dataset.recentLayout === layout;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        btn.disabled = !showRecent;
      });
      const subEl = $('recent-cfg-layout-sub');
      if (subEl) {
        if (layout === 'grid') subEl.textContent = 'Cards em 2 colunas com capa no estilo dos setlists';
        else if (layout === 'compact') subEl.textContent = 'Cards pequenos em 2 colunas para ver mais itens';
        else subEl.textContent = 'Lista limpa em 1 coluna com capa e altura compacta';
      }
      document.querySelectorAll('#recent-cfg-count-group [data-recent-count]').forEach(btn => {
        const isAct = Number(btn.dataset.recentCount) === defCnt;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        btn.disabled = !showRecent;
      });
      if ($('recent-cfg-limit-val')) $('recent-cfg-limit-val').textContent = String(maxLim);
      if ($('btn-recent-cfg-limit-down')) $('btn-recent-cfg-limit-down').disabled = !showRecent || maxLim <= defCnt;
      if ($('btn-recent-cfg-limit-up')) $('btn-recent-cfg-limit-up').disabled = !showRecent || maxLim >= 20;

      document.querySelectorAll('#recent-cfg-filter-group [data-recent-filter]').forEach(btn => {
        const isAct = btn.dataset.recentFilter === recFilter;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        btn.disabled = !showRecent;
      });
      const filterSub = $('recent-cfg-filter-sub');
      if (filterSub) {
        if (recFilter === 'songs') filterSub.textContent = 'Exibe apenas cifras tocadas recentemente';
        else if (recFilter === 'playlists') filterSub.textContent = 'Exibe apenas setlists tocados recentemente';
        else if (recFilter === 'queues') filterSub.textContent = 'Exibe apenas filas tocadas recentemente';
        else filterSub.textContent = 'Mostra músicas, setlists e filas juntos';
      }
    }

    function openRecentSettingsModal() {
      syncRecentSettingsModalUI();
      const modal = $('recent-settings-modal');
      if (!modal) return;
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('recent-settings-modal');
    }

    function closeRecentSettingsModal(skipHistory) {
      const modal = $('recent-settings-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 160);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('recent-settings-modal');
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

      const spStage = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : { nextSongDelaySec: 5, showNextPrepAlert: true });
      const delaySec = allowedByStage
        ? Math.max(0, Math.min(30, parseInt(spStage.nextSongDelaySec, 10) || 0))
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
        const allowPrepAlert = !state.stageMode || (spStage.showNextPrepAlert !== false);
        const warns = (allowPrepAlert && peek && peek.song) ? getStagePrepAlerts(peek.song).filter(a => a.warn) : [];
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

    function normalizeScrollSpeedPct(val, isPct) {
      const num = parseFloat(String(val).replace(',', '.'));
      if (!Number.isFinite(num)) return 30;
      const converted = (!isPct && num > 0 && num <= 10) ? Math.round(num * 10) : Math.round(num);
      return Math.max(2, Math.min(100, converted));
    }

    function formatScrollSpeedLabel(val) {
      const pct = Math.max(2, Math.min(100, Math.round(Number(val) || 30)));
      return pct + '%';
    }

    function getScrollPxPerFrame(speedVal) {
      const pct = Math.max(2, Math.min(100, Number(speedVal) || 30));
      const t = (pct - 2) / 98;
      const interp = 0.05 + 2.15 * Math.pow(t, 1.65);
      const curFont = (typeof getActiveReaderFontSize === 'function') ? getActiveReaderFontSize() : (state.fontSize || 17);
      const fontRatio = Math.max(0.7, Math.min(1.55, curFont / 17));
      return interp * fontRatio;
    }

    // ===== CONSTANTES DE CALIBRAÇÃO DA ROLAGEM POR LINHA DO TEMPO (BPM) =====
    // Proporção vertical da tela usada como ponto de foco da letra atual (configurável, padrão 0.44 = 44%)
    const FOCUS_RATIO = 0.44;
    // Tempo (s) descontado de intro/outro na normalização pela duração real (song.duration)
    const INTRO_OUTRO_SEC = 0;
    // Compasso padrão (beats por acorde) quando o metrônomo não informar compasso válido
    const BEATS_PER_CHORD_DEFAULT = 4;
    // Tempos (beats) por palavra em unidades só com letra (sem acordes acima)
    const LYRIC_BEATS_PER_WORD = 1.1;
    // Mínimo de tempos (beats) para uma unidade só com letra
    const LYRIC_MIN_BEATS = 4;
    // Multiplicador de peso para acordes em trechos instrumentais (Intro, Solo, Riff, Interlúdio)
    // [FIX auto-rolagem v2] 1.0: cada acorde escrito = 1 compasso. Repetições vêm de "(2x)".
    const INSTRUMENTAL_CHORD_MULT = 1.0;
    // [FIX auto-rolagem v3] Tempos por sílaba cantada. Inclui as pausas naturais entre frases:
    // uma linha típica de ~10 sílabas dura ~2 compassos, independente de quantos acordes tem.
    const BEATS_PER_SYLLABLE = 0.8;
    // [FIX auto-rolagem v3] Acordes numa linha cantada valem meio compasso cada (mínimo), porque
    // trocas como "E B" ou "A G#" no fim da frase são de passagem, não compassos inteiros.
    const SUNG_CHORD_BAR_FRACTION = 0.5;
    // [FIX auto-rolagem v3] BPM a partir do qual a cifra está contada em tempo dobrado
    // (ex.: sertanejo de 80 BPM anotado como 160). Nesse caso cada peso em tempos é dobrado.
    const DOUBLE_TIME_BPM = 130;
    // [FIX auto-rolagem v4] Faixa aceita para a duração buscada automaticamente (relação real / estimada)
    const AUTO_DURATION_SCALE_MIN = 0.6;
    const AUTO_DURATION_SCALE_MAX = 1.6;
    // [FIX auto-rolagem v2] Mínimo de tempos de uma linha cantada inteira (não de cada pedaço quebrado)
    const MIN_LINE_BEATS = 2;
    // [FIX auto-rolagem v2] Tempos por nota (coluna) de tablatura
    const TAB_BEATS_PER_NOTE = 0.5;
    // Tempos (beats) atribuídos a unidades de intervalo (linha vazia, rótulo de seção, slot sem acordes)
    const GAP_BEATS = 2;
    // Faixa saudável do fator de normalização (scale) antes de alertar divergência no debug
    const SCROLL_SCALE_WARN_MIN = 0.7;
    const SCROLL_SCALE_WARN_MAX = 1.4;
    // Limite do ajuste fino de atraso/avanço em segundos por música (song.scrollLeadSec)
    const SCROLL_LEAD_SEC_MIN = -15;
    const SCROLL_LEAD_SEC_MAX = 15;
    // Faixa e passos do multiplicador de ritmo no modo "Seguir BPM"
    const SCROLL_TEMPO_MULT_MIN = 0.80;
    const SCROLL_TEMPO_MULT_MAX = 1.20;
    const SCROLL_TEMPO_MULT_STEP = 0.02;
    const SCROLL_TEMPO_MULT_SLIDER_STEP = 0.01;
    // Pausa temporária (ms) da rolagem automática após rolagem manual do usuário
    const SCROLL_MANUAL_PAUSE_MS = 1500;
    // Folga (em segundos) após o fim da timeline antes de encerrar automaticamente
    const SCROLL_END_SLACK_SEC = 1.5;
    // Constante de tempo (ms) da suavização exponencial da posição alvo no rAF
    const SCROLL_FOLLOW_SMOOTH_MS = 140;
    // Debounce (ms) do ResizeObserver em #cifra-content e eventos de redimensionamento
    const SCROLL_RESIZE_DEBOUNCE_MS = 120;

    // Debug opcional ativado por ?debug=scroll na URL
    const IS_SCROLL_DEBUG = (() => {
      try {
        return new URLSearchParams(window.location.search).get('debug') === 'scroll';
      } catch (_) {
        return false;
      }
    })();

    const VALID_REAL_BPM_SOURCES = new Set(['cifra', 'deezer', 'manual']);

    function clampScrollTempoMult(val) {
      const n = parseFloat(String(val).replace(',', '.'));
      if (!Number.isFinite(n)) return 1.0;
      const stepped = Math.round(n * 100) / 100;
      return Math.max(SCROLL_TEMPO_MULT_MIN, Math.min(SCROLL_TEMPO_MULT_MAX, stepped));
    }

    function formatScrollTempoMultLabel(mult) {
      const clamped = clampScrollTempoMult(mult);
      return clamped.toFixed(2).replace('.', ',') + '×';
    }

    function getActiveScrollControlLabel() {
      if (state.scrollFollowBpm) {
        return formatScrollTempoMultLabel(state.scrollTempoMult);
      }
      return formatScrollSpeedLabel(state.scrollSpeed || 30);
    }

    function estimateFallbackBpmByStyle(style) {
      const s = String(style || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (s.includes('adoracao')) return 72;
      if (s.includes('gospel') || s.includes('louvor')) return 76;
      if (s.includes('reggae')) return 78;
      if (s.includes('blues')) return 84;
      if (s.includes('mpb')) return 88;
      if (s.includes('modao')) return 88;
      if (s.includes('sertanejo')) return 94;
      if (s.includes('pagode')) return 94;
      if (s.includes('samba')) return 96;
      if (s.includes('folk')) return 98;
      if (s.includes('country')) return 104;
      if (s.includes('pop rock')) return 118;
      if (s.includes('pop')) return 112;
      if (s.includes('forro')) return 116;
      if (s.includes('rock')) return 122;
      if (s.includes('bossa')) return 124;
      if (s.includes('axe')) return 126;
      return 96;
    }

    // Resolve BPM efetivo da música junto com sua origem ('cifra' | 'deezer' | 'estimated' | 'manual')
    function getSongBpmMeta(song) {
      if (!song) {
        return { bpm: 96, source: 'estimated', isReal: false };
      }
      const rawSource = String(song.bpmSource || '').trim();
      const songBpm = (typeof getSongBpm === 'function')
        ? getSongBpm(song)
        : (Number(song.bpm) >= 30 && Number(song.bpm) <= 240 ? Math.round(Number(song.bpm)) : 0);

      if (VALID_REAL_BPM_SOURCES.has(rawSource) && songBpm >= 30 && songBpm <= 240) {
        return { bpm: songBpm, source: rawSource, isReal: true };
      }
      if (rawSource === 'estimated') {
        const est = (songBpm >= 30 && songBpm <= 240) ? songBpm : estimateFallbackBpmByStyle(song.style);
        return { bpm: est, source: 'estimated', isReal: false };
      }
      // Música antiga sem bpmSource explícito: verifica primeiro se há BPM escrito na cifra/notas
      const fromText = (typeof extractBpmFromText === 'function')
        ? (extractBpmFromText(song.notes) || extractBpmFromText(song.content))
        : 0;
      if (fromText >= 30 && fromText <= 240) {
        return { bpm: fromText, source: 'cifra', isReal: true };
      }
      const direct = Number(song.bpm || 0);
      if (Number.isFinite(direct) && direct >= 30 && direct <= 240) {
        const fallback = estimateFallbackBpmByStyle(song.style);
        // Se coincide exatamente com o fallback de estilo sem origem registrada, trata como estimado para permitir nova busca
        if (Math.round(direct) === fallback) {
          return { bpm: Math.round(direct), source: 'estimated', isReal: false };
        }
        return { bpm: Math.round(direct), source: 'cifra', isReal: true };
      }
      return { bpm: estimateFallbackBpmByStyle(song.style), source: 'estimated', isReal: false };
    }

    // [FIX auto-rolagem v4] Busca a duração no Deezer para músicas que já têm BPM mas não têm duração.
    // Salva também em durationAuto: se o usuário editar a duração, o valor dele passa a valer sem filtro.
    const _durLookupTried = new Set();
    function ensureSongHasDuration(song) {
      if (!song || !song.id || song.duration) return;
      if (_durLookupTried.has(song.id)) return;
      _durLookupTried.add(song.id);
      const q = new URLSearchParams({
        title: song.title || '',
        artist: song.artist || '',
        style: song.style || ''
      });
      fetch(`/api/bpm?${q.toString()}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          const target = state.songs.find(s => s.id === song.id);
          if (!target || target.duration) return;
          const ds = data ? Math.round(Number(data.duration_sec)) : 0;
          if (!(ds >= 30 && ds <= 1800)) return;
          target.duration = `${Math.floor(ds / 60)}:${String(ds % 60).padStart(2, '0')}`;
          target.durationAuto = target.duration;
          if (typeof touchSong === 'function') touchSong(target);
          saveData();
          if (state.currentSongId === target.id) {
            renderReaderSongMetaBar(target);
            rebuildScrollTimelinePreservingProgress();
            syncScrollSpeedSuggestionUI();
          }
        })
        .catch(() => {
          // Sem servidor (/api/bpm indisponível) ou sem rede: tenta de novo na próxima abertura do app
          _durLookupTried.delete(song.id);
        });
    }

    const _bpmLookupInFlight = new Set();
    const _bpmLookupRetryAfter = new Map();
    function ensureSongHasBpm(song) {
      if (!song || !song.id) return;
      const meta = getSongBpmMeta(song);
      // Normaliza bpmSource quando o BPM já existe na própria cifra
      if (meta.isReal) {
        if (!song.bpmSource) song.bpmSource = meta.source;
        if (!song.bpm) song.bpm = meta.bpm;
        // [FIX auto-rolagem v4] BPM veio da cifra (ex.: Cifra Club), mas a duração não:
        // busca só a duração no Deezer para a rolagem acertar o tempo total da música.
        ensureSongHasDuration(song);
        return;
      }
      if (_bpmLookupInFlight.has(song.id)) return;
      const retryAfter = _bpmLookupRetryAfter.get(song.id) || 0;
      if (Date.now() < retryAfter) return;

      _bpmLookupInFlight.add(song.id);
      const q = new URLSearchParams({
        title: song.title || '',
        artist: song.artist || '',
        style: song.style || ''
      });
      fetch(`/api/bpm?${q.toString()}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          const target = state.songs.find(s => s.id === song.id);
          if (!target) return;
          // Não sobrescreve caso o usuário já tenha definido um BPM real manualmente durante a requisição
          if (VALID_REAL_BPM_SOURCES.has(target.bpmSource)) return;

          const b = data && Number.isFinite(Number(data.bpm)) ? Math.round(Number(data.bpm)) : 0;
          const apiSource = String((data && data.source) || '').trim().toLowerCase();
          const isRealApi = (apiSource === 'deezer' || apiSource === 'cifra') && b >= 30 && b <= 240;

          if (isRealApi) {
            target.bpm = b;
            target.bpmSource = apiSource;
            if (!target.duration && data && Number(data.duration_sec) >= 30 && Number(data.duration_sec) <= 1800) {
              const ds = Math.round(Number(data.duration_sec));
              target.duration = `${Math.floor(ds / 60)}:${String(ds % 60).padStart(2, '0')}`;
              target.durationAuto = target.duration;
            }
            if (typeof touchSong === 'function') touchSong(target);
            saveData();
          } else {
            // Estimativa por estilo: marca explicitamente como 'estimated' e NÃO salva como BPM real
            const est = (b >= 30 && b <= 240) ? b : estimateFallbackBpmByStyle(target.style);
            target.bpm = est;
            target.bpmSource = 'estimated';
            // Evita spam imediato, mas permite nova tentativa depois (ex.: ao reabrir mais tarde)
            _bpmLookupRetryAfter.set(song.id, Date.now() + 5 * 60 * 1000);
          }

          if (state.currentSongId === target.id) {
            if (isRealApi && !state.scrollModeManuallyChosen && target.scrollMode !== 'manual') {
              state.scrollFollowBpm = true;
            }
            renderReaderSongMetaBar(target);
            if (typeof syncMetronomeWithCurrentSong === 'function') syncMetronomeWithCurrentSong(target);
            syncScrollControlDisplay();
            rebuildScrollTimelinePreservingProgress();
            syncScrollSpeedSuggestionUI();
          }
        })
        .catch(() => {
          // Falha de rede ou ambiente estático (Cloudflare sem /api/bpm): mantém como 'estimated' sem salvar como real
          _bpmLookupRetryAfter.set(song.id, Date.now() + 45 * 1000);
          const target = state.songs.find(s => s.id === song.id);
          if (!target) return;
          if (VALID_REAL_BPM_SOURCES.has(target.bpmSource)) return;
          if (!(Number(target.bpm) >= 30 && Number(target.bpm) <= 240)) {
            target.bpm = estimateFallbackBpmByStyle(target.style);
          }
          target.bpmSource = 'estimated';
          if (state.currentSongId === target.id) {
            renderReaderSongMetaBar(target);
            if (typeof syncMetronomeWithCurrentSong === 'function') syncMetronomeWithCurrentSong(target);
            syncScrollControlDisplay();
            rebuildScrollTimelinePreservingProgress();
            syncScrollSpeedSuggestionUI();
          }
        })
        .finally(() => {
          _bpmLookupInFlight.delete(song.id);
        });
    }

    function getEffectiveScrollFocusRatio(song) {
      const songVal = song && Number(song.scrollFocusRatio);
      if (Number.isFinite(songVal) && songVal >= 0.2 && songVal <= 0.75) return songVal;
      const stateVal = Number(state.scrollFocusRatio);
      if (Number.isFinite(stateVal) && stateVal >= 0.2 && stateVal <= 0.75) return stateVal;
      return FOCUS_RATIO;
    }

    function setScrollFocusRatio(ratio) {
      const n = parseFloat(String(ratio).replace(',', '.'));
      if (!Number.isFinite(n)) return;
      const clamped = Math.max(0.2, Math.min(0.75, Math.round(n * 100) / 100));
      state.scrollFocusRatio = clamped;
      const bandEl = $('reader-focus-band');
      if (bandEl) bandEl.style.top = `${Math.round(clamped * 100)}%`;
      rebuildScrollTimelinePreservingProgress();
    }

    function clampScrollLeadSec(val) {
      const n = parseFloat(String(val).replace(',', '.'));
      if (!Number.isFinite(n)) return 0;
      const stepped = Math.round(n * 10) / 10;
      return Math.max(SCROLL_LEAD_SEC_MIN, Math.min(SCROLL_LEAD_SEC_MAX, stepped));
    }

    function getSongScrollLeadSec(song) {
      if (!song) return 0;
      return clampScrollLeadSec(song.scrollLeadSec || 0);
    }

    function setSongScrollLeadSec(sec, skipPersist) {
      const curSong = state.currentSongId ? state.songs.find(s => s.id === state.currentSongId) : null;
      if (!curSong) return 0;
      const clamped = clampScrollLeadSec(sec);
      curSong.scrollLeadSec = clamped;
      if (state.scrollTimeline && state.scrollTimeline.songId === curSong.id) {
        state.scrollTimeline.leadSec = clamped;
      }
      if (!skipPersist) {
        if (typeof touchSong === 'function') touchSong(curSong);
        clearTimeout(_songSpeedSaveTimer);
        _songSpeedSaveTimer = setTimeout(() => { saveData(); }, 700);
      }
      updateScrollDebugOverlay();
      return clamped;
    }

    function getFixedScrollStartAnchorPx(area, song) {
      const h = (area && area.clientHeight) ? area.clientHeight : (window.innerHeight || 700);
      const padTop = area ? (parseFloat(getComputedStyle(area).paddingTop) || 0) : 0;
      const curSong = song || (state.currentSongId ? state.songs.find(s => s.id === state.currentSongId) : null);
      const ratio = getEffectiveScrollFocusRatio(curSong);
      // Ponto fixo de leitura configurável (padrão FOCUS_RATIO = 0.44 -> 44% da altura)
      return Math.max(padTop + 18, Math.round(h * ratio));
    }

    // Mede offsetTop de um elemento em coordenadas de conteúdo relativas a #reader-scroll-area
    // (imune a translate3d no #reader-scroll-stage e sem usar getBoundingClientRect)
    function getOffsetTopInScrollArea(el, area) {
      let top = 0;
      let cur = el;
      let guard = 0;
      while (cur && cur !== area && guard < 24) {
        top += cur.offsetTop || 0;
        cur = cur.offsetParent;
        guard++;
      }
      return top;
    }

    function isInstrumentalSectionLabel(text) {
      const t = String(text || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return /\b(intro|introducao|solo|interludio|interlude|riff|tab|dedilhado|final|outro|instrumental)\b/.test(t);
    }

    function isNonSungSectionLabelText(text) {
      const t = String(text || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!t) return true;
      if (/^\[[^\]]+\]$/.test(t)) return true;
      if (/^[eEBGDAa]?\|[-0-9hHpPb/\\~xX| ]+$/.test(String(text || '').trim())) return true;
      if (/^(intro|introducao|primeira parte|segunda parte|terceira parte|quarta parte|parte\s*\d+|refrao|refrao final|pre[\s-]*refrao\s*\d*|ponte|bridge|solo|final|outro|verso\s*\d*|estrofe\s*\d*|interludio|riff|tab|dedilhado|base|passagem|repete|bis|\(\s*\d+x\s*\)|\d+x)\s*[:\-–.]*$/.test(t)) {
        return true;
      }
      return false;
    }

    // [FIX auto-rolagem] Remove marcadores de repetição para reconhecer rótulos como "[Refrão] (2x)"
    function stripRepeatMarkers(text) {
      return String(text || '')
        .replace(/\(\s*\d+\s*x\s*\)|\[\s*\d+\s*x\s*\]|\(\s*x\s*\d+\s*\)|\b\d+\s*x\b|\bx\s*\d+\b/gi, '')
        .replace(/\(\s*(bis|repete)\s*\)|\b(bis|repete)\b/gi, '')
        .trim();
    }

    // Extrai multiplicador de repetição: "(2x)", "2x", "x2", "(3x)", "bis" e "repete"
    function extractRepeatMultiplier(text) {
      const s = String(text || '');
      const m = s.match(/(?:\(\s*(\d+)\s*x\s*\)|\[\s*(\d+)\s*x\s*\]|\(\s*x\s*(\d+)\s*\)|\b(\d+)\s*x\b|\bx\s*(\d+)\b)/i);
      if (m) {
        const n = parseInt(m[1] || m[2] || m[3] || m[4] || m[5] || '1', 10);
        if (Number.isFinite(n) && n >= 2 && n <= 8) return n;
      }
      const norm = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (/\b(bis|repete)\b/.test(norm)) return 2;
      return 1;
    }

    // Constrói a linha do tempo musical agrupando os blocos .cifra-row-block em unidades
    // Chamada apenas por eventos (nunca dentro do loop rAF)
    function buildScrollTimeline() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      const area = $('reader-scroll-area');
      const cifraEl = $('cifra-content');
      if (!song || !area || !cifraEl) return null;

      const blocks = Array.from(cifraEl.querySelectorAll('.cifra-row-block'));
      if (!blocks.length) return null;

      const bpmMeta = getSongBpmMeta(song);
      const bpm = Math.max(30, Math.min(240, bpmMeta.bpm));
      const beatsPerBar = (typeof metronomeState !== 'undefined' && Number(metronomeState.beatsPerBar) >= 2)
        ? Number(metronomeState.beatsPerBar)
        : BEATS_PER_CHORD_DEFAULT;
      // BEATS_PER_CHORD acompanha o compasso real (em 4/4 vale 4, sem mínimo menor que o compasso)
      const BEATS_PER_CHORD = beatsPerBar;
      // [FIX auto-rolagem v3] Cifra anotada em tempo dobrado (ex.: 160 BPM para uma música de 80):
      // os pesos em tempos são dobrados para a duração em segundos continuar realista.
      const tempoFactor = bpm >= DOUBLE_TIME_BPM ? 2 : 1;
      const focusRatio = getEffectiveScrollFocusRatio(song);
      const focusOffsetY = getFixedScrollStartAnchorPx(area, song);
      const leadSec = getSongScrollLeadSec(song);
      const maxScroll = Math.max(0, area.scrollHeight - area.clientHeight);

      // [FIX auto-rolagem] Modo 2 colunas: offsetTop recomeça no topo da 2ª coluna, então a timeline
      // não faz sentido. Sem timeline, a rolagem cai no modo de velocidade fixa (%).
      const rvForCols = $('reader-view');
      if (rvForCols && rvForCols.classList.contains('is-two-columns')) return null;

      // ===== [FIX auto-rolagem v2] Pesos de tempo por LINHA ORIGINAL da cifra =====
      // Antes, cada bloco renderizado ganhava tempo próprio: uma linha quebrada pela largura da tela
      // virava 2 linhas (a sobra com 1 palavra ganhava o mínimo de 4 tempos), linhas vazias e rótulos
      // custavam 2 tempos cada, e o resultado mudava com o zoom. Agora:
      //  1. o tempo é calculado por linha original (acordes + letra) e dividido entre as partes quebradas
      //     proporcionalmente ao comprimento de cada parte;
      //  2. linhas vazias, rótulos ([Refrão]), "Tom:", "Capo:" não consomem tempo: a tela só passa por elas
      //     no caminho entre a linha anterior e a seguinte;
      //  3. letra pesa por sílabas (não por palavras) e um acorde vale no mínimo 1 compasso;
      //  4. tablaturas contam as notas do bloco inteiro;
      //  5. "(2x)", "Bis", "Repete" repetem a estrofe a que se referem.
      const rawUnits = [];
      const SYL_RE = /[aeiouyáéíóúâêôãõàäëïöü]+/gi;
      const countSyllables = (t) => {
        const m = String(t || '').toLowerCase().match(SYL_RE);
        return m ? m.length : 0;
      };
      const isTabText = (t) => {
        const s = String(t || '').trim();
        if (!s) return false;
        if (typeof isTabLine === 'function') return isTabLine(s);
        return /^[eEBGDAa]?\|[-0-9hHpPb/\\~xX| ]+$/.test(s);
      };
      const METADATA_RE = /^(tom|capo|capotraste|afina[cç][aã]o|bpm|compasso|ritmo|vers[aã]o)\s*[:\-]/i;
      const cleanTxt = (el) => (el && el.textContent ? el.textContent : '').replace(/\u00a0/g, ' ').trim();

      // Passo 1: peças visuais (1 peça = o que ocupa espaço na tela: acorde+letra da mesma fatia, letra, rótulo...)
      const pieces = [];
      for (let i = 0; i < blocks.length; i++) {
        const blk = blocks[i];
        const h = blk.offsetHeight || 0;
        if (h <= 0) continue;
        const kind = blk.dataset.lineKind || '';
        if (kind === 'chord-slot') continue; // slot vazio do modo de edição direta
        const txt = cleanTxt(blk);
        const chordCount = blk.querySelectorAll('.chord-clickable').length;
        const rawLine = Number.isFinite(Number(blk.dataset.rawLine)) ? Number(blk.dataset.rawLine) : -1;
        const hasSlice = blk.dataset.sliceStart !== undefined;
        const sStart = hasSlice ? Number(blk.dataset.sliceStart) : 0;
        const sEnd = hasSlice ? Number(blk.dataset.sliceEnd) : 0;
        const top = getOffsetTopInScrollArea(blk, area);
        const piece = {
          type: 'line',
          kind,
          key: rawLine,
          rawLine,
          chordRawLine: rawLine,
          sliceStart: hasSlice ? String(blk.dataset.sliceStart) : '',
          isContinuation: hasSlice && sStart > 0,
          span: hasSlice ? Math.max(1, sEnd - sStart) : Math.max(1, txt.length),
          chordCount,
          chordText: '',
          lyricText: '',
          text: txt,
          top,
          bottom: top + h
        };

        if (kind === 'empty' || (!txt && chordCount === 0)) {
          piece.type = 'empty';
          pieces.push(piece);
          continue;
        }

        if (kind === 'section') {
          piece.type = chordCount > 0 ? 'line' : 'label';
          if (chordCount > 0) piece.chordText = txt;
          pieces.push(piece);
          continue;
        }

        if (kind === 'chord') {
          piece.chordText = txt;
          const nextBlk = blocks[i + 1];
          if (nextBlk && (nextBlk.offsetHeight || 0) > 0 && (nextBlk.dataset.lineKind || '') === 'lyric') {
            const nRaw = Number(nextBlk.dataset.rawLine);
            const sameSlice = nextBlk.dataset.sliceStart === blk.dataset.sliceStart
              && nextBlk.dataset.sliceEnd === blk.dataset.sliceEnd;
            const nTxt = cleanTxt(nextBlk);
            const nIsLabel = !hasSlice && (isNonSungSectionLabelText(stripRepeatMarkers(nTxt) || nTxt) || isTabText(nTxt));
            if (sameSlice && nRaw === rawLine + 1 && !nIsLabel) {
              const nTop = getOffsetTopInScrollArea(nextBlk, area);
              piece.lyricText = nTxt;
              piece.key = nRaw;
              piece.rawLine = nRaw;
              piece.top = Math.min(piece.top, nTop);
              piece.bottom = Math.max(piece.bottom, nTop + (nextBlk.offsetHeight || 0));
              if (!hasSlice) piece.span = Math.max(1, txt.length, nTxt.length);
              i++;
            }
          }
          pieces.push(piece);
          continue;
        }

        // Linha de texto (letra, rótulo escrito sem colchetes, tablatura, metadado ou indicador de repetição)
        if (!piece.isContinuation) {
          const stripped = stripRepeatMarkers(txt);
          if (isTabText(txt)) piece.type = 'tab';
          else if (METADATA_RE.test(txt)) piece.type = 'meta';
          else if (!stripped && extractRepeatMultiplier(txt) > 1) piece.type = 'repeat';
          else if (isNonSungSectionLabelText(stripped || txt)) piece.type = 'label';
        }
        if (piece.type === 'line') piece.lyricText = txt;
        pieces.push(piece);
      }

      // Passo 2: agrupa as peças em itens lógicos (todas as fatias da mesma linha original; tablatura inteira)
      const items = [];
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        const prev = items.length ? items[items.length - 1] : null;
        if (p.type === 'line' && prev && prev.type === 'line' && prev.key === p.key) {
          prev.pieces.push(p);
          continue;
        }
        if (p.type === 'tab' && prev && prev.type === 'tab') {
          prev.pieces.push(p);
          continue;
        }
        items.push({ type: p.type, key: p.key, pieces: [p] });
      }

      // Passo 3: tempos por item lógico
      let inInstrumentalSection = false;
      let sectionRep = 1;          // "[Refrão] (2x)" multiplica as linhas da seção
      let stanzaStart = 0;         // índice em rawUnits onde começa a estrofe atual
      let prevStanzaStart = 0;
      const multiplyRange = (from, factor) => {
        if (!(factor > 1)) return;
        for (let k = from; k < rawUnits.length; k++) rawUnits[k].beats *= factor;
      };
      const startNewStanza = () => {
        if (rawUnits.length > stanzaStart) prevStanzaStart = stanzaStart;
        stanzaStart = rawUnits.length;
      };
      const pushItemUnits = (item, kind, beats) => {
        const ps = item.pieces;
        const totalSpan = ps.reduce((acc, p) => acc + p.span, 0) || 1;
        const finalBeats = beats * sectionRep;
        for (const p of ps) {
          rawUnits.push({
            kind,
            playable: true,
            rawLine: p.rawLine,
            chordRawLine: p.chordRawLine,
            sliceStart: p.sliceStart || '',
            beats: finalBeats * (p.span / totalSpan),
            chordCount: p.chordCount,
            top: p.top,
            bottom: p.bottom,
            centerY: (p.top + p.bottom) / 2
          });
        }
      };

      for (const item of items) {
        const first = item.pieces[0];
        if (item.type === 'empty') {
          if (rawUnits.length > stanzaStart) {
            // linha vazia depois de conteúdo fecha a estrofe e a repetição de seção
            sectionRep = 1;
            inInstrumentalSection = false;
          }
          startNewStanza();
          continue;
        }
        if (item.type === 'meta') continue;
        if (item.type === 'label') {
          inInstrumentalSection = isInstrumentalSectionLabel(first.text);
          sectionRep = extractRepeatMultiplier(first.text);
          startNewStanza();
          continue;
        }
        if (item.type === 'repeat') {
          // "(2x)" / "Bis" sozinho: repete a estrofe anterior
          const from = rawUnits.length > stanzaStart ? stanzaStart : prevStanzaStart;
          multiplyRange(from, extractRepeatMultiplier(first.text));
          continue;
        }
        if (item.type === 'tab') {
          // Conta as colunas que têm nota em qualquer corda: cada coluna ~ 1/2 tempo
          const cols = new Set();
          for (const p of item.pieces) {
            const s = p.text;
            const bar = s.indexOf('|');
            for (let c = bar + 1; c < s.length; c++) {
              if (/[0-9]/.test(s[c]) && !/[0-9]/.test(s[c - 1] || '')) cols.add(c);
            }
          }
          const tabRep = Math.max(...item.pieces.map(p => extractRepeatMultiplier(p.text)), 1);
          const beats = Math.max(beatsPerBar, cols.size * TAB_BEATS_PER_NOTE) * tabRep;
          pushItemUnits(item, 'instrumental', beats);
          continue;
        }

        // Linha musical (acordes e/ou letra), somando todas as fatias quebradas
        const chords = item.pieces.reduce((acc, p) => acc + p.chordCount, 0);
        const chordText = item.pieces.map(p => p.chordText).join(' ');
        const lyricText = item.pieces.map(p => p.lyricText).filter(Boolean).join(' ');
        const lyricClean = stripRepeatMarkers(lyricText);
        const syl = countSyllables(lyricClean);

        if (syl > 0) {
          inInstrumentalSection = false;
          const beats = Math.max(
            chords * BEATS_PER_CHORD * SUNG_CHORD_BAR_FRACTION,
            syl * BEATS_PER_SYLLABLE,
            MIN_LINE_BEATS
          ) * tempoFactor;
          pushItemUnits(item, chords > 0 ? 'chord-lyric' : 'lyric', beats);
          // "(2x)" no fim de uma linha cantada vale para a estrofe até aqui
          const lineRep = extractRepeatMultiplier(lyricText);
          if (lineRep > 1) multiplyRange(stanzaStart, lineRep);
          continue;
        }
        if (chords > 0) {
          const labelInLine = /^\s*\[[^\]]+\]/.test(chordText) && isInstrumentalSectionLabel(chordText);
          const isInst = inInstrumentalSection || labelInLine || isInstrumentalSectionLabel(chordText);
          if (labelInLine) inInstrumentalSection = true;
          const rep = extractRepeatMultiplier(chordText); // "Am D (2x)" repete só essa linha de acordes
          const beats = chords * BEATS_PER_CHORD * (isInst ? INSTRUMENTAL_CHORD_MULT : 1) * rep * tempoFactor;
          pushItemUnits(item, isInst ? 'instrumental' : 'chord', beats);
          continue;
        }
        // Sem sílabas e sem acordes (ex.: "...", "-----"): não consome tempo
      }

      // Recorta gaps iniciais antes da primeira unidade tocável e gaps finais após a última
      let firstPlayable = -1;
      let lastPlayable = -1;
      for (let i = 0; i < rawUnits.length; i++) {
        if (rawUnits[i].playable) {
          if (firstPlayable === -1) firstPlayable = i;
          lastPlayable = i;
        }
      }
      if (firstPlayable === -1) return null;

      const units = rawUnits.slice(firstPlayable, lastPlayable + 1);
      let accBeats = 0;
      let prevTarget = 0;

      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        u.index = i;
        u.beatsStart = accBeats;
        u.beatsEnd = accBeats + u.beats;
        const rawTarget = u.centerY - focusOffsetY;
        let clampedTarget = Math.max(0, Math.min(maxScroll, rawTarget));
        if (i > 0 && clampedTarget < prevTarget) {
          clampedTarget = prevTarget;
        }
        u.targetScrollTop = clampedTarget;
        prevTarget = clampedTarget;
        accBeats = u.beatsEnd;
      }

      const totalBeats = accBeats;
      // Tempo bruto calculado apenas pelos pesos + BPM real
      const rawTotalSeconds = (totalBeats * 60) / bpm;

      // Normalização pela duração real da música (song.duration entre 30s e 1800s):
      // garante que a última linha chegue ao foco no fim real e o BPM/pesos definem a proporção relativa
      const parsedDur = (typeof parseDurationToSec === 'function') ? parseDurationToSec(song.duration) : 0;
      const realDurationSec = (parsedDur >= 30 && parsedDur <= 1800) ? parsedDur : 0;
      let scale = 1.0;
      if (realDurationSec > 0 && rawTotalSeconds > 0) {
        const effectiveRealSec = Math.max(10, realDurationSec - INTRO_OUTRO_SEC);
        scale = effectiveRealSec / rawTotalSeconds;
        // [FIX auto-rolagem v4] Duração buscada automaticamente pode ser de outra versão (ao vivo com
        // falas, remix, medley). Se ela divergir demais da estimativa da cifra, é ignorada.
        const isAutoDuration = song.durationAuto && song.durationAuto === song.duration;
        if (isAutoDuration && (scale < AUTO_DURATION_SCALE_MIN || scale > AUTO_DURATION_SCALE_MAX)) {
          scale = 1.0;
        }
      }

      // Aviso de debug caso scale saia da faixa 0,7–1,4 (indica BPM dobrado/metade ou pesos divergentes)
      let scaleWarning = '';
      if (realDurationSec > 0) {
        if (scale < SCROLL_SCALE_WARN_MIN) {
          scaleWarning = 'BPM/pesos divergem da duração (sugestão: dobrar o BPM)';
        } else if (scale > SCROLL_SCALE_WARN_MAX) {
          scaleWarning = 'BPM/pesos divergem da duração (sugestão: dividir o BPM por 2)';
        }
      }

      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        u.tStart = ((u.beatsStart * 60) / bpm) * scale;
        u.tEnd = ((u.beatsEnd * 60) / bpm) * scale;
      }

      const totalDurationSec = rawTotalSeconds * scale;
      const firstUnit = units[0];
      const lastUnit = units[units.length - 1];

      return {
        songId: song.id,
        bpm,
        bpmSource: bpmMeta.source,
        isRealBpm: bpmMeta.isReal,
        beatsPerBar,
        focusRatio,
        focusOffsetY,
        leadSec,
        maxScroll,
        units,
        totalBeats,
        rawTotalSeconds,
        realDurationSec,
        scale,
        scaleWarning,
        totalDurationSec,
        startScrollTop: firstUnit ? firstUnit.targetScrollTop : 0,
        endScrollTop: lastUnit ? lastUnit.targetScrollTop : maxScroll,
        builtAt: performance.now()
      };
    }

    function getFirstPlayableBlockScrollTop() {
      const tl = state.scrollTimeline || buildScrollTimeline();
      if (tl && tl.units.length) {
        return Math.max(0, Math.round(tl.startScrollTop));
      }
      return 0;
    }

    // Localiza a unidade ativa para o tempo decorrido `elapsedSec`
    function findUnitIndexAtElapsed(timeline, elapsedSec) {
      if (!timeline || !timeline.units.length) return 0;
      const units = timeline.units;
      if (elapsedSec <= 0) return 0;
      const lastIdx = units.length - 1;
      if (elapsedSec >= units[lastIdx].tEnd) return lastIdx;
      let lo = 0;
      let hi = lastIdx;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const u = units[mid];
        if (elapsedSec < u.tStart) {
          hi = mid - 1;
        } else if (elapsedSec >= u.tEnd) {
          lo = mid + 1;
        } else {
          return mid;
        }
      }
      return Math.max(0, Math.min(lastIdx, lo));
    }

    // [FIX auto-rolagem] Instante "central" de uma unidade: é nele que a linha fica exatamente no ponto de foco.
    function getUnitMidTime(u) {
      return (u.tStart + u.tEnd) / 2;
    }

    // [FIX auto-rolagem] Interpola targetScrollTop entre os PONTOS MÉDIOS (no tempo) das unidades.
    // Antes a linha só ficava no foco no 1º instante (tStart) e já ia subindo enquanto era tocada,
    // deixando a tela meia linha adiantada e com trancos de velocidade a cada linha.
    // Agora cada linha passa pelo foco no meio do seu tempo e a transição entre linhas é contínua.
    function sampleTimelineScrollTop(timeline, elapsedSec) {
      if (!timeline || !timeline.units.length) return 0;
      const units = timeline.units;
      const lastIdx = units.length - 1;
      const leadSec = Number(timeline.leadSec) || 0;
      const t = Math.max(0, Math.min(timeline.totalDurationSec, elapsedSec + leadSec));
      if (t <= getUnitMidTime(units[0])) return units[0].targetScrollTop;
      if (t >= getUnitMidTime(units[lastIdx])) return units[lastIdx].targetScrollTop;
      let i = findUnitIndexAtElapsed(timeline, t);
      if (i > 0 && t < getUnitMidTime(units[i])) i--;
      if (i >= lastIdx) return units[lastIdx].targetScrollTop;
      const a = units[i];
      const b = units[i + 1];
      const ta = getUnitMidTime(a);
      const tb = getUnitMidTime(b);
      const span = tb - ta;
      const f = span > 0.0001 ? Math.max(0, Math.min(1, (t - ta) / span)) : 1;
      return a.targetScrollTop + (b.targetScrollTop - a.targetScrollTop) * f;
    }

    // Converte um tempo da timeline em { unitIdx, frac, rawLine } (frac = fração dentro da unidade)
    function timelineTimeToPosition(timeline, t) {
      const units = timeline.units;
      const idx = findUnitIndexAtElapsed(timeline, t);
      const u = units[idx];
      const dur = Math.max(0.0001, u.tEnd - u.tStart);
      return {
        elapsedSec: t,
        unitIdx: idx,
        frac: Math.max(0, Math.min(1, (t - u.tStart) / dur)),
        rawLine: u.rawLine
      };
    }

    // Mapeamento inverso (exatamente o inverso de sampleTimelineScrollTop, sem o lead):
    // converte scrollTop atual em { elapsedSec, unitIdx, frac, rawLine }
    function scrollTopToTimelinePosition(timeline, scrollTop) {
      if (!timeline || !timeline.units.length) {
        return { elapsedSec: 0, unitIdx: 0, frac: 0, rawLine: -1 };
      }
      const units = timeline.units;
      const lastIdx = units.length - 1;
      const pos = Math.max(0, Number(scrollTop) || 0);
      if (pos <= units[0].targetScrollTop) {
        return { elapsedSec: 0, unitIdx: 0, frac: 0, rawLine: units[0].rawLine };
      }
      if (pos >= units[lastIdx].targetScrollTop) {
        // Últimas unidades podem compartilhar o mesmo alvo (clamp em maxScroll): usa o início do platô
        let firstAtEnd = lastIdx;
        while (firstAtEnd > 0 && units[firstAtEnd - 1].targetScrollTop >= units[lastIdx].targetScrollTop - 0.5) {
          firstAtEnd--;
        }
        return timelineTimeToPosition(timeline, getUnitMidTime(units[firstAtEnd]));
      }
      for (let i = 0; i < lastIdx; i++) {
        const curT = units[i].targetScrollTop;
        const nextT = units[i + 1].targetScrollTop;
        if (pos >= curT && pos <= nextT) {
          const span = nextT - curT;
          const f = span > 0.5 ? Math.max(0, Math.min(1, (pos - curT) / span)) : 0;
          const ta = getUnitMidTime(units[i]);
          const tb = getUnitMidTime(units[i + 1]);
          return timelineTimeToPosition(timeline, ta + f * (tb - ta));
        }
      }
      return timelineTimeToPosition(timeline, getUnitMidTime(units[lastIdx]));
    }

    function scrollTopToTimelineElapsed(timeline, scrollTop) {
      const tlElapsed = scrollTopToTimelinePosition(timeline, scrollTop).elapsedSec;
      const leadSec = (timeline && Number(timeline.leadSec)) || 0;
      return Math.max(0, tlElapsed - leadSec);
    }

    // Retorna o tempo musical decorrido (segundos) segundo o relógio real
    function getCurrentScrollElapsedSec(nowMs) {
      const now = Number.isFinite(nowMs) ? nowMs : performance.now();
      if (!state.isScrolling || !state.scrollClockStart) {
        return Math.max(0, Number(state.scrollPausedElapsed) || 0);
      }
      const mult = clampScrollTempoMult(state.scrollTempoMult);
      const runningSec = Math.max(0, (now - state.scrollClockStart) / 1000) * mult;
      return Math.max(0, (Number(state.scrollPausedElapsed) || 0) + runningSec);
    }

    // Overlay opcional de debug (?debug=scroll)
    function updateScrollDebugOverlay(elapsedSec, currentScrollPos) {
      if (!IS_SCROLL_DEBUG) return;
      const rv = $('reader-view');
      let el = $('scroll-debug-overlay');
      if (!rv || rv.classList.contains('view-hidden')) {
        if (el) el.classList.add('view-hidden');
        return;
      }
      if (!el) {
        el = document.createElement('div');
        el.id = 'scroll-debug-overlay';
        el.className = 'scroll-debug-overlay';
        rv.appendChild(el);
      }
      el.classList.remove('view-hidden');
      const tl = state.scrollTimeline;
      const area = $('reader-scroll-area');
      const pos = Number.isFinite(currentScrollPos) ? currentScrollPos : (area ? area.scrollTop : 0);
      if (!tl || !tl.units.length) {
        el.textContent = 'SCROLL DEBUG · sem timeline';
        return;
      }
      const elapsed = Number.isFinite(elapsedSec) ? elapsedSec : getCurrentScrollElapsedSec();
      const leadSec = Number(tl.leadSec) || 0;
      const effElapsed = Math.max(0, Math.min(tl.totalDurationSec, elapsed + leadSec));
      const idx = findUnitIndexAtElapsed(tl, effElapsed);
      const u = tl.units[idx];
      // Erro em px entre o centro da unidade atual e o ponto de foco (sem getBoundingClientRect)
      const errPx = u ? ((u.centerY - pos) - tl.focusOffsetY) : 0;
      const modeStr = state.scrollFollowBpm
        ? `BPM ${formatScrollTempoMultLabel(state.scrollTempoMult)}`
        : `Manual ${formatScrollSpeedLabel(state.scrollSpeed)}`;
      const bpmStr = `${tl.isRealBpm ? '' : '~'}${tl.bpm} (${tl.bpmSource})`;
      const pausedTag = state.scrollManualPointerDown || performance.now() < (state.scrollManualPauseUntil || 0)
        ? ' [MANUAL]'
        : (state.isScrolling ? ' [PLAY]' : ' [PAUSE]');
      const scaleStr = Number.isFinite(tl.scale) ? `${tl.scale.toFixed(2)}×` : '1.00×';
      const calcStr = Number.isFinite(tl.rawTotalSeconds) ? `${tl.rawTotalSeconds.toFixed(1)}s` : `${tl.totalDurationSec.toFixed(1)}s`;
      const durStr = tl.realDurationSec > 0 ? `${tl.realDurationSec.toFixed(1)}s` : '—';
      const leadStr = leadSec !== 0 ? ` · lead: ${leadSec > 0 ? '+' : ''}${leadSec.toFixed(1)}s` : '';
      const warnLine = tl.scaleWarning ? `\n⚠ ${tl.scaleWarning}` : '';
      el.textContent =
        `${modeStr}${pausedTag} · BPM: ${bpmStr}\n` +
        `t: ${elapsed.toFixed(1)}s / ${tl.totalDurationSec.toFixed(1)}s${leadStr}\n` +
        `scale: ${scaleStr} · calc: ${calcStr} · dur: ${durStr}\n` +
        `unid: ${idx + 1}/${tl.units.length} (${u ? u.kind : '-'}) · erro: ${errPx >= 0 ? '+' : ''}${Math.round(errPx)}px` +
        warnLine;
    }

    // Reconstrói a timeline preservando a posição atual (unidade + fração / linha original) sem saltar a tela
    function rebuildScrollTimelinePreservingProgress(opts) {
      const rv = $('reader-view');
      if (!rv || rv.classList.contains('view-hidden')) return null;
      const area = $('reader-scroll-area');
      const stageEl = $('reader-scroll-stage');
      if (!area) return null;

      const resetToStart = !!(opts && opts.resetToStart);
      const oldTl = state.scrollTimeline;
      const now = performance.now();

      // 1. Captura o progresso atual antes de reconstruir
      let savedProgress = null;
      if (!resetToStart && oldTl && oldTl.units.length) {
        if (state.isScrolling && state.scrollFollowBpm && !state.scrollManualPointerDown && now >= (state.scrollManualPauseUntil || 0)) {
          const curElapsed = getCurrentScrollElapsedSec(now);
          const effOld = Math.max(0, Math.min(oldTl.totalDurationSec, curElapsed + (Number(oldTl.leadSec) || 0)));
          const idx = findUnitIndexAtElapsed(oldTl, effOld);
          const u = oldTl.units[idx];
          const dur = Math.max(0.0001, u.tEnd - u.tStart);
          const frac = Math.max(0, Math.min(1, (effOld - u.tStart) / dur));
          const beatsAt = u.beatsStart + frac * u.beats;
          savedProgress = {
            unitIdx: idx,
            frac,
            rawLine: u.rawLine,
            sliceStart: u.sliceStart || '',
            beatsRatio: oldTl.totalBeats > 0 ? (beatsAt / oldTl.totalBeats) : 0,
            wasActive: true,
            wasScrolled: area.scrollTop > 8
          };
        } else if (area.scrollTop > 8 || (state.scrollPausedElapsed || 0) > 0) {
          const fromPos = scrollTopToTimelinePosition(oldTl, area.scrollTop);
          const u = oldTl.units[fromPos.unitIdx];
          const beatsAt = u ? (u.beatsStart + fromPos.frac * u.beats) : 0;
          savedProgress = {
            unitIdx: fromPos.unitIdx,
            frac: fromPos.frac,
            rawLine: u ? u.rawLine : -1,
            sliceStart: u ? (u.sliceStart || '') : '',
            beatsRatio: oldTl.totalBeats > 0 ? (beatsAt / oldTl.totalBeats) : 0,
            wasActive: false,
            wasScrolled: area.scrollTop > 8
          };
        }
      }

      // 2. Reconstrói a timeline com as novas medidas de layout/BPM
      const newTl = buildScrollTimeline();
      state.scrollTimeline = newTl;

      if (!newTl || !newTl.units.length) {
        syncScrollSpeedSuggestionUI();
        updateScrollDebugOverlay(0, area.scrollTop);
        return null;
      }

      // 3. Restaura o progresso na nova timeline preservando a mesma linha no ponto de foco
      if (resetToStart) {
        state.scrollPausedElapsed = 0;
        state.scrollCurrentUnitIdx = 0;
        if (state.isScrolling) {
          state.scrollClockStart = now;
          state.scrollSmoothedPos = newTl.startScrollTop;
        }
      } else if (savedProgress) {
        let matchedIdx = -1;
        if (savedProgress.rawLine >= 0) {
          // Prioriza casar pela mesma linha original (imune a quebra/desquebra de linhas ao mudar fonte ou sair da edição)
          let bestDist = Infinity;
          for (let i = 0; i < newTl.units.length; i++) {
            const u = newTl.units[i];
            if (u.rawLine === savedProgress.rawLine) {
              if (savedProgress.sliceStart && u.sliceStart === savedProgress.sliceStart) {
                matchedIdx = i;
                break;
              }
              if (matchedIdx === -1) matchedIdx = i;
            }
            if (u.rawLine >= 0) {
              const d = Math.abs(u.rawLine - savedProgress.rawLine);
              if (d < bestDist) {
                bestDist = d;
              }
            }
          }
          // Se a linha exata foi ocultada (ex.: ocultar acordes/seções), usa a linha mais próxima
          if (matchedIdx === -1 && Number.isFinite(bestDist)) {
            let bestI = 0;
            let bestD = Infinity;
            for (let i = 0; i < newTl.units.length; i++) {
              if (newTl.units[i].rawLine < 0) continue;
              const d = Math.abs(newTl.units[i].rawLine - savedProgress.rawLine);
              if (d < bestD) { bestD = d; bestI = i; }
            }
            matchedIdx = bestI;
          }
        }
        if (matchedIdx === -1) {
          // Fallback proporcional em beats
          const targetBeats = savedProgress.beatsRatio * newTl.totalBeats;
          matchedIdx = 0;
          for (let i = 0; i < newTl.units.length; i++) {
            if (newTl.units[i].beatsEnd >= targetBeats) {
              matchedIdx = i;
              break;
            }
            matchedIdx = i;
          }
        }

        const targetU = newTl.units[matchedIdx] || newTl.units[0];
        const newTlTime = targetU.tStart + savedProgress.frac * (targetU.tEnd - targetU.tStart);
        const newElapsed = Math.max(0, newTlTime - (Number(newTl.leadSec) || 0));
        state.scrollPausedElapsed = newElapsed;
        state.scrollCurrentUnitIdx = matchedIdx;

        const newPos = sampleTimelineScrollTop(newTl, newElapsed);
        if (savedProgress.wasActive) {
          state.scrollClockStart = now;
          state.scrollSmoothedPos = newPos;
          const clamped = Math.max(0, Math.min(newTl.maxScroll, newPos));
          const intPos = Math.floor(clamped);
          const fracPos = clamped - intPos;
          if (area.scrollTop !== intPos) area.scrollTop = intPos;
          if (stageEl) stageEl.style.transform = `translate3d(0, ${(-fracPos).toFixed(3)}px, 0)`;
        } else if (savedProgress.wasScrolled && opts && opts.preserveViewport) {
          const clamped = Math.max(0, Math.min(newTl.maxScroll, Math.round(newPos)));
          area.scrollTop = clamped;
          state.scrollSmoothedPos = clamped;
        }
      }

      syncScrollSpeedSuggestionUI();
      updateScrollDebugOverlay(getCurrentScrollElapsedSec(now), area.scrollTop);
      return newTl;
    }

    function computeSuggestedScrollSpeed() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      const area = $('reader-scroll-area');
      const cifraEl = $('cifra-content');
      if (!song || !area || !cifraEl) return null;

      const tl = state.scrollTimeline && state.scrollTimeline.songId === song.id
        ? state.scrollTimeline
        : buildScrollTimeline();
      if (!tl || !tl.units.length || tl.totalDurationSec <= 0) return null;

      // Calcula também o equivalente em % para o modo Manual sem degraus nem fatores mágicos
      const travelPx = Math.max(0, tl.endScrollTop - tl.startScrollTop);
      let pct = 30;
      if (travelPx >= 20) {
        const targetPxPerSec = travelPx / tl.totalDurationSec;
        const targetPxPerFrame = targetPxPerSec / 60;
        const curFont = (typeof getActiveReaderFontSize === 'function') ? getActiveReaderFontSize() : (state.fontSize || 17);
        const fontRatio = Math.max(0.7, Math.min(1.55, curFont / 17));
        const baseNeeded = targetPxPerFrame / fontRatio;
        const norm = Math.max(0, Math.min(1, (baseNeeded - 0.05) / 2.15));
        const t = Math.pow(norm, 1 / 1.65);
        pct = Math.max(2, Math.min(100, Math.round(2 + t * 98)));
      }
      return {
        pct,
        tempoMult: 1.0,
        bpm: tl.bpm,
        bpmSource: tl.bpmSource,
        hasKnownBpm: tl.isRealBpm,
        totalDurationSec: tl.totalDurationSec
      };
    }

    function syncScrollSpeedSuggestionUI() {
      const btn = $('btn-scroll-speed-suggest');
      if (!btn) return;
      const isAutoMode = !!(state.micScrollEnabled || ($('btn-mode-auto') && $('btn-mode-auto').classList.contains('active')));
      if (isAutoMode || state.stageMode) {
        btn.classList.add('view-hidden');
        return;
      }
      const res = computeSuggestedScrollSpeed();
      if (!res) {
        btn.classList.add('view-hidden');
        return;
      }
      btn.dataset.suggestPct = String(res.pct);
      btn.dataset.suggestMode = 'bpm';
      btn.dataset.suggestMult = '1.00';
      const txtEl = $('scroll-suggest-text');
      const metaEl = $('scroll-suggest-meta');
      const actEl = $('scroll-suggest-action');
      const bpmLabel = res.hasKnownBpm ? `${res.bpm} BPM` : `~${res.bpm} BPM`;
      const isApplied = !!state.scrollFollowBpm && Math.abs(clampScrollTempoMult(state.scrollTempoMult) - 1.0) < 0.005;
      if (txtEl) {
        txtEl.textContent = state.scrollFollowBpm
          ? `Sugerido: ${formatScrollTempoMultLabel(1.0)}`
          : `Sugerido: Seguir BPM (${formatScrollTempoMultLabel(1.0)})`;
      }
      if (metaEl) metaEl.textContent = `· ${bpmLabel}`;
      if (actEl) actEl.textContent = 'Tocar · 3s';
      btn.classList.toggle('is-applied', isApplied);
      btn.classList.remove('view-hidden');
    }

    let _songSpeedSaveTimer = null;
    function syncScrollControlDisplay() {
      const isBpmMode = !!state.scrollFollowBpm;
      const speedEl = $('scroll-speed');
      const trackEl = $('scroll-speed-track');
      const lblEl = $('scroll-status-label');
      const valEl = $('scroll-speed-val');
      const downBtn = $('btn-scroll-speed-down');
      const upBtn = $('btn-scroll-speed-up');
      const boxEl = $('scroll-speed-box');

      let label = '';
      let frac = 0;
      let atMin = false;
      let atMax = false;

      if (isBpmMode) {
        const mult = clampScrollTempoMult(state.scrollTempoMult);
        state.scrollTempoMult = mult;
        const intVal = Math.round(mult * 100);
        label = formatScrollTempoMultLabel(mult);
        frac = Math.max(0, Math.min(1, (mult - SCROLL_TEMPO_MULT_MIN) / (SCROLL_TEMPO_MULT_MAX - SCROLL_TEMPO_MULT_MIN)));
        atMin = mult <= SCROLL_TEMPO_MULT_MIN + 0.001;
        atMax = mult >= SCROLL_TEMPO_MULT_MAX - 0.001;
        if (lblEl) lblEl.textContent = 'Ritmo (BPM)';
        if (boxEl) boxEl.title = 'Multiplicador de ritmo (Seguir BPM)';
        if (speedEl) {
          speedEl.min = String(Math.round(SCROLL_TEMPO_MULT_MIN * 100));
          speedEl.max = String(Math.round(SCROLL_TEMPO_MULT_MAX * 100));
          speedEl.step = String(Math.round(SCROLL_TEMPO_MULT_SLIDER_STEP * 100));
          speedEl.value = String(intVal);
        }
        if (trackEl) {
          trackEl.setAttribute('aria-label', 'Multiplicador de ritmo');
          trackEl.setAttribute('aria-valuemin', String(Math.round(SCROLL_TEMPO_MULT_MIN * 100)));
          trackEl.setAttribute('aria-valuemax', String(Math.round(SCROLL_TEMPO_MULT_MAX * 100)));
          trackEl.setAttribute('aria-valuenow', String(intVal));
          trackEl.setAttribute('aria-valuetext', label);
        }
        if (downBtn) downBtn.setAttribute('aria-label', 'Diminuir ritmo em 0,02×');
        if (upBtn) upBtn.setAttribute('aria-label', 'Aumentar ritmo em 0,02×');
      } else {
        const clamped = normalizeScrollSpeedPct(state.scrollSpeed, true);
        state.scrollSpeed = clamped;
        label = formatScrollSpeedLabel(clamped);
        frac = Math.max(0, Math.min(1, (clamped - 2) / 98));
        atMin = clamped <= 2;
        atMax = clamped >= 100;
        if (lblEl) lblEl.textContent = 'Velocidade';
        if (boxEl) boxEl.title = 'Velocidade da rolagem (Manual)';
        if (speedEl) {
          speedEl.min = '2';
          speedEl.max = '100';
          speedEl.step = '1';
          speedEl.value = String(clamped);
        }
        if (trackEl) {
          trackEl.setAttribute('aria-label', 'Velocidade da rolagem');
          trackEl.setAttribute('aria-valuemin', '2');
          trackEl.setAttribute('aria-valuemax', '100');
          trackEl.setAttribute('aria-valuenow', String(clamped));
          trackEl.setAttribute('aria-valuetext', label);
        }
        if (downBtn) downBtn.setAttribute('aria-label', 'Diminuir velocidade em 2%');
        if (upBtn) upBtn.setAttribute('aria-label', 'Aumentar velocidade em 2%');
      }

      const pctStr = (frac * 100).toFixed(2) + '%';
      if (speedEl) speedEl.style.setProperty('--speed-pct', pctStr);
      if (trackEl) {
        trackEl.style.setProperty('--speed-pct', pctStr);
        trackEl.style.setProperty('--speed-frac', frac.toFixed(4));
      }
      if (downBtn) downBtn.disabled = atMin;
      if (upBtn) upBtn.disabled = atMax;
      if (valEl) valEl.textContent = label;
      if ($('mini-speed-val')) $('mini-speed-val').textContent = label;
      if ($('stage-speed-val')) $('stage-speed-val').textContent = label;
      if ($('stage-hud-speed-val')) $('stage-hud-speed-val').textContent = label;
    }

    function setScrollTempoMult(nextMult, skipSongPersist) {
      const clamped = clampScrollTempoMult(nextMult);
      // Ao mudar o multiplicador durante a rolagem, consolida o tempo já decorrido para não dar salto
      if (state.isScrolling && state.scrollFollowBpm && state.scrollClockStart) {
        const now = performance.now();
        state.scrollPausedElapsed = getCurrentScrollElapsedSec(now);
        state.scrollClockStart = now;
      }
      state.scrollTempoMult = clamped;
      syncScrollControlDisplay();
      syncScrollSpeedSuggestionUI();
      updateScrollDebugOverlay();
      if (!skipSongPersist && state.currentSongId) {
        const curSong = state.songs.find(s => s.id === state.currentSongId);
        if (curSong && curSong.scrollTempoMult !== clamped) {
          curSong.scrollTempoMult = clamped;
          if (typeof touchSong === 'function') touchSong(curSong);
          clearTimeout(_songSpeedSaveTimer);
          _songSpeedSaveTimer = setTimeout(() => {
            saveData();
          }, 700);
        }
      }
    }

    function setScrollFollowMode(mode, userInitiated) {
      const wantBpm = (mode === 'bpm');
      const changed = (state.scrollFollowBpm !== wantBpm);
      state.scrollFollowBpm = wantBpm;
      if (userInitiated) state.scrollModeManuallyChosen = true;

      if (state.currentSongId && userInitiated) {
        const curSong = state.songs.find(s => s.id === state.currentSongId);
        if (curSong && curSong.scrollMode !== (wantBpm ? 'bpm' : 'manual')) {
          curSong.scrollMode = wantBpm ? 'bpm' : 'manual';
          if (typeof touchSong === 'function') touchSong(curSong);
          clearTimeout(_songSpeedSaveTimer);
          _songSpeedSaveTimer = setTimeout(() => {
            saveData();
          }, 700);
        }
      }

      // Se trocou de modo durante a rolagem, sincroniza o relógio com a posição atual da tela
      if (changed && state.isScrolling) {
        const area = $('reader-scroll-area');
        const now = performance.now();
        if (wantBpm) {
          const tl = buildScrollTimeline();
          state.scrollTimeline = tl;
          if (tl && area) {
            state.scrollPausedElapsed = scrollTopToTimelineElapsed(tl, area.scrollTop);
            state.scrollClockStart = now;
            state.scrollSmoothedPos = area.scrollTop;
          }
        } else if (area) {
          state.scrollSmoothedPos = area.scrollTop;
        }
      } else if (wantBpm) {
        rebuildScrollTimelinePreservingProgress();
      }
      setScrollModeUI(false);
    }

    function stepActiveScrollControl(direction) {
      const dir = direction >= 0 ? 1 : -1;
      if (state.scrollFollowBpm) {
        setScrollTempoMult(clampScrollTempoMult(state.scrollTempoMult) + dir * SCROLL_TEMPO_MULT_STEP);
      } else {
        setScrollSpeed((Number(state.scrollSpeed) || 30) + dir * 2);
      }
    }

    function setScrollSpeed(val, skipSongPersist, fromLegacy) {
      const clamped = normalizeScrollSpeedPct(val, !fromLegacy);
      state.scrollSpeed = clamped;
      syncScrollControlDisplay();
      syncScrollSpeedSuggestionUI();
      if (!skipSongPersist && state.currentSongId) {
        const curSong = state.songs.find(s => s.id === state.currentSongId);
        if (curSong && (curSong.scrollSpeed !== clamped || !curSong.scrollSpeedPct)) {
          curSong.scrollSpeed = clamped;
          curSong.scrollSpeedPct = true;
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
    // [FIX mic v5] Presença mínima (cromagrama normalizado) de cada nota principal do acorde candidato
    const MIC_CHORD_TONE_MIN = 0.17;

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
      // [FIX mic v5] Notas principais do acorde (tônica, terça/sus e quinta) para checar se ele soa completo
      const core3 = ivs.slice(0, 3).map(([semi]) => (root + semi) % 12);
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
      return { tpl, mask, root, bassPc, name: core, core3 };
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
        // [FIX mic v5] Grave só como desempate: uma nota grave sozinha não pode decidir o acorde
        score += 0.14 * bassRoot;
        if (info.bassPc !== info.root) score += 0.04 * micBassChroma[info.root];
        score -= 0.16 * maxForeignBass;
      }

      // Guarda de tônica ausente: impede acorde sem tônica real vencer só por notas compartilhadas
      if (micChroma[info.root] < 0.15 && micBassChroma[info.bassPc] < 0.15) {
        score -= 0.14;
      }
      return score;
    }

    // [FIX mic v5] Acorde "de verdade": tônica, terça e quinta (as notas principais do molde) precisam
    // estar soando. Uma nota grave solta ou uma nota cantada isolada não completam o acorde.
    function chordCoverageOk(info) {
      if (!info || !info.mask || !info.core3) return true;
      for (const pc of info.core3) {
        const v = Math.max(micChroma[pc], micBassChroma[pc] * 0.6);
        if (v < MIC_CHORD_TONE_MIN) return false;
      }
      return true;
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

      // [FIX mic v5] 1ª passada: coleta os picos espectrais (parciais) com frequência e energia
      const peaks = [];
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
        peaks.push({ f, energy: Math.pow(mag, 1.5) });
      }

      // [FIX mic v5] Supressão de harmônicos: uma corda solta (ex.: mizão, E2 = 82 Hz) gera parciais
      // em 3× (Si) e 5× (Sol#), que formavam um acorde de E "fantasma". Um pico que é 3ª, 5ª, 6ª ou 7ª
      // harmônica de uma nota mais grave presente (fundamental ou suas oitavas) perde quase todo o peso.
      // Harmônicos de oitava (2×, 4×, 8×) não mudam a nota, então ficam como estão.
      const HARM_TOL = 0.015;
      const findPeakNear = (freq) => {
        for (let q = 0; q < peaks.length; q++) {
          const pf = peaks[q].f;
          if (pf > freq * (1 + HARM_TOL)) break;
          if (Math.abs(pf - freq) <= freq * HARM_TOL) return peaks[q];
        }
        return null;
      };
      for (let q = 0; q < peaks.length; q++) {
        const pk = peaks[q];
        let factor = 1;
        for (const k of [3, 5, 6, 7]) {
          const f0 = pk.f / k;
          if (f0 < 72) break; // abaixo do Ré grave (drop D) não há fundamental de violão
          // A fundamental precisa estar soando (mesmo fraca: o mic do celular capta pouco o 82 Hz).
          // Para os bordões (até ~125 Hz), aceita também a fundamental "implícita" quando as oitavas 2× e 4×
          // estão presentes. Não usa só uma oitava: senão a quinta tocada de verdade (ex.: Ré# no G#m)
          // seria confundida com a 3ª harmônica de uma nota imaginária uma oitava abaixo.
          const fund = findPeakNear(f0);
          const isHarmonic = (fund && fund.energy >= pk.energy * 0.08)
            || (f0 <= 125 && findPeakNear(f0 * 2) && findPeakNear(f0 * 4));
          if (isHarmonic) {
            factor = 0.15;
            break;
          }
        }
        pk.energy *= factor;
      }

      // 2ª passada: acumula o cromagrama com as energias corrigidas
      for (const pk of peaks) {
        const f = pk.f;
        const energy = pk.energy;
        const midi = 69 + 12 * Math.log2(f / 440);
        const pc = ((Math.round(midi) % 12) + 12) % 12;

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
      const btnBpm = $('btn-mode-bpm');
      const btnPadrao = $('btn-mode-padrao');
      const btnAuto = $('btn-mode-auto');
      const padraoStatus = $('scroll-padrao-status');
      const speedBox = $('scroll-speed-box');
      const autoBadge = $('mic-cadence-badge');
      const autoOpts = $('scroll-auto-opts');
      const isBpm = !isAuto && !!state.scrollFollowBpm;
      const isManual = !isAuto && !state.scrollFollowBpm;
      if (btnBpm) btnBpm.classList.toggle('active', isBpm);
      if (btnPadrao) btnPadrao.classList.toggle('active', isManual);
      if (btnAuto) btnAuto.classList.toggle('active', !!isAuto);
      if (padraoStatus) padraoStatus.classList.toggle('view-hidden', !!isAuto);
      if (speedBox) speedBox.classList.toggle('view-hidden', !!isAuto);
      if (autoBadge) autoBadge.classList.toggle('view-hidden', !isAuto);
      if (autoOpts) autoOpts.classList.toggle('view-hidden', !isAuto);
      if (isAuto) syncAutoScrollOptsUI();
      else syncScrollControlDisplay();
      syncScrollSpeedSuggestionUI();
      syncFloatingScrollControls();
      if (typeof syncStageHudBar === 'function') syncStageHudBar();
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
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
        if (s0 > 0.56 && chordCoverageOk(micChordInfo[0])) {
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
        // [FIX mic v5] Só troca se o acorde candidato estiver soando completo (evita pular com o mizão solto)
        if (!chordCoverageOk(candInfo)) return;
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

    function stopMicAutoScroll(silent, keepMode) {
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
      if (!keepMode) setScrollModeUI(false);
      if (!state.isScrolling) {
        if (!state.zenMode) {
          state.restoreExpandedScrollOnWake = false;
          state.restoreCardOnWake = null;
        }
        setPlayButtonIcon(false);
      }
      syncScrollPopPlaylistNav();
      const dot = $('scroll-pulse-dot');
      if (dot && !state.isScrolling) dot.classList.remove('active');
      const bd = $('ctrl-pop-backdrop');
      if (bd && !state.isScrolling) bd.classList.remove('is-scroll-playing');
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
        setReaderHeaderRevealed(false);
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
        collapseTopBar();
        const cardWasOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
        if (cardWasOpen) {
          // card aberto: mantém a dock visível e o card ancorado acima dela
          showScrollCardLayout();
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

    function clearScrollSubpixelOffset() {
      const stageEl = $('reader-scroll-stage');
      if (stageEl) stageEl.style.transform = '';
      const rv = $('reader-view');
      if (rv) rv.classList.remove('is-auto-scrolling');
    }

    function finishAutoScrollTrack() {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null;
      state.scrollAccumulator = 0;
      state.scrollClockStart = 0;
      state.scrollPausedElapsed = 0;
      state.scrollSmoothedPos = null;
      clearScrollSubpixelOffset();
      updateScrollDebugOverlay();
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
    }

    function beginScrollLoop() {
      state.readerDidScroll = true;
      state.scrollAccumulator = 0;
      state.scrollManualPauseUntil = 0;
      state.scrollManualPointerDown = false;
      state.scrollManualPendingSync = false;

      const rv = $('reader-view');
      if (rv) rv.classList.add('is-auto-scrolling');
      const area = $('reader-scroll-area');
      const stageEl = $('reader-scroll-stage');
      if (!area) return;

      // Garante timeline pronta (sempre construída por eventos, nunca por timer dentro do rAF)
      let tl = state.scrollTimeline;
      if (!tl || tl.songId !== state.currentSongId || !tl.units.length) {
        tl = buildScrollTimeline();
        state.scrollTimeline = tl;
      }

      const startNow = performance.now();
      state.lastFrameTime = startNow;
      state.scrollClockStart = startNow;

      if (state.scrollFollowBpm && tl && tl.units.length) {
        // Início da timeline: parte do scrollTop da primeira unidade clampado em >= 0 (sem limite de 12px)
        const startPos = Math.max(0, tl.startScrollTop);
        if ((state.scrollPausedElapsed || 0) <= 0.01 && area.scrollTop <= startPos + 2) {
          area.scrollTop = Math.floor(startPos);
          state.scrollPausedElapsed = 0;
          state.scrollSmoothedPos = startPos;
        } else {
          // Se o usuário rolou manualmente enquanto estava pausado, ressincroniza pela posição atual
          const expectedAtPaused = sampleTimelineScrollTop(tl, state.scrollPausedElapsed || 0);
          if (Math.abs(area.scrollTop - expectedAtPaused) > 18) {
            state.scrollPausedElapsed = scrollTopToTimelineElapsed(tl, area.scrollTop);
          }
          state.scrollSmoothedPos = area.scrollTop;
        }
      } else {
        // Modo manual (%): parte da posição atual (ou alinha na primeira unidade se estiver no topo)
        if (tl && tl.units.length && area.scrollTop < tl.startScrollTop) {
          area.scrollTop = Math.floor(tl.startScrollTop);
        }
        state.scrollSmoothedPos = area.scrollTop;
      }

      function step(now) {
        if (!state.isScrolling) {
          clearScrollSubpixelOffset();
          return;
        }

        // Sem clamp de 50ms: usa tempo real de relógio para que frames lentos nunca atrasem a posição
        const frameDtMs = Math.max(0, now - state.lastFrameTime);
        state.lastFrameTime = now;

        const maxScroll = Math.max(0, area.scrollHeight - area.clientHeight);
        const curTl = state.scrollTimeline;

        // Pausa temporária de seguimento enquanto o usuário rola manualmente (~1,5s após soltar)
        if (state.scrollManualPointerDown || now < (state.scrollManualPauseUntil || 0)) {
          if (stageEl && stageEl.style.transform) stageEl.style.transform = '';
          state.scrollSmoothedPos = area.scrollTop;
          updateScrollDebugOverlay(
            curTl ? scrollTopToTimelineElapsed(curTl, area.scrollTop) : getCurrentScrollElapsedSec(now),
            area.scrollTop
          );
          state.rafId = requestAnimationFrame(step);
          return;
        }

        // Ao terminar a pausa manual, recalcula elapsed a partir do scrollTop atual (mapeamento inverso)
        if (state.scrollManualPendingSync) {
          state.scrollManualPendingSync = false;
          if (state.scrollFollowBpm && curTl && curTl.units.length) {
            state.scrollPausedElapsed = scrollTopToTimelineElapsed(curTl, area.scrollTop);
          }
          state.scrollClockStart = now;
          state.scrollSmoothedPos = area.scrollTop;
        }

        // MODO SEGUIR BPM (linha do tempo por unidade em relógio real)
        if (state.scrollFollowBpm && curTl && curTl.units.length) {
          const elapsed = getCurrentScrollElapsedSec(now);
          const leadSec = Number(curTl.leadSec) || 0;
          const effElapsed = Math.max(0, elapsed + leadSec);
          const idx = findUnitIndexAtElapsed(curTl, effElapsed);
          state.scrollCurrentUnitIdx = idx;

          const targetPos = sampleTimelineScrollTop(curTl, elapsed);
          const prevSmooth = Number.isFinite(state.scrollSmoothedPos) ? state.scrollSmoothedPos : area.scrollTop;
          // Suavização exponencial dependente do dt real: em frame lento (ex.: 500ms) converge direto ao alvo
          const alpha = frameDtMs > 0 ? (1 - Math.exp(-frameDtMs / SCROLL_FOLLOW_SMOOTH_MS)) : 1;
          const nextPos = prevSmooth + (targetPos - prevSmooth) * alpha;
          state.scrollSmoothedPos = nextPos;

          const clampedPos = Math.max(0, Math.min(maxScroll, nextPos));
          const intPos = Math.floor(clampedPos);
          const fracPos = clampedPos - intPos;
          if (area.scrollTop !== intPos) area.scrollTop = intPos;
          if (stageEl) {
            stageEl.style.transform = `translate3d(0, ${(-fracPos).toFixed(3)}px, 0)`;
          }

          updateScrollDebugOverlay(elapsed, clampedPos);

          const reachedTimelineEnd = effElapsed >= (curTl.totalDurationSec + SCROLL_END_SLACK_SEC);
          const lastUnitStart = curTl.units[curTl.units.length - 1].tStart;
          const atBottom = maxScroll > 0 && clampedPos >= Math.max(0, maxScroll - 2) && effElapsed >= lastUnitStart;
          if (reachedTimelineEnd || atBottom) {
            finishAutoScrollTrack();
            return;
          }
          state.rafId = requestAnimationFrame(step);
          return;
        }

        // MODO MANUAL (%): também em relógio real (sem clamp de 50ms e sem multiplicador de gap)
        const pxPerSec = getScrollPxPerFrame(state.scrollSpeed) * 60;
        const basePos = Number.isFinite(state.scrollSmoothedPos) ? state.scrollSmoothedPos : area.scrollTop;
        const nextManualPos = basePos + pxPerSec * (frameDtMs / 1000);
        state.scrollSmoothedPos = nextManualPos;

        const clampedManual = Math.max(0, Math.min(maxScroll, nextManualPos));
        const intManual = Math.floor(clampedManual);
        const fracManual = clampedManual - intManual;
        if (area.scrollTop !== intManual) area.scrollTop = intManual;
        if (stageEl) {
          stageEl.style.transform = `translate3d(0, ${(-fracManual).toFixed(3)}px, 0)`;
        }

        updateScrollDebugOverlay(
          curTl ? scrollTopToTimelineElapsed(curTl, clampedManual) : 0,
          clampedManual
        );

        const atManualBottom = clampedManual >= Math.max(0, maxScroll - 2);
        if (atManualBottom) {
          finishAutoScrollTrack();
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
    }

    function setPlayButtonIcon(isPlaying) {
      const btn = $('btn-toggle-scroll');
      if (btn) {
        btn.classList.toggle('is-playing', !!isPlaying);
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
      if (typeof syncStageHudBar === 'function') syncStageHudBar();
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
      const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) { navRow.classList.add('view-hidden'); return; }
      const validSongs = getPlayablePlaylistSongs(pl);
      const canPrev = state.currentPlaylistIndex > 0 || (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0);
      const canNext = state.shuffleEnabled ? validSongs.length > 1 : state.currentPlaylistIndex < validSongs.length - 1;
      if (prevBtn) prevBtn.disabled = !canPrev;
      if (nextBtn) nextBtn.disabled = !canNext;
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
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
        setReaderHeaderRevealed(false);
        $('scroll-pulse-dot').classList.add('active');
        syncStageWakeLock();
        collapseTopBar();
        // keepDockOpen: retomar pelo menu compacto NÃO pode esconder o menu; card grande mantém a dock visível
        if (!keepScrollMenuOpen) {
          collapseControlsBar(!keepDockOpen, false);
        }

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
      // Preserva o tempo musical decorrido ao pausar para retomar do ponto exato
      if (state.isScrolling && state.scrollClockStart && !state.scrollManualPendingSync) {
        state.scrollPausedElapsed = getCurrentScrollElapsedSec(performance.now());
      }
      state.scrollClockStart = 0;
      state.scrollManualPointerDown = false;
      state.scrollManualPendingSync = false;
      state.scrollManualPauseUntil = 0;
      state.isScrolling = false;
      state.scrollAccumulator = 0;
      clearScrollSubpixelOffset();
      updateScrollDebugOverlay();
      if (!state.micScrollEnabled) {
        if (!state.zenMode) {
          state.restoreExpandedScrollOnWake = false;
          state.restoreCardOnWake = null;
        }
        const bd = $('ctrl-pop-backdrop');
        if (bd) bd.classList.remove('is-scroll-playing');
      }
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
      syncStageWakeLock();
      if (!state.micScrollEnabled && !state.stageMode && !state.zenMode) {
        const fd = $('floating-controls-dock');
        if (fd && fd.classList.contains('visible')) {
          expandControlsBar();
        }
      }
    }

    // Ao tocar na seta no canto (↑), expande de volta o card de rolagem + dock inferior.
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
          if (typeof rebuildScrollTimelinePreservingProgress === 'function') rebuildScrollTimelinePreservingProgress();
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

      // Controle de pausa por rolagem manual do usuário (touchstart / wheel / pointerdown)
      let manualTouchStartY = 0;
      let manualTouchStartTop = 0;
      let manualTouchMoved = false;
      const beginManualScrollPause = (startY) => {
        if (!state.isScrolling) return;
        manualTouchStartY = Number(startY) || 0;
        manualTouchStartTop = area.scrollTop;
        manualTouchMoved = false;
        state.scrollManualPointerDown = true;
        state.scrollManualPendingSync = true;
        state.scrollManualPauseUntil = performance.now() + SCROLL_MANUAL_PAUSE_MS;
        const stageEl = $('reader-scroll-stage');
        if (stageEl && stageEl.style.transform) stageEl.style.transform = '';
      };
      const endManualScrollPause = () => {
        if (!state.scrollManualPointerDown) return;
        state.scrollManualPointerDown = false;
        // Se foi apenas 1 toque rápido sem rolar (ex.: alternar Modo Zen), não trava a rolagem por 1,5s
        if (!manualTouchMoved && Math.abs(area.scrollTop - manualTouchStartTop) < 3) {
          state.scrollManualPauseUntil = 0;
          state.scrollManualPendingSync = false;
          return;
        }
        state.scrollManualPauseUntil = performance.now() + SCROLL_MANUAL_PAUSE_MS;
        state.scrollManualPendingSync = true;
      };

      area.addEventListener('touchstart', (e) => {
        state.scrollAccumulator = 0;
        if (state.micScrollEnabled) pauseMicForUserScroll();
        if (e.touches.length === 1 && !state.directEditMode && !e.target.closest('button, a, input, select')) {
          beginManualScrollPause(e.touches[0].clientY);
        }
        if (e.touches.length === 2 && !state.directEditMode) {
          state.scrollManualPointerDown = false;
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
        if (e.touches.length === 1 && state.scrollManualPointerDown) {
          if (Math.abs(e.touches[0].clientY - manualTouchStartY) > 6) {
            manualTouchMoved = true;
            state.scrollManualPauseUntil = performance.now() + SCROLL_MANUAL_PAUSE_MS;
          }
        }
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
            if (typeof rebuildScrollTimelinePreservingProgress === 'function') rebuildScrollTimelinePreservingProgress();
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
        endManualScrollPause();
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
            const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
            const validSongs = pl ? getPlayablePlaylistSongs(pl) : [];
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
        endManualScrollPause();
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
        if (state.isScrolling) {
          state.scrollManualPauseUntil = performance.now() + SCROLL_MANUAL_PAUSE_MS;
          state.scrollManualPendingSync = true;
          const stageEl = $('reader-scroll-stage');
          if (stageEl && stageEl.style.transform) stageEl.style.transform = '';
        }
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
        const rv = $('reader-view');
        if (rv) {
          const isDown = currentTop > 36;
          rv.classList.toggle('is-scrolled-down', isDown);
          if (!isDown) {
            if (rv.classList.contains('is-header-revealed')) setReaderHeaderRevealed(false);
          } else if (rv.classList.contains('is-header-revealed') && Math.abs(currentTop - headerRevealedScrollTop) > 20) {
            setReaderHeaderRevealed(false);
          }
        }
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
        if (e.pointerType !== 'touch' && !state.directEditMode && !e.target.closest('button, a, input, select')) {
          beginManualScrollPause(e.clientY);
        }
      }, { passive: true });
      area.addEventListener('pointermove', (e) => {
        if (Math.hypot(e.clientX - zenTapStartX, e.clientY - zenTapStartY) > 10) {
          zenTapMoved = true;
          if (state.scrollManualPointerDown) {
            manualTouchMoved = true;
            state.scrollManualPauseUntil = performance.now() + SCROLL_MANUAL_PAUSE_MS;
          }
        }
      }, { passive: true });
      area.addEventListener('pointerup', () => {
        endManualScrollPause();
      }, { passive: true });
      area.addEventListener('pointercancel', () => {
        endManualScrollPause();
      }, { passive: true });

      // Recalcula a timeline automaticamente quando o layout de #cifra-content ou a tela mudar (debounce ~120ms)
      let _scrollResizeTimer = null;
      const scheduleTimelineResizeRebuild = () => {
        const rv = $('reader-view');
        if (!rv || rv.classList.contains('view-hidden')) return;
        clearTimeout(_scrollResizeTimer);
        _scrollResizeTimer = setTimeout(() => {
          _scrollResizeTimer = null;
          if (typeof rebuildScrollTimelinePreservingProgress === 'function') {
            rebuildScrollTimelinePreservingProgress();
          }
        }, SCROLL_RESIZE_DEBOUNCE_MS);
      };
      if (typeof ResizeObserver !== 'undefined' && cifraEl) {
        const cifraRo = new ResizeObserver(scheduleTimelineResizeRebuild);
        cifraRo.observe(cifraEl);
        // [FIX auto-rolagem] Diagramas de acordes / barra de afinação acima da cifra também deslocam as linhas
        const stageForRo = $('reader-scroll-stage');
        if (stageForRo) cifraRo.observe(stageForRo);
      }
      // [FIX auto-rolagem] Mudança de padding (espaço do topo) não altera o tamanho de nenhum elemento observado:
      // re-mede quando a transição de padding termina.
      area.addEventListener('transitionend', (e) => {
        if (e.target === area && String(e.propertyName || '').indexOf('padding') === 0) {
          scheduleTimelineResizeRebuild();
        }
      });
      window.addEventListener('resize', scheduleTimelineResizeRebuild, { passive: true });
      window.addEventListener('orientationchange', scheduleTimelineResizeRebuild, { passive: true });
      area.addEventListener('click', (e) => {
        if (zenTapMoved || state.directEditMode) return;
        const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
        if (sel) return;
        if (state.stageMode) {
          if (e.target.closest('button, a, input, select, .chord-diagrams-bar, #stage-next-banner, .reader-song-meta-bar, #stage-hud-bar, #stage-side-rail, #stage-font-top-left')) return;
          const sp = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : { scrollMode: 'padrao' });
          if (sp.scrollMode === 'inteligente') {
            if (typeof toggleMicAutoScroll === 'function') toggleMicAutoScroll(true);
            showReaderZoomBadge(state.micScrollEnabled ? 'Escutando' : 'Pausado');
          } else if (state.isScrolling || state.micScrollEnabled) {
            if (state.micScrollEnabled) stopMicAutoScroll(true);
            stopAutoScroll();
            showReaderZoomBadge('Pausado');
          } else {
            startAutoScroll(true, false, false, 0);
            showReaderZoomBadge('Rolando');
          }
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
          return;
        }
        if (e.target.closest('button, a, input, select, .chord-diagrams-bar, #stage-next-banner, .reader-song-meta-bar')) return;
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
        const wakeCard = state.restoreCardOnWake || (state.restoreExpandedScrollOnWake ? 'scroll' : null);
        if (state.zenMode && wakeCard) {
          state.restoreCardOnWake = null;
          state.restoreExpandedScrollOnWake = false;
          state.restoreCompactOnWake = false;
          setReaderZenMode(false);
          if (wakeCard === 'scroll') {
            showScrollCardLayout();
          } else if (typeof openCtrlPop === 'function') {
            openCtrlPop(wakeCard);
          }
          return;
        }
        if (state.zenMode && state.restoreCompactOnWake) {
          setReaderZenMode(false);
          showCompactControlsBar();
          return;
        }
        const dockHidden = $('reader-controls') && $('reader-controls').classList.contains('collapsed');
        const miniHidden = !$('floating-controls-dock') || !$('floating-controls-dock').classList.contains('visible');
        const scrollHidden = !$('scroll-pop') || $('scroll-pop').classList.contains('view-hidden');
        if (!state.zenMode && dockHidden && miniHidden && scrollHidden) {
          if (state.compactControlsActive) {
            showCompactControlsBar();
          } else if (state.isScrolling || state.micScrollEnabled) {
            showScrollCardLayout();
          } else {
            expandControlsBar();
          }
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


    // INIT & EVENT LISTENERS
    document.addEventListener('DOMContentLoaded', async () => {
      initTheme();
      applyPlayerPrefs();
      populateKeyAndCapoSelects();
      await loadData();
      renderHome();
      setupReaderGestures();
      (function initEdgeSwipeGestures() {
        let sx = 0, sy = 0, activeKind = '';
        document.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) { activeKind = ''; return; }
          if (e.target.closest('input[type="range"], .chord-diagrams-bar, .tabs-bar')) { activeKind = ''; return; }
          const t = e.touches[0];
          sx = t.clientX;
          sy = t.clientY;
          const dr = $('side-drawer');
          const cfg = $('settings-modal');
          if (cfg && cfg.classList.contains('open')) {
            activeKind = 'close-settings';
          } else if (dr && dr.classList.contains('open')) {
            activeKind = 'close-drawer';
          } else {
            const homeVis = $('home-view') && !$('home-view').classList.contains('view-hidden');
            const homeSearching = $('home-view') && $('home-view').classList.contains('is-repertoire-searching');
            const anyOverlay =
              (typeof tunerState !== 'undefined' && tunerState.open) ||
              (typeof metronomeState !== 'undefined' && metronomeState.open) ||
              !!document.querySelector('.modal-overlay:not(.view-hidden)');
            if (homeVis && !homeSearching && !anyOverlay && sx <= 26) {
              activeKind = state.stageMode ? 'exit-stage-mode' : 'open-drawer';
            } else {
              activeKind = '';
            }
          }
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
          if (!activeKind || !e.changedTouches || !e.changedTouches[0]) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - sx;
          const dy = t.clientY - sy;
          const kind = activeKind;
          activeKind = '';
          if (Math.abs(dx) < 54 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
          if (kind === 'exit-stage-mode' && dx > 54) {
            if (typeof confirmExitStageMode === 'function') confirmExitStageMode(false);
          } else if (kind === 'open-drawer' && dx > 54) {
            openSideDrawer();
            if (typeof cmHaptic === 'function') cmHaptic(8);
          } else if (kind === 'close-drawer' && dx < -54) {
            closeSideDrawer(false);
          } else if (kind === 'close-settings' && dx < -54) {
            if (typeof currentSettingsSection !== 'undefined' && currentSettingsSection !== 'main' && typeof setSettingsSection === 'function') {
              setSettingsSection('main', 'back');
              if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
            } else {
              closeSettingsModal(false);
            }
          }
        }, { passive: true });
      })();
      setupPWA();
      await fetchServerGoogleClientId();
      updateGoogleDriveUI();
      if (hasValidGoogleToken()) {
        scheduleSilentGoogleRefresh();
        if (!state.syncPrefs || state.syncPrefs.syncOnOpen !== false) {
          syncFromGoogleDrive(false);
        }
      } else if (gdriveState.userEmail) {
        const refreshed = await trySilentGoogleRefresh();
        if (refreshed && (!state.syncPrefs || state.syncPrefs.syncOnOpen !== false)) {
          syncFromGoogleDrive(false);
        }
      }

      document.addEventListener('visibilitychange', async () => {
        if (document.hidden) return;
        if (state.micScrollEnabled && micCtx && micCtx.state === 'suspended') {
          micCtx.resume().catch(() => {});
        }
        if (typeof metronomeState !== 'undefined' && metronomeState.running && metronomeState.audioCtx && metronomeState.audioCtx.state === 'suspended') {
          metronomeState.audioCtx.resume().catch(() => {});
        }
        if (gdriveState.userEmail && !hasValidGoogleToken()) {
          await trySilentGoogleRefresh();
        }
        if ((!state.syncPrefs || state.syncPrefs.syncOnResume !== false) && hasValidGoogleToken()) {
          syncFromGoogleDrive(false);
        }
      });

      // Drawer & Home Dock
      $('btn-open-drawer').addEventListener('click', openSideDrawer);
      const navigateToHomeAllTab = () => {
        if (typeof closeMetronomeView === 'function' && (
          (typeof metronomeState !== 'undefined' && metronomeState.open) ||
          ($('metronome-view') && !$('metronome-view').classList.contains('view-hidden'))
        )) {
          closeMetronomeView();
        }
        if (typeof closeTunerView === 'function' && (
          (typeof tunerState !== 'undefined' && tunerState.open) ||
          ($('tuner-view') && !$('tuner-view').classList.contains('view-hidden'))
        )) {
          closeTunerView();
        }
        if (typeof closeSideDrawer === 'function') closeSideDrawer();
        if (typeof closeSettingsModal === 'function' && $('settings-modal') && $('settings-modal').classList.contains('open')) {
          closeSettingsModal();
        }
        if (typeof closeAccountModal === 'function') closeAccountModal();
        if (typeof closePlaylistSettingsModal === 'function') closePlaylistSettingsModal();
        if (typeof closeRecentSettingsModal === 'function') closeRecentSettingsModal();
        if (typeof closeCustomTabModal === 'function') closeCustomTabModal();
        if (typeof closePlaylistViewModal === 'function') closePlaylistViewModal();
        if (typeof closeQueueBuilderModal === 'function') closeQueueBuilderModal();
        if (typeof closeOnlineModal === 'function') closeOnlineModal();
        if ($('home-view') && $('home-view').classList.contains('is-repertoire-searching')) {
          if (typeof exitRepertoireSearchMode === 'function') {
            exitRepertoireSearchMode(true);
          } else {
            $('home-view').classList.remove('is-repertoire-searching');
            if ($('home-search')) $('home-search').value = '';
            if ($('home-search-popup')) $('home-search-popup').classList.add('view-hidden');
            if ($('home-search-backdrop')) $('home-search-backdrop').classList.add('view-hidden');
            if ($('home-cancel-search')) $('home-cancel-search').classList.add('view-hidden');
            state.searchQuery = '';
          }
        }
        const needTabReset = state.activeTab !== 'Todas' || !!state.homeGroupFilter || !!state.tabsExpanded || !!state.tabsReorderMode;
        state.activeTab = 'Todas';
        state.homeGroupFilter = null;
        state.tabsExpanded = false;
        state.tabsReorderMode = false;
        if (needTabReset && typeof renderHome === 'function') {
          renderHome({ skipEntryAnim: true });
        }
        const mainEl = $('home-content');
        if (mainEl && mainEl.scrollTop > 0) {
          try { mainEl.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { mainEl.scrollTop = 0; }
        }
        if (window.scrollY > 0) {
          try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
        }
        if (typeof cmHaptic === 'function') cmHaptic(6);
      };

      if ($('btn-home-dock-home')) {
        $('btn-home-dock-home').addEventListener('click', (e) => {
          e.stopPropagation();
          navigateToHomeAllTab();
        });
      }
      initTunerListeners();
      if (typeof initMetronomeListeners === 'function') initMetronomeListeners();
      if (typeof syncOfflineStatusUI === 'function') {
        syncOfflineStatusUI();
        window.addEventListener('online', syncOfflineStatusUI);
        window.addEventListener('offline', syncOfflineStatusUI);
      }
      if ($('btn-home-tuner')) {
        $('btn-home-tuner').addEventListener('click', () => {
          if ($('home-view') && $('home-view').classList.contains('is-repertoire-searching') && typeof exitRepertoireSearchMode === 'function') {
            exitRepertoireSearchMode(true, true);
          }
          if (typeof metronomeState !== 'undefined' && metronomeState.open && typeof closeMetronomeView === 'function') {
            closeMetronomeView(true);
          }
        }, true);
      }
      if ($('btn-home-metronome')) {
        $('btn-home-metronome').addEventListener('click', () => {
          if ($('home-view') && $('home-view').classList.contains('is-repertoire-searching') && typeof exitRepertoireSearchMode === 'function') {
            exitRepertoireSearchMode(true, true);
          }
          if (typeof tunerState !== 'undefined' && tunerState.open && typeof closeTunerView === 'function') {
            closeTunerView(true);
          }
          if (typeof openMetronomeView === 'function') openMetronomeView();
        });
      }
      if ($('btn-home-account')) {
        $('btn-home-account').addEventListener('click', () => {
          openAccountModal();
        });
      }
      if ($('btn-close-account-modal')) {
        $('btn-close-account-modal').addEventListener('click', closeAccountModal);
      }
      if ($('account-modal')) {
        $('account-modal').addEventListener('click', (e) => {
          if (e.target === $('account-modal')) closeAccountModal();
        });
      }
      if ($('btn-acc-connect')) {
        $('btn-acc-connect').addEventListener('click', () => {
          connectGoogleDrive(false);
        });
      }
      if ($('btn-acc-sync')) {
        $('btn-acc-sync').addEventListener('click', async () => {
          const ok = await pushToGoogleDriveNow(true);
          if (!ok && hasValidGoogleToken()) {
            await syncFromGoogleDrive(true);
          }
          syncAccountModalUI();
        });
      }
      if ($('btn-acc-disconnect')) {
        $('btn-acc-disconnect').addEventListener('click', () => {
          disconnectGoogleDrive();
          syncAccountModalUI();
        });
      }
      if ($('btn-acc-open-sync-cfg')) {
        $('btn-acc-open-sync-cfg').addEventListener('click', () => {
          closeAccountModal('replace');
          openSettingsModal('sync');
        });
      }
      if ($('acc-modal-avatar')) {
        $('acc-modal-avatar').addEventListener('error', () => {
          $('acc-modal-avatar').classList.add('view-hidden');
          if ($('acc-modal-icon')) $('acc-modal-icon').classList.remove('view-hidden');
        });
      }
      if ($('home-dock-account-avatar')) {
        $('home-dock-account-avatar').addEventListener('error', () => {
          $('home-dock-account-avatar').classList.add('view-hidden');
          if ($('home-dock-account-icon')) $('home-dock-account-icon').classList.remove('view-hidden');
        });
      }
      $('btn-close-drawer').addEventListener('click', () => closeSideDrawer(false));
      $('drawer-backdrop').addEventListener('click', () => closeSideDrawer(false));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if ($('cm-dialog-modal') && !$('cm-dialog-modal').classList.contains('view-hidden')) {
            closeCmDialog();
            return;
          }
          const cfgModal = $('settings-modal');
          if (cfgModal && cfgModal.classList.contains('open')) {
            closeSettingsModal();
            return;
          }
          closeSideDrawer();
          closeAccountModal();
          if (typeof closePlaylistSettingsModal === 'function') closePlaylistSettingsModal();
          if (typeof closeRecentSettingsModal === 'function') closeRecentSettingsModal();
          if (typeof closeCustomTabModal === 'function') closeCustomTabModal();
          if (state.tabsReorderMode && typeof exitHomeTabsReorderMode === 'function') exitHomeTabsReorderMode();
          if (typeof closePlaylistPlayModePopup === 'function') closePlaylistPlayModePopup();
          if (typeof closePlaylistRenamePopup === 'function') closePlaylistRenamePopup();
          if (typeof metronomeState !== 'undefined' && metronomeState.open) closeMetronomeView();
          if (tunerState.open) closeTunerView();
          if (state.zenMode && typeof setReaderZenMode === 'function') {
            setReaderZenMode(false);
            return;
          }
          const homeVisEsc = $('home-view') && !$('home-view').classList.contains('view-hidden');
          const anyModalEsc = !!document.querySelector('.modal-overlay:not(.view-hidden)');
          if (homeVisEsc && !anyModalEsc && state.stageMode && typeof confirmExitStageMode === 'function') {
            confirmExitStageMode(false);
            return;
          }
        }
        if (!$('song-modal').classList.contains('view-hidden') && !$('ed-visual-pane').classList.contains('view-hidden') && state.selectedChordRef) {
          if (e.key === 'ArrowLeft') { e.preventDefault(); shiftSelectedChord(-1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); shiftSelectedChord(1); }
          return;
        }

        // PEDAL BLUETOOTH & ATALHOS DE TECLADO NO LEITOR
        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        if (!readerOpen || state.directEditMode) return;
        const activeTag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select' || (document.activeElement && document.activeElement.isContentEditable)) return;
        const anyBlockingOverlay =
          ($('chord-modal') && !$('chord-modal').classList.contains('view-hidden')) ||
          ($('song-modal') && !$('song-modal').classList.contains('view-hidden')) ||
          ($('cm-dialog-modal') && !$('cm-dialog-modal').classList.contains('view-hidden')) ||
          ($('stage-mode-modal') && !$('stage-mode-modal').classList.contains('view-hidden')) ||
          (typeof tunerState !== 'undefined' && tunerState.open) ||
          (typeof metronomeState !== 'undefined' && metronomeState.open);
        if (anyBlockingOverlay) return;

        const scrollArea = $('reader-scroll-area');
        if (e.code === 'Space' || e.key === ' ') {
          e.preventDefault();
          const isAutoMode = $('btn-mode-auto') && $('btn-mode-auto').classList.contains('active');
          if (isAutoMode) {
            if (state.micScrollEnabled) stopMicAutoScroll(false);
            else toggleMicAutoScroll(true);
          } else {
            if (state.isScrolling) {
              state.scrollPausedInDock = true;
              stopAutoScroll();
              syncFloatingScrollControls();
            } else {
              startAutoScroll(true, false, true);
            }
          }
        } else if (e.key === 'PageDown' || e.key === 'ArrowDown') {
          if (!scrollArea) return;
          e.preventDefault();
          const maxScroll = Math.max(0, scrollArea.scrollHeight - scrollArea.clientHeight);
          if (state.stageMode && state.stageScrollMode === 'pedal' && state.currentPlaylistId && scrollArea.scrollTop >= Math.max(0, maxScroll - 6)) {
            const nextBtn = $('btn-mini-pl-next');
            if (nextBtn && !nextBtn.disabled) { nextBtn.click(); return; }
          }
          const stepPx = Math.max(140, Math.round(scrollArea.clientHeight * 0.58));
          scrollArea.scrollBy({ top: stepPx, behavior: 'smooth' });
        } else if (e.key === 'PageUp' || e.key === 'ArrowUp') {
          if (!scrollArea) return;
          e.preventDefault();
          const stepPx = Math.max(140, Math.round(scrollArea.clientHeight * 0.58));
          scrollArea.scrollBy({ top: -stepPx, behavior: 'smooth' });
        } else if (e.key === 'ArrowRight' && state.currentPlaylistId) {
          e.preventDefault();
          const nextBtn = $('btn-mini-pl-next');
          if (nextBtn && !nextBtn.disabled) nextBtn.click();
        } else if (e.key === 'ArrowLeft' && state.currentPlaylistId) {
          e.preventDefault();
          const prevBtn = $('btn-mini-pl-prev');
          if (prevBtn && !prevBtn.disabled) prevBtn.click();
        } else if (e.key === 'Home' && scrollArea) {
          e.preventDefault();
          stopStageNextCountdown();
          scrollArea.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          setScrollSpeed((Number(state.scrollSpeed) || 30) + 2);
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          setScrollSpeed((Number(state.scrollSpeed) || 30) - 2);
        } else if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault();
          if (typeof toggleReaderZenMode === 'function') toggleReaderZenMode();
        }
      });

      $('drawer-new-song').addEventListener('click', () => { closeSideDrawer('replace'); openSongModal(null); });
      if ($('btn-header-new-song')) {
        $('btn-header-new-song').addEventListener('click', () => openSongModal(null));
      }
      $('drawer-new-playlist').addEventListener('click', () => { closeSideDrawer('replace'); openPlaylistModal(null); });

      let importIntoEditor = false;
      $('drawer-import-file').addEventListener('click', () => {
        closeSideDrawer();
        importIntoEditor = false;
        $('file-import-input').value = '';
        $('file-import-input').click();
      });
      $('ed-import-btn').addEventListener('click', () => {
        importIntoEditor = true;
        $('file-import-input').value = '';
        $('file-import-input').click();
      });
      $('file-import-input').addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) handleFileImport(e.target.files[0], importIntoEditor);
      });

      $('drawer-export-json').addEventListener('click', () => {
        closeSideDrawer();
        const blob = new Blob([JSON.stringify({ songs: state.songs, playlists: state.playlists }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ciframaster-backup.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Backup JSON exportado!');
      });

      if ($('drawer-export-zip')) {
        $('drawer-export-zip').addEventListener('click', () => {
          closeSideDrawer();
          if (!state.songs.length || typeof buildZipBlob !== 'function') {
            showToast('Nenhuma cifra para exportar.', 'error');
            return;
          }
          const slugify = (s) => String(s || 'sem-nome')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9 _-]+/g, '')
            .trim()
            .replace(/\s+/g, '-') || 'cifra';
          const usedPaths = new Set();
          const entries = state.songs.map((s) => {
            const folder = slugify(s.style || 'Outros');
            const baseName = slugify(`${s.title || 'Cifra'}-${s.artist || ''}`);
            let path = `${folder}/${baseName}.txt`;
            let n = 2;
            while (usedPaths.has(path.toLowerCase())) {
              path = `${folder}/${baseName}-${n++}.txt`;
            }
            usedPaths.add(path.toLowerCase());
            const tunMeta = s.tuning && typeof getSongTuningMeta === 'function' ? getSongTuningMeta(s.tuning) : null;
            const head = [
              `${s.title || 'Sem título'} — ${s.artist || 'Artista'}`,
              `Tom: ${s.key || 'C'}${Number(s.capo || 0) > 0 ? ` | Capo: ${s.capo}ª casa` : ''}${tunMeta && s.tuning ? ` | Afinação: ${tunMeta.shortLabel}` : ''}${Number(s.bpm || 0) >= 30 ? ` | ${s.bpm} BPM` : ''}`,
              s.notes ? `Nota: ${s.notes}` : '',
              s.refUrl ? `Referência: ${s.refUrl}` : '',
              '='.repeat(42),
              ''
            ].filter(Boolean).join('\n');
            return { name: path, content: head + '\n' + String(s.content || '').trim() + '\n' };
          });
          const blob = buildZipBlob(entries);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'ciframaster-cifras-txt.zip';
          a.click();
          URL.revokeObjectURL(url);
          showToast(`${entries.length} cifra(s) exportadas em ZIP!`, 'success');
        });
      }

      $('drawer-import-json').addEventListener('click', () => {
        closeSideDrawer();
        $('json-import-input').value = '';
        $('json-import-input').click();
      });
      $('json-import-input').addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          const data = JSON.parse(await f.text());
          const impSongs = Array.isArray(data.songs) ? data.songs : null;
          const impPls = Array.isArray(data.playlists) ? data.playlists : null;
          if (!impSongs && !impPls) {
            showToast('Arquivo JSON inválido.', 'error');
            return;
          }
          const songCount = impSongs ? impSongs.length : 0;
          const plCount = impPls ? impPls.length : 0;
          const mode = await cmChoice(
            'Importar backup JSON',
            `O arquivo contém ${songCount} cifra(s) e ${plCount} setlist(s). Como deseja importar?`,
            [
              { label: 'Mesclar com o repertório atual (recomendado)', value: 'merge', primary: true },
              { label: 'Substituir todo o repertório', value: 'replace', danger: true }
            ]
          );
          if (!mode) return;
          if (mode === 'merge') {
            const existingSongIds = new Set(state.songs.map(s => s.id));
            let addedSongs = 0;
            (impSongs || []).forEach(s => {
              if (!s || !s.id) return;
              if (!existingSongIds.has(s.id)) {
                state.songs.push(ensureSongOriginals({ ...s }));
                existingSongIds.add(s.id);
                addedSongs++;
              } else {
                const idx = state.songs.findIndex(x => x.id === s.id);
                if (idx >= 0 && Number(s.updatedAt || 0) > Number(state.songs[idx].updatedAt || 0)) {
                  state.songs[idx] = ensureSongOriginals({ ...s });
                }
              }
            });
            const existingPlIds = new Set(state.playlists.map(p => p.id));
            let addedPls = 0;
            (impPls || []).forEach(p => {
              if (!p || !p.id) return;
              if (!existingPlIds.has(p.id)) {
                state.playlists.push({ ...p, songIds: Array.isArray(p.songIds) ? p.songIds.filter(id => existingSongIds.has(id)) : [] });
                existingPlIds.add(p.id);
                addedPls++;
              } else {
                const cur = state.playlists.find(x => x.id === p.id);
                if (cur && Array.isArray(p.songIds)) {
                  const setIds = new Set(cur.songIds || []);
                  p.songIds.forEach(id => { if (existingSongIds.has(id) && !setIds.has(id)) cur.songIds.push(id); });
                }
              }
            });
            saveData();
            renderHome();
            showToast(`Mesclado: +${addedSongs} cifra(s) e +${addedPls} setlist(s)`, 'success');
          } else {
            if (impSongs) state.songs = impSongs.map(ensureSongOriginals);
            if (impPls) state.playlists = impPls;
            saveData();
            renderHome();
            showToast('Backup JSON restaurado!', 'success');
          }
        } catch {
          showToast('Arquivo JSON inválido.', 'error');
        }
      });

      if ($('drawer-google-connect')) {
        $('drawer-google-connect').addEventListener('click', () => {
          connectGoogleDrive(false);
        });
      }
      if ($('drawer-google-sync')) {
        $('drawer-google-sync').addEventListener('click', async () => {
          closeSideDrawer();
          const ok = await pushToGoogleDriveNow(true);
          if (!ok && hasValidGoogleToken()) {
            await syncFromGoogleDrive(true);
          }
        });
      }
      if ($('drawer-google-disconnect')) {
        $('drawer-google-disconnect').addEventListener('click', () => {
          disconnectGoogleDrive();
        });
      }

      initSettingsListeners();
      if ($('drawer-toggle-theme')) {
        $('drawer-toggle-theme').addEventListener('click', () => { toggleTheme(); });
      }
      if ($('btn-header-toggle-theme')) {
        $('btn-header-toggle-theme').addEventListener('click', (e) => { e.stopPropagation(); toggleTheme(); });
      }
      $('drawer-force-update').addEventListener('click', async () => {
        closeSideDrawer();
        showToast('Atualizando aplicativo...');
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.unregister()));
          }
        } catch (e) {}
        location.reload();
      });

      initHomeSearchListeners();
      // Reader controls
      $('btn-back-home').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeReader(false);
      });
      if ($('btn-dock-home')) {
        $('btn-dock-home').addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          state.activeTab = 'Todas';
          state.homeGroupFilter = null;
          closeReader(false);
          if (typeof navigateToHomeAllTab === 'function') navigateToHomeAllTab();
        });
      }
      $('cifra-content').addEventListener('click', (e) => {
        const el = e.target.closest('.chord-clickable');
        if (!el) return;
        if (state.micScrollEnabled) { micResyncToChord(el); return; }
        if (state.stageMode && state.stageLockChords && !state.directEditMode) return;
        const lineIdx = parseInt(el.dataset.line, 10);
        const occIdx = parseInt(el.dataset.occ, 10);
        const chord = el.dataset.chord || el.textContent.trim();
        openChordModal(lineIdx, occIdx, chord);
      });
      if ($('reader-song-meta-bar')) {
        $('reader-song-meta-bar').addEventListener('click', (e) => {
          const tunerBtn = e.target.closest('[data-meta-tuner]');
          if (tunerBtn) {
            e.stopPropagation();
            if (typeof openTunerView === 'function') openTunerView(tunerBtn.dataset.metaTuner || 'guitar_std');
            return;
          }
          const noteBtn = e.target.closest('[data-meta-edit-note]');
          if (noteBtn && state.currentSongId) {
            e.stopPropagation();
            openSongModal(state.currentSongId);
            setTimeout(() => { if ($('ed-notes')) $('ed-notes').focus(); }, 80);
          }
        });
      }
      ['reader-chord-diagrams-inline', 'reader-chord-diagrams-fixed'].forEach(id => {
        const box = $(id);
        if (!box) return;
        box.addEventListener('click', (e) => {
          const card = e.target.closest('.chord-mini-card');
          if (!card) return;
          e.stopPropagation();
          const lineIdx = parseInt(card.dataset.line, 10) || 0;
          const occIdx = parseInt(card.dataset.occ, 10) || 0;
          const chord = card.dataset.miniChord || '';
          if (chord) openChordModal(lineIdx, occIdx, chord, { fromDiagramBar: true });
        });
      });
      $('btn-close-chord-modal').addEventListener('click', () => closeChordModal());
      const triggerActiveChordSound = () => {
        if (!activeChordModalCtx || !Array.isArray(activeChordModalCtx.voicings) || !activeChordModalCtx.voicings.length) return;
        const frets = activeChordModalCtx.voicings[activeChordModalCtx.varIdx] || activeChordModalCtx.voicings[0];
        const capo = activeChordModalCtx.isOnline
          ? Number((state.selectedOnlineSong && state.selectedOnlineSong.capo) || 0)
          : Number(state.liveCapo || 0);
        if (typeof playChordStrum === 'function') playChordStrum(frets, capo);
      };
      if ($('btn-chord-play-sound')) {
        $('btn-chord-play-sound').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerActiveChordSound();
        });
      }
      if ($('chord-svg-container')) {
        $('chord-svg-container').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerActiveChordSound();
        });
      }
      $('btn-chord-var-prev').addEventListener('click', () => {
        if (!activeChordModalCtx || activeChordModalCtx.voicings.length < 2) return;
        const len = activeChordModalCtx.voicings.length;
        activeChordModalCtx.varIdx = (activeChordModalCtx.varIdx - 1 + len) % len;
        updateChordModalDiagram($('chord-replace-input').value.trim() || activeChordModalCtx.originalDisplayChord);
      });
      $('btn-chord-var-next').addEventListener('click', () => {
        if (!activeChordModalCtx || activeChordModalCtx.voicings.length < 2) return;
        const len = activeChordModalCtx.voicings.length;
        activeChordModalCtx.varIdx = (activeChordModalCtx.varIdx + 1) % len;
        updateChordModalDiagram($('chord-replace-input').value.trim() || activeChordModalCtx.originalDisplayChord);
      });
      $('chord-replace-input').addEventListener('input', (e) => {
        if (!activeChordModalCtx) return;
        activeChordModalCtx.varIdx = 0;
        const val = e.target.value.trim();
        if (val) updateChordModalDiagram(val);
      });
      $('btn-chord-replace-one').addEventListener('click', () => applyChordReplacement(false));
      $('btn-chord-replace-all').addEventListener('click', () => applyChordReplacement(true));
      if ($('btn-chord-toggle-replace')) {
        $('btn-chord-toggle-replace').addEventListener('click', (e) => {
          e.stopPropagation();
          const panel = $('chord-replace-panel');
          if (!panel) return;
          const open = panel.classList.toggle('view-hidden') === false;
          $('btn-chord-toggle-replace').classList.toggle('is-active', open);
          if (open && activeChordModalCtx && typeof renderChordModalReplacePills === 'function') {
            renderChordModalReplacePills($('chord-replace-input').value.trim() || activeChordModalCtx.originalDisplayChord);
          }
        });
      }
      let pendingInlineTap = null;

      {
        $('btn-open-capo-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('capo'); });
        $('btn-open-key-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('key'); });
        $('btn-open-scroll-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('scroll'); });
        $('btn-close-capo-pop').addEventListener('click', closeCtrlPops);
        $('btn-close-key-pop').addEventListener('click', closeCtrlPops);
        $('ctrl-pop-backdrop').addEventListener('click', () => closeCtrlPops(false, false, true));
        $('btn-key-cancel').addEventListener('click', cancelCtrlPopChanges);
        $('btn-key-reset-icon').addEventListener('click', restoreLiveKey);
        $('btn-capo-cancel').addEventListener('click', cancelCtrlPopChanges);
        $('btn-capo-reset-icon').addEventListener('click', restoreLiveCapo);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCtrlPops(); });
      }

      if ($('btn-open-adjust-pop')) {
        $('btn-open-adjust-pop').addEventListener('click', (e) => {
          e.stopPropagation();
          state._adjustReturnSubView = 'main';
          toggleCtrlPop('adjust');
        });
      }
      if ($('btn-close-adjust-pop')) {
        $('btn-close-adjust-pop').addEventListener('click', closeCtrlPops);
      }
      if ($('btn-adjust-open-hide')) {
        $('btn-adjust-open-hide').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setAdjustSubView === 'function') setAdjustSubView('hide');
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
        });
      }
      if ($('btn-adjust-simplify-expand')) {
        $('btn-adjust-simplify-expand').addEventListener('click', (e) => {
          e.stopPropagation();
          const card = $('adjust-simplify-row');
          const willOpen = !(card && card.classList.contains('is-open'));
          if (typeof setAdjustSimplifyExpanded === 'function') setAdjustSimplifyExpanded(willOpen);
        });
      }
      if ($('adjust-simplify-song-toggle')) {
        $('adjust-simplify-song-toggle').addEventListener('change', (e) => {
          const song = state.songs.find(s => s.id === state.currentSongId);
          if (!song) return;
          const hasMainAlt = typeof songHasSavedMainVersion === 'function' ? songHasSavedMainVersion(song) : false;
          if (song.activeVersionType === 'simplified' && !hasMainAlt) return;
          const on = !!e.target.checked;
          if (on) {
            song.useSimplified = true;
          } else if (state.simplifyAll || (song.activeVersionType === 'simplified' && hasMainAlt)) {
            song.useSimplified = false;
          } else {
            delete song.useSimplified;
          }
          if (typeof touchSong === 'function') touchSong(song);
          if (typeof saveData === 'function') saveData();
          if (typeof renderReader === 'function') renderReader();
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
          const hasSavedSimp = !!(song.altVersions && song.altVersions.simplified && song.altVersions.simplified.content);
          showToast(
            on
              ? (hasSavedSimp ? 'Versão simplificada ativada nesta música!' : 'Cifra simplificada nesta música!')
              : 'Versão original restaurada nesta música!'
          );
        });
      }
      if ($('adjust-simplify-all-toggle')) {
        $('adjust-simplify-all-toggle').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          state.simplifyAll = on;
          state.songs.forEach(s => { delete s.useSimplified; });
          if (typeof saveFontPrefs === 'function') saveFontPrefs();
          if (typeof saveData === 'function') saveData();
          if (typeof renderReader === 'function') renderReader();
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
          showToast(
            on
              ? 'Simplificação ativada para todo o repertório!'
              : 'Versão original restaurada em todo o repertório!'
          );
        });
      }
      if ($('adjust-diagrams-tworows-toggle')) {
        $('adjust-diagrams-tworows-toggle').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          if (typeof applyChordDiagramsTwoRows === 'function') applyChordDiagramsTwoRows(on, true);
        });
      }
      if ($('adjust-diagrams-sticky-toggle')) {
        $('adjust-diagrams-sticky-toggle').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          state.chordDiagramsPosition = on ? 'fixed' : 'scroll';
          try { localStorage.setItem('ciframaster_diagrams_pos', state.chordDiagramsPosition); } catch (err) {}
          if (typeof saveData === 'function') saveData();
          if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
          if (typeof renderReader === 'function') renderReader();
          if (typeof syncReaderTopLayout === 'function') syncReaderTopLayout();
        });
      }
      if ($('adjust-metronome-toggle')) {
        $('adjust-metronome-toggle').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          if (typeof setMetronomeShowInReader === 'function') setMetronomeShowInReader(on);
        });
      }
      if ($('btn-adjust-open-tuner')) {
        $('btn-adjust-open-tuner').addEventListener('click', (e) => {
          e.stopPropagation();
          const song = state.songs.find(s => s.id === state.currentSongId);
          const meta = (song && song.tuning && typeof getSongTuningMeta === 'function')
            ? getSongTuningMeta(song.tuning)
            : { presetId: 'guitar_std' };
          const hadCtrlPop = typeof navStack !== 'undefined' && navStack[navStack.length - 1] === 'ctrl-pop';
          closeCtrlPops(true, true);
          if (hadCtrlPop && typeof markNavReplace === 'function') markNavReplace('ctrl-pop');
          if (typeof openTunerView === 'function') openTunerView(meta.presetId || 'guitar_std');
        });
      }
      if ($('adjust-twocol-toggle')) {
        $('adjust-twocol-toggle').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          state.playerPrefs = Object.assign({}, state.playerPrefs || loadPlayerPrefs(), { twoColumns: on });
          savePlayerPrefs();
          applyPlayerPrefs();
          if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
          renderReader();
        });
      }
      if ($('btn-adjust-export')) {
        $('btn-adjust-export').addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = state.currentSongId;
          closeCtrlPops();
          if (sid && typeof exportOrShareSongById === 'function') exportOrShareSongById(sid, true);
        });
      }
      if ($('btn-adjust-back')) {
        $('btn-adjust-back').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setAdjustSubView === 'function') setAdjustSubView('main');
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
        });
      }
      ['diagrams', 'intro', 'tabs', 'chords', 'sections', 'header', 'headerScroll'].forEach(kind => {
        const row = $('adjust-vis-row-' + kind);
        const rowHead = row ? row.querySelector('.adjust-vis-row-head') : $('btn-adjust-vis-' + kind);
        if (!rowHead) return;
        rowHead.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof toggleAdjustVisibilityItem === 'function') toggleAdjustVisibilityItem(kind);
        });
      });
      if ($('btn-adjust-inline-once')) {
        $('btn-adjust-inline-once').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('once');
        });
      }
      if ($('btn-adjust-inline-always')) {
        $('btn-adjust-inline-always').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('always');
        });
      }
      if ($('btn-adjust-inline-all')) {
        $('btn-adjust-inline-all').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('all');
        });
      }
      // Remove foco residual de botões após toque (evita ficar selecionado/colorido após fechar cards/menus)
      document.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
        const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"], label') : null;
        if (btn && typeof btn.blur === 'function') {
          setTimeout(() => { try { btn.blur(); } catch (_) {} }, 0);
        }
      }, { passive: true, capture: true });

      document.querySelectorAll('#adjust-hide-scope-bar [data-hide-scope]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setAdjustHideScope === 'function') setAdjustHideScope(btn.dataset.hideScope);
        });
      });

      if ($('btn-adjust-scope-once')) {
        $('btn-adjust-scope-once').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('once');
        });
      }
      if ($('btn-adjust-scope-always')) {
        $('btn-adjust-scope-always').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('always');
        });
      }
      if ($('btn-adjust-scope-all')) {
        $('btn-adjust-scope-all').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof applyAdjustHideScope === 'function') applyAdjustHideScope('all');
        });
      }
      if ($('btn-adjust-scope-cancel')) {
        $('btn-adjust-scope-cancel').addEventListener('click', (e) => {
          e.stopPropagation();
          state.pendingAdjustHideKind = null;
          state._adjustReturnSubView = 'hide';
          openCtrlPop('adjust');
        });
      }
      if ($('btn-close-adjust-scope')) {
        $('btn-close-adjust-scope').addEventListener('click', closeCtrlPops);
      }
      if ($('btn-adjust-edit-direct')) {
        $('btn-adjust-edit-direct').addEventListener('click', (e) => {
          e.stopPropagation();
          stopAutoScroll();
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          hideInlineTapUI();
          const hadCtrlPop = typeof navStack !== 'undefined' && navStack[navStack.length - 1] === 'ctrl-pop';
          closeCtrlPops(true);
          if (hadCtrlPop && typeof markNavReplace === 'function') markNavReplace('ctrl-pop');
          setDirectEditMode('lyrics');
        });
      }

      if ($('btn-reader-zoom-reset')) {
        $('btn-reader-zoom-reset').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize(DEFAULT_FONT_SIZE, true);
          showFontLivePill(formatPxLabel(DEFAULT_FONT_SIZE));
          if (typeof triggerAdjustFontFocus === 'function') triggerAdjustFontFocus();
        });
      }
      if ($('btn-reader-zoom-down')) {
        $('btn-reader-zoom-down').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) - 1, true);
          showFontLivePill(formatPxLabel(state.fontSize));
          if (typeof triggerAdjustFontFocus === 'function') triggerAdjustFontFocus();
        });
      }
      if ($('btn-reader-zoom-up')) {
        $('btn-reader-zoom-up').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) + 1, true);
          showFontLivePill(formatPxLabel(state.fontSize));
          if (typeof triggerAdjustFontFocus === 'function') triggerAdjustFontFocus();
        });
      }
      if ($('btn-diagram-zoom-reset')) {
        $('btn-diagram-zoom-reset').addEventListener('click', (e) => {
          e.stopPropagation();
          applyChordDiagramsScale(DEFAULT_DIAGRAM_SCALE, true);
          showFontLivePill('Formas ' + formatDiagramScaleLabel(getChordDiagramsScale()));
          if (typeof triggerAdjustDiagramFocus === 'function') triggerAdjustDiagramFocus();
        });
      }
      if ($('btn-diagram-zoom-down')) {
        $('btn-diagram-zoom-down').addEventListener('click', (e) => {
          e.stopPropagation();
          applyChordDiagramsScale(getChordDiagramsScale() - DIAGRAM_SCALE_STEP, true);
          showFontLivePill('Formas ' + formatDiagramScaleLabel(getChordDiagramsScale()));
          if (typeof triggerAdjustDiagramFocus === 'function') triggerAdjustDiagramFocus();
        });
      }
      if ($('btn-diagram-zoom-up')) {
        $('btn-diagram-zoom-up').addEventListener('click', (e) => {
          e.stopPropagation();
          applyChordDiagramsScale(getChordDiagramsScale() + DIAGRAM_SCALE_STEP, true);
          showFontLivePill('Formas ' + formatDiagramScaleLabel(getChordDiagramsScale()));
          if (typeof triggerAdjustDiagramFocus === 'function') triggerAdjustDiagramFocus();
        });
      }
      window.addEventListener('resize', () => {
        if ($('reader-view') && !$('reader-view').classList.contains('view-hidden')) {
          applyPlayerPrefs();
          if (typeof syncReaderTopLayout === 'function') syncReaderTopLayout();
          if (typeof syncAdjustPop === 'function') syncAdjustPop();
          if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
        }
      });

      $('btn-cancel-direct-edit').addEventListener('click', () => {
        setDirectEditMode(null, true);
      });
      $('btn-direct-undo').addEventListener('mousedown', (e) => {
        e.preventDefault();
        suppressBlurUntil = performance.now() + 300;
      });
      $('btn-direct-redo').addEventListener('mousedown', (e) => {
        e.preventDefault();
        suppressBlurUntil = performance.now() + 300;
      });
      $('btn-direct-undo').addEventListener('click', (e) => {
        e.stopPropagation();
        performDirectUndo();
      });
      $('btn-direct-redo').addEventListener('click', (e) => {
        e.stopPropagation();
        performDirectRedo();
      });


      if ($('font-size-slider')) {
        $('font-size-slider').addEventListener('input', (e) => {
          const v = parseFloat(e.target.value);
          applyFontSize(v, false);
          showFontLivePill(formatPxLabel(state.fontSize));
        });
        $('font-size-slider').addEventListener('change', (e) => {
          applyFontSize(parseFloat(e.target.value), true);
          showFontLivePill(formatPxLabel(state.fontSize));
        });
      }
      if ($('font-weight-slider')) {
        $('font-weight-slider').addEventListener('input', (e) => {
          const v = parseInt(e.target.value, 10);
          applyFontWeight(v);
          showFontLivePill(`Peso ${state.fontWeight}`);
        });
      }
      document.querySelectorAll('[data-color-target]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.activeColorTarget = btn.dataset.colorTarget;
          syncFontPop();
        });
      });
      $('btn-font-reset-icon').addEventListener('click', () => {
        state.fontSize = DEFAULT_FONT_SIZE;
        state.fontWeight = DEFAULT_FONT_WEIGHT;
        state.fontColors = { lyrics: '', chords: '', sections: '' };
        applyReaderColors();
        saveFontPrefs();
        syncFontPop();
        renderReader();
      });
      $('btn-close-font-pop').addEventListener('click', closeCtrlPops);




      // Prevent premature blur/DOM-rebuild when tapping another line so the keyboard & cursor stay active
      $('cifra-content').addEventListener('mousedown', (e) => {
        if (!state.directEditMode || !activeInlineCommit) return;
        if (e.target.closest('.inline-direct-editable')) return;
        if (e.target.closest('.cifra-row-block')) {
          e.preventDefault();
          suppressBlurUntil = performance.now() + 450;
        }
      }, true);

      $('cifra-content').addEventListener('touchstart', (e) => {
        if (!state.directEditMode || !activeInlineCommit) return;
        if (e.target.closest('.inline-direct-editable')) return;
        if (e.target.closest('.cifra-row-block')) {
          suppressBlurUntil = performance.now() + 450;
        }
      }, { capture: true, passive: true });

      $('cifra-content').addEventListener('click', (e) => {
        if (!state.directEditMode) return;
        if (e.target.closest('.inline-line-editor-box') || e.target.closest('.inline-direct-editable')) return;

        // 1. Clicking an existing chord shows the mover/delete/close pill controls
        const chordEl = e.target.closest('.chord-clickable');
        if (chordEl) {
          e.stopPropagation();
          if (activeInlineCommit) activeInlineCommit(true);
          suppressBlurUntil = 0;
          hideInlineTapUI();
          state.activeDirectChord = {
            lineIdx: parseInt(chordEl.dataset.line, 10) || 0,
            occ: parseInt(chordEl.dataset.occ, 10) || 0
          };
          renderReader();
          return;
        }

        const block = e.target.closest('.cifra-row-block');
        if (!block) return;
        e.stopPropagation();
        handleDirectEditBlockTap(block, e.clientX, e.clientY);
      }, true);

      function handleDirectEditBlockTap(block, clientX, clientY) {
        if (!block) return;
        let rawLineIdx = parseInt(block.dataset.rawLine, 10) || 0;
        let lineKind = block.dataset.lineKind || 'lyric';
        const sliceStart = block.dataset.sliceStart;
        const sliceEnd = block.dataset.sliceEnd;
        const sliceOffset = sliceStart !== undefined ? (parseInt(sliceStart, 10) || 0) : 0;

        // If another line was being edited, commit it cleanly before switching
        let needsRerender = false;
        if (activeInlineCommit) {
          activeInlineCommit(true);
          suppressBlurUntil = 0;
          needsRerender = true;
        }
        if (state.activeDirectChord) {
          state.activeDirectChord = null;
          $('direct-chord-mover').classList.add('view-hidden');
          needsRerender = true;
        }

        // If user clicked a virtual chord slot above a lyric line that has no chord line yet,
        // insert a real chord line above that lyric line so they can type or add chords freely
        if (lineKind === 'chord-slot') {
          const song = state.songs.find(s => s.id === state.currentSongId);
          if (song) {
            const draftLines = (state.directDraftContent !== null ? state.directDraftContent : song.content || '')
              .replace(/\r\n/g, '\n').split('\n');
            const lyricIdx = Math.max(0, Math.min(draftLines.length, rawLineIdx));
            if (lyricIdx > 0 && draftLines[lyricIdx - 1].trim() === '') {
              rawLineIdx = lyricIdx - 1;
            } else {
              draftLines.splice(lyricIdx, 0, '');
              state.directDraftContent = draftLines.join('\n');
              rawLineIdx = lyricIdx;
            }
            lineKind = 'chord';
            needsRerender = true;
          }
        }

        if (needsRerender) {
          renderReader();
        }

        // Re-locate the exact clicked block (matching slice if wrapped)
        let selector = `.cifra-row-block[data-raw-line="${rawLineIdx}"]`;
        if (sliceStart !== undefined && sliceEnd !== undefined) {
          selector += `[data-slice-start="${sliceStart}"][data-slice-end="${sliceEnd}"]`;
        }
        const freshBlock = $('cifra-content').querySelector(selector) ||
          $('cifra-content').querySelector(`.cifra-row-block[data-raw-line="${rawLineIdx}"]`) || block;
        const isChordArea = (lineKind === 'chord' || lineKind === 'empty' || lineKind === 'chord-slot');

        if (isChordArea) {
          pendingInlineTap = { rawLineIdx, clientX, clientY, block: freshBlock, lineKind, sliceOffset };
        } else {
          pendingInlineTap = null;
          hideInlineTapUI();
        }

        // Open inline cursor synchronously inside the click gesture so mobile keyboard stays open
        openInlineLineEditor(rawLineIdx, freshBlock, clientX, isChordArea, (newX) => {
          if (pendingInlineTap) pendingInlineTap.clientX = newX;
        });
      }

      $('btn-direct-chord-left').addEventListener('click', (e) => {
        e.stopPropagation();
        if (onlineDirectEditing) shiftOnlineDirectChord(-1);
        else shiftActiveDirectChord(-1);
      });
      $('btn-direct-chord-right').addEventListener('click', (e) => {
        e.stopPropagation();
        if (onlineDirectEditing) shiftOnlineDirectChord(1);
        else shiftActiveDirectChord(1);
      });
      if ($('btn-direct-chord-replace')) {
        $('btn-direct-chord-replace').addEventListener('click', (e) => {
          e.stopPropagation();
          const selEl = onlineDirectEditing
            ? ($('online-prev-content') && $('online-prev-content').querySelector('.chord-clickable.direct-chord-selected'))
            : ($('cifra-content') && $('cifra-content').querySelector('.chord-clickable.direct-chord-selected'));
          const rect = selEl ? selEl.getBoundingClientRect() : e.currentTarget.getBoundingClientRect();
          openInlineChordPicker({
            mode: 'replace',
            isOnline: !!onlineDirectEditing,
            clientX: rect.left + rect.width / 2,
            clientY: rect.top
          });
        });
      }
      $('btn-direct-chord-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        if (onlineDirectEditing) deleteOnlineDirectChord();
        else deleteActiveDirectChord();
      });
      $('btn-direct-chord-close').addEventListener('click', (e) => {
        e.stopPropagation();
        if (onlineDirectEditing) {
          onlineActiveChord = null;
          $('direct-chord-mover').classList.add('view-hidden');
          renderOnlinePreviewContent();
        } else {
          state.activeDirectChord = null;
          $('direct-chord-mover').classList.add('view-hidden');
          renderReader();
        }
      });
      $('reader-scroll-area').addEventListener('scroll', () => {
        if (state.directEditMode && state.activeDirectChord) {
          renderPlacedChordsOnReader();
        }
        hideInlineTapUI();
      }, { passive: true });

      // Forward clicks anywhere from edge to edge of #reader-scroll-area (margins, zoom overflow, gaps)
      $('reader-scroll-area').addEventListener('click', (e) => {
        if (!state.directEditMode) return;
        if (e.target.closest('.cifra-row-block') || e.target.closest('.inline-direct-editable')) return;
        const blocks = Array.from($('cifra-content').querySelectorAll('.cifra-row-block'));
        if (!blocks.length) return;
        let best = null;
        let bestDist = Infinity;
        for (const b of blocks) {
          const r = b.getBoundingClientRect();
          if (e.clientY >= r.top && e.clientY <= r.bottom) {
            best = b;
            bestDist = 0;
            break;
          }
          const distToBand = e.clientY < r.top ? (r.top - e.clientY) : (e.clientY - r.bottom);
          if (distToBand < bestDist) {
            bestDist = distToBand;
            best = b;
          }
        }
        if (best && bestDist < 80) {
          e.stopPropagation();
          handleDirectEditBlockTap(best, e.clientX, e.clientY);
        }
      });

      $('btn-inline-add-chord').addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        suppressBlurUntil = performance.now() + 500;
      });
      $('btn-inline-add-chord').addEventListener('touchstart', () => {
        suppressBlurUntil = performance.now() + 500;
      }, { passive: true });
      $('btn-inline-add-chord').addEventListener('click', (e) => {
        e.stopPropagation();
        const tap = onlineDirectEditing ? pendingOnlineInlineTap : pendingInlineTap;
        pendingInlineTap = null;
        pendingOnlineInlineTap = null;
        if (onlineDirectEditing && onlineActiveInlineCommit) {
          onlineActiveInlineCommit(true);
          suppressBlurUntil = 0;
        } else if (activeInlineCommit) {
          activeInlineCommit(true);
          suppressBlurUntil = 0;
        }
        const pills = $('inline-tap-pills');
        if (pills) pills.classList.add('view-hidden');
        if (!tap) return;
        openInlineChordPicker(tap);
      });

      function submitManualInlineChord() {
        const inp = $('inline-chord-manual-input');
        const val = inp ? inp.value.trim() : '';
        const t = activeChordPickerTap;
        if (!val || !t) return;
        activeChordPickerTap = null;
        hideInlineChordPicker();
        if (t.mode === 'replace') {
          if (t.isOnline) replaceOnlineDirectChord(val);
          else replaceActiveDirectChord(val);
        } else if (t.isOnline) {
          addOnlineInlineChordAtClick(t.rawLineIdx, t.clientX, t.sliceOffset, val);
        } else {
          addInlineChordAtClick(t.rawLineIdx, t.clientX, t.sliceOffset, val);
        }
      }
      $('btn-inline-chord-manual-ok').addEventListener('click', (e) => {
        e.stopPropagation();
        submitManualInlineChord();
      });
      $('inline-chord-manual-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitManualInlineChord();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          activeChordPickerTap = null;
          hideInlineChordPicker();
        }
      });

      $('btn-inline-edit-line').addEventListener('click', (e) => {
        e.stopPropagation();
        hideInlineTapUI();
        if (!pendingInlineTap) return;
        openInlineLineEditor(pendingInlineTap.rawLineIdx, pendingInlineTap.block, pendingInlineTap.clientX);
      });

      document.addEventListener('click', (e) => {
        if (!e.target.closest('#pencil-menu-popover') && e.target.id !== 'btn-edit-current') {
          const menu = $('pencil-menu-popover');
          if (menu && !menu.classList.contains('view-hidden')) menu.classList.add('view-hidden');
        }
        if (!e.target.closest('#inline-tap-pills') && !e.target.closest('#inline-chord-picker') && !e.target.closest('.cifra-row-block') && !((state.directEditMode && e.target.closest('#reader-scroll-area')) || (onlineDirectEditing && e.target.closest('#online-prev-scroll')))) {
          hideInlineTapUI();
        }
        if (!e.target.closest('#direct-chord-mover') && !e.target.closest('.chord-clickable') && !e.target.closest('#inline-chord-picker')) {
          const mover = $('direct-chord-mover');
          if (mover && !mover.classList.contains('view-hidden')) {
            mover.classList.add('view-hidden');
            if (onlineDirectEditing) {
              onlineActiveChord = null;
              renderOnlinePreviewContent();
            } else {
              state.activeDirectChord = null;
              renderReader();
            }
          }
        }
      });
      function triggerPlaylistPrev() {
        if (state.shuffleEnabled && state.shuffleOrder.length > 1 && state.shufflePos > 0) {
          state.shufflePos--;
          goToPlaylistTrack(state.shuffleOrder[state.shufflePos], true, { dir: 'prev' });
        } else {
          goToPlaylistTrack(state.currentPlaylistIndex - 1, false, { dir: 'prev' });
        }
      }
      function triggerPlaylistNext() {
        if (state.shuffleEnabled && state.currentPlaylistId) {
          const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(state.currentPlaylistId) : state.playlists.find(p => p.id === state.currentPlaylistId);
          const validSongs = pl ? getPlayablePlaylistSongs(pl) : [];
          const nextIdx = getNextShuffleIndex(validSongs.length);
          if (nextIdx !== -1 && validSongs[nextIdx]) {
            showToast(`Aleatório → ${validSongs[nextIdx].title}`);
            goToPlaylistTrack(nextIdx, true, { dir: 'next' });
          }
        } else {
          goToPlaylistTrack(state.currentPlaylistIndex + 1, false, { dir: 'next' });
        }
      }
      $('btn-mini-pl-prev').addEventListener('click', triggerPlaylistPrev);
      $('btn-mini-pl-next').addEventListener('click', triggerPlaylistNext);

      $('btn-capo-down').addEventListener('click', () => {
        if (state.liveCapo > 0) { state.liveCapo--; state.liveModified = true; renderReader(); }
      });
      $('btn-capo-up').addEventListener('click', () => {
        if (state.liveCapo < 12) { state.liveCapo++; state.liveModified = true; renderReader(); }
      });


      $('btn-key-down').addEventListener('click', () => {
        state.liveKey = transposeKeyName(state.liveKey, -1);
        state.liveModified = true;
        renderReader();
      });
      $('btn-key-up').addEventListener('click', () => {
        state.liveKey = transposeKeyName(state.liveKey, 1);
        state.liveModified = true;
        renderReader();
      });


      function handleBottomRestore(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        const song = state.songs.find(s => s.id === state.currentSongId);
        if (!song) return;
        ensureSongOriginals(song);
        openCtrlPop('restoreConfirm');
      }

      function executeFullSongRestore(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        const song = state.songs.find(s => s.id === state.currentSongId);
        if (!song) return;
        ensureSongOriginals(song);
        const origKey = song.originalKey || song.key || detectKeyFromContent(song.originalContent || song.content);
        const origCapo = Number(song.originalCapo || 0);
        song.content = song.originalContent || song.content;
        song.key = origKey;
        song.capo = origCapo;
        song.showChordDiagrams = true;
        delete song.diagramsForceShow;
        delete song.useSimplified;
        delete song.hideIntro;
        delete song.hideTabs;
        state.sessionHideDiagrams = null;
        state.sessionHideIntro = null;
        state.sessionHideTabs = null;
        state.liveKey = origKey;
        state.liveCapo = origCapo;
        state.liveModified = false;
        state.directDirty = false;
        state.directDraftContent = null;
        state.directUndoStack = [];
        state.directRedoStack = [];
        state.activeDirectChord = null;
        const wasDirectEdit = !!state.directEditMode;
        state.directEditMode = null;
        hidePencilPopups(wasDirectEdit);
        if (wasDirectEdit && typeof popNavTo === 'function') popNavTo('direct-edit');
        else if (wasDirectEdit && typeof popNav === 'function') popNav('direct-edit');
        syncEditButtonAppearance();
        saveData();
        renderReader();
        showToast(`Música restaurada ao original (Tom ${origKey}${origCapo > 0 ? ' • Capo ' + origCapo + 'ª' : ''})`);
      }

      $('btn-bottom-restore-live').addEventListener('click', handleBottomRestore);
      $('btn-confirm-restore-no').addEventListener('click', closeCtrlPops);
      $('btn-confirm-restore-yes').addEventListener('click', executeFullSongRestore);

      function handleBottomSave(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        const song = state.songs.find(s => s.id === state.currentSongId);
        if (!song) return;
        if (state.directDirty && state.directDraftContent !== null) {
          song.content = state.directDraftContent;
        }
        const baseKey = song.key || detectKeyFromContent(song.content);
        const shift = ((parseKeyRoot(state.liveKey).idx - parseKeyRoot(baseKey).idx) % 12 + 12) % 12;
        if (shift !== 0) {
          song.content = transposeContent(song.content, shift, state.liveKey);
        }
        song.key = state.liveKey;
        song.capo = Number(state.liveCapo || 0);
        if (typeof touchSong === 'function') touchSong(song);
        state.liveModified = false;
        state.directDirty = false;
        state.directDraftContent = null;
        state.directUndoStack = [];
        state.directRedoStack = [];
        state.activeDirectChord = null;
        state.directEditMode = null;
        hidePencilPopups();
        syncEditButtonAppearance();
        saveData();
        renderReader();
        if (typeof rebuildScrollTimelinePreservingProgress === 'function') {
          rebuildScrollTimelinePreservingProgress({ preserveViewport: true });
          requestAnimationFrame(() => rebuildScrollTimelinePreservingProgress({ preserveViewport: true }));
        }
        showToast(`Salvo: "${song.title}" em ${song.key}${song.capo > 0 ? ' (Capo ' + song.capo + 'ª)' : ''}`);
      }
      $('btn-save-live-key').addEventListener('click', handleBottomSave);
      $('btn-key-save').addEventListener('click', handleBottomSave);
      $('btn-capo-save').addEventListener('click', handleBottomSave);

      $('btn-toggle-scroll').addEventListener('click', () => {
        const isAutoMode = $('btn-mode-auto') && $('btn-mode-auto').classList.contains('active');
        if (isAutoMode) {
          if (state.micScrollEnabled) stopMicAutoScroll(false, true);
          else toggleMicAutoScroll();
          return;
        }
        if (state.isScrolling) stopAutoScroll();
        else startAutoScroll(true);
      });
      if ($('btn-mode-bpm')) {
        $('btn-mode-bpm').addEventListener('click', () => {
          if (state.micScrollEnabled) stopMicAutoScroll(false);
          if (typeof setScrollFollowMode === 'function') setScrollFollowMode('bpm', true);
          else setScrollModeUI(false);
        });
      }
      $('btn-mode-padrao').addEventListener('click', () => {
        if (state.micScrollEnabled) stopMicAutoScroll(false);
        if (typeof setScrollFollowMode === 'function') setScrollFollowMode('manual', true);
        else setScrollModeUI(false);
      });
      $('btn-mode-auto').addEventListener('click', () => {
        setScrollModeUI(true);
        syncMiniExpandScrollButton();
        if (!state.micScrollEnabled) toggleMicAutoScroll();
      });
      if ($('btn-auto-skip-intro')) {
        $('btn-auto-skip-intro').addEventListener('click', (e) => {
          e.stopPropagation();
          state.micSkipIntroSolos = !state.micSkipIntroSolos;
          try { localStorage.setItem('ciframaster_mic_skip_intro', state.micSkipIntroSolos ? '1' : '0'); } catch (err) {}
          syncAutoScrollOptsUI();
          if (state.micScrollEnabled) {
            refreshMicChordCache();
            if (seqWaitingStart) {
              clearActiveNoteHighlights();
              if (micChordEls[0]) micChordEls[0].classList.add('next-expected');
            } else {
              seqChordIndex = Math.min(seqChordIndex, Math.max(0, micChordEls.length - 1));
              markExpected();
            }
            updateSeqBadge(false);
          }
        });
      }
      if ($('btn-auto-strict-seq')) {
        $('btn-auto-strict-seq').addEventListener('click', (e) => {
          e.stopPropagation();
          state.micStrictSeq = !state.micStrictSeq;
          try { localStorage.setItem('ciframaster_mic_strict_seq', state.micStrictSeq ? '1' : '0'); } catch (err) {}
          syncAutoScrollOptsUI();
        });
      }
      if ($('btn-stage-mic-skip-intro')) {
        $('btn-stage-mic-skip-intro').addEventListener('click', (e) => {
          e.stopPropagation();
          state.micSkipIntroSolos = !state.micSkipIntroSolos;
          try { localStorage.setItem('ciframaster_mic_skip_intro', state.micSkipIntroSolos ? '1' : '0'); } catch (err) {}
          if (typeof syncAutoScrollOptsUI === 'function') syncAutoScrollOptsUI();
          if (typeof syncStageModeUI === 'function') syncStageModeUI();
          if (state.micScrollEnabled && typeof refreshMicChordCache === 'function') {
            refreshMicChordCache();
          }
        });
      }
      if ($('btn-stage-mic-strict-seq')) {
        $('btn-stage-mic-strict-seq').addEventListener('click', (e) => {
          e.stopPropagation();
          state.micStrictSeq = !state.micStrictSeq;
          try { localStorage.setItem('ciframaster_mic_strict_seq', state.micStrictSeq ? '1' : '0'); } catch (err) {}
          if (typeof syncAutoScrollOptsUI === 'function') syncAutoScrollOptsUI();
          if (typeof syncStageModeUI === 'function') syncStageModeUI();
        });
      }
      if ($('btn-reader-add-pl')) {
        $('btn-reader-add-pl').addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = state.currentSongId;
          if (!sid || typeof openMoveToPlaylistModal !== 'function') return;
          openMoveToPlaylistModal(sid, {
            onMoved: () => {
              if (typeof syncReaderAddPlBtn === 'function') syncReaderAddPlBtn();
            }
          });
        });
      }
      if ($('btn-reader-fav')) {
        $('btn-reader-fav').addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = state.currentSongId;
          if (!sid || typeof toggleFavoriteSong !== 'function') return;
          const added = toggleFavoriteSong(sid);
          if (typeof syncReaderFavBtn === 'function') syncReaderFavBtn();
          if (typeof cmHaptic === 'function') cmHaptic(8);
          const s = state.songs.find(x => x.id === sid);
          showToast(added ? `"${s ? s.title : 'Música'}" adicionada aos favoritos!` : `"${s ? s.title : 'Música'}" removida dos favoritos.`, 'success');
        });
      }
      syncPlaylistSettingsModalUI();
      if (typeof syncRecentSettingsModalUI === 'function') syncRecentSettingsModalUI();
      if ($('btn-close-recent-settings-modal')) {
        $('btn-close-recent-settings-modal').addEventListener('click', () => closeRecentSettingsModal());
      }
      if ($('btn-close-recent-settings-footer')) {
        $('btn-close-recent-settings-footer').addEventListener('click', () => closeRecentSettingsModal());
      }
      if ($('recent-settings-modal')) {
        $('recent-settings-modal').addEventListener('click', (e) => {
          if (e.target === $('recent-settings-modal')) closeRecentSettingsModal();
        });
      }
      const updateRecentHomePref = (patch) => {
        const cur = state.homePrefs || loadHomePrefs();
        const next = Object.assign({}, cur, patch);
        if (next.recentExpandedLimit < next.recentDefaultCount) {
          next.recentExpandedLimit = next.recentDefaultCount;
        }
        state.homePrefs = next;
        saveHomePrefs();
        if (typeof syncRecentSettingsModalUI === 'function') syncRecentSettingsModalUI();
        if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true, force: true });
      };
      document.querySelectorAll('#recent-cfg-layout-group [data-recent-layout]').forEach(btn => {
        btn.addEventListener('click', () => {
          updateRecentHomePref({ recentLayout: btn.dataset.recentLayout || 'list' });
        });
      });
      document.querySelectorAll('#recent-cfg-count-group [data-recent-count]').forEach(btn => {
        btn.addEventListener('click', () => {
          const v = Number(btn.dataset.recentCount);
          const clean = v === 2 ? 2 : (v === 6 ? 6 : 4);
          updateRecentHomePref({ recentDefaultCount: clean });
        });
      });
      if ($('btn-recent-cfg-limit-down')) {
        $('btn-recent-cfg-limit-down').addEventListener('click', (e) => {
          e.stopPropagation();
          const hp = state.homePrefs || loadHomePrefs();
          const minL = Number(hp.recentDefaultCount) || 4;
          const cur = Math.round(Number(hp.recentExpandedLimit) || 10);
          updateRecentHomePref({ recentExpandedLimit: Math.max(minL, cur - 1) });
        });
      }
      if ($('btn-recent-cfg-limit-up')) {
        $('btn-recent-cfg-limit-up').addEventListener('click', (e) => {
          e.stopPropagation();
          const hp = state.homePrefs || loadHomePrefs();
          const cur = Math.round(Number(hp.recentExpandedLimit) || 10);
          updateRecentHomePref({ recentExpandedLimit: Math.min(20, cur + 1) });
        });
      }
      if ($('btn-recent-cfg-show')) {
        $('btn-recent-cfg-show').addEventListener('click', () => {
          const cur = (state.homePrefs || loadHomePrefs()).showRecent !== false;
          updateRecentHomePref({ showRecent: !cur });
          showToast(!cur ? '"Últimas tocadas" visível na tela inicial.' : '"Últimas tocadas" oculto. Reative em Configurações → Tela inicial.');
        });
      }
      document.querySelectorAll('#recent-cfg-filter-group [data-recent-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.recentFilter || 'all';
          updateRecentHomePref({ recentFilter: val, recentShowCollections: val !== 'songs' });
        });
      });
      if ($('btn-recent-cfg-meta')) {
        $('btn-recent-cfg-meta').addEventListener('click', () => {
          const cur = (state.homePrefs || loadHomePrefs()).recentShowMeta !== false;
          updateRecentHomePref({ recentShowMeta: !cur });
        });
      }
      if ($('btn-close-pl-settings-modal')) {
        $('btn-close-pl-settings-modal').addEventListener('click', () => closePlaylistSettingsModal());
      }
      if ($('btn-close-pl-settings-footer')) {
        $('btn-close-pl-settings-footer').addEventListener('click', () => closePlaylistSettingsModal());
      }
      if ($('playlist-settings-modal')) {
        $('playlist-settings-modal').addEventListener('click', (e) => {
          if (e.target === $('playlist-settings-modal')) closePlaylistSettingsModal();
        });
      }
      const updatePlaylistPref = (patch, msg, rerenderHome) => {
        state.playlistPrefs = Object.assign({}, state.playlistPrefs || loadPlaylistPrefs(), patch);
        savePlaylistPrefs();
        syncPlaylistSettingsModalUI();
        if (rerenderHome && typeof renderHome === 'function') {
          renderHome({ skipEntryAnim: true, force: true });
        }
      };
      document.querySelectorAll('#pl-cfg-layout-group [data-pl-layout]').forEach(btn => {
        btn.addEventListener('click', () => {
          const nextLayout = btn.dataset.plLayout || 'grid';
          updatePlaylistPref({ cardLayout: nextLayout }, '', true);
        });
      });
      if ($('btn-pl-cfg-show-cover')) {
        $('btn-pl-cfg-show-cover').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).showCover !== false;
          updatePlaylistPref({ showCover: !cur }, '', true);
        });
      }
      if ($('btn-pl-cfg-rotate-cover')) {
        $('btn-pl-cfg-rotate-cover').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).rotateCover !== false;
          updatePlaylistPref({ rotateCover: !cur }, '', false);
        });
      }
      if ($('btn-pl-cfg-show-queue')) {
        $('btn-pl-cfg-show-queue').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).showQueueBtn !== false;
          updatePlaylistPref({ showQueueBtn: !cur }, '', true);
        });
      }
      if ($('btn-pl-cfg-show-duration')) {
        $('btn-pl-cfg-show-duration').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).showDuration !== false;
          updatePlaylistPref({ showDuration: !cur }, '', true);
        });
      }
      if ($('btn-pl-cfg-autoscroll')) {
        $('btn-pl-cfg-autoscroll').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).autoScroll !== false;
          updatePlaylistPref(
            { autoScroll: !cur },
            !cur ? 'Setlists iniciarão com rolagem automática.' : 'Setlists abrirão sem rolagem automática.'
          );
        });
      }
      if ($('btn-pl-cfg-start-delay')) {
        $('btn-pl-cfg-start-delay').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).startDelayEnabled !== false;
          updatePlaylistPref({ startDelayEnabled: !cur });
        });
      }
      if ($('btn-pl-cfg-start-delay-down')) {
        $('btn-pl-cfg-start-delay-down').addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = Math.round(Number((state.playlistPrefs || loadPlaylistPrefs()).startDelaySec) || 5);
          updatePlaylistPref({ startDelaySec: Math.max(1, cur - 1) });
        });
      }
      if ($('btn-pl-cfg-start-delay-up')) {
        $('btn-pl-cfg-start-delay-up').addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = Math.round(Number((state.playlistPrefs || loadPlaylistPrefs()).startDelaySec) || 5);
          updatePlaylistPref({ startDelaySec: Math.min(30, cur + 1) });
        });
      }
      if ($('btn-pl-cfg-autonext')) {
        $('btn-pl-cfg-autonext').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).autoNext !== false;
          updatePlaylistPref({ autoNext: !cur });
        });
      }
      if ($('btn-pl-cfg-autonext-delay-down')) {
        $('btn-pl-cfg-autonext-delay-down').addEventListener('click', (e) => {
          e.stopPropagation();
          const raw = (state.playlistPrefs || loadPlaylistPrefs()).autoNextDelaySec;
          const cur = Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : 5;
          updatePlaylistPref({ autoNextDelaySec: Math.max(0, cur - 1) });
        });
      }
      if ($('btn-pl-cfg-autonext-delay-up')) {
        $('btn-pl-cfg-autonext-delay-up').addEventListener('click', (e) => {
          e.stopPropagation();
          const raw = (state.playlistPrefs || loadPlaylistPrefs()).autoNextDelaySec;
          const cur = Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : 5;
          updatePlaylistPref({ autoNextDelaySec: Math.min(60, cur + 1) });
        });
      }
      if ($('btn-pl-cfg-autonext-scroll-delay')) {
        $('btn-pl-cfg-autonext-scroll-delay').addEventListener('click', () => {
          const cur = (state.playlistPrefs || loadPlaylistPrefs()).autoNextScrollDelay !== false;
          updatePlaylistPref({ autoNextScrollDelay: !cur });
        });
      }
      syncStageModeUI();
      const ensureStageNavOnGesture = () => {
        if (!state.stageMode) return;
        if (typeof stageHomeNavArmed !== 'undefined' && stageHomeNavArmed && typeof navStack !== 'undefined' && navStack.includes('stage-home')) return;
        const homeVisNow = $('home-view') && !$('home-view').classList.contains('view-hidden');
        const anyModNow = !!document.querySelector('.modal-overlay:not(.view-hidden)');
        if (homeVisNow && !anyModNow && typeof armStageHomeNav === 'function') {
          armStageHomeNav();
        }
      };
      document.addEventListener('pointerdown', ensureStageNavOnGesture, { capture: true, passive: true });
      document.addEventListener('keydown', ensureStageNavOnGesture, { capture: true });
      if ($('btn-header-stage-mode')) {
        $('btn-header-stage-mode').addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.stageMode) {
            if (typeof confirmExitStageMode === 'function') confirmExitStageMode(false);
            return;
          }
          state.stageMode = true;
          try { localStorage.setItem('ciframaster_stage_mode', '1'); } catch (err) {}
          if (typeof resetStageRecentSongs === 'function') resetStageRecentSongs();
          if (typeof syncStageWakeLock === 'function') syncStageWakeLock();
          syncStageModeUI();
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          if (typeof armStageHomeNav === 'function') armStageHomeNav();
          if (typeof cmHaptic === 'function') cmHaptic(10);
          showToast('Modo Palco ativado. Use o gesto de voltar para sair.', 'success');
        });
      }
      if ($('btn-header-stage-settings')) {
        $('btn-header-stage-settings').addEventListener('click', (e) => {
          e.stopPropagation();
          openStageModeModal();
        });
      }
      if ($('btn-close-stage-modal')) {
        $('btn-close-stage-modal').addEventListener('click', () => closeStageModeModal());
      }
      if ($('btn-close-stage-modal-footer')) {
        $('btn-close-stage-modal-footer').addEventListener('click', () => closeStageModeModal());
      }
      if ($('stage-mode-modal')) {
        $('stage-mode-modal').addEventListener('click', (e) => {
          if (e.target === $('stage-mode-modal')) closeStageModeModal();
        });
      }
      if ($('btn-stage-mode-toggle')) {
        $('btn-stage-mode-toggle').addEventListener('click', () => {
          state.stageMode = !state.stageMode;
          try { localStorage.setItem('ciframaster_stage_mode', state.stageMode ? '1' : '0'); } catch (err) {}
          if (typeof resetStageRecentSongs === 'function') resetStageRecentSongs();
          if (!state.stageMode) {
            stopStageNextCountdown();
            setReaderZenMode(false);
          }
          syncStageWakeLock();
          syncStageModeUI();
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          if (!$('reader-view').classList.contains('view-hidden')) {
            renderReader();
            if (!state.stageMode) {
              if (state.isScrolling) {
                $('reader-controls').classList.add('collapsed');
                $('floating-controls-dock').classList.add('visible');
                syncFloatingScrollControls();
              } else {
                expandControlsBar();
              }
            }
          }
        });
      }
      if ($('btn-stage-speed-down')) {
        $('btn-stage-speed-down').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(-1);
          else setScrollSpeed((Number(state.scrollSpeed) || 30) - 2);
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
        });
      }
      if ($('btn-stage-speed-up')) {
        $('btn-stage-speed-up').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(1);
          else setScrollSpeed((Number(state.scrollSpeed) || 30) + 2);
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
        });
      }
      document.querySelectorAll('[data-stage-scroll-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.stageScrollMode;
          const sp = state.stagePrefs || loadStagePrefs();
          sp.scrollMode = (val === 'inteligente' || val === 'pedal') ? val : 'padrao';
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      });
      if ($('btn-stage-auto-start-scroll')) {
        $('btn-stage-auto-start-scroll').addEventListener('click', () => {
          const sp = state.stagePrefs || loadStagePrefs();
          sp.autoStartScroll = sp.autoStartScroll === false ? true : false;
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-start-delay-down')) {
        $('btn-stage-start-delay-down').addEventListener('click', (e) => {
          e.stopPropagation();
          const sp = state.stagePrefs || loadStagePrefs();
          sp.startDelaySec = Math.max(0, (Number(sp.startDelaySec) || 0) - 1);
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-start-delay-up')) {
        $('btn-stage-start-delay-up').addEventListener('click', (e) => {
          e.stopPropagation();
          const sp = state.stagePrefs || loadStagePrefs();
          sp.startDelaySec = Math.min(30, (Number(sp.startDelaySec) || 0) + 1);
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-start-delay-all')) {
        $('btn-stage-start-delay-all').addEventListener('click', () => {
          const sp = state.stagePrefs || loadStagePrefs();
          sp.startDelayAllTracks = sp.startDelayAllTracks === false ? true : false;
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-next-delay-down')) {
        $('btn-stage-next-delay-down').addEventListener('click', (e) => {
          e.stopPropagation();
          const sp = state.stagePrefs || loadStagePrefs();
          sp.nextSongDelaySec = Math.max(0, (Number(sp.nextSongDelaySec) || 0) - 1);
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-next-delay-up')) {
        $('btn-stage-next-delay-up').addEventListener('click', (e) => {
          e.stopPropagation();
          const sp = state.stagePrefs || loadStagePrefs();
          sp.nextSongDelaySec = Math.min(30, (Number(sp.nextSongDelaySec) || 0) + 1);
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-prep-alert')) {
        $('btn-stage-prep-alert').addEventListener('click', () => {
          const sp = state.stagePrefs || loadStagePrefs();
          sp.showNextPrepAlert = sp.showNextPrepAlert === false ? true : false;
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-keep-awake')) {
        $('btn-stage-keep-awake').addEventListener('click', () => {
          const sp = state.stagePrefs || loadStagePrefs();
          sp.keepAwake = !sp.keepAwake;
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageWakeLock();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-show-recent')) {
        $('btn-stage-show-recent').addEventListener('click', () => {
          const sp = state.stagePrefs || loadStagePrefs();
          sp.hideRecent = !sp.hideRecent;
          state.stagePrefs = sp;
          saveStagePrefs();
          syncStageModeUI();
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        });
      }
      if ($('btn-stage-hud-speed-down')) {
        $('btn-stage-hud-speed-down').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(-1);
          else setScrollSpeed((Number(state.scrollSpeed) || 30) - 2);
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
        });
      }
      if ($('btn-stage-hud-speed-up')) {
        $('btn-stage-hud-speed-up').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(1);
          else setScrollSpeed((Number(state.scrollSpeed) || 30) + 2);
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
        });
      }
      if ($('btn-stage-side-font-down')) {
        $('btn-stage-side-font-down').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) - 1, true);
          showReaderZoomBadge(formatPxLabel(getActiveReaderFontSize()));
        });
      }
      if ($('btn-stage-side-font-up')) {
        $('btn-stage-side-font-up').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) + 1, true);
          showReaderZoomBadge(formatPxLabel(getActiveReaderFontSize()));
        });
      }
      if ($('btn-stage-side-key-down')) {
        $('btn-stage-side-key-down').addEventListener('click', (e) => {
          e.stopPropagation();
          state.liveKey = transposeKeyName(state.liveKey, -1);
          state.liveModified = true;
          renderReader();
          showReaderZoomBadge(`Tom ${state.liveKey}`);
        });
      }
      if ($('btn-stage-side-key-up')) {
        $('btn-stage-side-key-up').addEventListener('click', (e) => {
          e.stopPropagation();
          state.liveKey = transposeKeyName(state.liveKey, 1);
          state.liveModified = true;
          renderReader();
          showReaderZoomBadge(`Tom ${state.liveKey}`);
        });
      }
      if ($('btn-stage-capo-down')) {
        $('btn-stage-capo-down').addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.liveCapo > 0) {
            state.liveCapo--;
            state.liveModified = true;
            renderReader();
            showReaderZoomBadge(state.liveCapo > 0 ? `Capo ${state.liveCapo}ª` : 'Sem capo');
          }
        });
      }
      if ($('btn-stage-capo-up')) {
        $('btn-stage-capo-up').addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.liveCapo < 12) {
            state.liveCapo++;
            state.liveModified = true;
            renderReader();
            showReaderZoomBadge(`Capo ${state.liveCapo}ª`);
          }
        });
      }
      if ($('btn-stage-capo-reset')) {
        $('btn-stage-capo-reset').addEventListener('click', (e) => {
          e.stopPropagation();
          const song = state.songs.find(s => s.id === state.currentSongId);
          const baseCapo = song ? Number(song.capo || 0) : 0;
          state.liveCapo = baseCapo;
          renderReader();
          showReaderZoomBadge(baseCapo > 0 ? `Capo ${baseCapo}ª` : 'Sem capo');
        });
      }
      if ($('btn-stage-key-reset')) {
        $('btn-stage-key-reset').addEventListener('click', (e) => {
          e.stopPropagation();
          const song = state.songs.find(s => s.id === state.currentSongId);
          if (!song) return;
          const baseKey = song.key || detectKeyFromContent(song.content);
          state.liveKey = baseKey;
          renderReader();
          showReaderZoomBadge(`Tom ${baseKey}`);
        });
      }
      if ($('btn-stage-side-metro')) {
        $('btn-stage-side-metro').addEventListener('click', (e) => {
          e.stopPropagation();
          const card = $('stage-metro-card');
          if (!card) return;
          const isOpen = card.classList.toggle('is-open');
          $('btn-stage-side-metro').setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
      }
      if ($('btn-stage-side-metro-cfg')) {
        $('btn-stage-side-metro-cfg').addEventListener('click', (e) => {
          e.stopPropagation();
          const card = $('stage-metro-card');
          if (card) card.classList.remove('is-open');
          const core = $('btn-stage-side-metro');
          if (core) core.setAttribute('aria-expanded', 'false');
          if (typeof openMetronomeView === 'function') openMetronomeView();
        });
      }
      if ($('btn-stage-side-metro-autobpm')) {
        $('btn-stage-side-metro-autobpm').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof metronomeState === 'undefined') return;
          metronomeState.autoSyncSongBpm = (metronomeState.autoSyncSongBpm === false);
          if (typeof saveMetronomePrefs === 'function') saveMetronomePrefs(true);
          if (metronomeState.autoSyncSongBpm) {
            const curSong = state.songs.find(s => s.id === state.currentSongId);
            const sb = (curSong && typeof getSongBpm === 'function') ? getSongBpm(curSong) : 0;
            if (sb >= 30 && sb <= 240) {
              metronomeState.bpm = sb;
              if (typeof syncMetronomeUI === 'function') syncMetronomeUI();
              showReaderZoomBadge(`Auto BPM: ${sb}`);
            } else {
              if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
              showReaderZoomBadge('Auto BPM ligado');
            }
          } else {
            if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
            showReaderZoomBadge('Auto BPM desligado');
          }
        });
      }
      if ($('btn-stage-side-metro-sound')) {
        $('btn-stage-side-metro-sound').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof metronomeState === 'undefined') return;
          metronomeState.silentVisual = !metronomeState.silentVisual;
          if (typeof saveMetronomePrefs === 'function') saveMetronomePrefs();
          if (typeof syncMetronomeUI === 'function') syncMetronomeUI();
          showReaderZoomBadge(metronomeState.silentVisual ? 'Som desligado' : 'Som ligado');
        });
      }
      if ($('btn-stage-side-metro-visual')) {
        $('btn-stage-side-metro-visual').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof metronomeState === 'undefined') return;
          metronomeState.visualFlash = (metronomeState.visualFlash === false);
          if (typeof saveMetronomePrefs === 'function') saveMetronomePrefs();
          if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
          showReaderZoomBadge(metronomeState.visualFlash ? 'Visual ligado' : 'Visual desligado');
        });
      }
      if ($('btn-stage-side-metro-toggle')) {
        $('btn-stage-side-metro-toggle').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof toggleMetronomeRunning === 'function') toggleMetronomeRunning();
          if (typeof metronomeState !== 'undefined' && metronomeState.running) {
            const card = $('stage-metro-card');
            if (card) card.classList.remove('is-open');
            const core = $('btn-stage-side-metro');
            if (core) core.setAttribute('aria-expanded', 'false');
          }
        });
      }
      if ($('btn-stage-side-metro-up')) {
        $('btn-stage-side-metro-up').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setMetronomeBpm === 'function' && typeof metronomeState !== 'undefined') {
            setMetronomeBpm((Number(metronomeState.bpm) || 100) + 2);
          }
        });
      }
      if ($('btn-stage-side-metro-down')) {
        $('btn-stage-side-metro-down').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setMetronomeBpm === 'function' && typeof metronomeState !== 'undefined') {
            setMetronomeBpm((Number(metronomeState.bpm) || 100) - 2);
          }
        });
      }
      if ($('btn-stage-top-settings')) {
        $('btn-stage-top-settings').addEventListener('click', (e) => {
          e.stopPropagation();
          openStageModeModal();
        });
      }
      if ($('btn-stage-hud-prev')) {
        $('btn-stage-hud-prev').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerPlaylistPrev();
        });
      }
      if ($('btn-stage-hud-next')) {
        $('btn-stage-hud-next').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerPlaylistNext();
        });
      }
      if ($('btn-stage-hud-playpause')) {
        $('btn-stage-hud-playpause').addEventListener('click', (e) => {
          e.stopPropagation();
          const sp = state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : { scrollMode: 'padrao' });
          if (sp.scrollMode === 'inteligente') {
            if (typeof toggleMicAutoScroll === 'function') toggleMicAutoScroll(true);
          } else if (state.isScrolling || state.micScrollEnabled) {
            if (state.micScrollEnabled) stopMicAutoScroll(true);
            stopAutoScroll();
          } else {
            startAutoScroll(true, false, false, 0);
          }
          if (typeof syncStageHudBar === 'function') syncStageHudBar();
        });
      }
      if ($('btn-cancel-stage-countdown')) {
        $('btn-cancel-stage-countdown').addEventListener('click', (e) => {
          e.stopPropagation();
          stopStageNextCountdown();
          if (!state.micScrollEnabled && state.isScrolling && !state.rafId) {
            stopAutoScroll();
          }
          showToast('Troca automática cancelada.');
        });
      }
      $('scroll-speed').addEventListener('input', (e) => {
        if (state.scrollFollowBpm && typeof setScrollTempoMult === 'function') {
          setScrollTempoMult(Number(e.target.value) / 100);
        } else {
          setScrollSpeed(e.target.value);
        }
      });
      {
        const trackEl = $('scroll-speed-track');
        if (trackEl) {
          let draggingSpeed = false;
          let lastHapticBucket = -1;
          const applyPointerSpeed = (clientX) => {
            const rect = trackEl.getBoundingClientRect();
            const pad = 11;
            const usable = Math.max(1, rect.width - pad * 2);
            const frac = Math.max(0, Math.min(1, (clientX - (rect.left + pad)) / usable));
            if (state.scrollFollowBpm && typeof setScrollTempoMult === 'function') {
              const rawInt = Math.round(80 + frac * 40);
              setScrollTempoMult(rawInt / 100);
              const bucket = Math.floor(rawInt / 5);
              if (bucket !== lastHapticBucket) {
                lastHapticBucket = bucket;
                if (typeof cmHaptic === 'function') cmHaptic(4);
              }
            } else {
              const nextVal = Math.round(2 + frac * 98);
              setScrollSpeed(nextVal);
              const bucket = Math.floor(nextVal / 10);
              if (bucket !== lastHapticBucket) {
                lastHapticBucket = bucket;
                if (typeof cmHaptic === 'function') cmHaptic(4);
              }
            }
          };
          trackEl.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            draggingSpeed = true;
            trackEl.classList.add('is-dragging');
            if (trackEl.setPointerCapture) { try { trackEl.setPointerCapture(e.pointerId); } catch (_) {} }
            applyPointerSpeed(e.clientX);
          });
          trackEl.addEventListener('pointermove', (e) => {
            if (!draggingSpeed) return;
            e.preventDefault();
            applyPointerSpeed(e.clientX);
          });
          const endDrag = () => {
            if (!draggingSpeed) return;
            draggingSpeed = false;
            trackEl.classList.remove('is-dragging');
            lastHapticBucket = -1;
          };
          trackEl.addEventListener('pointerup', endDrag);
          trackEl.addEventListener('pointercancel', endDrag);
          trackEl.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(1);
              else setScrollSpeed((Number(state.scrollSpeed) || 30) + 2);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(-1);
              else setScrollSpeed((Number(state.scrollSpeed) || 30) - 2);
            }
          });
        }
        const bindRepeatSpeedBtn = (btn, dir) => {
          if (!btn) return;
          let holdDelay = null;
          let holdInterval = null;
          let didRepeat = false;
          const stopHold = () => {
            clearTimeout(holdDelay);
            clearInterval(holdInterval);
            holdDelay = null;
            holdInterval = null;
          };
          const applyStep = () => {
            if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(dir);
            else setScrollSpeed((Number(state.scrollSpeed) || 30) + dir * 2);
          };
          btn.addEventListener('pointerdown', (e) => {
            if (btn.disabled) return;
            e.stopPropagation();
            didRepeat = false;
            stopHold();
            holdDelay = setTimeout(() => {
              didRepeat = true;
              holdInterval = setInterval(() => {
                if (btn.disabled) { stopHold(); return; }
                applyStep();
              }, 95);
            }, 340);
          });
          btn.addEventListener('pointerup', stopHold);
          btn.addEventListener('pointercancel', stopHold);
          btn.addEventListener('pointerleave', stopHold);
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (didRepeat) { didRepeat = false; return; }
            applyStep();
          });
        };
        bindRepeatSpeedBtn($('btn-scroll-speed-down'), -1);
        bindRepeatSpeedBtn($('btn-scroll-speed-up'), 1);
        if ($('btn-scroll-speed-suggest')) {
          $('btn-scroll-speed-suggest').addEventListener('click', (e) => {
            e.stopPropagation();
            const suggestMult = parseFloat($('btn-scroll-speed-suggest').dataset.suggestMult || '1');
            if (typeof setScrollFollowMode === 'function') setScrollFollowMode('bpm', true);
            if (typeof setScrollTempoMult === 'function') setScrollTempoMult(Number.isFinite(suggestMult) ? suggestMult : 1.0);
            if (typeof cmHaptic === 'function') cmHaptic(8);
            if (state.micScrollEnabled && typeof stopMicAutoScroll === 'function') stopMicAutoScroll(true);
            if (state.isScrolling && typeof stopAutoScroll === 'function') stopAutoScroll();
            state.scrollPausedElapsed = 0;
            state.restoreExpandedScrollOnWake = false;
            state.restoreCardOnWake = null;
            state.restoreCompactOnWake = false;
            state.compactControlsActive = true;
            closeCtrlPops(false, true);
            startAutoScroll(false, false, true, 3);
            if (typeof showCompactControlsBar === 'function') showCompactControlsBar();
          });
        }
      }
      setScrollSpeed(state.scrollSpeed, true);
      $('btn-mini-speed-down').addEventListener('click', () => {
        if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(-1);
        else setScrollSpeed((Number(state.scrollSpeed) || 30) - 2);
      });
      $('btn-mini-speed-up').addEventListener('click', () => {
        if (typeof stepActiveScrollControl === 'function') stepActiveScrollControl(1);
        else setScrollSpeed((Number(state.scrollSpeed) || 30) + 2);
      });
      if ($('btn-mini-key-down')) {
        $('btn-mini-key-down').addEventListener('click', (e) => {
          e.stopPropagation();
          state.liveKey = transposeKeyName(state.liveKey, -1);
          state.liveModified = true;
          renderReader();
          showReaderZoomBadge(`Tom ${state.liveKey}`);
        });
      }
      if ($('btn-mini-key-up')) {
        $('btn-mini-key-up').addEventListener('click', (e) => {
          e.stopPropagation();
          state.liveKey = transposeKeyName(state.liveKey, 1);
          state.liveModified = true;
          renderReader();
          showReaderZoomBadge(`Tom ${state.liveKey}`);
        });
      }
      if ($('btn-mini-capo-down')) {
        $('btn-mini-capo-down').addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.liveCapo > 0) {
            state.liveCapo--;
            state.liveModified = true;
            renderReader();
            showReaderZoomBadge(state.liveCapo > 0 ? `Capo ${state.liveCapo}ª` : 'Sem capo');
          }
        });
      }
      if ($('btn-mini-capo-up')) {
        $('btn-mini-capo-up').addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.liveCapo < 12) {
            state.liveCapo++;
            state.liveModified = true;
            renderReader();
            showReaderZoomBadge(`Capo ${state.liveCapo}ª`);
          }
        });
      }
      if ($('btn-mini-zoom-down')) {
        $('btn-mini-zoom-down').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) - 1, true);
          showReaderZoomBadge(formatPxLabel(getActiveReaderFontSize()));
        });
      }
      if ($('btn-mini-zoom-up')) {
        $('btn-mini-zoom-up').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) + 1, true);
          showReaderZoomBadge(formatPxLabel(getActiveReaderFontSize()));
        });
      }
      if ($('btn-reader-scroll-top')) {
        $('btn-reader-scroll-top').addEventListener('click', (e) => {
          e.stopPropagation();
          stopStageNextCountdown();
          state.scrollPausedElapsed = 0;
          state.scrollSmoothedPos = 0;
          if (state.isScrolling) state.scrollClockStart = performance.now();
          const areaEl = $('reader-scroll-area');
          if (areaEl) areaEl.scrollTo({ top: 0, behavior: 'smooth' });
          if (typeof cmHaptic === 'function') cmHaptic(8);
        });
      }
      if ($('stage-next-banner')) {
        const triggerNextBanner = (e) => {
          e.stopPropagation();
          triggerPlaylistNext();
        };
        $('stage-next-banner').addEventListener('click', triggerNextBanner);
        $('stage-next-banner').addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerNextBanner(e);
          }
        });
      }

      if ($('btn-minimize-scroll')) {
        $('btn-minimize-scroll').addEventListener('click', () => {
          state.restoreExpandedScrollOnWake = false;
          state.restoreCardOnWake = null;
          state.restoreCompactOnWake = false;
          const scrollActive = !!(state.isScrolling || state.micScrollEnabled);
          state.compactControlsActive = scrollActive;
          closeCtrlPops();
          if (scrollActive) {
            if (typeof showCompactControlsBar === 'function') {
              showCompactControlsBar();
            } else {
              syncCountdownBadgePosition();
              $('reader-controls').classList.add('collapsed');
              $('floating-controls-dock').classList.add('visible');
              syncFloatingScrollControls();
              syncMiniExpandScrollButton();
              if (typeof syncReaderScrollTopButton === 'function') syncReaderScrollTopButton();
              if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
            }
          } else {
            expandControlsBar();
          }
        });
      }
      $('btn-collapse-controls').addEventListener('click', () => {
        state.scrollPausedInDock = false;
        state.restoreExpandedScrollOnWake = false;
        state.restoreCardOnWake = null;
        state.restoreCompactOnWake = false;
        state.compactControlsActive = false;
        stopStageNextCountdown();
        if (state.micScrollEnabled) stopMicAutoScroll(true);
        if (state.isScrolling) stopAutoScroll();
        closeCtrlPops();
        syncCountdownBadgePosition();
        syncFloatingScrollControls();
        expandControlsBar();
      });
      if ($('btn-scroll-pl-prev')) {
        $('btn-scroll-pl-prev').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerPlaylistPrev();
          syncScrollPopPlaylistNav();
        });
      }
      if ($('btn-scroll-pl-next')) {
        $('btn-scroll-pl-next').addEventListener('click', (e) => {
          e.stopPropagation();
          triggerPlaylistNext();
          syncScrollPopPlaylistNav();
        });
      }
      if ($('btn-mini-expand-scroll-menu')) {
        $('btn-mini-expand-scroll-menu').addEventListener('click', (e) => {
          e.stopPropagation();
          // Volta ao card de rolagem exatamente como na abertura da cifra
          restoreScrollCard();
        });
      }
      $('btn-mini-pause-scroll').addEventListener('click', () => {
        if (state.micScrollEnabled) {
          state.scrollPausedInDock = true;
          stopMicAutoScroll(false, true);
          syncFloatingScrollControls();
        } else if (state.isScrolling) {
          state.scrollPausedInDock = true;
          stopAutoScroll();
          syncFloatingScrollControls();
        } else {
          // Retomar pelo menu compacto: rolagem volta E o menu continua na tela
          state.scrollPausedInDock = false;
          const isAutoMode = $('btn-mode-auto') && $('btn-mode-auto').classList.contains('active');
          if (isAutoMode) toggleMicAutoScroll(true);
          else startAutoScroll(true, false, true);
          $('reader-controls').classList.add('collapsed');
          $('floating-controls-dock').classList.add('visible');
          syncFloatingScrollControls();
          syncMiniExpandScrollButton();
        }
      });
      $('btn-expand-controls').addEventListener('click', () => {
        state.scrollPausedInDock = false;
        state.restoreExpandedScrollOnWake = false;
        state.restoreCardOnWake = null;
        state.restoreCompactOnWake = false;
        state.compactControlsActive = false;
        stopStageNextCountdown();
        if (state.micScrollEnabled) stopMicAutoScroll(true);
        if (state.isScrolling) stopAutoScroll();
        syncFloatingScrollControls();
        expandControlsBar();
      });

      // Editor modal
      $('btn-close-song-modal').addEventListener('click', () => closeSongModal());
      $('btn-cancel-song').addEventListener('click', () => closeSongModal());
      $('tab-ed-visual').addEventListener('click', () => switchEditorTab('visual'));
      $('tab-ed-raw').addEventListener('click', () => switchEditorTab('raw'));

      $('ed-trans-down').addEventListener('click', () => editorTransposeTo(transposeKeyName($('ed-key').value, -1)));
      $('ed-trans-up').addEventListener('click', () => editorTransposeTo(transposeKeyName($('ed-key').value, 1)));
      $('ed-trans-select').addEventListener('change', (e) => editorTransposeTo(e.target.value));
      $('ed-strip-tabs-btn').addEventListener('click', () => {
        const res = stripTablature($('ed-content').value);
        if (res.removed === 0) {
          showToast('Nenhuma tablatura encontrada nesta cifra.');
          return;
        }
        $('ed-content').value = res.text;
        state.selectedChordRef = null;
        if (!$('ed-visual-pane').classList.contains('view-hidden')) renderVisualAdjuster();
        showToast(`${res.removed} linha(s) de tablatura removida(s)! Clique em Salvar Cifra.`);
      });

      $('adj-left').addEventListener('click', () => shiftSelectedChord(-1));
      $('adj-right').addEventListener('click', () => shiftSelectedChord(1));
      $('adj-rename').addEventListener('click', async () => {
        const ref = state.selectedChordRef;
        if (!ref) return;
        const lines = $('ed-content').value.split('\n');
        const oldTok = lines[ref.line].slice(ref.start, ref.start + ref.len);
        const nextTok = await cmPrompt('Digite o novo acorde:', oldTok, { title: 'Renomear acorde', placeholder: 'Ex: G, Am7, D/F#', confirmLabel: 'Renomear' });
        if (!nextTok || !nextTok.trim()) return;
        lines[ref.line] = lines[ref.line].slice(0, ref.start) + nextTok.trim() + lines[ref.line].slice(ref.start + ref.len);
        ref.len = nextTok.trim().length;
        $('ed-content').value = lines.join('\n');
        renderVisualAdjuster();
      });
      $('adj-remove').addEventListener('click', () => {
        const ref = state.selectedChordRef;
        if (!ref) return;
        const lines = $('ed-content').value.split('\n');
        lines[ref.line] = lines[ref.line].slice(0, ref.start) + ' '.repeat(ref.len) + lines[ref.line].slice(ref.start + ref.len);
        state.selectedChordRef = null;
        $('ed-content').value = lines.join('\n');
        renderVisualAdjuster();
      });
      $('adj-add').addEventListener('click', async () => {
        const cur = state.selectedCursor;
        const ref = state.selectedChordRef;
        const targetLine = cur ? cur.line : (ref ? ref.line : 0);
        const targetCol = cur ? cur.col : (ref ? ref.start + ref.len + 2 : 0);
        const chord = await cmPrompt(`Linha ${targetLine + 1}, Coluna ${targetCol + 1}`, 'G', { title: 'Adicionar acorde', placeholder: 'Ex: G, Am7, D/F#', confirmLabel: 'Adicionar' });
        if (!chord || !chord.trim()) return;
        insertChordAtPosition(targetLine, targetCol, chord.trim());
      });

      $('btn-save-song').addEventListener('click', () => {
        const title = $('ed-title').value.trim();
        const artist = $('ed-artist').value.trim();
        const style = $('ed-style').value.trim() || 'Outros';
        const key = $('ed-key').value || 'C';
        const tuning = $('ed-tuning') ? ($('ed-tuning').value || '') : '';
        const rawBpm = $('ed-bpm') ? parseInt($('ed-bpm').value, 10) : 0;
        const bpm = (Number.isFinite(rawBpm) && rawBpm >= 30 && rawBpm <= 240) ? rawBpm : 0;
        const notes = $('ed-notes') ? $('ed-notes').value.trim() : '';
        const duration = $('ed-duration') ? $('ed-duration').value.trim() : '';
        const refUrl = $('ed-ref-url') ? $('ed-ref-url').value.trim() : '';
        const content = $('ed-content').value;
        if (!title || !artist) { showToast('Preencha o título e o artista.'); return; }

        if (state.editingSongId) {
          const song = state.songs.find(s => s.id === state.editingSongId);
          if (song) {
            song.title = title;
            song.artist = artist;
            song.style = style;
            song.key = key;
            song.tuning = tuning;
            if (bpm) song.bpm = bpm;
            else delete song.bpm;
            song.notes = notes;
            if (duration) song.duration = duration;
            else delete song.duration;
            if (refUrl && /^https?:\/\//i.test(refUrl)) song.refUrl = refUrl;
            else delete song.refUrl;
            song.content = content;
            if (typeof touchSong === 'function') touchSong(song);
          }
          if (state.currentSongId === state.editingSongId) {
            state.liveKey = key;
            state.liveModified = false;
            renderReader();
          }
          if (typeof viewingPlaylistId !== 'undefined' && viewingPlaylistId && $('playlist-view-modal') && !$('playlist-view-modal').classList.contains('view-hidden')) {
            if (typeof openPlaylistViewModal === 'function') {
              openPlaylistViewModal(viewingPlaylistId, { editMode: !!viewingPlaylistEditMode, preserveScroll: true });
            }
          }
        } else {
          const newObj = { id: uid('song'), title, artist, style, key, originalKey: key, capo: 0, originalCapo: 0, tuning, notes, showChordDiagrams: true, content, originalContent: content, updatedAt: Date.now() };
          if (bpm) newObj.bpm = bpm;
          if (duration) newObj.duration = duration;
          if (refUrl && /^https?:\/\//i.test(refUrl)) newObj.refUrl = refUrl;
          state.songs.push(newObj);
        }
        saveData();
        renderHome();
        closeSongModal();
        showToast('Cifra salva com sucesso!');
      });

      $('btn-delete-song').addEventListener('click', async () => {
        if (!state.editingSongId) return;
        const ok = await cmConfirm('Deseja realmente excluir esta cifra?', { title: 'Excluir cifra', confirmLabel: 'Excluir', danger: true });
        if (!ok) return;
        if (typeof markSongDeleted === 'function') markSongDeleted(state.editingSongId);
        state.songs = state.songs.filter(s => s.id !== state.editingSongId);
        state.playlists.forEach(p => { p.songIds = p.songIds.filter(id => id !== state.editingSongId); });
        saveData();
        closeSongModal();
        if (state.currentSongId === state.editingSongId) closeReader();
        else renderHome();
        showToast('Cifra excluída.');
      });

      // Move song to playlist modal
      $('btn-close-move-pl-modal').addEventListener('click', () => closeMoveToPlaylistModal());
      if ($('move-pl-modal')) {
        $('move-pl-modal').addEventListener('click', (e) => {
          if (e.target === $('move-pl-modal')) closeMoveToPlaylistModal();
        });
      }
      $('btn-move-pl-create').addEventListener('click', () => {
        completeMoveToNewPlaylist($('move-pl-new-name').value);
      });
      if ($('move-pl-new-name')) {
        $('move-pl-new-name').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            completeMoveToNewPlaylist($('move-pl-new-name').value);
          }
        });
      }

      // Fullscreen setlist view modal
      if ($('btn-close-pl-view-modal')) {
        $('btn-close-pl-view-modal').addEventListener('click', () => closePlaylistViewModal());
      }
      if ($('btn-close-pl-view-footer')) {
        $('btn-close-pl-view-footer').addEventListener('click', () => closePlaylistViewModal());
      }
      if ($('playlist-view-modal')) {
        $('playlist-view-modal').addEventListener('click', (e) => {
          if (e.target === $('playlist-view-modal')) closePlaylistViewModal();
        });
      }
      if ($('btn-pl-view-fav')) {
        $('btn-pl-view-fav').addEventListener('click', () => {
          if (typeof toggleCurrentPlaylistViewFavorite === 'function') {
            toggleCurrentPlaylistViewFavorite();
          }
        });
      }
      if ($('btn-pl-view-edit')) {
        $('btn-pl-view-edit').addEventListener('click', () => {
          if (typeof togglePlaylistViewEditMode === 'function') {
            togglePlaylistViewEditMode();
          }
        });
      }

      // Queue builder modal (fila a partir de um setlist)
      if ($('btn-close-queue-modal')) {
        $('btn-close-queue-modal').addEventListener('click', () => {
          if (typeof closeQueueBuilderModal === 'function') closeQueueBuilderModal();
        });
      }
      if ($('queue-builder-modal')) {
        $('queue-builder-modal').addEventListener('click', (e) => {
          if (e.target === $('queue-builder-modal') && typeof closeQueueBuilderModal === 'function') {
            closeQueueBuilderModal();
          }
        });
      }
      if ($('btn-queue-clear')) {
        $('btn-queue-clear').addEventListener('click', () => {
          if (typeof queueDraftState !== 'undefined' && queueDraftState) {
            queueDraftState.songIds = [];
            queueDraftState.expanded = false;
            queueDraftState.nameEdited = false;
            queueDraftState.customName = '';
            queueDraftState.linkedPlaylistId = null;
            queueDraftState.linkedPlaylistName = '';
            if (typeof syncLiveQueueIfActive === 'function') syncLiveQueueIfActive();
            if (typeof renderQueueBuilderLists === 'function') renderQueueBuilderLists();
          }
        });
      }
      if ($('queue-name-input')) {
        $('queue-name-input').addEventListener('input', (e) => {
          if (typeof queueDraftState === 'undefined' || !queueDraftState) return;
          const raw = e.target.value || '';
          const clean = raw.trim();
          if (!clean) {
            queueDraftState.nameEdited = false;
            queueDraftState.customName = '';
          } else {
            queueDraftState.nameEdited = true;
            queueDraftState.customName = clean;
          }
          const badge = $('queue-name-auto-badge');
          if (badge) badge.textContent = queueDraftState.nameEdited ? 'Personalizado' : 'Automático';
          if (typeof syncLiveQueueIfActive === 'function') syncLiveQueueIfActive();
        });
      }
      document.querySelectorAll('.queue-source-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          if (typeof queueDraftState !== 'undefined' && queueDraftState) {
            queueDraftState.sourceMode = tab.dataset.queueSrc || 'current';
            if (queueDraftState.sourceMode === 'others') queueDraftState.otherPlaylistId = '';
            if (typeof renderQueueBuilderLists === 'function') renderQueueBuilderLists();
          }
        });
      });
      if ($('queue-filter-songs')) {
        $('queue-filter-songs').addEventListener('input', (e) => {
          if (typeof queueDraftState !== 'undefined' && queueDraftState) {
            queueDraftState.searchQuery = e.target.value || '';
            if (typeof renderQueueBuilderLists === 'function') renderQueueBuilderLists();
          }
        });
      }
      if ($('btn-queue-toggle-more')) {
        $('btn-queue-toggle-more').addEventListener('click', () => {
          if (typeof queueDraftState !== 'undefined' && queueDraftState) {
            queueDraftState.expanded = !queueDraftState.expanded;
            if (typeof renderQueueBuilderLists === 'function') renderQueueBuilderLists();
          }
        });
      }
      if ($('btn-queue-create-pl')) {
        $('btn-queue-create-pl').addEventListener('click', () => {
          if (typeof createSetlistFromDraftQueue === 'function') createSetlistFromDraftQueue();
        });
      }
      if ($('btn-queue-play-seq')) {
        $('btn-queue-play-seq').addEventListener('click', () => {
          if (typeof openQueuePlayModeModal === 'function') openQueuePlayModeModal();
        });
      }
      if ($('btn-queue-mode-seq')) {
        $('btn-queue-mode-seq').addEventListener('click', () => {
          if (typeof closeQueuePlayModeModal === 'function') closeQueuePlayModeModal(true);
          if (typeof launchCustomQueue === 'function') launchCustomQueue(false);
        });
      }
      if ($('btn-queue-mode-shuf')) {
        $('btn-queue-mode-shuf').addEventListener('click', () => {
          if (typeof closeQueuePlayModeModal === 'function') closeQueuePlayModeModal(true);
          if (typeof launchCustomQueue === 'function') launchCustomQueue(true);
        });
      }
      if ($('btn-queue-mode-cancel')) {
        $('btn-queue-mode-cancel').addEventListener('click', () => {
          if (typeof closeQueuePlayModeModal === 'function') closeQueuePlayModeModal();
        });
      }
      if ($('queue-play-mode-modal')) {
        $('queue-play-mode-modal').addEventListener('click', (e) => {
          if (e.target === $('queue-play-mode-modal') && typeof closeQueuePlayModeModal === 'function') {
            closeQueuePlayModeModal();
          }
        });
      }

      // Playlist modal (tela cheia)
      $('btn-close-pl-modal').addEventListener('click', () => closePlaylistModal());
      $('btn-cancel-pl').addEventListener('click', () => closePlaylistModal());
      $('pl-filter-songs').addEventListener('input', renderPlaylistModalLists);
      if ($('btn-delete-pl')) {
        $('btn-delete-pl').addEventListener('click', () => deleteEditingPlaylist());
      }
      if ($('btn-pl-export-toggle')) {
        $('btn-pl-export-toggle').addEventListener('click', (e) => {
          e.stopPropagation();
          const pop = $('pl-export-popover');
          if (!pop) return;
          const willOpen = pop.classList.contains('view-hidden');
          pop.classList.toggle('view-hidden', !willOpen);
          $('btn-pl-export-toggle').setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      }
      if ($('btn-pl-export-json')) {
        $('btn-pl-export-json').addEventListener('click', (e) => {
          e.stopPropagation();
          exportCurrentPlaylist('json');
        });
      }
      if ($('btn-pl-export-txt')) {
        $('btn-pl-export-txt').addEventListener('click', (e) => {
          e.stopPropagation();
          exportCurrentPlaylist('txt');
        });
      }
      if ($('btn-pl-export-pdf')) {
        $('btn-pl-export-pdf').addEventListener('click', (e) => {
          e.stopPropagation();
          exportCurrentPlaylist('pdf');
        });
      }
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#pl-export-wrap')) {
          if (typeof closePlaylistExportPopover === 'function') closePlaylistExportPopover();
        }
      });
      $('btn-save-pl').addEventListener('click', () => {
        const name = $('pl-name-input').value.trim();
        if (!name) { showToast('Digite o nome do setlist.'); return; }
        const cleanSkipped = (Array.isArray(state.plDraftSkippedIds) ? state.plDraftSkippedIds : [])
          .filter(id => state.plDraftSongIds.includes(id));
        let savedPlRef = null;
        if (state.editingPlaylistId) {
          const pl = state.playlists.find(p => p.id === state.editingPlaylistId);
          if (pl) {
            pl.name = name;
            pl.songIds = [...state.plDraftSongIds];
            pl.skippedSongIds = cleanSkipped;
            delete pl.coverArtsSig;
            if (typeof touchPlaylist === 'function') touchPlaylist(pl);
            savedPlRef = pl;
          }
        } else {
          savedPlRef = { id: uid('pl'), name, songIds: [...state.plDraftSongIds], skippedSongIds: cleanSkipped, updatedAt: Date.now() };
          state.playlists.push(savedPlRef);
        }
        if (state.stageMode) {
          state.stageEditLocked = true;
        }
        saveData();
        renderHome();
        if (savedPlRef && typeof fetchSetlistCoverArt === 'function') {
          fetchSetlistCoverArt(savedPlRef, true);
        }
        closePlaylistModal();
        showToast('Setlist salvo!');
      });

      // Online search modal & preview fullscreen
      $('btn-close-online-modal').addEventListener('click', () => closeOnlineModal());
      $('btn-close-online-preview').addEventListener('click', () => closeOnlinePreviewModal());
      $('btn-back-online-preview').addEventListener('click', () => closeOnlinePreviewModal());
      if ($('btn-online-playlist-picker')) {
        $('btn-online-playlist-picker').addEventListener('click', (e) => {
          e.stopPropagation();
          const pop = $('online-playlist-popover');
          if (pop && !pop.classList.contains('view-hidden')) closeOnlinePlaylistPopover();
          else openOnlinePlaylistPopover();
        });
      }
      if ($('btn-close-online-pl-pop')) {
        $('btn-close-online-pl-pop').addEventListener('click', () => closeOnlinePlaylistPopover());
      }
      if ($('online-pl-backdrop')) {
        $('online-pl-backdrop').addEventListener('click', () => closeOnlinePlaylistPopover());
      }
      if ($('btn-online-pl-create')) {
        $('btn-online-pl-create').addEventListener('click', () => createAndSelectOnlinePlaylist());
      }
      if ($('online-new-playlist-name')) {
        $('online-new-playlist-name').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            createAndSelectOnlinePlaylist();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            closeOnlinePlaylistPopover();
          }
        });
      }
      $('online-search-form').addEventListener('submit', (e) => {
        e.preventDefault();
        hideOnlineSuggestions();
        performOnlineSearch();
      });
      $('online-search-input').addEventListener('input', (e) => {
        const val = e.target.value || '';
        clearTimeout(onlineSuggestTimer);
        if (val.trim().length < 2) {
          hideOnlineSuggestions();
          if (!val.trim()) loadOnlineTopSongs();
          return;
        }
        onlineSuggestTimer = setTimeout(() => fetchOnlineSuggestions(val), 200);
      });
      $('online-search-input').addEventListener('keydown', (e) => {
        if (!onlineSuggestItems.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          onlineSuggestActiveIdx = (onlineSuggestActiveIdx + 1) % onlineSuggestItems.length;
          updateActiveSuggestionVisual();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          onlineSuggestActiveIdx = (onlineSuggestActiveIdx - 1 + onlineSuggestItems.length) % onlineSuggestItems.length;
          updateActiveSuggestionVisual();
        } else if (e.key === 'Enter' && onlineSuggestActiveIdx >= 0) {
          e.preventDefault();
          selectOnlineSuggestion(onlineSuggestActiveIdx);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          hideOnlineSuggestions();
        }
      });
      $('online-search-input').addEventListener('blur', () => {
        setTimeout(() => hideOnlineSuggestions(), 160);
      });
      $('online-source-filter').addEventListener('change', () => {
        if (($('online-search-input').value || '').trim()) performOnlineSearch();
        else renderOnlineResults();
      });

      $('btn-online-strip-tabs').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        if (onlineDirectEditing && onlineActiveInlineCommit) onlineActiveInlineCommit(true);
        if (!item.hideTabs) {
          const res = stripTablature(item.content);
          if (res.removed === 0) {
            showToast('Nenhuma tablatura encontrada nesta cifra.');
            return;
          }
          item.hideTabs = true;
          renderOnlinePreviewContent();
          showToast('Tablaturas ocultadas (você pode reexibir depois em Ajustes).');
        } else {
          item.hideTabs = false;
          renderOnlinePreviewContent();
          showToast('Tablaturas reexibidas!');
        }
      });

      $('btn-online-strip-intro').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        if (onlineDirectEditing && onlineActiveInlineCommit) onlineActiveInlineCommit(true);
        if (!item.hideIntro) {
          const res = stripIntroAndSolos(item.content);
          if (res.removed === 0) {
            showToast('Nenhuma seção de Intro ou Solo encontrada nesta cifra.');
            return;
          }
          item.hideIntro = true;
          renderOnlinePreviewContent();
          showToast('Intro/Solo ocultados (você pode reexibir depois em Ajustes).');
        } else {
          item.hideIntro = false;
          renderOnlinePreviewContent();
          showToast('Intro/Solo reexibidos!');
        }
      });

      if ($('btn-online-toggle-diagrams')) {
        $('btn-online-toggle-diagrams').addEventListener('click', () => {
          const item = state.selectedOnlineSong;
          if (!item) return;
          item.showChordDiagrams = item.showChordDiagrams === false;
          renderOnlinePreviewContent();
        });
      }

      if ($('online-prev-diagrams')) {
        $('online-prev-diagrams').addEventListener('click', (e) => {
          if (onlineDirectEditing) return;
          const card = e.target.closest('.chord-mini-card');
          if (!card) return;
          e.stopPropagation();
          const lineIdx = parseInt(card.dataset.line, 10) || 0;
          const occIdx = parseInt(card.dataset.occ, 10) || 0;
          const chord = card.dataset.miniChord || '';
          if (chord) openChordModal(lineIdx, occIdx, chord, { isOnline: true, fromDiagramBar: true });
        });
      }

      if ($('btn-online-edit-dock')) {
        $('btn-online-edit-dock').addEventListener('click', (e) => {
          e.stopPropagation();
          if (onlineDirectEditing) exitOnlineDirectEdit(true);
          else enterOnlineDirectEdit();
        });
      }
      $('btn-online-direct-save').addEventListener('click', () => exitOnlineDirectEdit(false));
      $('btn-online-direct-cancel').addEventListener('click', () => exitOnlineDirectEdit(true));
      $('btn-online-direct-restore').addEventListener('click', () => restoreOnlineOriginal());
      $('btn-online-undo').addEventListener('mousedown', (e) => {
        e.preventDefault();
        suppressBlurUntil = performance.now() + 300;
      });
      $('btn-online-redo').addEventListener('mousedown', (e) => {
        e.preventDefault();
        suppressBlurUntil = performance.now() + 300;
      });
      $('btn-online-undo').addEventListener('click', (e) => {
        e.stopPropagation();
        performOnlineUndo();
      });
      $('btn-online-redo').addEventListener('click', (e) => {
        e.stopPropagation();
        performOnlineRedo();
      });

      // Mesma interação de edição direta do leitor (sem duplicar touchend + click)
      $('online-prev-content').addEventListener('mousedown', (e) => {
        if (!onlineDirectEditing || !onlineActiveInlineCommit) return;
        if (e.target.closest('.inline-direct-editable')) return;
        if (e.target.closest('.cifra-row-block')) {
          e.preventDefault();
          suppressBlurUntil = performance.now() + 450;
        }
      }, true);
      $('online-prev-content').addEventListener('touchstart', (e) => {
        if (!onlineDirectEditing || !onlineActiveInlineCommit) return;
        if (e.target.closest('.inline-direct-editable')) return;
        if (e.target.closest('.cifra-row-block')) {
          suppressBlurUntil = performance.now() + 450;
        }
      }, { capture: true, passive: true });
      $('online-prev-content').addEventListener('click', (e) => {
        if (!onlineDirectEditing) {
          const chordEl = e.target.closest('.chord-clickable');
          if (!chordEl) return;
          e.stopPropagation();
          const lineIdx = parseInt(chordEl.dataset.line, 10);
          const occIdx = parseInt(chordEl.dataset.occ, 10);
          const chord = chordEl.dataset.chord || chordEl.textContent.trim();
          openChordModal(lineIdx, occIdx, chord, { isOnline: true });
          return;
        }
        if (e.target.closest('.inline-line-editor-box') || e.target.closest('.inline-direct-editable')) return;

        const chordEl = e.target.closest('.chord-clickable');
        if (chordEl) {
          e.stopPropagation();
          if (onlineActiveInlineCommit) onlineActiveInlineCommit(true);
          suppressBlurUntil = 0;
          hideInlineTapUI();
          onlineActiveChord = {
            lineIdx: parseInt(chordEl.dataset.line, 10) || 0,
            occ: parseInt(chordEl.dataset.occ, 10) || 0
          };
          renderOnlinePreviewContent();
          return;
        }

        const block = e.target.closest('.cifra-row-block');
        if (!block) return;
        e.stopPropagation();
        handleOnlineDirectBlockTap(block, e.clientX, e.clientY);
      }, true);

      // Encaminha toques nas margens laterais (42px) para a linha mais próxima — igual ao #reader-scroll-area
      if ($('online-prev-diagrams')) {
        $('online-prev-diagrams').addEventListener('scroll', () => {
          if (typeof syncChordDiagramsFadeMask === 'function') syncChordDiagramsFadeMask($('online-prev-diagrams'));
        }, { passive: true });
      }
      const onlinePrevScrollEl = $('online-prev-scroll');
      if (onlinePrevScrollEl) {
        onlinePrevScrollEl.addEventListener('scroll', () => {
          if (onlineDirectEditing && onlineActiveChord) positionOnlineDirectChordMover();
          hideInlineTapUI();
        }, { passive: true });
        onlinePrevScrollEl.addEventListener('click', (e) => {
          if (!onlineDirectEditing) return;
          if (e.target.closest('.cifra-row-block') || e.target.closest('.inline-direct-editable')) return;
          const blocks = Array.from($('online-prev-content').querySelectorAll('.cifra-row-block'));
          if (!blocks.length) return;
          let best = null, bestDist = Infinity;
          for (const b of blocks) {
            const r = b.getBoundingClientRect();
            if (e.clientY >= r.top && e.clientY <= r.bottom) { best = b; bestDist = 0; break; }
            const d = e.clientY < r.top ? (r.top - e.clientY) : (e.clientY - r.bottom);
            if (d < bestDist) { bestDist = d; best = b; }
          }
          if (best && bestDist < 80) {
            e.stopPropagation();
            handleOnlineDirectBlockTap(best, e.clientX, e.clientY);
          }
        });
      }

      function transposeOnlineSong(semitones) {
        const item = state.selectedOnlineSong;
        if (!item) return;
        if (onlineDirectEditing && onlineActiveInlineCommit) onlineActiveInlineCommit(true);
        if (onlineDirectEditing) pushOnlineUndoSnapshot(item.content || '');
        const curKey = item.key || detectKeyFromContent(item.content);
        const nextKey = transposeKeyName(curKey, semitones);
        item.content = transposeContent(item.content, semitones, nextKey);
        item.key = nextKey;
        renderOnlinePreviewContent();
      }
      $('btn-online-key-down').addEventListener('click', () => transposeOnlineSong(-1));
      $('btn-online-key-up').addEventListener('click', () => transposeOnlineSong(1));
      $('btn-online-capo-down').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        const cur = Number(item.capo || 0);
        if (cur > 0) {
          item.capo = cur - 1;
          renderOnlinePreviewContent();
        }
      });
      $('btn-online-capo-up').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        const cur = Number(item.capo || 0);
        if (cur < 12) {
          item.capo = cur + 1;
          renderOnlinePreviewContent();
        }
      });

      $('btn-save-online-song').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        if (onlineActiveInlineCommit) onlineActiveInlineCommit(true);
        const folder = resolveSongStyle(item.style, item.artist, item.title);
        const plChoice = typeof onlineSelectedPlaylistId === 'string' ? onlineSelectedPlaylistId : '';

        const newSongId = uid('song');
        const chosenCapo = Number(item.capo || 0);
        const downloadedBpm = (Number.isFinite(Number(item.bpm)) && Number(item.bpm) >= 30 && Number(item.bpm) <= 240)
          ? Math.round(Number(item.bpm))
          : (typeof estimateFallbackBpmByStyle === 'function' ? estimateFallbackBpmByStyle(folder) : 96);
        const newSongObj = {
          id: newSongId,
          title: item.title,
          artist: item.artist,
          style: folder,
          key: item.key,
          originalKey: item.originalKey || item.key || detectKeyFromContent(item.content),
          capo: chosenCapo,
          originalCapo: chosenCapo,
          showChordDiagrams: item.showChordDiagrams !== false,
          content: item.content,
          originalContent: item.originalContent || item.content,
          bpm: downloadedBpm,
          updatedAt: Date.now()
        };
        if (item.duration) newSongObj.duration = item.duration;
        if (item.hideTabs) newSongObj.hideTabs = true;
        if (item.hideIntro) newSongObj.hideIntro = true;
        if (item.activeVersionType) newSongObj.activeVersionType = item.activeVersionType;
        if (item.altVersions && typeof item.altVersions === 'object' && Object.keys(item.altVersions).length) {
          newSongObj.altVersions = JSON.parse(JSON.stringify(item.altVersions));
        }
        state.songs.push(newSongObj);

        if (item._companionPromise && typeof item._companionPromise.then === 'function') {
          item._companionPromise.then((res) => {
            if (!res || !res.type || !res.entry) return;
            const saved = state.songs.find(s => s.id === newSongId);
            if (!saved) return;
            if (!saved.altVersions || typeof saved.altVersions !== 'object') saved.altVersions = {};
            saved.altVersions[res.type] = res.entry;
            if (!saved.bpm && res.entry.bpm >= 30 && res.entry.bpm <= 240) {
              saved.bpm = res.entry.bpm;
            }
            if (typeof touchSong === 'function') touchSong(saved);
            saveData();
          }).catch(() => {});
        }

        let msg = `"${item.title}" salva em ${folder}!`;
        if (plChoice) {
          const pl = state.playlists.find(p => p.id === plChoice);
          if (pl) {
            if (!Array.isArray(pl.songIds)) pl.songIds = [];
            if (!pl.songIds.includes(newSongId)) pl.songIds.push(newSongId);
            pl.updatedAt = Date.now();
            try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, pl.id); } catch (err) {}
            msg = `"${item.title}" adicionada ao setlist "${pl.name}"!`;
          }
        } else {
          try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, ''); } catch (err) {}
        }

        saveData();
        renderHome();
        if (typeof fetchSingleSongCoverArt === 'function') {
          fetchSingleSongCoverArt(newSongObj);
        }
        closeOnlinePreviewModal();
        showToast(msg, 'success');
      });
    });


      // Remove foco residual de botões após clique/toque para evitar destaque preso ao fechar menus
      document.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (btn && typeof btn.blur === 'function') {
          setTimeout(() => {
            if (document.activeElement === btn) btn.blur();
          }, 0);
        }
      }, true);

    // DRAWER
    function openSideDrawer() {
      const dr = $('side-drawer');
      if (dr && dr.classList.contains('open')) return;
      dr.classList.add('open');
      $('drawer-backdrop').classList.add('open');
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      pushNav('drawer');
    }
    function closeSideDrawer(skipHistory) {
      const dr = $('side-drawer');
      const wasOpen = !!(dr && dr.classList.contains('open'));
      if (dr) dr.classList.remove('open');
      if ($('drawer-backdrop')) $('drawer-backdrop').classList.remove('open');
      if (typeof syncMetronomeReaderBars === 'function') syncMetronomeReaderBars();
      if (!wasOpen) return;
      if (skipHistory === 'replace') {
        if (typeof markNavReplace === 'function') markNavReplace('drawer');
        return;
      }
      if (skipHistory !== true) popNav('drawer');
    }

    // HOME RENDERING
    function getStylesList() {
      const set = new Set(state.songs.map(s => (s.style || 'Outros').trim()));
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    }

    function updateStyleDatalist() {
      const dl = $('styles-datalist');
      dl.innerHTML = getStylesList().map(st => `<option value="${escapeHtml(st)}"></option>`).join('');
    }

    function renderHome(opts) {
      updateStyleDatalist();
      const songPlaylistMap = new Map();
      state.playlists.forEach(pl => {
        (pl.songIds || []).forEach(id => {
          if (!songPlaylistMap.has(id)) songPlaylistMap.set(id, pl.name);
        });
      });
      const homeSongs = state.songs.filter(s => !songPlaylistMap.has(s.id));
      const hp = state.homePrefs || { showRecent: true, recentDefaultCount: 4, recentExpandedLimit: 10, showStyleTabs: true, showStageBtn: true, playlistsLimit: 3, looseSongsLimit: 3, sortMode: 'freq' };
      const isStageHome = !!state.stageMode;
      const homeViewEl = $('home-view');
      if (homeViewEl) homeViewEl.classList.toggle('is-stage-home', isStageHome);
      if (document.body) document.body.classList.toggle('stage-home-active', isStageHome);
      const headerStagePill = $('header-stage-pill');
      if (headerStagePill) {
        headerStagePill.classList.toggle('view-hidden', !isStageHome && hp.showStageBtn === false);
      }
      const allStyles = Array.from(new Set(state.songs.map(s => (s.style || 'Outros').trim()).filter(Boolean)))
        .sort((a, b) => {
          if (hp.sortMode === 'alpha') return a.localeCompare(b, 'pt-BR');
          const ua = state.styleUsage[a] || { count: 0, lastUsed: 0 };
          const ub = state.styleUsage[b] || { count: 0, lastUsed: 0 };
          if ((ub.count || 0) !== (ua.count || 0)) return (ub.count || 0) - (ua.count || 0);
          if ((ub.lastUsed || 0) !== (ua.lastUsed || 0)) return (ub.lastUsed || 0) - (ua.lastUsed || 0);
          return a.localeCompare(b, 'pt-BR');
        });

      const tabsEl = $('style-tabs');
      if (tabsEl) tabsEl.classList.toggle('view-hidden', isStageHome || !hp.showStyleTabs);
      const CATEGORY_TABS = ['Estilo', 'Afinação', 'Tom', 'Artista'];
      const customTabsList = Array.isArray(state.customTabs)
        ? state.customTabs
        : (typeof loadCustomTabs === 'function' ? loadCustomTabs() : []);
      const customTabMap = new Map(customTabsList.map(t => ['custom:' + t.id, t]));
      const orderedTabs = (typeof sanitizeHomeTabsOrder === 'function')
        ? sanitizeHomeTabsOrder(hp.tabsOrder, customTabsList)
        : ['Todas', 'Setlists', 'Favoritas', ...CATEGORY_TABS, ...customTabsList.map(t => 'custom:' + t.id)];
      if (isStageHome || !hp.showStyleTabs || !orderedTabs.includes(state.activeTab)) state.activeTab = 'Todas';
      const isTabsReorder = !isStageHome && !!state.tabsReorderMode;
      state.tabsExpanded = false;
      if (tabsEl) tabsEl.classList.toggle('is-reordering-tabs', isTabsReorder);
      const getTabLabel = (tabKey) => {
        if (customTabMap.has(tabKey)) return customTabMap.get(tabKey).name;
        return tabKey;
      };
      const renderTabPillBtn = (tab) => {
        const isLocked = tab === 'Todas';
        const isCustom = customTabMap.has(tab);
        return `<button type="button" class="tab-pill ${state.activeTab === tab ? 'active' : ''} ${isCustom ? 'is-custom-tab' : ''} ${isLocked ? 'is-tab-locked' : 'is-tab-movable'}" data-tab="${escapeHtml(tab)}" ${isLocked ? 'data-tab-locked="1"' : ''}>${escapeHtml(getTabLabel(tab))}</button>`;
      };
      const tabsHtml = `
        <div class="tabs-smart-shell">
          <div class="tabs-scroll-wrap" id="home-tabs-scroll-wrap">
            <div class="tabs-primary-row tabs-smart-rail" id="home-tabs-primary-row">
              ${orderedTabs.map(renderTabPillBtn).join('')}
            </div>
          </div>
          <div class="tabs-rail-trailing">
            ${isTabsReorder ? `
              <span class="tabs-reorder-hint">Arraste para reordenar • "Todas" é fixa</span>
              <button type="button" class="tab-reorder-done-btn" id="btn-home-tabs-done" title="Concluir reorganização">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Concluir</span>
              </button>
            ` : `
              <button type="button" class="tab-pill-add-custom" id="btn-home-tabs-add-custom" title="Nova pílula personalizada" aria-label="Nova pílula personalizada">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              </button>
            `}
          </div>
        </div>
      `;
      if (tabsEl && tabsEl.dataset.lastHtml !== tabsHtml) {
        const prevRail = tabsEl.querySelector('#home-tabs-primary-row');
        const prevScrollLeft = prevRail ? prevRail.scrollLeft : 0;
        tabsEl.dataset.lastHtml = tabsHtml;
        tabsEl.innerHTML = tabsHtml;
        const railEl = tabsEl.querySelector('#home-tabs-primary-row');
        const scrollWrapEl = tabsEl.querySelector('#home-tabs-scroll-wrap');
        const syncRailFade = () => {
          if (!railEl || !scrollWrapEl) return;
          const maxScroll = Math.max(0, railEl.scrollWidth - railEl.clientWidth);
          scrollWrapEl.classList.toggle('has-scroll-left', railEl.scrollLeft > 4);
          scrollWrapEl.classList.toggle('has-scroll-right', maxScroll > 4 && railEl.scrollLeft < maxScroll - 4);
        };
        if (railEl) {
          railEl.scrollLeft = prevScrollLeft;
          railEl.addEventListener('scroll', syncRailFade, { passive: true });
          requestAnimationFrame(() => {
            const activePill = railEl.querySelector('.tab-pill.active');
            if (activePill && typeof activePill.scrollIntoView === 'function') {
              const rRect = railEl.getBoundingClientRect();
              const pRect = activePill.getBoundingClientRect();
              if (pRect.left < rRect.left + 8 || pRect.right > rRect.right - 8) {
                activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }
            }
            syncRailFade();
          });
        }
        tabsEl.querySelectorAll('.tab-pill[data-tab]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            if (state.tabsReorderMode) {
              e.preventDefault();
              e.stopPropagation();
              return;
            }
            const justDragged = Number(btn.dataset.justDragged || 0);
            if (justDragged && (Date.now() - justDragged) < 460) return;
            const nextTab = btn.dataset.tab;
            const prevTab = state.activeTab;
            const hadGroup = !!state.homeGroupFilter;
            state.activeTab = nextTab;
            state.selectedHomeStyle = null;
            state.homeGroupFilter = null;
            if (nextTab === 'Todas') {
              if (typeof popNavTo === 'function') popNavTo('home-tab');
            } else {
              if (hadGroup && typeof popNav === 'function') popNav('home-group');
              if (prevTab === 'Todas' && typeof pushNav === 'function') pushNav('home-tab');
            }
            renderHome({ skipEntryAnim: true });
          });
        });
        const doneReorderBtn = tabsEl.querySelector('#btn-home-tabs-done');
        if (doneReorderBtn) {
          doneReorderBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof exitHomeTabsReorderMode === 'function') exitHomeTabsReorderMode();
          });
        }
        const addCustomTabBtn = tabsEl.querySelector('#btn-home-tabs-add-custom');
        if (addCustomTabBtn) {
          addCustomTabBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (state.tabsReorderMode && typeof exitHomeTabsReorderMode === 'function') {
              exitHomeTabsReorderMode();
            }
            if (typeof openCustomTabModal === 'function') openCustomTabModal(null);
          });
        }
        if (typeof bindHomeTabsDrag === 'function') {
          bindHomeTabsDrag(tabsEl);
        }
      }

      const q = state.searchQuery.trim().toLowerCase();
      const filteredSongs = homeSongs.filter(s => {
        if (!q) return true;
        return (s.title || '').toLowerCase().includes(q) ||
               (s.artist || '').toLowerCase().includes(q) ||
               (s.style || '').toLowerCase().includes(q);
      });

      const contentEl = $('home-content');
      const blocks = { recent: '', playlists: '', styles: '' };
      let html = '';
      const reorderMode = !isStageHome && !!state.homeReorderMode;
      if (reorderMode) {
        state.activeTab = 'Todas';
        state.searchQuery = '';
      }

      // 1. ÚLTIMAS TOCADAS — Histórico unificado (Cifras, Setlists e Filas)
      if (((isStageHome && !state.stageHideRecent) || (!isStageHome && hp.showRecent)) && state.activeTab === 'Todas' && !q) {
        const rawRecDef = Number(hp.recentDefaultCount);
        const recentDefaultCount = rawRecDef === 2 ? 2 : (rawRecDef === 6 ? 6 : 4);
        const recentExpandedLimit = Math.max(recentDefaultCount, Math.min(20, Math.round(Number(hp.recentExpandedLimit) || 10)));
        const recentLayout = (!isStageHome && (hp.recentLayout === 'grid' || hp.recentLayout === 'compact')) ? hp.recentLayout : 'list';
        const validRecFilters = ['all', 'songs', 'playlists', 'queues'];
        const recentFilter = isStageHome
          ? 'all'
          : (validRecFilters.includes(hp.recentFilter) ? hp.recentFilter : (hp.recentShowCollections === false ? 'songs' : 'all'));
        const recentShowMeta = isStageHome || hp.recentShowMeta !== false;
        const recentRawList = isStageHome
          ? (Array.isArray(state.stageRecentSongIds) ? state.stageRecentSongIds : [])
          : (Array.isArray(state.recentSongIds) ? state.recentSongIds : []);
        const normRecentFn = typeof normalizeRecentEntry === 'function'
          ? normalizeRecentEntry
          : (x => typeof x === 'string' ? { type: 'song', id: x } : x);

        let recentItems = [];
        const seenRecentKeys = new Set();
        for (const rawItem of recentRawList) {
          const item = normRecentFn(rawItem);
          if (!item) continue;
          const rKey = `${item.type}:${item.id}`;
          if (seenRecentKeys.has(rKey)) continue;

          if (item.type === 'song') {
            if (recentFilter !== 'all' && recentFilter !== 'songs') continue;
            const s = state.songs.find(x => x.id === item.id);
            if (!s) continue;
            seenRecentKeys.add(rKey);
            recentItems.push({ type: 'song', key: rKey, id: s.id, song: s });
          } else if (item.type === 'playlist') {
            if (recentFilter !== 'all' && recentFilter !== 'playlists') continue;
            const pl = state.playlists.find(p => p.id === item.id);
            if (!pl) continue;
            const plSongs = (pl.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
            if (!plSongs.length) continue;
            seenRecentKeys.add(rKey);
            recentItems.push({ type: 'playlist', key: rKey, id: pl.id, playlist: pl, songs: plSongs, mode: item.mode || '', resumeState: item.resumeState || null });
          } else if (item.type === 'queue') {
            if (recentFilter !== 'all' && recentFilter !== 'queues') continue;
            const qSongs = (item.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
            if (!qSongs.length) continue;
            seenRecentKeys.add(rKey);
            recentItems.push({ type: 'queue', key: rKey, id: item.id, queue: item, songs: qSongs, mode: item.mode || '', resumeState: item.resumeState || null });
          }
          if (recentItems.length >= recentExpandedLimit) break;
        }

        const hasStoredRecent = (() => { try { return localStorage.getItem(RECENT_SONGS_KEY) !== null; } catch (e) { return false; } })();
        if (!isStageHome && !hasStoredRecent && recentItems.length === 0 && state.songs.length > 0 && (recentFilter === 'all' || recentFilter === 'songs')) {
          recentItems = state.songs
            .slice(0, recentExpandedLimit)
            .map(s => ({ type: 'song', key: `song:${s.id}`, id: s.id, song: s }));
        }

        if (recentItems.length > 0) {
          const hasMoreRecent = recentItems.length > recentDefaultCount;
          if (!hasMoreRecent && state.recentSongsExpanded) state.recentSongsExpanded = false;
          const isRecentExpanded = hasMoreRecent && !!state.recentSongsExpanded;
          const primaryRecent = recentItems.slice(0, recentDefaultCount);
          const extraRecent = recentItems.slice(recentDefaultCount);
          const recentSongIcons = [
            `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg>`,
            `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 18V5l6 2"/><circle cx="9" cy="18" r="3"/></svg>`,
            `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`
          ];
          const recentSetlistIcon = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>`;
          const recentQueueIcon = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>`;
          const recentQueueEditIcon = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;

          const isRecentGrid = !isStageHome && recentLayout === 'grid';
          const isRecentList = !isStageHome && recentLayout === 'list';
          const isRecentCompact = !isStageHome && recentLayout === 'compact';
          const useRecentCovers = isRecentGrid || isRecentList;

          const renderRecentCard = (item, isExtra, staggerIdx, rowIdx) => {
            if (item.type === 'playlist') {
              const pl = item.playlist;
              const cnt = item.songs.length;
              const songsWord = cnt === 1 ? 'música' : 'músicas';
              const durTxt = (typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(item.songs) : '';
              const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
              const modeLabel = item.mode === 'shuf' ? 'Aleatório' : (item.mode === 'seq' ? 'Sequência' : '');
              const metaSubHtml = isRecentCompact
                ? `<span class="recent-compact-type">Setlist</span><span class="recent-compact-sep"> · </span><span>${cnt}${durClean ? ` • ${escapeHtml(durClean)}` : ''}</span>`
                : escapeHtml(recentShowMeta
                    ? [`${cnt} ${songsWord}`, durClean, modeLabel].filter(Boolean).join(' • ')
                    : `${cnt} ${songsWord}`);
              const leftVisualHtml = isStageHome
                ? ''
                : (useRecentCovers && typeof renderRecentItemArtHtml === 'function'
                    ? renderRecentItemArtHtml(item, recentSetlistIcon)
                    : `<span class="recent-row-ico is-recent-pl-ico" aria-hidden="true">${recentSetlistIcon}</span>`);
              return `
                <article class="recent-card is-recent-playlist ${isExtra ? 'recent-card-extra' : ''}" ${isExtra ? `style="--stagger-i:${staggerIdx}"` : ''} data-open-recent-pl="${escapeHtml(pl.id)}" data-recent-mode="${escapeHtml(item.mode || '')}">
                  ${leftVisualHtml}
                  <div class="recent-card-body">
                    <div class="recent-card-top-row">
                      <div class="recent-card-title-wrap"><span class="recent-card-title" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span></div>
                      ${isStageHome ? `
                        <button type="button" class="recent-card-remove" data-remove-recent="${escapeHtml(item.key)}" title="Remover de Últimas tocadas" aria-label="Remover ${escapeHtml(pl.name)}">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                      ` : ''}
                    </div>
                    <div class="recent-card-bottom">
                      <div class="recent-card-artist-wrap"><span class="recent-card-artist">${metaSubHtml}</span></div>
                      ${isStageHome ? `<span class="recent-card-type-badge is-setlist">Setlist</span>` : ''}
                    </div>
                  </div>
                  ${!isStageHome && !isRecentCompact ? `<span class="recent-card-type-badge is-setlist">Setlist</span>` : ''}
                </article>
              `;
            }

            if (item.type === 'queue') {
              const qObj = item.queue;
              const qTitle = qObj.name || 'Fila de reprodução';
              const cnt = item.songs.length;
              const songsWord = cnt === 1 ? 'música' : 'músicas';
              const durTxt = (typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(item.songs) : '';
              const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
              const modeLabel = item.mode === 'shuf' ? 'Aleatório' : (item.mode === 'seq' ? 'Sequência' : '');
              const srcName = (qObj.sourcePlaylistName || '').trim();
              const showSrc = srcName && srcName.toLowerCase() !== qTitle.trim().toLowerCase() && srcName.toLowerCase() !== 'setlist';
              const metaSubHtml = isRecentCompact
                ? `<span class="recent-compact-type">Fila</span><span class="recent-compact-sep"> · </span><span>${cnt}${durClean ? ` • ${escapeHtml(durClean)}` : ''}</span>`
                : escapeHtml(recentShowMeta
                    ? [`${cnt} ${songsWord}`, durClean, showSrc ? `de ${srcName}` : modeLabel].filter(Boolean).join(' • ')
                    : `${cnt} ${songsWord}`);
              const leftVisualHtml = isStageHome
                ? ''
                : (useRecentCovers && typeof renderRecentItemArtHtml === 'function'
                    ? renderRecentItemArtHtml(item, recentQueueIcon)
                    : `<span class="recent-row-ico is-recent-q-ico" aria-hidden="true">${recentQueueIcon}</span>`);
              return `
                <article class="recent-card is-recent-queue ${isExtra ? 'recent-card-extra' : ''}" ${isExtra ? `style="--stagger-i:${staggerIdx}"` : ''} data-open-recent-queue="${escapeHtml(qObj.id)}" data-recent-mode="${escapeHtml(item.mode || '')}">
                  ${leftVisualHtml}
                  <div class="recent-card-body">
                    <div class="recent-card-top-row">
                      <div class="recent-card-title-wrap"><span class="recent-card-title" data-pl-name-marquee="${escapeHtml(qTitle)}">${escapeHtml(qTitle)}</span></div>
                      ${isStageHome ? `
                        <button type="button" class="recent-card-remove" data-remove-recent="${escapeHtml(item.key)}" title="Remover de Últimas tocadas" aria-label="Remover ${escapeHtml(qTitle)}">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                      ` : ''}
                    </div>
                    <div class="recent-card-bottom">
                      <div class="recent-card-artist-wrap"><span class="recent-card-artist">${metaSubHtml}</span></div>
                      ${isStageHome ? `<span class="recent-card-type-badge is-queue">Fila</span>` : ''}
                    </div>
                  </div>
                  ${!isStageHome ? `
                    <div class="recent-card-right-group">
                      ${!isRecentCompact ? `<span class="recent-card-type-badge is-queue">Fila</span>` : ''}
                      <button type="button" class="recent-queue-menu-btn" data-queue-row-menu-toggle="${escapeHtml(qObj.id)}" title="Opções da fila" aria-label="Opções da fila ${escapeHtml(qTitle)}" aria-haspopup="menu" aria-expanded="false">
                        <svg class="ico-svg queue-plus-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                      </button>
                      <div class="song-card-menu recent-queue-dropdown view-hidden" data-queue-row-menu="${escapeHtml(qObj.id)}" role="menu">
                        <button type="button" class="song-card-menu-item ${typeof isFavoriteQueue === 'function' && isFavoriteQueue(qObj.id) ? 'is-fav-active' : ''}" data-fav-queue="${escapeHtml(qObj.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                          <span>${typeof isFavoriteQueue === 'function' && isFavoriteQueue(qObj.id) ? 'Remover das favoritas' : 'Adicionar às favoritas'}</span>
                        </button>
                        <button type="button" class="song-card-menu-item" data-edit-recent-queue="${escapeHtml(qObj.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg>
                          <span>Editar fila</span>
                        </button>
                        <button type="button" class="song-card-menu-item danger" data-remove-recent="${escapeHtml(item.key)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
                          <span>Remover</span>
                        </button>
                      </div>
                    </div>
                  ` : ''}
                </article>
              `;
            }

            const s = item.song;
            const songIconSvg = recentSongIcons[(rowIdx || 0) % recentSongIcons.length];
            const leftVisualHtml = isStageHome
              ? ''
              : (useRecentCovers && typeof renderRecentItemArtHtml === 'function'
                  ? renderRecentItemArtHtml(item, songIconSvg)
                  : `<span class="recent-row-ico" aria-hidden="true">${songIconSvg}</span>`);
            return `
              <article class="recent-card is-recent-song ${isExtra ? 'recent-card-extra' : ''}" ${isExtra ? `style="--stagger-i:${staggerIdx}"` : ''} data-open-recent="${escapeHtml(s.id)}">
                ${leftVisualHtml}
                <div class="recent-card-body">
                  <div class="recent-card-top-row">
                    <div class="recent-card-title-wrap"><span class="recent-card-title" data-pl-name-marquee="${escapeHtml(s.title)}">${escapeHtml(s.title)}</span></div>
                    ${isStageHome ? `
                      <button type="button" class="recent-card-remove" data-remove-recent="${escapeHtml(item.key)}" title="Remover de Últimas tocadas" aria-label="Remover ${escapeHtml(s.title)}">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </button>
                    ` : ''}
                  </div>
                  <div class="recent-card-bottom">
                    <div class="recent-card-artist-wrap"><span class="recent-card-artist">${escapeHtml(s.artist || 'Artista')}${(recentShowMeta && s.capo) ? ` · <span class="recent-card-capo">Capo ${s.capo}ª</span>` : ''}</span></div>
                    ${isStageHome ? `<span class="recent-card-key">${escapeHtml(s.key || 'C')}</span>` : ''}
                  </div>
                </div>
                ${!isStageHome ? `<span class="recent-card-key">${escapeHtml(s.key || 'C')}</span>` : ''}
              </article>
            `;
          };
          html += `
            <section class="recent-section recent-layout-${recentLayout}" aria-label="Últimas tocadas">
              <div class="recent-header">
                <h2>Últimas tocadas</h2>
                <div class="recent-header-actions">
                  ${!isStageHome ? `
                    <button type="button" class="hub-icon-btn" id="btn-hub-recent-settings" title="Configurações de Últimas tocadas" aria-label="Configurações de Últimas tocadas">
                      <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    </button>
                  ` : `
                    <button type="button" class="recent-hide-stage-btn" id="btn-stage-hide-recent" title="Ocultar Últimas tocadas no Modo Palco" aria-label="Ocultar Últimas tocadas no Modo Palco">
                      <svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
                    </button>
                  `}
                  <button type="button" class="recent-clear-btn" id="btn-clear-recent-all" title="Limpar Últimas tocadas" aria-label="Limpar Últimas tocadas">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                  </button>
                </div>
              </div>
              <div class="recent-list-card">
                <div class="recent-strip" id="recent-songs-strip">
                  ${primaryRecent.map((it, idx) => renderRecentCard(it, false, 0, idx)).join('')}
                </div>
                ${extraRecent.length > 0 ? `
                  <div class="recent-extra-collapse ${isRecentExpanded ? 'is-open' : ''}" id="recent-extra-collapse" aria-hidden="${isRecentExpanded ? 'false' : 'true'}">
                    <div class="recent-extra-inner">
                      <div class="recent-strip recent-strip-extra">
                        ${extraRecent.map((it, i) => renderRecentCard(it, true, i, primaryRecent.length + i)).join('')}
                      </div>
                    </div>
                  </div>
                ` : ''}
              </div>
              ${hasMoreRecent ? `
                <div class="recent-footer">
                  <button type="button" class="recent-more-btn ${isRecentExpanded ? 'is-expanded' : ''}" id="btn-toggle-recent-all" data-remaining-count="${extraRecent.length}" aria-expanded="${isRecentExpanded ? 'true' : 'false'}">
                    <span>${isRecentExpanded ? 'Ver menos' : `Ver mais (${extraRecent.length})`}</span>
                    <svg class="ico-svg ico-svg-sm recent-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                  </button>
                </div>
              ` : ''}
            </section>
          `;
        } else if (!isStageHome && recentFilter !== 'all') {
          const filterEmptyTxt = recentFilter === 'songs'
            ? 'Nenhuma música tocada recentemente.'
            : (recentFilter === 'playlists' ? 'Nenhum setlist tocado recentemente.' : 'Nenhuma fila tocada recentemente.');
          html += `
            <section class="recent-section recent-layout-${recentLayout}" aria-label="Últimas tocadas">
              <div class="recent-header">
                <h2>Últimas tocadas</h2>
                <div class="recent-header-actions">
                  <button type="button" class="hub-icon-btn" id="btn-hub-recent-settings" title="Configurações de Últimas tocadas" aria-label="Configurações de Últimas tocadas">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  </button>
                </div>
              </div>
              <div class="recent-filter-empty">${filterEmptyTxt}</div>
            </section>
          `;
        }
      }

      blocks.recent = html;
      html = '';

      // 2. SEÇÃO E CARD DE PLAYLISTS
      if (state.activeTab === 'Todas' || state.activeTab === 'Setlists') {
        const stageHiddenSet = new Set(Array.isArray(state.stageHiddenPlaylistIds) ? state.stageHiddenPlaylistIds : []);
        const hiddenStageCount = isStageHome
          ? state.playlists.filter(pl => stageHiddenSet.has(pl.id)).length
          : 0;
        const filteredPls = state.playlists.filter(pl => {
          if (isStageHome && stageHiddenSet.has(pl.id)) return false;
          if (!q) return true;
          if ((pl.name || '').toLowerCase().includes(q)) return true;
          return pl.songIds.some(id => {
            const s = state.songs.find(x => x.id === id);
            return s && ((s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q));
          });
        });

        const activePlSession = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
        const pinnedIds = Array.isArray(state.pinnedPlaylistIds) ? state.pinnedPlaylistIds : [];
        const pinnedSet = new Set(pinnedIds);
        const pinnedOrderMap = new Map(pinnedIds.map((id, i) => [id, i]));
        const pinnedCount = state.playlists.filter(pl => pinnedSet.has(pl.id)).length;
        const recentOrderMap = new Map(state.recentPlaylistIds.map((id, i) => [id, i]));
        const sortedRecentPls = [...filteredPls].sort((a, b) => {
          const aPin = pinnedOrderMap.has(a.id);
          const bPin = pinnedOrderMap.has(b.id);
          if (aPin !== bPin) return aPin ? -1 : 1;
          if (aPin && bPin) return pinnedOrderMap.get(a.id) - pinnedOrderMap.get(b.id);
          const aActive = !!(activePlSession && activePlSession.playlistId === a.id);
          const bActive = !!(activePlSession && activePlSession.playlistId === b.id);
          if (aActive !== bActive) return aActive ? -1 : 1;
          if (hp.sortMode === 'alpha') return (a.name || '').localeCompare(b.name || '', 'pt-BR');
          const ua = state.playlistUsage[a.id] || { count: 0, lastUsed: 0 };
          const ub = state.playlistUsage[b.id] || { count: 0, lastUsed: 0 };
          if ((ub.count || 0) !== (ua.count || 0)) return (ub.count || 0) - (ua.count || 0);
          if ((ub.lastUsed || 0) !== (ua.lastUsed || 0)) return (ub.lastUsed || 0) - (ua.lastUsed || 0);
          const ra = recentOrderMap.has(a.id) ? recentOrderMap.get(a.id) : 9999;
          const rb = recentOrderMap.has(b.id) ? recentOrderMap.get(b.id) : 9999;
          if (ra !== rb) return ra - rb;
          return 0;
        });

        const showAllPlaylistsTab = state.activeTab === 'Setlists';
        const plLimit = isStageHome ? 5 : Math.max(1, Math.min(10, Number(hp.playlistsLimit) || 4));
        const topThreePls = showAllPlaylistsTab ? sortedRecentPls : sortedRecentPls.slice(0, plLimit);
        const remainingPls = showAllPlaylistsTab ? [] : sortedRecentPls.slice(plLimit);
        if (remainingPls.length === 0 && state.playlistsPanelOpen) {
          state.playlistsPanelOpen = false;
        }
        const isPanelOpen = remainingPls.length > 0 && !!state.playlistsPanelOpen;
        const visiblePls = isPanelOpen ? sortedRecentPls : topThreePls;

        const pinSvgIcon = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-2l-2-2V5h1V3H6v2h1v8l-2 2z"/></svg>`;
        const eyeOffSvgIcon = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`;
        const stagePencilMiniSvg = `<svg class="ico-svg stage-lock-pencil-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;
        const stageLockClosedSvg = `<svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
        const stageLockOpenSvg = `<svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
        const stageHideMode = isStageHome && !!state.stageHideEditMode;
        const stagePinMode = isStageHome && !!state.stagePinEditMode;
        const stageEditLocked = !isStageHome || state.stageEditLocked !== false;
        const stageEditUnlocked = isStageHome && !stageEditLocked;
        const hasStageQuickAction = stageHideMode || stagePinMode;
        const plDecoGuitarWaveSvg = `
          <span class="hub-pl-deco" aria-hidden="true">
            <svg class="hub-pl-deco-guitar" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg>
            <svg class="hub-pl-deco-wave" viewBox="0 0 36 24" width="34" height="22" fill="none">
              <line x1="2" y1="10" x2="2" y2="14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="7" y1="7" x2="7" y2="17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="17" y1="2" x2="17" y2="22" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="22" y1="5" x2="22" y2="19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="27" y1="8" x2="27" y2="16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="32" y1="10" x2="32" y2="14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </span>
        `;
        const plPrefs = state.playlistPrefs || (typeof loadPlaylistPrefs === 'function' ? loadPlaylistPrefs() : {});
        const plLayout = (!isStageHome && (plPrefs.cardLayout === 'list' || plPrefs.cardLayout === 'compact')) ? plPrefs.cardLayout : 'grid';
        const plShowCover = !isStageHome && plLayout !== 'compact' && plPrefs.showCover !== false;
        const plShowDuration = isStageHome || plPrefs.showDuration !== false;
        const plShowQueueOnCard = !isStageHome && (plLayout === 'list' || plLayout === 'compact') && plPrefs.showQueueBtn !== false;
        const plListFallbackCoverHtml = `
          <div class="hub-pl-art-card is-fallback" aria-hidden="true">
            <span class="hub-pl-art-fallback-ico">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg>
            </span>
          </div>
        `;
        const renderHubMiniCard = (pl, extraIdx) => {
          const plSongs = (isStageHome && typeof getPlayablePlaylistSongs === 'function')
            ? getPlayablePlaylistSongs(pl)
            : (pl.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
          const cnt = plSongs.length;
          const durTxt = (plShowDuration && cnt > 0 && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(plSongs) : '';
          const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
          const songsWord = cnt === 1 ? 'música' : 'músicas';
          const summaryTxt = cnt > 0 ? (durClean ? `${cnt} ${songsWord} • ${durClean}` : `${cnt} ${songsWord}`) : '0 músicas';
          const isActivePl = !!(activePlSession && activePlSession.playlistId === pl.id);
          const isPinnedPl = pinnedSet.has(pl.id);
          return `
            <div class="hub-pl-mini-card ${typeof extraIdx === 'number' ? 'hub-pl-mini-extra' : ''} ${isActivePl ? 'has-active-session' : ''} ${isPinnedPl ? 'is-pinned-pl' : ''} ${hasStageQuickAction ? 'has-stage-quick-btn' : ''} ${stageEditUnlocked ? 'is-stage-editable' : ''}" ${typeof extraIdx === 'number' ? `style="--stagger-i:${extraIdx}"` : ''} data-mini-pl-card="${escapeHtml(pl.id)}">
              ${!isStageHome ? `
                <div class="hub-pl-title-row">
                  <button type="button" class="hub-pl-mini-open" data-open-hub-pl="${escapeHtml(pl.id)}" title="Abrir setlist${durTxt ? ' · ' + durTxt : ''}">
                    <span class="hub-pl-mini-name" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
                    ${isPinnedPl ? `<span class="hub-pl-pin-ico" title="Setlist fixada no topo" aria-hidden="true">${pinSvgIcon}</span>` : ''}
                  </button>
                </div>
              ` : `
                <button type="button" class="hub-pl-mini-open" data-open-hub-pl="${escapeHtml(pl.id)}" title="${stageEditLocked ? 'Tocar setlist' : 'Editar setlist'}${durTxt ? ' · ' + durTxt : ''}">
                  <span class="hub-pl-mini-name" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
                </button>
              `}
              ${stageHideMode ? `
                <button type="button" class="stage-card-quick-btn is-hide-btn" data-stage-hide-pl="${escapeHtml(pl.id)}" title="Ocultar setlist no Modo Palco" aria-label="Ocultar setlist ${escapeHtml(pl.name)}">
                  ${eyeOffSvgIcon}
                </button>
              ` : (stagePinMode ? `
                <button type="button" class="stage-card-quick-btn is-pin-btn ${isPinnedPl ? 'is-pinned' : ''}" data-stage-toggle-pin-pl="${escapeHtml(pl.id)}" title="${isPinnedPl ? 'Desafixar setlist' : 'Fixar setlist no topo'}" aria-label="${isPinnedPl ? 'Desafixar' : 'Fixar'} ${escapeHtml(pl.name)}" aria-pressed="${isPinnedPl ? 'true' : 'false'}">
                  ${pinSvgIcon}
                </button>
              ` : (stageEditUnlocked ? `
                <span class="stage-pl-edit-corner" title="Toque no card para editar" aria-hidden="true">${stagePencilMiniSvg}</span>
              ` : (isStageHome && isPinnedPl ? `
                <span class="stage-pl-pin-corner" title="Setlist fixada no topo" aria-hidden="true">${pinSvgIcon}</span>
              ` : '')))}
              ${!isStageHome ? `
                <button type="button" class="hub-pl-more-btn" data-mini-pl-menu="${escapeHtml(pl.id)}" title="Mais opções" aria-label="Mais opções do setlist" aria-expanded="false">
                  <svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>
                </button>
                <div class="hub-pl-more-menu" data-mini-pl-dropdown="${escapeHtml(pl.id)}" role="menu" aria-label="Opções do setlist" aria-hidden="true">
                  ${!plShowQueueOnCard ? `
                    <button type="button" class="hub-pl-more-item" data-mini-queue-pl="${escapeHtml(pl.id)}" role="menuitem">
                      <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                      <span>Montar fila</span>
                    </button>
                  ` : ''}
                  <button type="button" class="hub-pl-more-item ${typeof isFavoritePlaylist === 'function' && isFavoritePlaylist(pl.id) ? 'is-active' : ''}" data-pl-menu-fav="${escapeHtml(pl.id)}" role="menuitem">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${typeof isFavoritePlaylist === 'function' && isFavoritePlaylist(pl.id) ? 'Remover das favoritas' : 'Adicionar às favoritas'}</span>
                  </button>
                  <button type="button" class="hub-pl-more-item ${isPinnedPl ? 'is-active' : ''}" data-pl-menu-pin="${escapeHtml(pl.id)}" role="menuitem">
                    ${pinSvgIcon}
                    <span>${isPinnedPl ? 'Desafixar' : 'Fixar'}</span>
                  </button>
                  <button type="button" class="hub-pl-more-item" data-rename-pl="${escapeHtml(pl.id)}" role="menuitem">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1"/><path d="M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5"/><path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1"/><path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7"/><path d="M9 7v10"/></svg>
                    <span>Renomear</span>
                  </button>
                  <button type="button" class="hub-pl-more-item" data-pl-menu-share="${escapeHtml(pl.id)}" role="menuitem">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                    <span>Exportar</span>
                  </button>
                  <button type="button" class="hub-pl-more-item" data-pl-menu-edit="${escapeHtml(pl.id)}" role="menuitem">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg>
                    <span>Editar setlist</span>
                  </button>
                  <button type="button" class="hub-pl-more-item is-danger" data-pl-menu-delete="${escapeHtml(pl.id)}" role="menuitem">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    <span>Deletar</span>
                  </button>
                </div>
              ` : ''}
              <div class="hub-pl-mini-actions">
                <span class="hub-pl-mini-summary" title="${escapeHtml(summaryTxt)}">
                  ${isStageHome
                    ? `<span class="stage-summary-count stage-summary-marquee" data-pl-name-marquee="${escapeHtml(`${cnt} ${songsWord}`)}">${cnt} ${songsWord}</span>${durTxt ? `<span class="stage-summary-dur stage-summary-marquee" data-pl-name-marquee="${escapeHtml(durTxt)}">${escapeHtml(durTxt)}</span>` : ''}`
                    : `<span class="hub-pl-meta-inline"><span class="hub-pl-meta-count">${cnt} ${songsWord}</span>${durClean ? `<span class="hub-pl-meta-sep" aria-hidden="true"> • </span><span class="hub-pl-meta-dur">${escapeHtml(durClean)}</span>` : ''}</span>`
                  }
                </span>
                ${!isStageHome
                  ? (plShowCover
                      ? (typeof renderSetlistArtThumbHtml === 'function'
                          ? renderSetlistArtThumbHtml(pl, plLayout === 'list' ? plListFallbackCoverHtml : plDecoGuitarWaveSvg)
                          : (plLayout === 'list' ? plListFallbackCoverHtml : plDecoGuitarWaveSvg))
                      : (plLayout === 'grid' ? plDecoGuitarWaveSvg : ''))
                  : ''}
                ${isActivePl ? `
                  <div class="hub-pl-resume-group" role="group" aria-label="Continuar ou cancelar setlist">
                    <button type="button" class="hub-pl-pill-icon hub-pl-resume-btn" data-mini-resume-pl="${escapeHtml(pl.id)}" title="Continuar setlist" aria-label="Continuar setlist">
                      <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>
                      <span class="hub-pl-resume-label">Continuar</span>
                    </button>
                    <button type="button" class="hub-pl-pill-icon danger hub-pl-stop-btn" data-mini-stop-pl="${escapeHtml(pl.id)}" title="Cancelar setlist" aria-label="Cancelar setlist">
                      <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                    </button>
                  </div>
                ` : `
                  ${!isStageHome ? `
                    <div class="hub-pl-play-btns">
                      ${plShowQueueOnCard ? `
                        <button type="button" class="hub-pl-pill-icon hub-pl-rect-queue" data-mini-queue-pl="${escapeHtml(pl.id)}" title="Montar fila com este setlist" aria-label="Montar fila de ${escapeHtml(pl.name)}">
                          <svg viewBox="0 0 24 24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                          <span class="hub-pl-pill-label">Fila</span>
                        </button>
                      ` : ''}
                      <button type="button" class="hub-pl-pill-icon ${plLayout === 'grid' ? 'hub-pl-circle-play' : 'hub-pl-rect-play'}" data-mini-play-toggle="${escapeHtml(pl.id)}" title="Tocar setlist" aria-label="Tocar setlist ${escapeHtml(pl.name)}">
                        <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>
                      </button>
                    </div>
                  ` : `
                    <button type="button" class="hub-pl-pill-icon" data-mini-play-toggle="${escapeHtml(pl.id)}" title="Opções de reprodução" aria-label="Opções de reprodução">
                      <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                      <span class="hub-pl-pill-label">Tocar</span>
                    </button>
                  `}
                `}
              </div>
              <div class="hub-pl-play-popover view-hidden" data-mini-play-pop="${escapeHtml(pl.id)}" data-mini-pop="play" role="group" aria-label="Modo de reprodução">
                <button type="button" class="hub-pl-pill-icon" data-mini-seq-pl="${escapeHtml(pl.id)}" title="Tocar em sequência com rolagem" aria-label="Tocar em sequência">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h11"/><path d="m18 15 3 3-3 3"/></svg>
                  <span class="hub-pl-pill-label">Sequência</span>
                </button>
                <button type="button" class="hub-pl-pill-icon" data-mini-shuf-pl="${escapeHtml(pl.id)}" title="Tocar aleatório com rolagem" aria-label="Tocar aleatório">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>
                  <span class="hub-pl-pill-label">Aleatório</span>
                </button>
                <button type="button" class="hub-pl-pill-icon danger" data-mini-cancel-pl="${escapeHtml(pl.id)}" title="Cancelar" aria-label="Cancelar">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            </div>
          `;
        };

        const hiddenStagePls = isStageHome
          ? state.playlists.filter(pl => stageHiddenSet.has(pl.id))
          : [];
        if (hiddenStagePls.length === 0 && state.stageHiddenPopupOpen) {
          state.stageHiddenPopupOpen = false;
        }
        const stageHiddenPopupOpen = isStageHome && !!state.stageHiddenPopupOpen && hiddenStagePls.length > 0;
        html += `
          <section class="home-hub-section" aria-label="Setlists">
            <div class="hub-section-header ${isStageHome ? 'is-stage-actions-header' : ''}">
              ${!isStageHome ? `<h2>Meus Setlists</h2>` : ''}
              <div class="hub-header-actions">
                ${isStageHome ? `
                  <button type="button" class="stage-home-filter-btn ${stageHideMode ? 'is-open' : ''}" id="btn-stage-filter-playlists" title="${stageHideMode ? 'Concluir ocultação' : 'Ocultar setlists nos cards'}" aria-label="Ocultar setlists nos cards" aria-pressed="${stageHideMode ? 'true' : 'false'}">
                    <svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                  ${hiddenStageCount > 0 ? `
                    <button type="button" class="stage-home-filter-btn ${stageHiddenPopupOpen ? 'is-open' : ''}" id="btn-stage-view-hidden" title="Ver setlists ocultos para restaurar" aria-label="Ver setlists ocultos (${hiddenStageCount})">
                      ${eyeOffSvgIcon}
                      <span class="stage-filter-badge">${hiddenStageCount}</span>
                    </button>
                  ` : ''}
                  <button type="button" class="stage-home-filter-btn stage-home-pin-btn ${stagePinMode ? 'is-open' : ''}" id="btn-stage-pin-playlists" title="${stagePinMode ? 'Concluir fixação' : 'Fixar setlists nos cards'}" aria-label="Fixar setlists nos cards" aria-pressed="${stagePinMode ? 'true' : 'false'}">
                    ${pinSvgIcon}
                  </button>
                  <button type="button" class="stage-home-filter-btn stage-home-edit-lock-btn ${stageEditUnlocked ? 'is-unlocked' : 'is-locked'}" id="btn-stage-edit-lock" title="${stageEditLocked ? 'Edição bloqueada — toque para liberar edição dos setlists' : 'Edição liberada — toque para travar novamente'}" aria-label="${stageEditLocked ? 'Edição bloqueada' : 'Edição liberada'}" aria-pressed="${stageEditLocked ? 'true' : 'false'}">
                    ${stagePencilMiniSvg}
                    ${stageEditLocked ? stageLockClosedSvg : stageLockOpenSvg}
                  </button>
                  <button type="button" class="stage-home-filter-btn stage-home-gear-btn" id="btn-stage-home-settings" title="Configurações do Modo Palco" aria-label="Configurações do Modo Palco">
                    <svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  </button>
                  <button type="button" class="stage-home-filter-btn stage-home-power-icon-btn" id="btn-stage-home-power" title="Desativar Modo Palco" aria-label="Desativar Modo Palco">
                    <svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>
                  </button>
                ` : `
                  <button type="button" class="hub-icon-btn" id="btn-hub-playlist-settings" title="Configurações dos setlists" aria-label="Configurações dos setlists"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
                  <button type="button" class="hub-new-amber-btn" id="btn-hub-new-playlist" title="Novo setlist" aria-label="Novo setlist"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Novo</span></button>
                `}
              </div>
            </div>
            ${stageHiddenPopupOpen ? `
              <div class="stage-hidden-popup-backdrop" id="stage-hidden-popup-backdrop" role="dialog" aria-modal="true" aria-label="Setlists ocultos no Modo Palco">
                <div class="stage-hidden-popup-card">
                  <div class="stage-hidden-popup-hdr">
                    <div class="stage-hidden-popup-title-wrap">
                      ${eyeOffSvgIcon}
                      <span>Setlists ocultos (${hiddenStagePls.length})</span>
                    </div>
                    <button type="button" class="stage-hidden-popup-close" id="btn-close-stage-hidden-popup" aria-label="Fechar">
                      <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                    </button>
                  </div>
                  <div class="stage-hidden-popup-list">
                    ${hiddenStagePls.map(pl => {
                      const cnt = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
                      return `
                        <div class="stage-hidden-popup-row">
                          <div class="stage-hidden-popup-info">
                            <span class="stage-hidden-popup-name">${escapeHtml(pl.name)}</span>
                            <span class="stage-hidden-popup-meta">${cnt} ${cnt === 1 ? 'música' : 'músicas'}</span>
                          </div>
                          <button type="button" class="stage-hidden-restore-btn" data-stage-restore-pl="${escapeHtml(pl.id)}">Restaurar</button>
                        </div>
                      `;
                    }).join('')}
                  </div>
                  <div class="stage-hidden-popup-foot">
                    <button type="button" class="stage-hidden-restore-all-btn" id="btn-stage-show-all-pls">Restaurar todos</button>
                  </div>
                </div>
              </div>
            ` : ''}
            <div class="playlists-hub-card pl-layout-${plLayout} ${!plShowCover ? 'pl-no-cover' : ''} ${isPanelOpen ? 'open' : ''}" id="playlists-hub-card">
              ${isStageHome ? `
                <div class="stage-hub-card-title">
                  <h2>Setlists <span class="count-badge">${filteredPls.length}</span></h2>
                </div>
              ` : ''}
              <div class="playlists-hub-main">
                <div class="playlists-hub-right">
                  ${topThreePls.length === 0
                    ? (isStageHome && hiddenStageCount > 0
                        ? `<div class="hub-pl-empty stage-pl-all-hidden"><span>Todos os setlists estão ocultos neste modo</span><button type="button" class="stage-pl-filter-action" id="btn-stage-empty-show-all">Mostrar setlists</button></div>`
                        : `<div class="hub-pl-empty">Nenhum setlist ainda</div>`)
                    : `<div class="hub-pl-cards">${topThreePls.map(pl => renderHubMiniCard(pl)).join('')}</div>${remainingPls.length > 0 ? `<div class="hub-pl-extra-collapse ${isPanelOpen ? 'is-open' : ''}" id="hub-pl-extra-collapse" aria-hidden="${isPanelOpen ? 'false' : 'true'}"><div class="hub-pl-extra-inner"><div class="hub-pl-cards hub-pl-extra-cards" id="hub-pl-extra-cards">${remainingPls.map((pl, idx) => renderHubMiniCard(pl, idx)).join('')}</div></div></div>` : ''}`
                  }
                </div>
              </div>
              ${remainingPls.length > 0 ? `
                <div class="playlists-hub-footer">
                  <button type="button" class="playlists-hub-more-btn" id="btn-toggle-playlists-pill" data-remaining-count="${remainingPls.length}" aria-expanded="${isPanelOpen ? 'true' : 'false'}">
                    <span>${isPanelOpen ? 'Ver menos' : `Ver mais (${remainingPls.length})`}</span>
                    <svg class="ico-svg ico-svg-sm playlists-hub-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                  </button>
                </div>
              ` : ''}
            </div>
          </section>
        `;
      }

      // 3. CIFRAS (TODAS = SEM PLAYLIST POR ESTILO; ABAS ESTILO/AFINAÇÃO/TOM/ARTISTA = CARDS + ADICIONAR À PLAYLIST)
      blocks.playlists = html;
      html = '';
      if (!isStageHome && state.activeTab !== 'Setlists') {
        const renderSongCardItem = (s, extraIdx, cardOpts) => {
          const tunMeta = s.tuning && typeof getSongTuningMeta === 'function' ? getSongTuningMeta(s.tuning) : null;
          const extraCls = typeof extraIdx === 'number' ? ' loose-song-extra' : '';
          const extraStyle = typeof extraIdx === 'number' ? ` style="--stagger-i:${extraIdx}"` : '';
          const showQuickPlus = !!(cardOpts && cardOpts.showQuickPlus);
          const isFavSong = typeof isFavoriteSong === 'function' ? isFavoriteSong(s.id) : false;
          const songCoverUrl = typeof _lookupCachedSongCoverUrl === 'function' ? _lookupCachedSongCoverUrl(s) : '';
          const songNoteFallback = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`;
          const songCoverHtml = songCoverUrl
            ? `<div class="song-card-cover" aria-hidden="true"><img src="${escapeHtml(songCoverUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('is-fallback');this.remove()" /><span class="song-card-cover-fallback">${songNoteFallback}</span></div>`
            : `<div class="song-card-cover is-fallback" aria-hidden="true"><span class="song-card-cover-fallback">${songNoteFallback}</span></div>`;
          return `
            <article class="song-card${extraCls}"${extraStyle} data-open-song="${escapeHtml(s.id)}">
              <div class="song-card-top">
                ${songCoverHtml}
                <div class="song-card-info">
                  <div class="song-title" data-pl-name-marquee="${escapeHtml(s.title)}">${escapeHtml(s.title)}</div>
                  <div class="song-card-subline">
                    <span class="song-artist">${escapeHtml(s.artist)}</span>
                    ${tunMeta && s.tuning ? `<span class="song-card-tuning-dot">· ${escapeHtml(tunMeta.shortLabel)}</span>` : ''}
                  </div>
                </div>
                <div class="song-badges-right">
                  ${s.capo ? `<span class="capo-pill">Capo ${s.capo}ª</span>` : ''}
                  <span class="key-badge">${escapeHtml(s.key || 'C')}</span>
                  ${showQuickPlus ? `
                    <button type="button" class="song-quick-add-pl-btn" data-move-song-pl="${escapeHtml(s.id)}" title="Adicionar ao setlist" aria-label="Adicionar ${escapeHtml(s.title)} ao setlist">
                      <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                    </button>
                  ` : ''}
                  <button type="button" class="song-menu-btn" data-song-menu-toggle="${escapeHtml(s.id)}" title="Mais opções" aria-label="Mais opções de ${escapeHtml(s.title)}" aria-haspopup="menu" aria-expanded="false">
                    <svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>
                  </button>
                </div>
              </div>
              <div class="song-card-menu view-hidden" data-song-menu="${escapeHtml(s.id)}" role="menu">
                <button type="button" class="song-card-menu-item ${isFavSong ? 'is-fav-active' : ''}" data-fav-song="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                  <span>${isFavSong ? 'Remover das favoritas' : 'Adicionar às favoritas'}</span>
                </button>
                <button type="button" class="song-card-menu-item" data-edit-song="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  <span>Editar cifra</span>
                </button>
                <button type="button" class="song-card-menu-item" data-move-song-pl="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>
                  <span>Mover para setlist</span>
                </button>
                <button type="button" class="song-card-menu-item" data-dup-song="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span>Duplicar cifra</span>
                </button>
                <button type="button" class="song-card-menu-item" data-export-song="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                  <span>Exportar / Compartilhar</span>
                </button>
                <button type="button" class="song-card-menu-item danger" data-del-song="${escapeHtml(s.id)}" role="menuitem">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
                  <span>Excluir cifra</span>
                </button>
              </div>
            </article>`;
        };

        if (String(state.activeTab || '').startsWith('custom:')) {
          const activeCustomId = String(state.activeTab).slice(7);
          const activeCustomTab = customTabsList.find(t => t.id === activeCustomId);
          if (activeCustomTab) {
            const cPls = (activeCustomTab.playlistIds || [])
              .map(id => state.playlists.find(p => p.id === id))
              .filter(pl => pl && (!q || (pl.name || '').toLowerCase().includes(q)));
            const cSongs = (activeCustomTab.songIds || [])
              .map(id => state.songs.find(s => s.id === id))
              .filter(s => s && (!q || (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q)));
            const totalC = cPls.length + cSongs.length;
            const customAllSongIds = [];
            const customSongSeen = new Set();
            cSongs.forEach(s => {
              if (s && s.id && !customSongSeen.has(s.id)) {
                customSongSeen.add(s.id);
                customAllSongIds.push(s.id);
              }
            });
            cPls.forEach(pl => {
              (pl.songIds || []).forEach(id => {
                if (id && !customSongSeen.has(id) && state.songs.some(s => s.id === id)) {
                  customSongSeen.add(id);
                  customAllSongIds.push(id);
                }
              });
            });
            const customIdsCsv = customAllSongIds.join(',');

            html += `
              <div class="home-custom-tab-head">
                <div class="home-custom-tab-titles">
                  <h2>${escapeHtml(activeCustomTab.name)} <span class="count-badge">${totalC}</span></h2>
                </div>
                <div class="home-custom-tab-actions">
                  <div class="home-col-plus-wrap">
                    <button type="button" class="home-col-plus-btn" data-col-plus-toggle="custom:${escapeHtml(activeCustomTab.id)}" title="Criar setlist ou fila" aria-label="Criar setlist ou fila" aria-haspopup="menu" aria-expanded="false">
                      <svg class="ico-svg home-col-plus-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                    </button>
                    <div class="song-card-menu home-col-plus-menu view-hidden" data-col-plus-menu="custom:${escapeHtml(activeCustomTab.id)}" role="menu">
                      <button type="button" class="song-card-menu-item" data-col-create-setlist="${escapeHtml(customIdsCsv)}" data-col-label="${escapeHtml(activeCustomTab.name)}" role="menuitem">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>
                        <span>Criar setlist</span>
                      </button>
                      <button type="button" class="song-card-menu-item" data-col-create-queue="${escapeHtml(customIdsCsv)}" data-col-label="${escapeHtml(activeCustomTab.name)}" role="menuitem">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                        <span>Criar fila</span>
                      </button>
                    </div>
                  </div>
                  <button type="button" class="home-custom-tab-act-btn is-danger" data-del-custom-tab="${escapeHtml(activeCustomTab.id)}" title="Excluir pílula" aria-label="Excluir pílula">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
                  </button>
                </div>
              </div>`;

            if (totalC === 0) {
              html += `
                <section class="home-fav-empty" aria-label="${escapeHtml(activeCustomTab.name)}">
                  <div class="home-fav-empty-ico" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                  </div>
                  <div class="home-fav-empty-title">Pílula vazia</div>
                  <p class="home-fav-empty-desc">Adicione setlists ou músicas para acessar tudo rapidamente por aqui.</p>
                  <button type="button" class="btn-primary btn-sm home-custom-tab-empty-btn" data-edit-custom-tab="${escapeHtml(activeCustomTab.id)}">Adicionar itens</button>
                </section>`;
            } else {
              if (cPls.length > 0) {
                const plPrefsC = state.playlistPrefs || (typeof loadPlaylistPrefs === 'function' ? loadPlaylistPrefs() : {});
                const plLayoutC = (plPrefsC.cardLayout === 'list' || plPrefsC.cardLayout === 'compact') ? plPrefsC.cardLayout : 'grid';
                const plShowCoverC = plLayoutC !== 'compact' && plPrefsC.showCover !== false;
                const plShowDurC = plPrefsC.showDuration !== false;
                const plShowQueueC = (plLayoutC === 'list' || plLayoutC === 'compact') && plPrefsC.showQueueBtn !== false;
                const activePlSesC = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
                const pinnedSetC = new Set(Array.isArray(state.pinnedPlaylistIds) ? state.pinnedPlaylistIds : []);
                const pinSvgC = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
                const decoCSvg = `<span class="hub-pl-deco" aria-hidden="true"><svg class="hub-pl-deco-guitar" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg></span>`;
                const listFallbackC = `<div class="hub-pl-art-card is-fallback" aria-hidden="true"><span class="hub-pl-art-fallback-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg></span></div>`;

                const cPlCardsHtml = cPls.map(pl => {
                  const plSongs = (pl.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
                  const cnt = plSongs.length;
                  const durTxt = (plShowDurC && cnt > 0 && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(plSongs) : '';
                  const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
                  const songsWord = cnt === 1 ? 'música' : 'músicas';
                  const summaryTxt = cnt > 0 ? (durClean ? `${cnt} ${songsWord} • ${durClean}` : `${cnt} ${songsWord}`) : '0 músicas';
                  const isActivePl = !!(activePlSesC && activePlSesC.playlistId === pl.id);
                  const isPinnedPl = pinnedSetC.has(pl.id);
                  const isFavPl = typeof isFavoritePlaylist === 'function' ? isFavoritePlaylist(pl.id) : false;
                  return `
                    <div class="hub-pl-mini-card ${isActivePl ? 'has-active-session' : ''} ${isPinnedPl ? 'is-pinned-pl' : ''}" data-mini-pl-card="${escapeHtml(pl.id)}">
                      <div class="hub-pl-title-row">
                        <button type="button" class="hub-pl-mini-open" data-open-hub-pl="${escapeHtml(pl.id)}" title="Abrir setlist">
                          <span class="hub-pl-mini-name" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
                          ${isPinnedPl ? `<span class="hub-pl-pin-ico" aria-hidden="true">${pinSvgC}</span>` : ''}
                        </button>
                      </div>
                      <button type="button" class="hub-pl-more-btn" data-mini-pl-menu="${escapeHtml(pl.id)}" title="Mais opções" aria-label="Mais opções do setlist" aria-expanded="false">
                        <svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>
                      </button>
                      <div class="hub-pl-more-menu" data-mini-pl-dropdown="${escapeHtml(pl.id)}" role="menu" aria-label="Opções do setlist" aria-hidden="true">
                        ${!plShowQueueC ? `
                          <button type="button" class="hub-pl-more-item" data-mini-queue-pl="${escapeHtml(pl.id)}" role="menuitem">
                            <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                            <span>Montar fila</span>
                          </button>
                        ` : ''}
                        <button type="button" class="hub-pl-more-item ${isFavPl ? 'is-active' : ''}" data-pl-menu-fav="${escapeHtml(pl.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                          <span>${isFavPl ? 'Remover das favoritas' : 'Adicionar às favoritas'}</span>
                        </button>
                        <button type="button" class="hub-pl-more-item" data-rename-pl="${escapeHtml(pl.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1"/><path d="M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5"/><path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1"/><path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7"/><path d="M9 7v10"/></svg>
                          <span>Renomear</span>
                        </button>
                        <button type="button" class="hub-pl-more-item" data-pl-menu-edit="${escapeHtml(pl.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg>
                          <span>Editar setlist</span>
                        </button>
                      </div>
                      <div class="hub-pl-mini-actions">
                        <span class="hub-pl-mini-summary" title="${escapeHtml(summaryTxt)}">
                          <span class="hub-pl-meta-inline"><span class="hub-pl-meta-count">${cnt} ${songsWord}</span>${durClean ? `<span class="hub-pl-meta-sep" aria-hidden="true"> • </span><span class="hub-pl-meta-dur">${escapeHtml(durClean)}</span>` : ''}</span>
                        </span>
                        ${plShowCoverC
                          ? (typeof renderSetlistArtThumbHtml === 'function' ? renderSetlistArtThumbHtml(pl, plLayoutC === 'list' ? listFallbackC : decoCSvg) : decoCSvg)
                          : (plLayoutC === 'grid' ? decoCSvg : '')
                        }
                        ${isActivePl ? `
                          <div class="hub-pl-resume-group" role="group">
                            <button type="button" class="hub-pl-pill-icon hub-pl-resume-btn" data-mini-resume-pl="${escapeHtml(pl.id)}" title="Continuar setlist">
                              <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>
                              <span class="hub-pl-resume-label">Continuar</span>
                            </button>
                            <button type="button" class="hub-pl-pill-icon danger hub-pl-stop-btn" data-mini-stop-pl="${escapeHtml(pl.id)}" title="Cancelar setlist">
                              <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                            </button>
                          </div>
                        ` : `
                          <div class="hub-pl-play-btns">
                            ${plShowQueueC ? `
                              <button type="button" class="hub-pl-pill-icon hub-pl-rect-queue" data-mini-queue-pl="${escapeHtml(pl.id)}" title="Montar fila">
                                <svg viewBox="0 0 24 24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                                <span class="hub-pl-pill-label">Fila</span>
                              </button>
                            ` : ''}
                            <button type="button" class="hub-pl-pill-icon ${plLayoutC === 'grid' ? 'hub-pl-circle-play' : 'hub-pl-rect-play'}" data-mini-play-toggle="${escapeHtml(pl.id)}" title="Tocar setlist">
                              <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>
                            </button>
                          </div>
                        `}
                      </div>
                    </div>`;
                }).join('');
                html += `
                  <section class="home-hub-section home-fav-section" aria-label="Setlists">
                    <div class="hub-section-header">
                      <h2>Setlists <span class="count-badge">${cPls.length}</span></h2>
                    </div>
                    <div class="playlists-hub-card pl-layout-${plLayoutC} ${!plShowCoverC ? 'pl-no-cover' : ''}">
                      <div class="playlists-hub-main">
                        <div class="playlists-hub-right">
                          <div class="hub-pl-cards">${cPlCardsHtml}</div>
                        </div>
                      </div>
                    </div>
                  </section>`;
              }

              if (cSongs.length > 0) {
                html += `
                  <section class="home-hub-section home-fav-section" aria-label="Músicas">
                    <div class="hub-section-header">
                      <h2>Músicas <span class="count-badge">${cSongs.length}</span></h2>
                    </div>
                    <div class="songs-grid">${cSongs.map(s => renderSongCardItem(s)).join('')}</div>
                  </section>`;
              }
            }
          }
        } else if (state.activeTab === 'Favoritas') {
          const favObj = state.favorites || (typeof loadFavorites === 'function' ? loadFavorites() : { songIds: [], playlistIds: [], queues: [] });
          const favPls = (favObj.playlistIds || [])
            .map(id => state.playlists.find(p => p.id === id))
            .filter(pl => pl && (!q || (pl.name || '').toLowerCase().includes(q)));
          const favQueues = (favObj.queues || [])
            .map(qItem => {
              const qSongs = (qItem.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
              return qSongs.length ? { queue: qItem, songs: qSongs } : null;
            })
            .filter(item => item && (!q || (item.queue.name || '').toLowerCase().includes(q)));
          const favSongs = (favObj.songIds || [])
            .map(id => state.songs.find(s => s.id === id))
            .filter(s => s && (!q || (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q)));

          if (favPls.length === 0 && favQueues.length === 0 && favSongs.length === 0) {
            html += `
              <section class="home-fav-empty" aria-label="Favoritas">
                <div class="home-fav-empty-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </div>
                <div class="home-fav-empty-title">Nenhuma favorita ainda</div>
                <p class="home-fav-empty-desc">Use os 3 pontinhos (⋮) em qualquer Setlist, Fila ou Música para adicionar aqui.</p>
              </section>`;
          } else {
            const plPrefsFav = state.playlistPrefs || (typeof loadPlaylistPrefs === 'function' ? loadPlaylistPrefs() : {});
            const plLayoutFav = (plPrefsFav.cardLayout === 'list' || plPrefsFav.cardLayout === 'compact') ? plPrefsFav.cardLayout : 'grid';
            const plShowCoverFav = plLayoutFav !== 'compact' && plPrefsFav.showCover !== false;
            const plShowDurFav = plPrefsFav.showDuration !== false;
            const plShowQueueFav = (plLayoutFav === 'list' || plLayoutFav === 'compact') && plPrefsFav.showQueueBtn !== false;
            const activePlSesFav = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
            const pinnedSetFav = new Set(Array.isArray(state.pinnedPlaylistIds) ? state.pinnedPlaylistIds : []);
            const pinSvgFav = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
            const decoFavSvg = `<span class="hub-pl-deco" aria-hidden="true"><svg class="hub-pl-deco-guitar" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg></span>`;
            const listFallbackFav = `<div class="hub-pl-art-card is-fallback" aria-hidden="true"><span class="hub-pl-art-fallback-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg></span></div>`;

            if (favPls.length > 0) {
              const favPlCardsHtml = favPls.map(pl => {
                const plSongs = (pl.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
                const cnt = plSongs.length;
                const durTxt = (plShowDurFav && cnt > 0 && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(plSongs) : '';
                const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
                const songsWord = cnt === 1 ? 'música' : 'músicas';
                const summaryTxt = cnt > 0 ? (durClean ? `${cnt} ${songsWord} • ${durClean}` : `${cnt} ${songsWord}`) : '0 músicas';
                const isActivePl = !!(activePlSesFav && activePlSesFav.playlistId === pl.id);
                const isPinnedPl = pinnedSetFav.has(pl.id);
                return `
                  <div class="hub-pl-mini-card ${isActivePl ? 'has-active-session' : ''} ${isPinnedPl ? 'is-pinned-pl' : ''}" data-mini-pl-card="${escapeHtml(pl.id)}">
                    <div class="hub-pl-title-row">
                      <button type="button" class="hub-pl-mini-open" data-open-hub-pl="${escapeHtml(pl.id)}" title="Abrir setlist">
                        <span class="hub-pl-mini-name" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
                        ${isPinnedPl ? `<span class="hub-pl-pin-ico" aria-hidden="true">${pinSvgFav}</span>` : ''}
                      </button>
                    </div>
                    <button type="button" class="hub-pl-more-btn" data-mini-pl-menu="${escapeHtml(pl.id)}" title="Mais opções" aria-label="Mais opções do setlist" aria-expanded="false">
                      <svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>
                    </button>
                    <div class="hub-pl-more-menu" data-mini-pl-dropdown="${escapeHtml(pl.id)}" role="menu" aria-label="Opções do setlist" aria-hidden="true">
                      ${!plShowQueueFav ? `
                        <button type="button" class="hub-pl-more-item" data-mini-queue-pl="${escapeHtml(pl.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                          <span>Montar fila</span>
                        </button>
                      ` : ''}
                      <button type="button" class="hub-pl-more-item is-active" data-pl-menu-fav="${escapeHtml(pl.id)}" role="menuitem">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        <span>Remover das favoritas</span>
                      </button>
                      <button type="button" class="hub-pl-more-item" data-rename-pl="${escapeHtml(pl.id)}" role="menuitem">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1"/><path d="M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5"/><path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1"/><path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7"/><path d="M9 7v10"/></svg>
                        <span>Renomear</span>
                      </button>
                      <button type="button" class="hub-pl-more-item" data-pl-menu-edit="${escapeHtml(pl.id)}" role="menuitem">
                        <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg>
                        <span>Editar setlist</span>
                      </button>
                    </div>
                    <div class="hub-pl-mini-actions">
                      <span class="hub-pl-mini-summary" title="${escapeHtml(summaryTxt)}">
                        <span class="hub-pl-meta-inline"><span class="hub-pl-meta-count">${cnt} ${songsWord}</span>${durClean ? `<span class="hub-pl-meta-sep" aria-hidden="true"> • </span><span class="hub-pl-meta-dur">${escapeHtml(durClean)}</span>` : ''}</span>
                      </span>
                      ${plShowCoverFav
                        ? (typeof renderSetlistArtThumbHtml === 'function' ? renderSetlistArtThumbHtml(pl, plLayoutFav === 'list' ? listFallbackFav : decoFavSvg) : decoFavSvg)
                        : (plLayoutFav === 'grid' ? decoFavSvg : '')
                      }
                      ${isActivePl ? `
                        <div class="hub-pl-resume-group" role="group">
                          <button type="button" class="hub-pl-pill-icon hub-pl-resume-btn" data-mini-resume-pl="${escapeHtml(pl.id)}" title="Continuar setlist">
                            <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>
                            <span class="hub-pl-resume-label">Continuar</span>
                          </button>
                          <button type="button" class="hub-pl-pill-icon danger hub-pl-stop-btn" data-mini-stop-pl="${escapeHtml(pl.id)}" title="Cancelar setlist">
                            <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                          </button>
                        </div>
                      ` : `
                        <div class="hub-pl-play-btns">
                          ${plShowQueueFav ? `
                            <button type="button" class="hub-pl-pill-icon hub-pl-rect-queue" data-mini-queue-pl="${escapeHtml(pl.id)}" title="Montar fila">
                              <svg viewBox="0 0 24 24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                              <span class="hub-pl-pill-label">Fila</span>
                            </button>
                          ` : ''}
                          <button type="button" class="hub-pl-pill-icon ${plLayoutFav === 'grid' ? 'hub-pl-circle-play' : 'hub-pl-rect-play'}" data-mini-play-toggle="${escapeHtml(pl.id)}" title="Tocar setlist">
                            <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>
                          </button>
                        </div>
                      `}
                    </div>
                  </div>`;
              }).join('');
              html += `
                <section class="home-hub-section home-fav-section" aria-label="Setlists favoritos">
                  <div class="hub-section-header">
                    <h2>Setlists favoritos <span class="count-badge">${favPls.length}</span></h2>
                  </div>
                  <div class="playlists-hub-card pl-layout-${plLayoutFav} ${!plShowCoverFav ? 'pl-no-cover' : ''}">
                    <div class="playlists-hub-main">
                      <div class="playlists-hub-right">
                        <div class="hub-pl-cards">${favPlCardsHtml}</div>
                      </div>
                    </div>
                  </div>
                </section>`;
            }

            if (favQueues.length > 0) {
              const favQueueIcon = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>`;
              const favQueuesHtml = favQueues.map(({ queue: qObj, songs: qSongs }) => {
                const cnt = qSongs.length;
                const songsWord = cnt === 1 ? 'música' : 'músicas';
                const durTxt = (typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(qSongs) : '';
                const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
                const metaSub = [`${cnt} ${songsWord}`, durClean].filter(Boolean).join(' • ');
                return `
                  <article class="recent-card is-recent-queue" data-open-fav-queue="${escapeHtml(qObj.id)}">
                    <span class="recent-row-ico is-recent-q-ico" aria-hidden="true">${favQueueIcon}</span>
                    <div class="recent-card-body">
                      <div class="recent-card-top-row">
                        <div class="recent-card-title-wrap"><span class="recent-card-title">${escapeHtml(qObj.name || 'Fila de reprodução')}</span></div>
                      </div>
                      <div class="recent-card-bottom">
                        <div class="recent-card-artist-wrap"><span class="recent-card-artist">${escapeHtml(metaSub)}</span></div>
                      </div>
                    </div>
                    <div class="recent-card-right-group">
                      <span class="recent-card-type-badge is-queue">Fila</span>
                      <button type="button" class="recent-queue-menu-btn" data-queue-row-menu-toggle="${escapeHtml(qObj.id)}" title="Opções da fila" aria-label="Opções da fila" aria-haspopup="menu" aria-expanded="false">
                        <svg class="ico-svg queue-plus-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                      </button>
                      <div class="song-card-menu recent-queue-dropdown view-hidden" data-queue-row-menu="${escapeHtml(qObj.id)}" role="menu">
                        <button type="button" class="song-card-menu-item is-fav-active" data-fav-queue="${escapeHtml(qObj.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                          <span>Remover das favoritas</span>
                        </button>
                        <button type="button" class="song-card-menu-item" data-edit-recent-queue="${escapeHtml(qObj.id)}" role="menuitem">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg>
                          <span>Editar fila</span>
                        </button>
                      </div>
                    </div>
                  </article>`;
              }).join('');
              html += `
                <section class="home-hub-section home-fav-section" aria-label="Filas favoritas">
                  <div class="hub-section-header">
                    <h2>Filas favoritas <span class="count-badge">${favQueues.length}</span></h2>
                  </div>
                  <div class="recent-list-card">
                    <div class="recent-strip">${favQueuesHtml}</div>
                  </div>
                </section>`;
            }

            if (favSongs.length > 0) {
              const favSongIdsCsv = favSongs.map(s => s.id).join(',');
              html += `
                <section class="home-hub-section home-fav-section" aria-label="Músicas favoritas">
                  <div class="hub-section-header">
                    <h2>Músicas favoritas <span class="count-badge">${favSongs.length}</span></h2>
                    <div class="hub-header-actions">
                      <div class="home-col-plus-wrap">
                        <button type="button" class="home-col-plus-btn" data-col-plus-toggle="fav-songs" title="Criar setlist ou fila" aria-label="Criar setlist ou fila com músicas favoritas" aria-haspopup="menu" aria-expanded="false">
                          <svg class="ico-svg home-col-plus-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                        </button>
                        <div class="song-card-menu home-col-plus-menu view-hidden" data-col-plus-menu="fav-songs" role="menu">
                          <button type="button" class="song-card-menu-item" data-col-create-setlist="${escapeHtml(favSongIdsCsv)}" data-col-label="Músicas favoritas" role="menuitem">
                            <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>
                            <span>Criar setlist</span>
                          </button>
                          <button type="button" class="song-card-menu-item" data-col-create-queue="${escapeHtml(favSongIdsCsv)}" data-col-label="Músicas favoritas" role="menuitem">
                            <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                            <span>Criar fila</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="songs-grid">${favSongs.map(s => renderSongCardItem(s)).join('')}</div>
                </section>`;
            }
          }
        } else if (CATEGORY_TABS.includes(state.activeTab)) {
          const allMatchedSongs = state.songs.filter(s => {
            if (!q) return true;
            return (s.title || '').toLowerCase().includes(q) ||
                   (s.artist || '').toLowerCase().includes(q) ||
                   (s.style || '').toLowerCase().includes(q);
          });

          const buildSuggestedPlName = (tabName, grpKey) => {
            if (tabName === 'Afinação') return `Afinação ${grpKey}`;
            if (tabName === 'Tom') return `Cifras no Tom ${grpKey}`;
            if (tabName === 'Estilo') return `Estilo ${grpKey}`;
            if (tabName === 'Artista') return `Cifras de ${grpKey}`;
            return grpKey;
          };

          const grouped = {};
          for (const s of allMatchedSongs) {
            let grpKey = (s.style || 'Outros').trim() || 'Outros';
            if (state.activeTab === 'Afinação') {
              const tMeta = (typeof getSongTuningMeta === 'function')
                ? getSongTuningMeta(s.tuning || '')
                : { label: 'Padrão (E A D G B E)' };
              grpKey = tMeta.label || 'Padrão (E A D G B E)';
            } else if (state.activeTab === 'Tom') {
              grpKey = s.key || 'C';
            } else if (state.activeTab === 'Artista') {
              grpKey = (s.artist || 'Sem artista').trim() || 'Sem artista';
            }
            if (!grouped[grpKey]) grouped[grpKey] = [];
            grouped[grpKey].push(s);
          }

          const groupNames = Object.keys(grouped).sort((a, b) => {
            if (state.activeTab === 'Afinação') {
              if (a.startsWith('Padrão')) return -1;
              if (b.startsWith('Padrão')) return 1;
            }
            if (hp.sortMode !== 'alpha') {
              const diff = grouped[b].length - grouped[a].length;
              if (diff !== 0) return diff;
            }
            return a.localeCompare(b, 'pt-BR');
          });

          if (state.homeGroupFilter && !grouped[state.homeGroupFilter]) {
            state.homeGroupFilter = null;
          }

          if (groupNames.length === 0) {
            html += `<div class="empty-state">Nenhuma cifra encontrada.</div>`;
          } else if (state.homeGroupFilter && grouped[state.homeGroupFilter]) {
            const selKey = state.homeGroupFilter;
            const selSongs = [...grouped[selKey]].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
            const selTitle = state.activeTab === 'Tom' ? `Tom ${selKey}` : selKey;
            const selSuggest = buildSuggestedPlName(state.activeTab, selKey);
            const selIdsCsv = selSongs.map(x => x.id).join(',');
            html += `
              <section class="section-block">
                <div class="home-cat-detail-head">
                  <button type="button" class="home-cat-back-btn" id="btn-home-cat-back" aria-label="Voltar">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    <span>${escapeHtml(state.activeTab)}</span>
                  </button>
                  <button type="button" class="home-cat-addpl-btn is-icon-only" data-bulk-add-pl-ids="${escapeHtml(selIdsCsv)}" data-bulk-add-pl-label="${escapeHtml(selTitle)}" data-bulk-add-pl-suggest="${escapeHtml(selSuggest)}" title="Adicionar todas ao setlist" aria-label="Adicionar todas ao setlist">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                  </button>
                </div>
                <div class="section-title" style="margin-top:4px;">
                  <h2>${escapeHtml(selTitle)} <span class="count-badge">${selSongs.length}</span></h2>
                </div>
                <div class="songs-grid">${selSongs.map(s => renderSongCardItem(s, undefined, { showQuickPlus: true })).join('')}</div>
              </section>`;
          } else {
            const isTuningTab = state.activeTab === 'Afinação';
            html += `
              <section class="section-block">
                <div class="section-title">
                  <h2>${escapeHtml(state.activeTab)} <span class="count-badge">${groupNames.length}</span></h2>
                </div>
                <div class="home-cat-grid ${isTuningTab ? 'is-tuning-grid' : ''}">
                  ${groupNames.map(grp => {
                    const list = grouped[grp];
                    const label = state.activeTab === 'Tom' ? `Tom ${grp}` : grp;
                    const suggestName = buildSuggestedPlName(state.activeTab, grp);
                    const durTxt = (typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(list) : '';
                    const idsCsv = list.map(x => x.id).join(',');
                    let titleHtml = `<span class="home-cat-card-name" data-pl-name-marquee="${escapeHtml(label)}">${escapeHtml(label)}</span>`;
                    if (isTuningTab) {
                      const m = grp.match(/^(.+?)\s*(\([^)]+\))$/);
                      if (m) {
                        titleHtml = `<span class="home-cat-card-name is-tuning-name">${escapeHtml(m[1])} <span class="home-cat-tuning-notes">${escapeHtml(m[2])}</span></span>`;
                      }
                    }
                    return `
                      <div class="home-cat-card ${isTuningTab ? 'is-tuning-card' : ''}" data-home-group-pick="${escapeHtml(grp)}" role="button" tabindex="0">
                        <div class="home-cat-card-main">
                          ${titleHtml}
                          <span class="home-cat-card-sub">${list.length} ${list.length === 1 ? 'cifra' : 'cifras'}${durTxt ? ' · ' + escapeHtml(durTxt) : ''}</span>
                        </div>
                        <button type="button" class="home-cat-card-pl-btn" data-bulk-add-pl-ids="${escapeHtml(idsCsv)}" data-bulk-add-pl-label="${escapeHtml(label)}" data-bulk-add-pl-suggest="${escapeHtml(suggestName)}" title="Adicionar ao setlist ou criar" aria-label="Adicionar ${escapeHtml(label)} ao setlist">
                          <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                        </button>
                      </div>`;
                  }).join('')}
                </div>
              </section>`;
          }
        } else {
          // Aba "Todas": bloco unificado no padrão de Playlists e Últimas tocadas
          const looseSorted = [...filteredSongs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
          if (looseSorted.length === 0) {
            if (state.playlists.length === 0 || state.songs.length === 0) {
              html += `<div class="empty-state">Nenhuma cifra encontrada. Use o menu para adicionar novas cifras ou busque online usando a lupa no topo.</div>`;
            }
          } else {
            const looseLimit = Math.max(1, Math.min(20, Math.round(Number(hp.looseSongsLimit) || 3)));
            const primaryLoose = looseSorted.slice(0, looseLimit);
            const extraLoose = looseSorted.slice(looseLimit);
            if (extraLoose.length === 0 && state.looseSongsExpanded) {
              state.looseSongsExpanded = false;
            }
            const isLooseOpen = extraLoose.length > 0 && !!state.looseSongsExpanded;
            html += `
              <section class="home-hub-section" aria-label="No repertório sem setlist">
                <div class="hub-section-header">
                  <h2>No repertório sem setlist <span class="count-badge">${looseSorted.length}</span></h2>
                </div>
                <div class="loose-hub-card ${isLooseOpen ? 'open' : ''}" id="loose-hub-card">
                  <div class="loose-hub-body">
                    <div class="songs-grid">${primaryLoose.map(s => renderSongCardItem(s)).join('')}</div>
                    ${extraLoose.length > 0 ? `
                      <div class="loose-extra-collapse ${isLooseOpen ? 'is-open' : ''}" id="loose-extra-collapse" aria-hidden="${isLooseOpen ? 'false' : 'true'}">
                        <div class="loose-extra-inner">
                          <div class="songs-grid loose-extra-grid">${extraLoose.map((s, idx) => renderSongCardItem(s, idx)).join('')}</div>
                        </div>
                      </div>
                    ` : ''}
                  </div>
                </div>
                ${extraLoose.length > 0 ? `
                  <div class="recent-footer loose-hub-footer">
                    <button type="button" class="recent-more-btn ${isLooseOpen ? 'is-expanded' : ''}" id="btn-toggle-loose-songs" data-remaining-count="${extraLoose.length}" aria-expanded="${isLooseOpen ? 'true' : 'false'}">
                      <span>${isLooseOpen ? 'Ver menos' : `Ver mais (${extraLoose.length})`}</span>
                      <svg class="ico-svg ico-svg-sm recent-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                  </div>
                ` : ''}
              </section>`;
          }
        }
      }

      blocks.styles = html;
      html = '';

      const order = isStageHome ? ['playlists', 'resume', 'recent'] : sanitizeHomeSectionOrder(hp.sectionOrder);
      const firstIdxWithContent = order.findIndex(k => !!blocks[k]);
      const lastIdxWithContent = order.reduce((acc, k, i) => (blocks[k] ? i : acc), -1);
      if (reorderMode) {
        html += `
          <div class="home-reorder-banner" role="status">
            <div class="home-reorder-banner-text">
              <strong>Modo de reorganização</strong>
              <span>Arraste pelo ícone <b>⠿</b> ou use ▲ ▼ para trocar os cards de lugar</span>
            </div>
            <button type="button" class="btn-primary btn-sm" id="btn-home-reorder-done">Concluir</button>
          </div>`;
      }
      order.forEach((key, i) => {
        if (!blocks[key]) return;
        if (!reorderMode) {
          html += `<div class="home-block" data-home-block="${key}">${blocks[key]}</div>`;
          return;
        }
        html += `
          <div class="home-block is-reorderable" data-home-block="${key}">
            <div class="home-block-handle" data-reorder-handle="${key}">
              <span class="home-block-grip" aria-hidden="true">⠿</span>
              <span class="home-block-label">${escapeHtml(HOME_SECTION_LABELS[key] || key)}</span>
              <span class="home-block-arrows">
                <button type="button" class="home-block-arrow" data-reorder-move="up" data-reorder-key="${key}" aria-label="Mover para cima" ${i === firstIdxWithContent ? 'disabled' : ''}>▲</button>
                <button type="button" class="home-block-arrow" data-reorder-move="down" data-reorder-key="${key}" aria-label="Mover para baixo" ${i === lastIdxWithContent ? 'disabled' : ''}>▼</button>
              </span>
            </div>
            <div class="home-block-body">${blocks[key]}</div>
          </div>`;
      });

      const forceRedraw = !!(opts && opts.force);
      const htmlKey = (isStageHome ? 'S:' : '') + (reorderMode ? 'R:' : 'N:') + html;
      if (!forceRedraw && contentEl.dataset.lastHomeHtml === htmlKey) {
        return;
      }
      contentEl.dataset.lastHomeHtml = htmlKey;
      contentEl.classList.toggle('is-reordering', reorderMode);
      contentEl.classList.add('no-entry-anim');
      contentEl.innerHTML = html;
      bindHomeEvents();
      if (reorderMode) bindHomeReorderEvents();
      if (!isStageHome && typeof hydrateSetlistsArtInBackground === 'function') {
        hydrateSetlistsArtInBackground();
      }
    }

    function enterHomeReorderMode() {
      state.homeReorderMode = true;
      if (typeof closeSettingsModal === 'function') closeSettingsModal();
      renderHome();
      const el = $('home-content');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }

    function exitHomeReorderMode() {
      state.homeReorderMode = false;
      saveHomePrefs();
      if (typeof gdriveState !== 'undefined' && gdriveState.syncTimer) {
        clearTimeout(gdriveState.syncTimer);
        gdriveState.syncTimer = null;
      }
      if (typeof pushToGoogleDriveNow === 'function' && (!state.syncPrefs || state.syncPrefs.autoSyncOnEdit !== false)) {
        if ((typeof hasValidGoogleToken === 'function' && hasValidGoogleToken()) || (typeof gdriveState !== 'undefined' && gdriveState.userEmail)) {
          pushToGoogleDriveNow(false);
        }
      }
      renderHome();
    }

    function moveHomeSection(key, delta) {
      const hp = state.homePrefs || loadHomePrefs();
      const order = sanitizeHomeSectionOrder(hp.sectionOrder);
      const visible = order.filter(k => document.querySelector(`[data-home-block="${k}"]`));
      const vi = visible.indexOf(key);
      const target = visible[vi + delta];
      if (vi < 0 || !target) return;
      const a = order.indexOf(key);
      const b = order.indexOf(target);
      order.splice(a, 1);
      order.splice(order.indexOf(target) + (delta > 0 ? 1 : 0), 0, key);
      state.homePrefs = Object.assign({}, hp, { sectionOrder: order });
      saveHomePrefs();
      if (typeof cmHaptic === 'function') cmHaptic(8);
      renderHome();
    }

    function bindHomeReorderEvents() {
      const contentEl = $('home-content');
      const done = $('btn-home-reorder-done');
      if (done) done.addEventListener('click', exitHomeReorderMode);

      contentEl.querySelectorAll('[data-reorder-move]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          moveHomeSection(btn.dataset.reorderKey, btn.dataset.reorderMove === 'up' ? -1 : 1);
        });
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      });

      contentEl.querySelectorAll('[data-reorder-handle]').forEach(handle => {
        handle.addEventListener('pointerdown', (e) => {
          if (e.target.closest('[data-reorder-move]')) return;
          if (e.button !== undefined && e.button !== 0) return;
          e.preventDefault();

          const block = handle.closest('.home-block.is-reorderable');
          if (!block) return;

          const rect = block.getBoundingClientRect();
          const startY = e.clientY;
          let lastClientY = e.clientY;
          let active = true;
          let scrollRafId = null;

          // Cria espaço reservado com a altura exata do card para o layout não colapsar
          const placeholder = document.createElement('div');
          placeholder.className = 'home-block-placeholder';
          placeholder.style.height = rect.height + 'px';
          block.parentNode.insertBefore(placeholder, block);

          // Destaca o card em position: fixed para não quebrar o fluxo nem perder o gesto
          block.classList.add('is-dragging');
          block.style.position = 'fixed';
          block.style.left = rect.left + 'px';
          block.style.top = rect.top + 'px';
          block.style.width = rect.width + 'px';
          block.style.height = rect.height + 'px';
          block.style.margin = '0';
          block.style.zIndex = '1000';
          block.style.pointerEvents = 'none';
          block.style.transform = 'translate3d(0, 0, 0)';

          if (typeof cmHaptic === 'function') cmHaptic(10);

          const updatePlaceholderPosition = (clientY) => {
            const others = Array.from(contentEl.querySelectorAll('.home-block.is-reorderable')).filter(b => b !== block);
            for (const other of others) {
              const r = other.getBoundingClientRect();
              const mid = r.top + r.height / 2;
              const otherIsBefore = !!(other.compareDocumentPosition(placeholder) & Node.DOCUMENT_POSITION_FOLLOWING);
              if (otherIsBefore && clientY < mid) {
                contentEl.insertBefore(placeholder, other);
                if (typeof cmHaptic === 'function') cmHaptic(6);
                break;
              } else if (!otherIsBefore && clientY > mid) {
                contentEl.insertBefore(placeholder, other.nextSibling);
                if (typeof cmHaptic === 'function') cmHaptic(6);
                break;
              }
            }
          };

          const autoScrollStep = () => {
            if (!active) { scrollRafId = null; return; }
            const edge = 84;
            const vh = window.innerHeight || 600;
            let delta = 0;
            if (lastClientY < edge) {
              delta = -Math.ceil(((edge - lastClientY) / edge) * 14);
            } else if (lastClientY > vh - edge) {
              delta = Math.ceil(((lastClientY - (vh - edge)) / edge) * 14);
            }
            if (delta !== 0) {
              window.scrollBy(0, delta);
              updatePlaceholderPosition(lastClientY);
            }
            scrollRafId = requestAnimationFrame(autoScrollStep);
          };

          const onMove = (ev) => {
            if (!active) return;
            ev.preventDefault();
            lastClientY = ev.clientY;
            const dy = ev.clientY - startY;
            block.style.transform = `translate3d(0, ${dy}px, 0)`;
            updatePlaceholderPosition(ev.clientY);
          };

          const finish = () => {
            if (!active) return;
            active = false;
            if (scrollRafId) {
              cancelAnimationFrame(scrollRafId);
              scrollRafId = null;
            }
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', finish);
            window.removeEventListener('pointercancel', finish);

            if (placeholder.parentNode) {
              placeholder.parentNode.insertBefore(block, placeholder);
              placeholder.remove();
            }

            block.classList.remove('is-dragging');
            block.style.position = '';
            block.style.left = '';
            block.style.top = '';
            block.style.width = '';
            block.style.height = '';
            block.style.margin = '';
            block.style.zIndex = '';
            block.style.pointerEvents = '';
            block.style.transform = '';

            const newVisible = Array.from(contentEl.querySelectorAll('.home-block.is-reorderable')).map(b => b.dataset.homeBlock);
            const hp = state.homePrefs || loadHomePrefs();
            const hidden = sanitizeHomeSectionOrder(hp.sectionOrder).filter(k => !newVisible.includes(k));
            state.homePrefs = Object.assign({}, hp, { sectionOrder: sanitizeHomeSectionOrder([...newVisible, ...hidden]) });
            saveHomePrefs();
            renderHome({ force: true });
          };

          window.addEventListener('pointermove', onMove, { passive: false });
          window.addEventListener('pointerup', finish);
          window.addEventListener('pointercancel', finish);
          scrollRafId = requestAnimationFrame(autoScrollStep);
        });
      });
    }

    function bindHomeEvents() {
      const contentEl = $('home-content');

      contentEl.querySelectorAll('[data-edit-custom-tab]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const cid = btn.dataset.editCustomTab;
          if (cid && typeof openCustomTabModal === 'function') openCustomTabModal(cid);
        });
      });

      contentEl.querySelectorAll('[data-del-custom-tab]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const cid = btn.dataset.delCustomTab;
          if (!cid || typeof deleteCustomTabById !== 'function') return;
          await deleteCustomTabById(cid);
        });
      });

      const closeAllColPlusMenus = (exceptKey) => {
        contentEl.querySelectorAll('[data-col-plus-menu]').forEach(m => {
          if (!exceptKey || m.dataset.colPlusMenu !== exceptKey) {
            m.classList.add('view-hidden');
          }
        });
        contentEl.querySelectorAll('[data-col-plus-toggle]').forEach(b => {
          const isMatch = !!(exceptKey && b.dataset.colPlusToggle === exceptKey);
          if (!isMatch) b.setAttribute('aria-expanded', 'false');
        });
        contentEl.querySelectorAll('.home-col-plus-wrap.is-open').forEach(w => {
          const t = w.querySelector('[data-col-plus-toggle]');
          if (!exceptKey || !t || t.dataset.colPlusToggle !== exceptKey) {
            w.classList.remove('is-open');
          }
        });
        contentEl.querySelectorAll('.has-col-plus-open').forEach(el => {
          if (!exceptKey || !el.querySelector(`.home-col-plus-wrap.is-open`)) {
            el.classList.remove('has-col-plus-open');
          }
        });
      };

      if (!window._cmColPlusOutsideBound) {
        window._cmColPlusOutsideBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('.home-col-plus-wrap')) {
            document.querySelectorAll('[data-col-plus-menu]').forEach(m => m.classList.add('view-hidden'));
            document.querySelectorAll('[data-col-plus-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
            document.querySelectorAll('.home-col-plus-wrap.is-open').forEach(w => w.classList.remove('is-open'));
            document.querySelectorAll('.has-col-plus-open').forEach(el => el.classList.remove('has-col-plus-open'));
          }
        });
      }

      contentEl.querySelectorAll('[data-col-plus-toggle]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const key = btn.dataset.colPlusToggle;
          const wrap = btn.closest('.home-col-plus-wrap');
          const menu = wrap && wrap.querySelector('[data-col-plus-menu]');
          if (!wrap || !menu) return;
          const willOpen = menu.classList.contains('view-hidden');
          closeAllColPlusMenus(willOpen ? key : null);
          menu.classList.toggle('view-hidden', !willOpen);
          wrap.classList.toggle('is-open', willOpen);
          btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          const headEl = btn.closest('.home-custom-tab-head, .hub-section-header');
          if (headEl) headEl.classList.toggle('has-col-plus-open', willOpen);
          const secEl = btn.closest('.home-hub-section, .home-block');
          if (secEl) secEl.classList.toggle('has-col-plus-open', willOpen);
        });
      });

      contentEl.querySelectorAll('[data-col-create-setlist]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllColPlusMenus();
          const ids = (btn.dataset.colCreateSetlist || '').split(',').filter(Boolean);
          const lbl = (btn.dataset.colLabel || 'Novo Setlist').trim();
          if (!ids.length) {
            showToast('Nenhuma música disponível para criar setlist.', 'info');
            return;
          }
          if (typeof openPlaylistModal === 'function') {
            openPlaylistModal(null, {
              allowedSongIds: ids,
              prefillSongIds: ids,
              suggestedName: lbl,
              sourceLabel: lbl
            });
          }
        });
      });

      contentEl.querySelectorAll('[data-col-create-queue]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllColPlusMenus();
          const ids = (btn.dataset.colCreateQueue || '').split(',').filter(Boolean);
          const lbl = (btn.dataset.colLabel || 'Fila').trim();
          if (!ids.length) {
            showToast('Nenhuma música disponível para criar fila.', 'info');
            return;
          }
          if (typeof openQueueBuilderModal === 'function') {
            openQueueBuilderModal(null, false, {
              allowedSongIds: ids,
              prefillSongIds: ids,
              sourceLabel: lbl,
              suggestedName: lbl
            });
          }
        });
      });

      contentEl.querySelectorAll('[data-bulk-add-pl-ids]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const ids = (btn.dataset.bulkAddPlIds || '').split(',').filter(Boolean);
          const lbl = btn.dataset.bulkAddPlLabel || 'Grupo';
          const sug = btn.dataset.bulkAddPlSuggest || lbl;
          if (typeof openBulkAddToPlaylistModal === 'function') {
            openBulkAddToPlaylistModal(ids, lbl, sug);
          }
        });
      });

      contentEl.querySelectorAll('[data-home-group-pick]').forEach(card => {
        const openGrp = () => {
          const val = card.dataset.homeGroupPick;
          if (!val) return;
          const wasEmpty = !state.homeGroupFilter;
          state.homeGroupFilter = val;
          if (wasEmpty && typeof pushNav === 'function') pushNav('home-group');
          renderHome({ skipEntryAnim: true });
        };
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-bulk-add-pl-ids]')) return;
          openGrp();
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openGrp();
          }
        });
      });

      const catBackBtn = $('btn-home-cat-back');
      if (catBackBtn) {
        catBackBtn.addEventListener('click', () => {
          state.homeGroupFilter = null;
          if (typeof popNav === 'function') popNav('home-group');
          renderHome({ skipEntryAnim: true });
        });
      }

      const toggleLooseBtn = $('btn-toggle-loose-songs');
      if (toggleLooseBtn) {
        toggleLooseBtn.addEventListener('click', () => {
          state.looseSongsExpanded = !state.looseSongsExpanded;
          const isOpen = !!state.looseSongsExpanded;
          const card = $('loose-hub-card');
          const extra = $('loose-extra-collapse');
          const rem = toggleLooseBtn.dataset.remainingCount || '';
          if (card) card.classList.toggle('open', isOpen);
          if (extra) {
            extra.classList.toggle('is-open', isOpen);
            extra.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
          }
          toggleLooseBtn.classList.toggle('is-expanded', isOpen);
          toggleLooseBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          const lbl = toggleLooseBtn.querySelector('span');
          if (lbl) lbl.textContent = isOpen ? 'Ver menos' : `Ver mais (${rem})`;
          if (isOpen) {
            if (extra && typeof syncPlaylistNameMarquees === 'function') {
              requestAnimationFrame(() => syncPlaylistNameMarquees(extra));
            }
            if (typeof hydrateRecentArtInBackground === 'function') {
              hydrateRecentArtInBackground();
            }
            if (typeof scrollExpandedSectionIntoView === 'function') {
              scrollExpandedSectionIntoView(toggleLooseBtn.closest('.home-hub-section, .home-block') || card, extra);
            }
          }
        });
      }

      contentEl.querySelectorAll('[data-home-style-card]').forEach(btn => {
        btn.addEventListener('click', () => {
          const st = btn.dataset.homeStyleCard;
          if (!st) return;
          state.selectedHomeStyle = st;
          renderHome();
        });
      });

      const homeStyleBackBtn = $('btn-home-style-back');
      if (homeStyleBackBtn) {
        homeStyleBackBtn.addEventListener('click', () => {
          state.selectedHomeStyle = null;
          renderHome();
        });
      }

      const togglePlPill = $('btn-toggle-playlists-pill');
      if (togglePlPill) {
        togglePlPill.addEventListener('click', () => {
          state.playlistsPanelOpen = !state.playlistsPanelOpen;
          const isOpen = !!state.playlistsPanelOpen;
          const hubCard = $('playlists-hub-card');
          const extraCollapse = $('hub-pl-extra-collapse');
          const extraWrap = $('hub-pl-extra-cards');
          const remCount = togglePlPill.dataset.remainingCount || '';
          if (hubCard) hubCard.classList.toggle('open', isOpen);
          if (extraCollapse) {
            extraCollapse.classList.toggle('is-open', isOpen);
            extraCollapse.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
          }
          togglePlPill.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          const lbl = togglePlPill.querySelector('span');
          if (lbl) lbl.textContent = isOpen ? 'Ver menos' : `Ver mais (${remCount})`;
          if (isOpen) {
            if (extraWrap) requestAnimationFrame(() => syncPlaylistNameMarquees(extraWrap));
            if (typeof scrollExpandedSectionIntoView === 'function') {
              scrollExpandedSectionIntoView(togglePlPill.closest('.home-hub-section, .home-block') || hubCard, extraCollapse);
            }
          }
        });
      }

      const stageHomeSettingsBtn = $('btn-stage-home-settings');
      if (stageHomeSettingsBtn) {
        stageHomeSettingsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openStageModeModal === 'function') openStageModeModal();
        });
      }

      const stageHomePowerBtn = $('btn-stage-home-power');
      if (stageHomePowerBtn) {
        stageHomePowerBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof confirmExitStageMode === 'function') {
            confirmExitStageMode(false);
          } else {
            state.stageMode = false;
            if (typeof syncStageModeUI === 'function') syncStageModeUI();
            renderHome({ skipEntryAnim: true });
          }
        });
      }

      const stageFilterBtn = $('btn-stage-filter-playlists');
      if (stageFilterBtn) {
        stageFilterBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.stageHideEditMode = !state.stageHideEditMode;
          if (state.stageHideEditMode) {
            state.stagePinEditMode = false;
            state.stageHiddenPopupOpen = false;
          }
          renderHome({ skipEntryAnim: true });
        });
      }
      if ($('btn-stage-view-hidden')) {
        $('btn-stage-view-hidden').addEventListener('click', (e) => {
          e.stopPropagation();
          state.stageHiddenPopupOpen = !state.stageHiddenPopupOpen;
          renderHome({ skipEntryAnim: true });
        });
      }
      if ($('btn-stage-edit-lock')) {
        $('btn-stage-edit-lock').addEventListener('click', (e) => {
          e.stopPropagation();
          state.stageEditLocked = state.stageEditLocked === false ? true : false;
          if (!state.stageEditLocked) {
            state.stageHideEditMode = false;
            state.stagePinEditMode = false;
            state.stageHiddenPopupOpen = false;
          }
          renderHome({ skipEntryAnim: true });
          showToast(state.stageEditLocked ? 'Edição de setlists travada.' : 'Edição liberada — toque em um setlist para editar.');
        });
      }
      if ($('btn-stage-pin-playlists')) {
        $('btn-stage-pin-playlists').addEventListener('click', (e) => {
          e.stopPropagation();
          state.stagePinEditMode = !state.stagePinEditMode;
          if (state.stagePinEditMode) {
            state.stageHideEditMode = false;
            state.stageHiddenPopupOpen = false;
          }
          renderHome({ skipEntryAnim: true });
        });
      }
      contentEl.querySelectorAll('[data-stage-hide-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const plId = btn.dataset.stageHidePl;
          if (!plId) return;
          const set = new Set(Array.isArray(state.stageHiddenPlaylistIds) ? state.stageHiddenPlaylistIds : []);
          set.add(plId);
          state.stageHiddenPlaylistIds = Array.from(set);
          state.stageHideEditMode = false;
          if (typeof saveStageHiddenPlaylistIds === 'function') saveStageHiddenPlaylistIds();
          renderHome({ skipEntryAnim: true });
        });
      });
      contentEl.querySelectorAll('[data-stage-toggle-pin-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const plId = btn.dataset.stageTogglePinPl;
          if (!plId) return;
          const list = Array.isArray(state.pinnedPlaylistIds) ? [...state.pinnedPlaylistIds] : [];
          const idx = list.indexOf(plId);
          if (idx === -1) list.push(plId);
          else list.splice(idx, 1);
          state.pinnedPlaylistIds = list;
          state.stagePinEditMode = false;
          if (typeof savePinnedPlaylistIds === 'function') savePinnedPlaylistIds();
          renderHome({ skipEntryAnim: true });
        });
      });

      // Menu de 3 pontinhos dos cards de setlist — renderizado em "portal" no <body>.
      // Fica fora da árvore da Home: abrir/fechar não muda overflow/z-index de seções
      // inteiras (sem repaint da lista) e só existe 1 camada de GPU, só enquanto aberto.
      if (!window.__plMoreMenuCtl) {
        const ctl = { menu: null, card: null, btn: null, timer: null };
        const restore = (m, card) => {
          m.classList.remove('is-portal', 'is-open', 'open-up');
          m.style.left = '';
          m.style.top = '';
          if (card && card.isConnected) card.appendChild(m);
          else m.remove();
          if (!document.querySelector('.hub-pl-more-menu.is-portal')) {
            document.body.classList.remove('pl-menu-active');
          }
        };
        ctl.close = (immediate) => {
          const m = ctl.menu;
          if (!m) return;
          const card = ctl.card;
          const btn = ctl.btn;
          ctl.menu = ctl.card = ctl.btn = null;
          m.classList.remove('is-open');
          m.setAttribute('aria-hidden', 'true');
          if (btn) btn.setAttribute('aria-expanded', 'false');
          if (card) card.classList.remove('has-menu-open');
          if (ctl.timer) { clearTimeout(ctl.timer); ctl.timer = null; }
          if (immediate) { restore(m, card); return; }
          ctl.timer = setTimeout(() => {
            ctl.timer = null;
            if (ctl.menu === m) return;
            restore(m, card);
          }, 160);
        };
        ctl.open = (btn, card, menu) => {
          // Um fechamento pendente de outro menu termina já, sem esperar o timer
          if (ctl.timer) { clearTimeout(ctl.timer); ctl.timer = null; }
          document.querySelectorAll('.hub-pl-more-menu.is-portal:not(.is-open)').forEach(m => {
            const homeCard = document.querySelector(`[data-mini-pl-card="${CSS.escape(m.dataset.miniPlDropdown || '')}"]`);
            restore(m, homeCard);
          });
          if (ctl.menu) ctl.close(true);

          // Leitura geométrica do botão e limites úteis da tela
          const btnRect = btn.getBoundingClientRect();
          const dockEl = $('home-dock-wrap');
          const dockTop = (dockEl && dockEl.offsetParent !== null) ? dockEl.getBoundingClientRect().top : window.innerHeight;
          const headerEl = document.querySelector('.home-header');
          const safeTop = (headerEl ? headerEl.getBoundingClientRect().bottom : 0) + 8;
          const safeBottom = Math.min(window.innerHeight, dockTop) - 10;

          // Monta o menu no body (estado inicial: invisível) e mede uma única vez
          document.body.appendChild(menu);
          menu.classList.add('is-portal');
          const mw = menu.offsetWidth;
          const mh = menu.offsetHeight;
          const spaceBelow = safeBottom - btnRect.bottom;
          const spaceAbove = btnRect.top - safeTop;
          const openUp = spaceBelow < mh + 8 && spaceAbove > spaceBelow;
          const vw = document.documentElement.clientWidth;
          const left = Math.max(8, Math.min(vw - mw - 8, btnRect.right - mw));
          const top = openUp ? Math.max(safeTop, btnRect.top - mh - 4) : btnRect.bottom + 4;
          menu.style.left = `${Math.round(left)}px`;
          menu.style.top = `${Math.round(top)}px`;
          menu.classList.toggle('open-up', openUp);

          ctl.menu = menu; ctl.card = card; ctl.btn = btn;
          card.classList.add('has-menu-open');
          btn.setAttribute('aria-expanded', 'true');
          menu.setAttribute('aria-hidden', 'false');
          document.body.classList.add('pl-menu-active');
          // O estado inicial já foi calculado pela medição acima: a transição parte dele
          void menu.offsetWidth;
          menu.classList.add('is-open');
        };
        document.addEventListener('click', (e) => {
          if (!ctl.menu) return;
          if (e.target && e.target.closest && e.target.closest('.hub-pl-more-menu, [data-mini-pl-menu]')) return;
          ctl.close(false);
        });
        // Menu fixo na tela: qualquer rolagem/redimensionamento fecha para não "descolar" do card
        const closeOnMove = () => { if (ctl.menu) ctl.close(false); };
        window.addEventListener('scroll', closeOnMove, { capture: true, passive: true });
        window.addEventListener('resize', closeOnMove, { passive: true });
        window.__plMoreMenuCtl = ctl;
      }
      const plMenuCtl = window.__plMoreMenuCtl;
      // A Home foi re-renderizada: um menu que ainda estava no body pertence a um card que não existe mais
      plMenuCtl.close(true);
      document.querySelectorAll('body > .hub-pl-more-menu').forEach(m => m.remove());
      const closeAllPlMenus = () => plMenuCtl.close(false);

      contentEl.querySelectorAll('[data-mini-pl-menu]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const plId = btn.dataset.miniPlMenu;
          const card = btn.closest('.hub-pl-mini-card');
          if (!card) return;
          if (plMenuCtl.menu && plMenuCtl.card === card) {
            plMenuCtl.close(false);
            return;
          }
          const menu = card.querySelector(`[data-mini-pl-dropdown="${CSS.escape(plId)}"]`)
            || document.querySelector(`body > [data-mini-pl-dropdown="${CSS.escape(plId)}"]`);
          if (!menu) return;
          plMenuCtl.open(btn, card, menu);
        });
      });
      contentEl.querySelectorAll('[data-pl-menu-fav]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllPlMenus();
          const plId = btn.dataset.plMenuFav;
          if (!plId || typeof toggleFavoritePlaylist !== 'function') return;
          const added = toggleFavoritePlaylist(plId);
          renderHome({ skipEntryAnim: true });
          showToast(added ? 'Setlist adicionado às favoritas!' : 'Setlist removido das favoritas.', 'success');
        });
      });
      contentEl.querySelectorAll('[data-pl-menu-pin]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const plId = btn.dataset.plMenuPin;
          if (!plId) return;
          closeAllPlMenus(null);
          const list = Array.isArray(state.pinnedPlaylistIds) ? [...state.pinnedPlaylistIds] : [];
          const idx = list.indexOf(plId);
          const pinning = idx === -1;
          if (pinning) list.push(plId);
          else list.splice(idx, 1);
          state.pinnedPlaylistIds = list;
          if (typeof savePinnedPlaylistIds === 'function') savePinnedPlaylistIds();
          setTimeout(() => {
            renderHome({ skipEntryAnim: true });
            showToast(pinning ? 'Setlist fixado no topo!' : 'Setlist desafixado.', 'success');
          }, 160);
        });
      });
      contentEl.querySelectorAll('[data-pl-menu-share]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          closeAllPlMenus();
          const plId = btn.dataset.plMenuShare;
          const pl = state.playlists.find(p => p.id === plId);
          if (!pl) return;
          const validIds = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id));
          const songs = validIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
          if (!songs.length) {
            showToast('Adicione pelo menos uma música antes de exportar.', 'error');
            return;
          }
          const name = pl.name || 'setlist';
          const slug = name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .toLowerCase() || 'setlist';
          const uniqueSongs = [];
          const seen = new Set();
          songs.forEach(s => { if (!seen.has(s.id)) { seen.add(s.id); uniqueSongs.push(s); } });
          const exportObj = { songs: uniqueSongs, playlists: [{ id: pl.id, name, songIds: validIds }] };
          const jsonStr = JSON.stringify(exportObj, null, 2);
          try {
            if (navigator.share) {
              const file = new File([jsonStr], `${slug}.json`, { type: 'application/json' });
              if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ title: `Setlist: ${name}`, files: [file] });
                return;
              }
            }
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${slug}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast(`Setlist "${name}" exportado em JSON!`, 'success');
        });
      });
      contentEl.querySelectorAll('[data-pl-menu-edit]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllPlMenus();
          const plId = btn.dataset.plMenuEdit;
          if (!plId) return;
          if (!state.stageMode && typeof openPlaylistViewModal === 'function') {
            openPlaylistViewModal(plId, { editMode: true });
          } else {
            openPlaylistModal(plId);
          }
        });
      });
      contentEl.querySelectorAll('[data-pl-menu-delete]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          closeAllPlMenus();
          const plId = btn.dataset.plMenuDelete;
          const pl = state.playlists.find(p => p.id === plId);
          if (!pl) return;
          const ok = await cmConfirm(`Deseja excluir o setlist "${pl.name}"?`, { title: 'Excluir setlist', confirmLabel: 'Excluir', danger: true });
          if (!ok) return;
          if (typeof markPlaylistDeleted === 'function') markPlaylistDeleted(pl.id);
          state.playlists = state.playlists.filter(p => p.id !== pl.id);
          if (typeof pruneDeletedFromRecent === 'function') pruneDeletedFromRecent({ playlistId: pl.id });
          state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== pl.id);
          state.pinnedPlaylistIds = (state.pinnedPlaylistIds || []).filter(pid => pid !== pl.id);
          try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
          if (typeof savePinnedPlaylistIds === 'function') savePinnedPlaylistIds();
          if (state.activePlaylistSession && state.activePlaylistSession.playlistId === pl.id && typeof clearActivePlaylistSession === 'function') {
            clearActivePlaylistSession();
          }
          saveData();
          renderHome({ skipEntryAnim: true });
          showToast(`Setlist "${pl.name}" excluído.`, 'success');
        });
      });
      const closeStageHiddenPopup = () => {
        state.stageHiddenPopupOpen = false;
        renderHome({ skipEntryAnim: true });
      };
      if ($('btn-close-stage-hidden-popup')) {
        $('btn-close-stage-hidden-popup').addEventListener('click', (e) => {
          e.stopPropagation();
          closeStageHiddenPopup();
        });
      }
      if ($('stage-hidden-popup-backdrop')) {
        $('stage-hidden-popup-backdrop').addEventListener('click', (e) => {
          if (e.target === $('stage-hidden-popup-backdrop')) {
            e.stopPropagation();
            closeStageHiddenPopup();
          }
        });
      }
      contentEl.querySelectorAll('[data-stage-restore-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const plId = btn.dataset.stageRestorePl;
          if (!plId) return;
          const set = new Set(Array.isArray(state.stageHiddenPlaylistIds) ? state.stageHiddenPlaylistIds : []);
          set.delete(plId);
          state.stageHiddenPlaylistIds = Array.from(set);
          if (typeof saveStageHiddenPlaylistIds === 'function') saveStageHiddenPlaylistIds();
          if (state.stageHiddenPlaylistIds.length === 0) state.stageHiddenPopupOpen = false;
          renderHome({ skipEntryAnim: true });
        });
      });
      const showAllStagePls = () => {
        state.stageHiddenPlaylistIds = [];
        state.stageHiddenPopupOpen = false;
        if (typeof saveStageHiddenPlaylistIds === 'function') saveStageHiddenPlaylistIds();
        renderHome({ skipEntryAnim: true });
      };
      if ($('btn-stage-show-all-pls')) {
        $('btn-stage-show-all-pls').addEventListener('click', (e) => {
          e.stopPropagation();
          showAllStagePls();
        });
      }
      if ($('btn-stage-empty-show-all')) {
        $('btn-stage-empty-show-all').addEventListener('click', (e) => {
          e.stopPropagation();
          showAllStagePls();
        });
      }

      const hubPlSettingsBtn = $('btn-hub-playlist-settings');
      if (hubPlSettingsBtn) {
        hubPlSettingsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openPlaylistSettingsModal === 'function') openPlaylistSettingsModal();
        });
      }

      const hubNewPlBtn = $('btn-hub-new-playlist');
      if (hubNewPlBtn) {
        hubNewPlBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaylistModal(null);
        });
      }

      const addPlPill = $('btn-pill-add-playlist');
      if (addPlPill) {
        addPlPill.addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaylistModal(null);
        });
      }

      contentEl.querySelectorAll('[data-mini-pl-card]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (card.classList.contains('is-renaming')) return;
          if (e.target.closest('[data-mini-play-toggle], [data-mini-play-pop], [data-mini-resume-pl], [data-mini-stop-pl], [data-mini-queue-pl], .hub-pl-inline-rename-wrap, .stage-card-quick-btn')) return;
          e.stopPropagation();
          const pid = card.dataset.miniPlCard;
          if (!pid) return;
          if (state.stageMode) {
            if (state.stageEditLocked !== false) {
              const resumeBtn = card.querySelector('[data-mini-resume-pl]');
              if (resumeBtn) { resumeBtn.click(); return; }
              const playBtn = card.querySelector('[data-mini-play-toggle]');
              if (playBtn) { playBtn.click(); return; }
              return;
            }
            openPlaylistModal(pid);
            return;
          }
          if (typeof openPlaylistViewModal === 'function') openPlaylistViewModal(pid);
          else openPlaylistModal(pid);
        });
      });

      contentEl.querySelectorAll('[data-mini-resume-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = btn.dataset.miniResumePl;
          if (typeof resumeActivePlaylistSession === 'function') resumeActivePlaylistSession(pid);
        });
      });

      contentEl.querySelectorAll('[data-mini-stop-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof clearActivePlaylistSession === 'function') clearActivePlaylistSession();
          if (typeof cmHaptic === 'function') cmHaptic(8);
          renderHome({ skipEntryAnim: true });
        });
      });

      const MINI_TOGGLES = '[data-mini-play-toggle]';
      const miniToggleId = (tBtn) => tBtn.dataset.miniPlayToggle;

      const closeAllMiniPlayPops = (exceptId) => {
        contentEl.querySelectorAll('[data-mini-play-pop]').forEach(pop => {
          if (!exceptId || pop.dataset.miniPlayPop !== exceptId) {
            pop.classList.add('view-hidden');
          }
        });
        contentEl.querySelectorAll('[data-mini-pl-card]').forEach(card => {
          if (!exceptId || card.dataset.miniPlCard !== exceptId) {
            card.classList.remove('has-play-open');
          }
        });
        contentEl.querySelectorAll(MINI_TOGGLES).forEach(tBtn => {
          if (!exceptId || miniToggleId(tBtn) !== exceptId) {
            tBtn.classList.remove('active');
          }
        });
      };

      if (!window._cmMiniPlayOutsideBound) {
        window._cmMiniPlayOutsideBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('[data-mini-pl-card]')) {
            const hadOpen = !!document.querySelector('[data-mini-pl-card].has-play-open');
            document.querySelectorAll('[data-mini-play-pop]').forEach(p => p.classList.add('view-hidden'));
            document.querySelectorAll('[data-mini-pl-card]').forEach(c => c.classList.remove('has-play-open'));
            document.querySelectorAll('[data-mini-play-toggle]').forEach(b => b.classList.remove('active'));
            if (hadOpen) syncPlaylistNameMarquees();
          }
        });
      }

      contentEl.querySelectorAll('[data-mini-play-toggle]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = miniToggleId(btn);
          if (!state.stageMode && typeof openPlaylistPlayModePopup === 'function') {
            plMenuCtl.close(false);
            closeAllMiniPlayPops(null);
            openPlaylistPlayModePopup(pid);
            return;
          }
          const card = btn.closest('[data-mini-pl-card]');
          const pop = card && card.querySelector('[data-mini-pop="play"]');
          if (!card || !pop) return;
          const willOpen = pop.classList.contains('view-hidden');
          closeAllMiniPlayPops(willOpen ? pid : null);
          pop.classList.toggle('view-hidden', !willOpen);
          card.classList.toggle('has-play-open', willOpen);
          btn.classList.toggle('active', willOpen);
          syncPlaylistNameMarquees();
        });
      });

      contentEl.querySelectorAll('[data-mini-cancel-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllMiniPlayPops(null);
          syncPlaylistNameMarquees();
        });
      });

      syncPlaylistNameMarquees();

      const launchPlaylistWithScrollMenu = (pl, idx, seq, shuf) => {
        const validIds = (typeof getPlayablePlaylistSongIds === 'function')
          ? getPlayablePlaylistSongIds(pl)
          : pl.songIds.filter(id => state.songs.some(s => s.id === id));
        if (!validIds.length) {
          const hasAny = (pl.songIds || []).some(id => state.songs.some(s => s.id === id));
          showToast(hasAny ? 'Nenhuma música marcada para tocar neste setlist.' : 'Setlist vazio.');
          return;
        }
        const safeIdx = Math.max(0, Math.min(validIds.length - 1, idx || 0));
        closeAllMiniPlayPops(null);
        state.sequenceEnabled = !!seq;
        state.shuffleEnabled = !!shuf;
        openPlaylistAsPlayer(validIds[safeIdx], pl.id, safeIdx);
      };

      contentEl.querySelectorAll('[data-mini-queue-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllPlMenus();
          closeAllMiniPlayPops(null);
          const pid = btn.dataset.miniQueuePl;
          if (pid && typeof openQueueBuilderModal === 'function') {
            openQueueBuilderModal(pid, false);
          }
        });
      });

      contentEl.querySelectorAll('[data-rename-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          plMenuCtl.close(true);
          closeAllMiniPlayPops(null);
          const plId = btn.dataset.renamePl;
          const pl = state.playlists.find(p => p.id === plId);
          if (!pl) return;
          openPlaylistRenamePopup(pl.name, 'Nome do setlist...', (clean) => {
            pl.name = clean;
            delete pl.coverArtsSig;
            if (typeof touchPlaylist === 'function') touchPlaylist(pl);
            saveData();
            renderHome({ skipEntryAnim: true, force: true });
            if (typeof fetchSetlistCoverArt === 'function') fetchSetlistCoverArt(pl, true);
            showToast(`Setlist renomeado para "${clean}"!`, 'success');
          });
        });
      });

      contentEl.querySelectorAll('[data-mini-seq-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = btn.dataset.miniSeqPl;
          const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(pid) : state.playlists.find(p => p.id === pid);
          if (pl) launchPlaylistWithScrollMenu(pl, 0, true, false);
        });
      });

      contentEl.querySelectorAll('[data-mini-shuf-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = btn.dataset.miniShufPl;
          const pl = (typeof getPlaylistById === 'function') ? getPlaylistById(pid) : state.playlists.find(p => p.id === pid);
          if (pl) {
            const validIds = (typeof getPlayablePlaylistSongIds === 'function')
              ? getPlayablePlaylistSongIds(pl)
              : pl.songIds.filter(id => state.songs.some(s => s.id === id));
            const startIdx = validIds.length ? Math.floor(Math.random() * validIds.length) : 0;
            launchPlaylistWithScrollMenu(pl, startIdx, false, true);
          }
        });
      });

      const btnStageHideRecent = $('btn-stage-hide-recent');
      if (btnStageHideRecent) {
        btnStageHideRecent.addEventListener('click', (e) => {
          e.stopPropagation();
          state.stageHideRecent = true;
          try { localStorage.setItem('ciframaster_stage_hide_recent', '1'); } catch (err) {}
          if (typeof syncStageModeUI === 'function') syncStageModeUI();
          renderHome({ skipEntryAnim: true });
          showToast('Últimas tocadas ocultadas. Reative nas configurações do Modo Palco.');
        });
      }

      const btnClearRecentAll = $('btn-clear-recent-all');
      if (btnClearRecentAll) {
        btnClearRecentAll.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.stageMode) {
            if (typeof resetStageRecentSongs === 'function') resetStageRecentSongs();
          } else {
            state.recentSongIds = [];
            try { localStorage.setItem(RECENT_SONGS_KEY, '[]'); } catch (err) {}
          }
          state.recentSongsExpanded = false;
          if (typeof cmHaptic === 'function') cmHaptic(8);
          renderHome({ skipEntryAnim: true });
        });
      }

      contentEl.querySelectorAll('[data-remove-recent]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const key = btn.dataset.removeRecent;
          if (!key) return;
          if (typeof removeRecentEntryByKey === 'function') {
            removeRecentEntryByKey(key, !!state.stageMode);
          }
          if (typeof cmHaptic === 'function') cmHaptic(6);
          renderHome({ skipEntryAnim: true });
        });
      });

      const btnHubRecentSettings = $('btn-hub-recent-settings');
      if (btnHubRecentSettings) {
        btnHubRecentSettings.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openRecentSettingsModal === 'function') openRecentSettingsModal();
        });
      }

      const recentCollapse = $('recent-extra-collapse');
      const btnToggleRecentAll = $('btn-toggle-recent-all');
      if (btnToggleRecentAll) {
        btnToggleRecentAll.addEventListener('click', () => {
          state.recentSongsExpanded = !state.recentSongsExpanded;
          const expanded = !!state.recentSongsExpanded;
          btnToggleRecentAll.classList.toggle('is-expanded', expanded);
          btnToggleRecentAll.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          const remCnt = Number(btnToggleRecentAll.dataset.remainingCount) || 0;
          const lbl = btnToggleRecentAll.querySelector('span');
          if (lbl) lbl.textContent = expanded ? 'Ver menos' : (remCnt > 0 ? `Ver mais (${remCnt})` : 'Ver mais');
          if (recentCollapse) {
            recentCollapse.classList.toggle('is-open', expanded);
            recentCollapse.setAttribute('aria-hidden', expanded ? 'false' : 'true');
            if (expanded) {
              if (typeof syncPlaylistNameMarquees === 'function') {
                requestAnimationFrame(() => syncPlaylistNameMarquees(recentCollapse));
              }
              if (typeof scrollExpandedSectionIntoView === 'function') {
                scrollExpandedSectionIntoView(btnToggleRecentAll.closest('.recent-section, .home-block') || recentCollapse, recentCollapse);
              }
            }
          }
        });
      }

      const findRecentEntryByTypeId = (type, id) => {
        const src = state.stageMode
          ? (Array.isArray(state.stageRecentSongIds) ? state.stageRecentSongIds : [])
          : (Array.isArray(state.recentSongIds) ? state.recentSongIds : []);
        for (const raw of src) {
          const item = typeof normalizeRecentEntry === 'function' ? normalizeRecentEntry(raw) : raw;
          if (item && item.type === type && item.id === id) return item;
        }
        return null;
      };

      const findAnyQueueById = (qid) => {
        const fromRec = findRecentEntryByTypeId('queue', qid);
        if (fromRec) return fromRec;
        const favs = state.favorites && Array.isArray(state.favorites.queues) ? state.favorites.queues : [];
        const fromFav = favs.find(q => q && q.id === qid);
        if (fromFav) return fromFav;
        return null;
      };

      const closeAllQueueRowMenus = (exceptId) => {
        contentEl.querySelectorAll('[data-queue-row-menu]').forEach(m => {
          if (!exceptId || m.dataset.queueRowMenu !== exceptId) {
            m.classList.add('view-hidden');
            m.classList.remove('open-up');
          }
        });
        contentEl.querySelectorAll('.recent-card.has-menu-open').forEach(c => {
          const qid = c.dataset.openRecentQueue || c.dataset.openFavQueue;
          if (!exceptId || qid !== exceptId) c.classList.remove('has-menu-open');
        });
        contentEl.querySelectorAll('[data-queue-row-menu-toggle]').forEach(b => {
          if (!exceptId || b.dataset.queueRowMenuToggle !== exceptId) b.setAttribute('aria-expanded', 'false');
        });
      };

      if (!window._cmQueueRowMenuOutsideBound) {
        window._cmQueueRowMenuOutsideBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('[data-queue-row-menu], [data-queue-row-menu-toggle]')) {
            document.querySelectorAll('[data-queue-row-menu]').forEach(m => {
              m.classList.add('view-hidden');
              m.classList.remove('open-up');
            });
            document.querySelectorAll('.recent-card.has-menu-open').forEach(c => c.classList.remove('has-menu-open'));
            document.querySelectorAll('[data-queue-row-menu-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
          }
        });
      }

      contentEl.querySelectorAll('[data-queue-row-menu-toggle]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const qid = btn.dataset.queueRowMenuToggle;
          const card = btn.closest('.recent-card');
          const menu = card && card.querySelector('[data-queue-row-menu]');
          if (!card || !menu) return;
          const willOpen = menu.classList.contains('view-hidden');
          closeAllQueueRowMenus(willOpen ? qid : null);
          menu.classList.toggle('view-hidden', !willOpen);
          card.classList.toggle('has-menu-open', willOpen);
          btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          if (willOpen) {
            const rect = card.getBoundingClientRect();
            menu.classList.toggle('open-up', (window.innerHeight - rect.bottom) < 190);
          } else {
            menu.classList.remove('open-up');
          }
        });
      });

      contentEl.querySelectorAll('[data-fav-queue]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllQueueRowMenus();
          const qid = btn.dataset.favQueue;
          const qItem = findAnyQueueById(qid);
          if (!qItem || typeof toggleFavoriteQueue !== 'function') return;
          const added = toggleFavoriteQueue(qItem);
          renderHome({ skipEntryAnim: true });
          showToast(added ? 'Fila adicionada às favoritas!' : 'Fila removida das favoritas.', 'success');
        });
      });

      contentEl.querySelectorAll('[data-open-recent]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-remove-recent]')) return;
          const sid = el.dataset.openRecent;
          const pl = state.playlists.find(p => (p.songIds || []).includes(sid));
          if (pl) {
            const validIds = pl.songIds.filter(id => state.songs.some(x => x.id === id));
            const idx = Math.max(0, validIds.indexOf(sid));
            openSongAsPlayer(sid, pl.id, idx);
          } else {
            openSongAsPlayer(sid, null, 0);
          }
        });
      });

      contentEl.querySelectorAll('[data-open-recent-pl]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-remove-recent]')) return;
          const pid = el.dataset.openRecentPl;
          const pl = state.playlists.find(p => p.id === pid);
          if (!pl) return;
          const recEntry = findRecentEntryByTypeId('playlist', pid);
          if (!state.stageMode && typeof openPlaylistViewModal === 'function') {
            openPlaylistViewModal(pl.id, {
              fromRecent: true,
              resumeState: (recEntry && recEntry.resumeState) || null,
              recentMode: (recEntry && recEntry.mode) || el.dataset.recentMode || ''
            });
            return;
          }
          const isShuf = el.dataset.recentMode === 'shuf';
          const validIds = (typeof getPlayablePlaylistSongIds === 'function')
            ? getPlayablePlaylistSongIds(pl)
            : (pl.songIds || []).filter(id => state.songs.some(s => s.id === id));
          const startIdx = isShuf && validIds.length ? Math.floor(Math.random() * validIds.length) : 0;
          launchPlaylistWithScrollMenu(pl, startIdx, !isShuf, isShuf);
        });
      });

      contentEl.querySelectorAll('[data-edit-recent-queue]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllQueueRowMenus();
          const qItem = findAnyQueueById(btn.dataset.editRecentQueue);
          if (!qItem) return;
          if (typeof openPlaylistViewModal === 'function') {
            openPlaylistViewModal(QUEUE_PLAYLIST_ID, {
              queueItem: qItem,
              editMode: true,
              fromRecent: !!findRecentEntryByTypeId('queue', qItem.id),
              resumeState: qItem.resumeState || null,
              recentMode: qItem.mode || ''
            });
          }
        });
      });

      contentEl.querySelectorAll('[data-open-recent-queue]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button, [data-remove-recent], [data-edit-recent-queue], [data-queue-row-menu], [data-queue-row-menu-toggle]')) return;
          const qItem = findAnyQueueById(el.dataset.openRecentQueue);
          if (!qItem) return;
          if (!state.stageMode && typeof openPlaylistViewModal === 'function') {
            openPlaylistViewModal(QUEUE_PLAYLIST_ID, {
              queueItem: qItem,
              fromRecent: true,
              resumeState: qItem.resumeState || null,
              recentMode: qItem.mode || el.dataset.recentMode || ''
            });
            return;
          }
          const validIds = (qItem.songIds || []).filter(id => state.songs.some(s => s.id === id));
          if (!validIds.length) {
            showToast('As músicas desta fila não estão mais no repertório.', 'info');
            return;
          }
          if (typeof saveActiveQueue === 'function') {
            saveActiveQueue({ ...qItem, queueId: qItem.id, songIds: validIds });
          }
          const isShuf = el.dataset.recentMode === 'shuf';
          const startIdx = isShuf && validIds.length ? Math.floor(Math.random() * validIds.length) : 0;
          const qPl = typeof getPlaylistById === 'function' ? getPlaylistById(QUEUE_PLAYLIST_ID) : null;
          if (qPl) launchPlaylistWithScrollMenu(qPl, startIdx, !isShuf, isShuf);
        });
      });

      contentEl.querySelectorAll('[data-open-fav-queue]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button, [data-queue-row-menu], [data-queue-row-menu-toggle]')) return;
          const qItem = findAnyQueueById(el.dataset.openFavQueue);
          if (!qItem || typeof openPlaylistViewModal !== 'function') return;
          const recMatch = findRecentEntryByTypeId('queue', qItem.id);
          openPlaylistViewModal(QUEUE_PLAYLIST_ID, {
            queueItem: qItem,
            fromRecent: !!recMatch,
            resumeState: (recMatch && recMatch.resumeState) || null,
            recentMode: (recMatch && recMatch.mode) || ''
          });
        });
      });

      const closeAllSongMenus = (exceptId) => {
        contentEl.querySelectorAll('[data-song-menu]').forEach(m => {
          if (!exceptId || m.dataset.songMenu !== exceptId) {
            m.classList.add('view-hidden');
            m.classList.remove('open-up');
          }
        });
        contentEl.querySelectorAll('.song-card.has-menu-open').forEach(c => {
          if (!exceptId || c.dataset.openSong !== exceptId) c.classList.remove('has-menu-open');
        });
        contentEl.querySelectorAll('.section-block.has-song-menu-open, .home-hub-section.has-song-menu-open, .home-block.has-song-menu-open').forEach(el => {
          if (!exceptId || !el.querySelector(`.song-card[data-open-song="${exceptId}"]`)) {
            el.classList.remove('has-song-menu-open');
          }
        });
        contentEl.querySelectorAll('[data-song-menu-toggle]').forEach(b => {
          if (!exceptId || b.dataset.songMenuToggle !== exceptId) b.setAttribute('aria-expanded', 'false');
        });
      };

      if (!window._cmSongMenuOutsideBound) {
        window._cmSongMenuOutsideBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('[data-song-menu], [data-song-menu-toggle]')) {
            document.querySelectorAll('[data-song-menu]').forEach(m => {
              m.classList.add('view-hidden');
              m.classList.remove('open-up');
            });
            document.querySelectorAll('.song-card.has-menu-open').forEach(c => c.classList.remove('has-menu-open'));
            document.querySelectorAll('.section-block.has-song-menu-open, .home-hub-section.has-song-menu-open, .home-block.has-song-menu-open').forEach(el => el.classList.remove('has-song-menu-open'));
            document.querySelectorAll('[data-song-menu-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
          }
        });
      }

      contentEl.querySelectorAll('[data-song-menu-toggle]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = btn.dataset.songMenuToggle;
          const card = btn.closest('.song-card');
          const menu = card && card.querySelector('[data-song-menu]');
          if (!card || !menu) return;
          const willOpen = menu.classList.contains('view-hidden');
          closeAllSongMenus(willOpen ? sid : null);
          const secEl = card.closest('.section-block, .home-hub-section');
          const blkEl = card.closest('.home-block');
          if (!willOpen) {
            menu.classList.add('view-hidden');
            menu.classList.remove('open-up');
            card.classList.remove('has-menu-open');
            if (secEl) secEl.classList.remove('has-song-menu-open');
            if (blkEl) blkEl.classList.remove('has-song-menu-open');
            btn.setAttribute('aria-expanded', 'false');
            return;
          }
          menu.classList.remove('open-up');
          menu.classList.remove('view-hidden');
          card.classList.add('has-menu-open');
          if (secEl) secEl.classList.add('has-song-menu-open');
          if (blkEl) blkEl.classList.add('has-song-menu-open');
          btn.setAttribute('aria-expanded', 'true');

          const cardRect = card.getBoundingClientRect();
          const menuH = menu.offsetHeight || 205;
          const dockEl = $('home-dock-wrap');
          const dockTop = (dockEl && dockEl.offsetParent !== null)
            ? dockEl.getBoundingClientRect().top
            : window.innerHeight;
          const safeBottom = Math.min(window.innerHeight, dockTop) - 10;
          const spaceBelow = safeBottom - cardRect.bottom;
          const headerEl = document.querySelector('.home-header');
          const safeTop = (headerEl ? headerEl.getBoundingClientRect().bottom : 0) + 8;
          const spaceAbove = cardRect.top - safeTop;
          if (spaceBelow < menuH + 6 && spaceAbove > spaceBelow) {
            menu.classList.add('open-up');
          }
        });
      });

      contentEl.querySelectorAll('[data-open-song]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button, [data-song-menu]')) return;
          closeAllSongMenus(null);
          openSongAsPlayer(el.dataset.openSong, null, 0);
        });
      });

      contentEl.querySelectorAll('[data-fav-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllSongMenus();
          const sid = btn.dataset.favSong;
          const s = state.songs.find(x => x.id === sid);
          if (!sid || typeof toggleFavoriteSong !== 'function') return;
          const added = toggleFavoriteSong(sid);
          renderHome({ skipEntryAnim: true });
          showToast(added ? `"${s ? s.title : 'Música'}" adicionada às favoritas!` : `"${s ? s.title : 'Música'}" removida das favoritas.`, 'success');
        });
      });
      contentEl.querySelectorAll('[data-edit-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllSongMenus(null);
          openSongModal(btn.dataset.editSong);
        });
      });

      contentEl.querySelectorAll('[data-move-song-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllSongMenus(null);
          openMoveToPlaylistModal(btn.dataset.moveSongPl);
        });
      });

      contentEl.querySelectorAll('[data-dup-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllSongMenus(null);
          if (typeof duplicateSongById === 'function') duplicateSongById(btn.dataset.dupSong, false);
        });
      });

      contentEl.querySelectorAll('[data-export-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllSongMenus(null);
          if (typeof exportOrShareSongById === 'function') exportOrShareSongById(btn.dataset.exportSong, false);
        });
      });

      contentEl.querySelectorAll('[data-del-song]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          closeAllSongMenus(null);
          const id = btn.dataset.delSong;
          const song = state.songs.find(s => s.id === id);
          if (!song) return;
          const ok = await cmConfirm(`Deseja excluir a cifra "${song.title}"?`, { title: 'Excluir cifra', confirmLabel: 'Excluir', danger: true });
          if (!ok) return;
          if (typeof markSongDeleted === 'function') markSongDeleted(id);
          state.songs = state.songs.filter(s => s.id !== id);
          state.playlists.forEach(p => { p.songIds = p.songIds.filter(sid => sid !== id); });
          if (typeof pruneDeletedFromRecent === 'function') pruneDeletedFromRecent({ songId: id });
          saveData();
          renderHome();
          showToast('Cifra excluída.');
        });
      });

      contentEl.querySelectorAll('[data-toggle-pl]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          const id = el.dataset.togglePl;
          state.expandedPlaylists[id] = !state.expandedPlaylists[id];
          renderHome();
        });
      });

      contentEl.querySelectorAll('[data-edit-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaylistModal(btn.dataset.editPl);
        });
      });

      contentEl.querySelectorAll('[data-del-pl]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = btn.dataset.delPl;
          const pl = state.playlists.find(p => p.id === id);
          if (pl && await cmConfirm(`Excluir o setlist "${pl.name}"?`, { title: 'Excluir setlist', confirmLabel: 'Excluir', danger: true })) {
            if (typeof markPlaylistDeleted === 'function') markPlaylistDeleted(id);
            state.playlists = state.playlists.filter(p => p.id !== id);
            if (typeof pruneDeletedFromRecent === 'function') pruneDeletedFromRecent({ playlistId: id });
            state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== id);
            try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
            saveData();
            renderHome();
            showToast('Setlist excluído.');
          }
        });
      });

      contentEl.querySelectorAll('[data-play-pl]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pl = state.playlists.find(p => p.id === btn.dataset.playPl);
          if (!pl) return;
          const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
          if (!validIds.length) return;
          state.sequenceEnabled = true;
          state.shuffleEnabled = false;
          openPlaylistAsPlayer(validIds[0], pl.id, 0);
        });
      });

      contentEl.querySelectorAll('[data-shuffle-pl]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pl = state.playlists.find(p => p.id === btn.dataset.shufflePl);
          if (!pl) return;
          const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
          if (!validIds.length) return;
          state.sequenceEnabled = false;
          state.shuffleEnabled = true;
          const startIdx = Math.floor(Math.random() * validIds.length);
          openPlaylistAsPlayer(validIds[startIdx], pl.id, startIdx);
        });
      });

      contentEl.querySelectorAll('[data-play-pl-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const [plId, idxStr] = el.dataset.playPlIdx.split('::');
          const pl = state.playlists.find(p => p.id === plId);
          if (!pl) return;
          const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
          const idx = parseInt(idxStr, 10) || 0;
          if (validIds[idx]) {
            state.sequenceEnabled = false;
            state.shuffleEnabled = false;
            openSongAsPlayer(validIds[idx], pl.id, idx);
          }
        });
      });

      contentEl.querySelectorAll('[data-move-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const [plId, idxStr, dirStr] = btn.dataset.movePl.split('::');
          const pl = state.playlists.find(p => p.id === plId);
          if (!pl) return;
          const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
          const idx = parseInt(idxStr, 10);
          const dir = parseInt(dirStr, 10);
          const target = idx + dir;
          if (target < 0 || target >= validIds.length) return;
          const tmp = validIds[idx];
          validIds[idx] = validIds[target];
          validIds[target] = tmp;
          pl.songIds = validIds;
          saveData();
          renderHome();
        });
      });
    }



    // POP-UP COMPACTO DE REPRODUÇÃO DO SETLIST (SEQUÊNCIA / ALEATÓRIO)
    let _activePlayModePlId = null;

    function closePlaylistPlayModePopup(skipHistory) {
      const modal = $('pl-play-mode-modal');
      _activePlayModePlId = null;
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 150);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('pl-play-mode-modal');
    }

    function openPlaylistPlayModePopup(plId) {
      const pl = (typeof getPlaylistById === 'function')
        ? getPlaylistById(plId)
        : state.playlists.find(p => p.id === plId);
      if (!pl) return;
      const validIds = (typeof getPlayablePlaylistSongIds === 'function')
        ? getPlayablePlaylistSongIds(pl)
        : (pl.songIds || []).filter(id => state.songs.some(s => s.id === id));
      if (!validIds.length) {
        const hasAny = (pl.songIds || []).some(id => state.songs.some(s => s.id === id));
        showToast(hasAny ? 'Nenhuma música marcada para tocar neste setlist.' : 'Setlist vazio.');
        return;
      }

      const modal = $('pl-play-mode-modal');
      if (!modal) return;
      _activePlayModePlId = pl.id;

      const plSongs = validIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const cnt = plSongs.length;
      const durTxt = (cnt > 0 && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(plSongs) : '';
      const durClean = durTxt ? durTxt.replace(/^~\s*/, '') : '';
      const songsWord = cnt === 1 ? 'música' : 'músicas';

      if ($('pl-play-mode-title')) $('pl-play-mode-title').textContent = pl.name || 'Tocar setlist';
      if ($('pl-play-mode-sub')) {
        $('pl-play-mode-sub').textContent = durClean ? `${cnt} ${songsWord} • ${durClean}` : `${cnt} ${songsWord}`;
      }

      if (!window._cmPlPlayPopBound) {
        window._cmPlPlayPopBound = true;
        const launchChosen = (shuffle) => {
          const targetId = _activePlayModePlId;
          closePlaylistPlayModePopup(true);
          if (!targetId) return;
          const targetPl = (typeof getPlaylistById === 'function')
            ? getPlaylistById(targetId)
            : state.playlists.find(p => p.id === targetId);
          if (!targetPl) return;
          const ids = (typeof getPlayablePlaylistSongIds === 'function')
            ? getPlayablePlaylistSongIds(targetPl)
            : (targetPl.songIds || []).filter(id => state.songs.some(s => s.id === id));
          if (!ids.length) return;
          const startIdx = shuffle ? Math.floor(Math.random() * ids.length) : 0;
          state.sequenceEnabled = !shuffle;
          state.shuffleEnabled = !!shuffle;
          if (typeof openPlaylistAsPlayer === 'function') {
            openPlaylistAsPlayer(ids[startIdx], targetPl.id, startIdx);
          }
        };
        if ($('btn-pl-play-mode-seq')) {
          $('btn-pl-play-mode-seq').addEventListener('click', (e) => {
            e.stopPropagation();
            launchChosen(false);
          });
        }
        if ($('btn-pl-play-mode-shuf')) {
          $('btn-pl-play-mode-shuf').addEventListener('click', (e) => {
            e.stopPropagation();
            launchChosen(true);
          });
        }
        if ($('btn-pl-play-mode-close')) {
          $('btn-pl-play-mode-close').addEventListener('click', (e) => {
            e.stopPropagation();
            closePlaylistPlayModePopup();
          });
        }
        modal.addEventListener('click', (e) => {
          if (e.target === modal) closePlaylistPlayModePopup();
        });
      }

      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('pl-play-mode-modal');
    }


    // POP-UP COMPACTO DE RENOMEAR (APENAS CAIXA + CONFIRMAR, TECLADO ABRE NA HORA)
    let _renamePopupCallback = null;
    let _renamePopupInitial = '';

    function closePlaylistRenamePopup(skipHistory) {
      const modal = $('pl-rename-modal');
      const inp = $('pl-rename-input');
      _renamePopupCallback = null;
      _renamePopupInitial = '';
      if (inp && document.activeElement === inp) inp.blur();
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 140);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('pl-rename-modal');
    }

    function openPlaylistRenamePopup(currentName, placeholder, onConfirm) {
      const modal = $('pl-rename-modal');
      const inp = $('pl-rename-input');
      if (!modal || !inp) return;

      _renamePopupInitial = String(currentName || '').trim();
      _renamePopupCallback = typeof onConfirm === 'function' ? onConfirm : null;

      if (!window._cmPlRenamePopBound) {
        window._cmPlRenamePopBound = true;
        const submitRename = () => {
          const val = String((inp && inp.value) || '').trim();
          const cb = _renamePopupCallback;
          const prev = _renamePopupInitial;
          closePlaylistRenamePopup();
          if (val && val !== prev && typeof cb === 'function') {
            cb(val);
          }
        };
        if ($('btn-pl-rename-confirm')) {
          $('btn-pl-rename-confirm').addEventListener('pointerdown', (ev) => ev.preventDefault());
          $('btn-pl-rename-confirm').addEventListener('mousedown', (ev) => ev.preventDefault());
          $('btn-pl-rename-confirm').addEventListener('click', (ev) => {
            ev.stopPropagation();
            submitRename();
          });
        }
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            submitRename();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            closePlaylistRenamePopup();
          }
        });
        modal.addEventListener('click', (ev) => {
          if (ev.target === modal) closePlaylistRenamePopup();
        });
      }

      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      inp.placeholder = placeholder || 'Nome do setlist...';
      inp.value = String(currentName || '');
      modal.classList.remove('view-hidden');

      // Foco síncrono dentro do clique para abrir o teclado e posicionar o cursor imediatamente
      inp.focus();
      try {
        const endPos = inp.value.length;
        inp.setSelectionRange(endPos, endPos);
      } catch (err) {}

      if (!wasOpen && typeof pushNav === 'function') pushNav('pl-rename-modal');
    }

    // ARTE AUTOMÁTICA DOS SETLISTS (COVERS DAS MÚSICAS COM ROTAÇÃO SUAVE A CADA 3,5s)
    const SETLIST_ART_CACHE_KEY = 'ciframaster_setlist_art_cache_v2';
    const _setlistArtInFlight = new Set();
    const _setlistArtCooldown = new Map();
    const _setlistArtActiveIdx = new Map();
    let _setlistArtRotatorTimer = null;

    const _CLIENT_STYLE_ARTISTS = [
      [['sertanejo', 'modao', 'viola', 'caipira', 'sofr'], ['Chitãozinho & Xororó', 'Bruno & Marrone', 'Jorge & Mateus']],
      [['rock nacional', 'rock', 'pop rock', 'indie', 'alternativo'], ['Legião Urbana', 'Skank', 'Capital Inicial']],
      [['mpb', 'bossa', 'brasil'], ['Djavan', 'Alceu Valença', 'Marisa Monte']],
      [['gospel', 'louvor', 'worship', 'igreja', 'religioso', 'harpa', 'adoracao'], ['Gabriela Rocha', 'Fernandinho', 'Aline Barros']],
      [['pagode', 'samba'], ['Grupo Revelação', 'Raça Negra', 'Zeca Pagodinho']],
      [['forro', 'xote', 'piseiro', 'arrocha'], ['Falamansa', 'Luiz Gonzaga', 'João Gomes']],
      [['reggae', 'roots', 'luau', 'praia'], ['Natiruts', 'Armandinho', 'Bob Marley']],
      [['pop', 'hits'], ['ANAVITÓRIA', 'Melim', 'Jota Quest']],
      [['acustico', 'barzinho', 'voz e violao', 'violao', 'ensaio'], ['Seu Jorge', 'Nando Reis', 'Tiago Iorc']],
      [['metal', 'heavy', 'hard rock', 'grunge', 'punk'], ['Metallica', 'Nirvana', 'Iron Maiden']],
      [['blues', 'jazz', 'soul'], ['B.B. King', 'John Mayer', 'Frank Sinatra']],
      [['country', 'folk'], ['Johnny Cash', 'Ed Sheeran', 'Bob Dylan']],
      [['internacional', 'classic', 'anos 80', '80s', '90s'], ['Coldplay', 'Queen', 'The Beatles']],
      [['axe', 'carnaval'], ['Ivete Sangalo', 'Chiclete com Banana', 'Banda Eva']],
      [['rap', 'hip hop', 'trap', 'funk'], ['Charlie Brown Jr.', 'Emicida', "Racionais MC's"]]
    ];

    function _normArtStr(s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    function _cleanSongTitleForArt(title) {
      return String(title || '')
        .replace(/\s*[\(\[].*?[\)\]]/g, '')
        .replace(/\s*[-–]\s*(?:cifra.*|simplificada.*|ao vivo.*|ac[uú]stic[oa].*)$/i, '')
        .replace(/\s+/g, ' ')
        .trim() || String(title || '').trim();
    }

    function _loadSetlistArtCacheMap() {
      try {
        const raw = localStorage.getItem(SETLIST_ART_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
      } catch (err) {
        return {};
      }
    }

    function _saveSetlistArtCacheEntry(sig, images) {
      if (!sig || !Array.isArray(images) || !images.length) return;
      try {
        const map = _loadSetlistArtCacheMap();
        map[sig] = { ts: Date.now(), images: images.slice(0, 8) };
        const keys = Object.keys(map);
        if (keys.length > 40) {
          keys.sort((a, b) => (map[a].ts || 0) - (map[b].ts || 0))
            .slice(0, keys.length - 40)
            .forEach(k => { delete map[k]; });
        }
        localStorage.setItem(SETLIST_ART_CACHE_KEY, JSON.stringify(map));
      } catch (err) {}
    }

    function _getCachedSetlistArtBySig(sig) {
      if (!sig) return null;
      const map = _loadSetlistArtCacheMap();
      const entry = map[sig];
      if (entry && Array.isArray(entry.images) && entry.images.length > 0) {
        return entry.images;
      }
      return null;
    }

    function computeSetlistArtMeta(pl) {
      if (!pl) return { songs: [], artists: [], style: '', name: '', sig: '' };
      const plSongs = (pl.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const songList = [];
      const seenSongs = new Set();
      const artistCounts = new Map();
      const artistDisplay = new Map();
      const styleCounts = new Map();
      const genericSet = new Set(['', 'artista', 'importado', 'online', 'desconhecido', 'sem artista', 'outros']);

      for (const s of plSongs) {
        const tClean = _cleanSongTitleForArt(s.title);
        const aRaw = String(s.artist || '').trim();
        const aKey = _normArtStr(aRaw);
        const aClean = (aKey && !genericSet.has(aKey)) ? aRaw : '';
        const sk = `${_normArtStr(tClean)}::${_normArtStr(aClean)}`;
        if (tClean && !seenSongs.has(sk) && songList.length < 8) {
          seenSongs.add(sk);
          songList.push({ title: tClean, artist: aClean });
        }
        if (aClean) {
          artistCounts.set(aKey, (artistCounts.get(aKey) || 0) + 1);
          if (!artistDisplay.has(aKey)) artistDisplay.set(aKey, aClean);
        }
        const stRaw = String(s.style || '').trim();
        const stKey = _normArtStr(stRaw);
        if (stKey && !genericSet.has(stKey)) {
          styleCounts.set(stRaw, (styleCounts.get(stRaw) || 0) + 1);
        }
      }

      const topArtists = Array.from(artistCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k]) => artistDisplay.get(k));

      const topStyle = Array.from(styleCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([st]) => st)[0] || '';

      const name = String(pl.name || '').trim();
      const songsSig = songList.map(x => `${_normArtStr(x.title)}:${_normArtStr(x.artist)}`).join(',');
      const sig = `v2:${songsSig}|${_normArtStr(topStyle)}|${_normArtStr(name)}`;
      return { songs: songList, artists: topArtists, style: topStyle, name, sig };
    }

    function _pickFallbackClientArtists(style, name) {
      const hay = `${_normArtStr(style)} ${_normArtStr(name)}`.trim();
      for (const [keys, list] of _CLIENT_STYLE_ARTISTS) {
        if (keys.some(k => hay.includes(k))) return list.slice();
      }
      return ['Legião Urbana', 'Djavan', 'Jorge & Mateus'];
    }

    async function _fetchSetlistArtClientFallback(meta) {
      const out = [];
      const seen = new Set();

      if (Array.isArray(meta.songs) && meta.songs.length > 0) {
        await Promise.all(meta.songs.slice(0, 8).map(async (sg) => {
          try {
            const term = sg.artist ? `${sg.artist} ${sg.title}` : sg.title;
            const resp = await fetch(
              `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&country=BR&limit=1`
            );
            if (!resp.ok) return;
            const data = await resp.json();
            const first = data && Array.isArray(data.results) ? data.results[0] : null;
            const url = first && (first.artworkUrl100 || first.artworkUrl60);
            if (url) {
              const hiUrl = url.replace('100x100bb', '250x250bb').replace('60x60bb', '250x250bb');
              if (!seen.has(hiUrl)) {
                seen.add(hiUrl);
                out.push({ name: sg.title, artist: sg.artist, url: hiUrl });
              }
            }
          } catch (err) {}
        }));
      }

      if (!out.length) {
        const targets = [...meta.artists];
        if (targets.length < 3) {
          for (const a of _pickFallbackClientArtists(meta.style, meta.name)) {
            if (!targets.some(x => _normArtStr(x) === _normArtStr(a))) targets.push(a);
            if (targets.length >= 3) break;
          }
        }
        await Promise.all(targets.slice(0, 3).map(async (artistName) => {
          try {
            const resp = await fetch(
              `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=album&country=BR&limit=1`
            );
            if (!resp.ok) return;
            const data = await resp.json();
            const first = data && Array.isArray(data.results) ? data.results[0] : null;
            const url = first && (first.artworkUrl100 || first.artworkUrl60);
            if (url) {
              const hiUrl = url.replace('100x100bb', '250x250bb').replace('60x60bb', '250x250bb');
              if (!seen.has(hiUrl)) {
                seen.add(hiUrl);
                out.push({ name: artistName, url: hiUrl });
              }
            }
          } catch (err) {}
        }));
      }
      return out.slice(0, 8);
    }

    async function fetchSetlistCoverArt(pl, persistRemote) {
      if (!pl || !pl.id) return;
      const meta = computeSetlistArtMeta(pl);
      if (!meta.sig) return;

      // Restaura instantaneamente do cache local se o sync do Drive tiver sobrescrito o objeto em memória
      const cachedLocal = _getCachedSetlistArtBySig(meta.sig);
      if (cachedLocal && cachedLocal.length > 0) {
        const livePl = state.playlists.find(p => p.id === pl.id);
        if (livePl && (livePl.coverArtsSig !== meta.sig || !Array.isArray(livePl.coverArts) || !livePl.coverArts.length)) {
          livePl.coverArts = cachedLocal;
          livePl.coverArtsSig = meta.sig;
          saveData(true);
          if ($('home-view') && !$('home-view').classList.contains('view-hidden')) {
            renderHome({ skipEntryAnim: true });
          }
        }
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (pl.coverArtsSig === meta.sig && Array.isArray(pl.coverArts) && pl.coverArts.length > 0) return;
      if (_setlistArtInFlight.has(pl.id)) return;
      const lastTry = _setlistArtCooldown.get(pl.id);
      if (lastTry && lastTry.sig === meta.sig && (Date.now() - lastTry.ts) < 30000) return;

      _setlistArtInFlight.add(pl.id);
      _setlistArtCooldown.set(pl.id, { sig: meta.sig, ts: Date.now() });

      try {
        let images = [];
        try {
          const qs = new URLSearchParams({
            songs: meta.songs.map(s => `${s.title}::${s.artist}`).join('||'),
            artists: meta.artists.join(','),
            style: meta.style,
            name: meta.name
          });
          const resp = await fetch(`/api/setlist-art?${qs.toString()}`);
          if (resp.ok) {
            const data = await resp.json();
            if (Array.isArray(data.images) && data.images.length > 0) {
              images = data.images.filter(x => x && x.url).slice(0, 8);
            }
          }
        } catch (err) {}

        if (!images.length) {
          images = await _fetchSetlistArtClientFallback(meta);
        }

        if (images.length > 0) {
          _saveSetlistArtCacheEntry(meta.sig, images);
          const livePl = state.playlists.find(p => p.id === pl.id);
          if (livePl) {
            livePl.coverArts = images;
            livePl.coverArtsSig = meta.sig;
            saveData(!persistRemote);
            if ($('home-view') && !$('home-view').classList.contains('view-hidden')) {
              renderHome({ skipEntryAnim: true });
            }
          }
        }
      } finally {
        _setlistArtInFlight.delete(pl.id);
      }
    }

    function ensureSetlistArtRotator() {
      if (_setlistArtRotatorTimer) return;
      _setlistArtRotatorTimer = setInterval(() => {
        if (document.hidden) return;
        const homeEl = $('home-view');
        if (!homeEl || homeEl.classList.contains('view-hidden') || homeEl.classList.contains('is-stage-home')) return;
        if (document.body && document.body.classList.contains('pl-menu-active')) return;
        const _plp = state.playlistPrefs || {};
        if (_plp.rotateCover === false) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const skipSetlists = _plp.showCover === false || _plp.cardLayout === 'compact';
        const cards = homeEl.querySelectorAll('.hub-pl-art-card[data-art-pl]');
        cards.forEach(card => {
          if (skipSetlists && !card.classList.contains('recent-art-card')) return;
          const slides = Array.from(card.querySelectorAll('.hub-pl-art-slide:not(.is-broken)'));
          if (slides.length < 2) return;
          const plId = card.dataset.artPl;
          let curPos = slides.findIndex(s => s.classList.contains('is-active'));
          if (curPos < 0) curPos = 0;
          const nextPos = (curPos + 1) % slides.length;
          const curSlide = slides[curPos];
          const nextSlide = slides[nextPos];
          if (!curSlide || !nextSlide || curSlide === nextSlide) return;

          // Posiciona o próximo slide à direita sem transição antes de deslizar
          nextSlide.classList.remove('is-sliding', 'is-leaving', 'is-active');
          curSlide.classList.remove('is-leaving');
          void nextSlide.offsetWidth;

          // Desliza os dois suavemente para a esquerda (estilo carrossel)
          curSlide.classList.add('is-sliding', 'is-leaving');
          curSlide.classList.remove('is-active');
          nextSlide.classList.add('is-sliding', 'is-active');

          const origIdx = Number(nextSlide.dataset.slideIdx || nextPos);
          if (plId) _setlistArtActiveIdx.set(plId, origIdx);

          setTimeout(() => {
            curSlide.classList.remove('is-sliding', 'is-leaving');
            nextSlide.classList.remove('is-sliding');
          }, 780);
        });
      }, 5000);
    }

    window.__cmOnArtImgError = function (imgEl) {
      if (!imgEl) return;
      const slide = imgEl.closest('.hub-pl-art-slide');
      const card = imgEl.closest('.hub-pl-art-card');
      if (slide) {
        slide.classList.remove('is-active', 'is-leaving', 'is-sliding');
        slide.classList.add('is-broken');
      }
      if (!card) return;
      const validSlides = Array.from(card.querySelectorAll('.hub-pl-art-slide:not(.is-broken)'));
      if (validSlides.length > 0) {
        if (!validSlides.some(s => s.classList.contains('is-active'))) {
          validSlides[0].classList.add('is-active');
        }
      } else {
        card.classList.add('is-fallback');
      }
    };

    function hydrateSetlistsArtInBackground() {
      ensureSetlistArtRotator();
      if (typeof hydrateRecentArtInBackground === 'function') hydrateRecentArtInBackground();
      if (!Array.isArray(state.playlists) || !state.playlists.length) return;
      let started = 0;
      for (const pl of state.playlists) {
        const meta = computeSetlistArtMeta(pl);
        const hasValid = pl.coverArtsSig === meta.sig && Array.isArray(pl.coverArts) && pl.coverArts.length > 0;
        if (hasValid) continue;
        // Primeiro tenta restaurar do cache local (funciona até offline)
        const cached = _getCachedSetlistArtBySig(meta.sig);
        if (cached && cached.length > 0) {
          pl.coverArts = cached;
          pl.coverArtsSig = meta.sig;
          continue;
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) continue;
        if (started >= 6) break;
        const lastTry = _setlistArtCooldown.get(pl.id);
        const inCooldown = lastTry && lastTry.sig === meta.sig && (Date.now() - lastTry.ts) < 30000;
        if (!_setlistArtInFlight.has(pl.id) && !inCooldown) {
          started++;
          fetchSetlistCoverArt(pl, false);
        }
      }
    }

    function renderSetlistArtThumbHtml(pl, fallbackHtml) {
      if (!pl) return fallbackHtml;
      const meta = computeSetlistArtMeta(pl);
      let arts = (Array.isArray(pl.coverArts) && pl.coverArts.length > 0)
        ? pl.coverArts.filter(a => a && a.url).slice(0, 8)
        : [];
      if (!arts.length && meta.sig) {
        const cached = _getCachedSetlistArtBySig(meta.sig);
        if (cached && cached.length > 0) {
          arts = cached.filter(a => a && a.url).slice(0, 8);
          pl.coverArts = arts;
          pl.coverArtsSig = meta.sig;
        }
      }
      if (!arts.length) return fallbackHtml;

      const savedIdx = _setlistArtActiveIdx.get(pl.id) || 0;
      const activeIdx = savedIdx >= 0 && savedIdx < arts.length ? savedIdx : 0;
      const slidesHtml = arts.map((a, idx) => `
        <span class="hub-pl-art-slide ${idx === activeIdx ? 'is-active' : ''}" data-slide-idx="${idx}">
          <img src="${escapeHtml(a.url)}" alt="${escapeHtml(a.name || pl.name || 'Capa da música')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__cmOnArtImgError && window.__cmOnArtImgError(this)" />
        </span>
      `).join('');

      return `
        <div class="hub-pl-art-card" data-art-pl="${escapeHtml(pl.id)}" aria-hidden="true">
          ${slidesHtml}
          <span class="hub-pl-art-fallback-ico">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 3.5-5.8 5.8"/><path d="M18.6 2.6 21.4 5.4"/><path d="M14.7 9.3a4 4 0 0 0-5.4 1.1c-.7 1-.9 2-1.8 2.9-.9.9-2.2.7-3.2 1.7a3.8 3.8 0 0 0 0 5.4 3.8 3.8 0 0 0 5.4 0c1-1 .8-2.3 1.7-3.2.9-.9 1.9-1.1 2.9-1.8a4 4 0 0 0 1.1-5.4Z"/><circle cx="9.2" cy="14.8" r="1.1"/></svg>
          </span>
        </div>
      `;
    }


    // COVERS PARA CARDS EM MODO GRADE DE ÚLTIMAS TOCADAS (SETLISTS, FILAS E MÚSICAS)
    const RECENT_SONG_ART_CACHE_KEY = 'ciframaster_song_art_cache_v1';
    const _recentSongArtTried = new Set();
    let _recentSongArtInFlight = false;
    let _recentSongArtPending = false;

    function _loadSongArtCacheMap() {
      try {
        const raw = localStorage.getItem(RECENT_SONG_ART_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
      } catch (e) {
        return {};
      }
    }

    function _saveSongArtCacheMap(map) {
      try {
        const keys = Object.keys(map);
        if (keys.length > 120) {
          keys.sort((a, b) => ((map[a] && map[a].ts) || 0) - ((map[b] && map[b].ts) || 0))
            .slice(0, keys.length - 120)
            .forEach(k => { delete map[k]; });
        }
        localStorage.setItem(RECENT_SONG_ART_CACHE_KEY, JSON.stringify(map));
      } catch (e) {}
    }

    function _getSongArtKey(song) {
      if (!song) return '';
      const t = _normArtStr(_cleanSongTitleForArt(song.title));
      const a = _normArtStr(song.artist || '');
      return t ? `${t}::${a}` : '';
    }

    function _lookupCachedSongCoverUrl(song) {
      if (!song) return '';
      const key = _getSongArtKey(song);
      if (key) {
        const map = _loadSongArtCacheMap();
        if (map[key] && map[key].url) return map[key].url;
      }
      if (typeof _findSongCoverInPlaylist === 'function') {
        const fromPl = _findSongCoverInPlaylist(song, null);
        if (fromPl) return fromPl;
      }
      return '';
    }

    function renderRecentItemArtHtml(item, fallbackIconSvg) {
      const fallbackBox = `
        <div class="hub-pl-art-card recent-art-card is-fallback" aria-hidden="true">
          <span class="hub-pl-art-fallback-ico">${fallbackIconSvg}</span>
        </div>
      `;
      if (!item) return fallbackBox;

      if (item.type === 'playlist' && item.playlist) {
        const rawPlHtml = renderSetlistArtThumbHtml(item.playlist, fallbackBox);
        if (rawPlHtml === fallbackBox) return fallbackBox;
        return rawPlHtml.replace('class="hub-pl-art-card"', 'class="hub-pl-art-card recent-art-card"');
      }

      if (item.type === 'queue' && Array.isArray(item.songs) && item.songs.length) {
        const arts = [];
        const seen = new Set();
        for (const sg of item.songs) {
          const u = _lookupCachedSongCoverUrl(sg);
          if (u && !seen.has(u)) {
            seen.add(u);
            arts.push({ name: sg.title || '', url: u });
          }
          if (arts.length >= 6) break;
        }
        if (!arts.length) return fallbackBox;
        const artKey = `recent-q-${item.id}`;
        const savedIdx = _setlistArtActiveIdx.get(artKey) || 0;
        const activeIdx = savedIdx >= 0 && savedIdx < arts.length ? savedIdx : 0;
        const slidesHtml = arts.map((a, idx) => `
          <span class="hub-pl-art-slide ${idx === activeIdx ? 'is-active' : ''}" data-slide-idx="${idx}">
            <img src="${escapeHtml(a.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__cmOnArtImgError && window.__cmOnArtImgError(this)" />
          </span>
        `).join('');
        return `
          <div class="hub-pl-art-card recent-art-card" data-art-pl="${escapeHtml(artKey)}" aria-hidden="true">
            ${slidesHtml}
            <span class="hub-pl-art-fallback-ico">${fallbackIconSvg}</span>
          </div>
        `;
      }

      if (item.type === 'song' && item.song) {
        const url = _lookupCachedSongCoverUrl(item.song);
        if (!url) return fallbackBox;
        return `
          <div class="hub-pl-art-card recent-art-card" aria-hidden="true">
            <span class="hub-pl-art-slide is-active" data-slide-idx="0">
              <img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="window.__cmOnArtImgError && window.__cmOnArtImgError(this)" />
            </span>
            <span class="hub-pl-art-fallback-ico">${fallbackIconSvg}</span>
          </div>
        `;
      }

      return fallbackBox;
    }

    async function _resolveSingleSongCoverUrl(song) {
      if (!song) return '';
      const cleanT = _cleanSongTitleForArt(song.title);
      const cleanA = String(song.artist || '').trim();
      const genericA = new Set(['', 'artista', 'importado', 'online', 'desconhecido', 'sem artista', 'outros']);
      const safeA = genericA.has(_normArtStr(cleanA)) ? '' : cleanA;
      let foundUrl = '';

      try {
        const qs = new URLSearchParams({
          songs: `${cleanT}::${safeA}`,
          artists: safeA,
          name: cleanT
        });
        const resp = await fetch(`/api/setlist-art?${qs.toString()}`);
        if (resp.ok) {
          const data = await resp.json();
          const first = data && Array.isArray(data.images) ? data.images[0] : null;
          if (first && first.url) foundUrl = first.url;
        }
      } catch (e) {}

      if (!foundUrl) {
        try {
          const term = safeA ? `${safeA} ${cleanT}` : cleanT;
          const resp = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&country=BR&limit=1`);
          if (resp.ok) {
            const data = await resp.json();
            const first = data && Array.isArray(data.results) ? data.results[0] : null;
            const u = first && (first.artworkUrl100 || first.artworkUrl60);
            if (u) foundUrl = u.replace('100x100bb', '250x250bb').replace('60x60bb', '250x250bb');
          }
        } catch (e) {}
      }

      if (!foundUrl && safeA) {
        try {
          const resp = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(safeA)}&entity=album&country=BR&limit=1`);
          if (resp.ok) {
            const data = await resp.json();
            const first = data && Array.isArray(data.results) ? data.results[0] : null;
            const u = first && (first.artworkUrl100 || first.artworkUrl60);
            if (u) foundUrl = u.replace('100x100bb', '250x250bb').replace('60x60bb', '250x250bb');
          }
        } catch (e) {}
      }

      return foundUrl;
    }

    async function fetchSingleSongCoverArt(song) {
      if (!song) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const key = _getSongArtKey(song);
      if (!key || _lookupCachedSongCoverUrl(song)) return;
      _recentSongArtTried.add(key);
      const url = await _resolveSingleSongCoverUrl(song);
      if (!url) return;
      const cacheMap = _loadSongArtCacheMap();
      cacheMap[key] = { url, ts: Date.now() };
      _saveSongArtCacheMap(cacheMap);
      if ($('home-view') && !$('home-view').classList.contains('view-hidden')) {
        renderHome({ skipEntryAnim: true });
      }
    }

    async function hydrateRecentArtInBackground() {
      const hp = state.homePrefs || (typeof loadHomePrefs === 'function' ? loadHomePrefs() : {});
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (_recentSongArtInFlight) {
        _recentSongArtPending = true;
        return;
      }

      const BATCH_MAX = 12;
      const missingSongs = [];
      const seenKeys = new Set();

      const enqueueIfMissing = (song) => {
        if (!song || missingSongs.length >= BATCH_MAX) return;
        const key = _getSongArtKey(song);
        if (!key || seenKeys.has(key) || _recentSongArtTried.has(key)) return;
        if (_lookupCachedSongCoverUrl(song)) return;
        seenKeys.add(key);
        missingSongs.push({ song, key });
      };

      // 1) Prioridade máxima: "No repertório sem setlist" (visíveis no card, em ordem alfabética + mais recentes)
      if (Array.isArray(state.songs)) {
        const assignedIds = new Set();
        (state.playlists || []).forEach(pl => (pl.songIds || []).forEach(id => assignedIds.add(id)));
        const looseList = state.songs
          .filter(s => s && !assignedIds.has(s.id))
          .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
        const looseVisCount = state.looseSongsExpanded
          ? looseList.length
          : Math.max(1, Math.min(20, Math.round(Number(hp.looseSongsLimit) || 3)));
        for (const s of looseList.slice(0, Math.max(looseVisCount, 6))) {
          enqueueIfMissing(s);
          if (missingSongs.length >= BATCH_MAX) break;
        }
      }

      // 2) Capas de Últimas tocadas (quando em Grade ou Lista)
      if (missingSongs.length < BATCH_MAX && (hp.recentLayout === 'grid' || hp.recentLayout === 'list')) {
        const rawList = Array.isArray(state.recentSongIds) ? state.recentSongIds : [];
        const normFn = typeof normalizeRecentEntry === 'function' ? normalizeRecentEntry : (x => typeof x === 'string' ? { type: 'song', id: x } : x);
        for (const raw of rawList.slice(0, 10)) {
          const entry = normFn(raw);
          if (!entry) continue;
          if (entry.type === 'song') {
            const s = state.songs.find(x => x.id === entry.id);
            enqueueIfMissing(s);
          } else if (entry.type === 'queue' && Array.isArray(entry.songIds)) {
            for (const sid of entry.songIds.slice(0, 3)) {
              const s = state.songs.find(x => x.id === sid);
              enqueueIfMissing(s);
            }
          }
          if (missingSongs.length >= BATCH_MAX) break;
        }
      }

      // 3) Restante das músicas sem setlist + Pílula personalizada + Favoritas + Categorias
      if (missingSongs.length < BATCH_MAX && String(state.activeTab || '').startsWith('custom:') && Array.isArray(state.customTabs)) {
        const curC = state.customTabs.find(t => t && ('custom:' + t.id) === state.activeTab);
        if (curC && Array.isArray(curC.songIds)) {
          for (const sid of curC.songIds.slice(0, 12)) {
            const s = state.songs.find(x => x.id === sid);
            enqueueIfMissing(s);
            if (missingSongs.length >= BATCH_MAX) break;
          }
        }
      }
      if (missingSongs.length < BATCH_MAX && state.activeTab === 'Favoritas' && state.favorites && Array.isArray(state.favorites.songIds)) {
        for (const sid of state.favorites.songIds.slice(0, 12)) {
          const s = state.songs.find(x => x.id === sid);
          enqueueIfMissing(s);
          if (missingSongs.length >= BATCH_MAX) break;
        }
      }
      if (missingSongs.length < BATCH_MAX && Array.isArray(state.songs)) {
        const assignedIds = new Set();
        (state.playlists || []).forEach(pl => (pl.songIds || []).forEach(id => assignedIds.add(id)));
        for (const s of state.songs) {
          if (s && !assignedIds.has(s.id)) enqueueIfMissing(s);
          if (missingSongs.length >= BATCH_MAX) break;
        }
      }

      if (!missingSongs.length) return;
      _recentSongArtInFlight = true;
      _recentSongArtPending = false;
      missingSongs.forEach(m => _recentSongArtTried.add(m.key));

      try {
        const cacheMap = _loadSongArtCacheMap();
        let addedAny = false;
        await Promise.all(missingSongs.map(async ({ song, key }) => {
          const foundUrl = await _resolveSingleSongCoverUrl(song);
          if (foundUrl) {
            cacheMap[key] = { url: foundUrl, ts: Date.now() };
            addedAny = true;
          }
        }));

        if (addedAny) {
          _saveSongArtCacheMap(cacheMap);
          if ($('home-view') && !$('home-view').classList.contains('view-hidden')) {
            renderHome({ skipEntryAnim: true });
          }
        }
      } finally {
        _recentSongArtInFlight = false;
        if (_recentSongArtPending) {
          _recentSongArtPending = false;
          setTimeout(() => hydrateRecentArtInBackground(), 120);
        }
      }
    }


    // ROLAGEM INTELIGENTE AO EXPANDIR "VER MAIS" NA TELA INICIAL
    // Sobe o bloco para não ficar atrás da dock, limitando o início um pouco acima do meio da tela.
    let _expandScrollTimer1 = null;
    let _expandScrollTimer2 = null;

    function scrollExpandedSectionIntoView(sectionEl, extraEl) {
      if (!sectionEl || typeof window === 'undefined') return;
      clearTimeout(_expandScrollTimer1);
      clearTimeout(_expandScrollTimer2);

      const getScrollHost = () => {
        const homeMain = $('home-content');
        if (homeMain && homeMain.scrollHeight > homeMain.clientHeight + 8) {
          const ov = window.getComputedStyle(homeMain).overflowY;
          if (ov === 'auto' || ov === 'scroll') return homeMain;
        }
        return window;
      };

      const performAdjust = (useProjectedGrowth) => {
        if (!sectionEl || !document.body.contains(sectionEl)) return;
        const vh = window.innerHeight || document.documentElement.clientHeight || 800;
        const headerEl = document.querySelector('#home-view .home-header');
        const headerBottom = headerEl ? Math.round(headerEl.getBoundingClientRect().bottom) : 0;
        const dockEl = $('home-dock-wrap');
        const dockVisible = !!(dockEl && !dockEl.classList.contains('view-hidden') && dockEl.offsetHeight > 0);
        const dockTop = dockVisible ? Math.round(dockEl.getBoundingClientRect().top) : vh;
        const safeBottom = dockTop - 16;

        // Limite vertical um pouco acima do meio da tela (~36% da altura) para o início do layout
        const upperLimitY = Math.max(headerBottom + 12, Math.round(vh * 0.36));

        const secRect = sectionEl.getBoundingClientRect();
        let extraGrowth = 0;
        if (useProjectedGrowth && extraEl) {
          const curH = extraEl.getBoundingClientRect().height;
          const innerWrap = extraEl.firstElementChild;
          const innerContent = innerWrap && innerWrap.firstElementChild;
          const fullH = innerContent
            ? Math.max(innerContent.getBoundingClientRect().height, innerWrap.scrollHeight)
            : (innerWrap ? innerWrap.scrollHeight : 0);
          extraGrowth = Math.max(0, fullH - curH);
        }

        const projectedBottom = secRect.bottom + extraGrowth;
        if (projectedBottom <= safeBottom) return;

        const neededDelta = projectedBottom - safeBottom;
        let delta = 0;

        if (secRect.top > upperLimitY) {
          // O início da seção está abaixo do limite: sobe no máximo até um pouco acima do meio da tela
          const maxDelta = secRect.top - upperLimitY;
          delta = Math.min(neededDelta, maxDelta);
        } else if (extraEl) {
          // O início já está na metade superior: só sobe se a área expandida começar escondida perto/atrás da dock
          const extraTop = extraEl.getBoundingClientRect().top;
          if (extraTop > safeBottom - 84) {
            const maxToHeader = Math.max(0, secRect.top - (headerBottom + 12));
            delta = Math.min(neededDelta, maxToHeader);
          }
        }

        if (delta < 8) return;
        const host = getScrollHost();
        if (host === window) {
          const targetY = Math.max(0, Math.round((window.scrollY || window.pageYOffset || 0) + delta));
          try { window.scrollTo({ top: targetY, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, targetY); }
        } else {
          const targetY = Math.max(0, Math.round(host.scrollTop + delta));
          try { host.scrollTo({ top: targetY, behavior: 'smooth' }); } catch (e) { host.scrollTop = targetY; }
        }
      };

      _expandScrollTimer1 = setTimeout(() => performAdjust(true), 60);
      _expandScrollTimer2 = setTimeout(() => performAdjust(false), 370);
    }

    // SEGURAR E ARRASTAR PARA REORDENAR PÍLULAS DA TELA INICIAL (#style-tabs)
    // - Ao segurar uma pílula, todas as pílulas movíveis aparecem selecionadas para mover.
    // - "Todas" é fixa no primeiro lugar (nunca pode ser movida nem substituída).
    // - Clone flutuante em document.body (evita bug de position:fixed dentro do header com backdrop-filter).
    let _tabsReorderLastTouchEnd = 0;

    function exitHomeTabsReorderMode() {
      if (!state.tabsReorderMode) return;
      state.tabsReorderMode = false;
      const tabsEl = $('style-tabs');
      if (tabsEl) {
        tabsEl.classList.remove('is-reordering-tabs');
        tabsEl.dataset.lastHtml = '';
      }
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
    }

    function bindHomeTabsDrag(tabsEl) {
      if (!tabsEl) return;
      const HOLD_MS = 280;
      const MOVE_CANCEL_PX = 10;

      if (!window._cmTabsReorderOutsideBound) {
        window._cmTabsReorderOutsideBound = true;
        document.addEventListener('click', (ev) => {
          if (!state.tabsReorderMode) return;
          if ((Date.now() - _tabsReorderLastTouchEnd) < 380) return;
          if (ev.target && ev.target.closest && ev.target.closest('#style-tabs')) return;
          exitHomeTabsReorderMode();
        });
      }

      const syncRowsBalanceLive = () => {
        const primaryRow = tabsEl.querySelector('#home-tabs-primary-row');
        if (!primaryRow) return;
        const todasPill = primaryRow.querySelector('.tab-pill[data-tab="Todas"]');
        if (todasPill && primaryRow.firstElementChild !== todasPill) {
          primaryRow.insertBefore(todasPill, primaryRow.firstElementChild);
        }
      };

      const startDrag = (pill, startX, startY, isTouch) => {
        if (!pill || pill.dataset.tab === 'Todas' || pill.dataset.tabLocked === '1') return;

        // Ativa o modo de reorganização: expande em grade completa para mostrar todas as pílulas
        if (!state.tabsReorderMode) {
          state.tabsReorderMode = true;
          tabsEl.classList.add('is-reordering-tabs');
          const trailing = tabsEl.querySelector('.tabs-rail-trailing');
          if (trailing) {
            trailing.innerHTML = '<span class="tabs-reorder-hint">Arraste para reordenar • "Todas" é fixa</span><button type="button" class="tab-reorder-done-btn" id="btn-home-tabs-done" title="Concluir reorganização"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>Concluir</span></button>';
            const doneBtn = trailing.querySelector('#btn-home-tabs-done');
            if (doneBtn) {
              doneBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                exitHomeTabsReorderMode();
              });
            }
          }
          tabsEl.dataset.lastHtml = '';
        }

        let active = true;
        const rect = pill.getBoundingClientRect();

        // Cria um clone flutuante direto no <body> centralizado no toque para acompanhar suavemente
        const ghost = document.createElement('div');
        ghost.className = 'tab-pill-drag-ghost';
        ghost.textContent = pill.textContent || '';
        ghost.style.left = Math.round(startX - rect.width / 2) + 'px';
        ghost.style.top = Math.round(startY - rect.height / 2) + 'px';
        ghost.style.width = Math.ceil(rect.width) + 'px';
        ghost.style.height = Math.ceil(rect.height) + 'px';
        document.body.appendChild(ghost);

        pill.classList.remove('is-holding');
        pill.classList.add('is-drag-source');
        document.body.classList.add('is-dragging-home-tab');

        if (typeof cmHaptic === 'function') cmHaptic(16);
        else if (navigator.vibrate) { try { navigator.vibrate(16); } catch (e) {} }

        const primaryRow = tabsEl.querySelector('#home-tabs-primary-row');
        let lastSwapEl = null;
        let lastSwapX = 0;
        let lastSwapY = 0;
        let dragRafId = null;
        let pendingPtX = startX;
        let pendingPtY = startY;

        // Posição de layout pura (imune a transform/FLIP em andamento)
        const getLayoutRect = (el, rowRect) => {
          const left = rowRect.left + el.offsetLeft;
          const top = rowRect.top + el.offsetTop;
          return {
            left,
            top,
            right: left + el.offsetWidth,
            bottom: top + el.offsetHeight,
            width: el.offsetWidth,
            height: el.offsetHeight
          };
        };

        const animateFlipMove = (doMove) => {
          if (!primaryRow) return;
          const siblings = Array.from(primaryRow.querySelectorAll('.tab-pill[data-tab]')).filter(el => el !== pill);
          const firstVisual = new Map();
          siblings.forEach(el => firstVisual.set(el, el.getBoundingClientRect()));

          doMove();
          syncRowsBalanceLive();

          const rowRectAfter = primaryRow.getBoundingClientRect();
          siblings.forEach(el => {
            const first = firstVisual.get(el);
            if (!first) return;
            const targetLayout = getLayoutRect(el, rowRectAfter);
            const dx = first.left - targetLayout.left;
            const dy = first.top - targetLayout.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            clearTimeout(el._flipTimer);
            el.style.transition = 'none';
            el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
            void el.offsetWidth;
            el.style.transition = 'transform 180ms cubic-bezier(0.2, 0.9, 0.2, 1)';
            el.style.transform = 'translate3d(0, 0, 0)';
            el._flipTimer = setTimeout(() => {
              el.style.transition = '';
              el.style.transform = '';
            }, 190);
          });
        };

        const moveSlotToPointer = (clientX, clientY) => {
          if (!primaryRow) return;
          const allPills = Array.from(primaryRow.querySelectorAll('.tab-pill[data-tab]'));
          const pillIdx = allPills.indexOf(pill);
          if (pillIdx < 0) return;

          const rowRect = primaryRow.getBoundingClientRect();

          // Libera trava do último alvo assim que o dedo sair da área dele ou deslocar >= 20px
          if (lastSwapEl) {
            const lr = getLayoutRect(lastSwapEl, rowRect);
            const outsideLast = clientX < lr.left || clientX > lr.right || clientY < lr.top || clientY > lr.bottom;
            const movedFar = Math.hypot(clientX - lastSwapX, clientY - lastSwapY) >= 20;
            if (outsideLast || movedFar) {
              lastSwapEl = null;
            }
          }

          // Hit-test preciso usando apenas layout estático (zero leitura de transform animado)
          let hit = null;
          for (let i = 0; i < allPills.length; i++) {
            const el = allPills[i];
            if (el === pill) continue;
            const r = getLayoutRect(el, rowRect);
            const padX = Math.min(5, r.width * 0.15);
            if (clientX >= r.left + padX && clientX <= r.right - padX && clientY >= r.top && clientY <= r.bottom) {
              hit = { el, idx: i, rect: r, locked: el.dataset.tab === 'Todas' };
              break;
            }
          }

          // Se o dedo passou do final da última linha, move para a última posição
          if (!hit && allPills.length > 1) {
            const lastEl = allPills[allPills.length - 1];
            if (lastEl !== pill) {
              const lastR = getLayoutRect(lastEl, rowRect);
              if (clientY >= lastR.top - 6 && clientY <= lastR.bottom + 24 && clientX > lastR.right + 4) {
                animateFlipMove(() => primaryRow.appendChild(pill));
                lastSwapEl = lastEl;
                lastSwapX = clientX;
                lastSwapY = clientY;
                if (typeof cmHaptic === 'function') cmHaptic(5);
              }
            }
            return;
          }

          if (!hit || hit.el === lastSwapEl) return;

          if (hit.locked) {
            if (pillIdx !== 1) {
              const afterTodas = hit.el.nextSibling;
              if (afterTodas !== pill) {
                animateFlipMove(() => {
                  if (afterTodas) primaryRow.insertBefore(pill, afterTodas);
                  else primaryRow.appendChild(pill);
                });
                lastSwapEl = hit.el;
                lastSwapX = clientX;
                lastSwapY = clientY;
                if (typeof cmHaptic === 'function') cmHaptic(5);
              }
            }
            return;
          }

          // Troca por índice: move pílulas grandes para o lugar de pequenas sem oscilar
          if (pillIdx < hit.idx) {
            const nextSib = hit.el.nextSibling;
            if (nextSib !== pill) {
              animateFlipMove(() => {
                if (nextSib) primaryRow.insertBefore(pill, nextSib);
                else primaryRow.appendChild(pill);
              });
              lastSwapEl = hit.el;
              lastSwapX = clientX;
              lastSwapY = clientY;
              if (typeof cmHaptic === 'function') cmHaptic(5);
            }
          } else if (pillIdx > hit.idx) {
            if (hit.el.previousSibling !== pill) {
              animateFlipMove(() => {
                primaryRow.insertBefore(pill, hit.el);
              });
              lastSwapEl = hit.el;
              lastSwapX = clientX;
              lastSwapY = clientY;
              if (typeof cmHaptic === 'function') cmHaptic(5);
            }
          }
        };

        const flushDragFrame = () => {
          dragRafId = null;
          if (!active) return;
          ghost.style.transform = `translate3d(${(pendingPtX - startX).toFixed(1)}px, ${(pendingPtY - startY).toFixed(1)}px, 0) scale(1.04)`;
          moveSlotToPointer(pendingPtX, pendingPtY);
        };

        const onMove = (ev) => {
          if (!active) return;
          if (ev.cancelable) ev.preventDefault();
          const pt = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
          if (typeof pt.clientX !== 'number' || typeof pt.clientY !== 'number') return;
          pendingPtX = pt.clientX;
          pendingPtY = pt.clientY;
          if (!dragRafId) {
            dragRafId = requestAnimationFrame(flushDragFrame);
          }
        };

        const finish = () => {
          if (!active) return;
          active = false;
          if (dragRafId) {
            cancelAnimationFrame(dragRafId);
            dragRafId = null;
          }
          _tabsReorderLastTouchEnd = Date.now();
          if (isTouch) {
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', finish);
            window.removeEventListener('touchcancel', finish);
          } else {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', finish);
          }

          if (ghost.parentNode) ghost.remove();
          pill.classList.remove('is-drag-source');
          document.body.classList.remove('is-dragging-home-tab');
          syncRowsBalanceLive();

          const domOrder = Array.from(tabsEl.querySelectorAll('.tab-pill[data-tab]'))
            .map(el => el.dataset.tab)
            .filter(Boolean);
          if (domOrder.length) {
            const hpCur = state.homePrefs || (typeof loadHomePrefs === 'function' ? loadHomePrefs() : {});
            state.homePrefs = Object.assign({}, hpCur, {
              tabsOrder: typeof sanitizeHomeTabsOrder === 'function'
                ? sanitizeHomeTabsOrder(domOrder, state.customTabs)
                : domOrder
            });
            if (typeof saveHomePrefs === 'function') saveHomePrefs();
            tabsEl.dataset.lastHtml = '';
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          }
        };

        if (isTouch) {
          window.addEventListener('touchmove', onMove, { passive: false });
          window.addEventListener('touchend', finish);
          window.addEventListener('touchcancel', finish);
        } else {
          window.addEventListener('mousemove', onMove, { passive: false });
          window.addEventListener('mouseup', finish);
        }
      };

      tabsEl.querySelectorAll('.tab-pill[data-tab]').forEach(pill => {
        const isLocked = pill.dataset.tab === 'Todas' || pill.dataset.tabLocked === '1';
        let holdTimer = null;
        let sx = 0, sy = 0;

        pill.addEventListener('contextmenu', (e) => {
          e.preventDefault();
        });

        const attachPress = (startX, startY, isTouch) => {
          if (isLocked) {
            // Limite: "Todas" não pode ser movida nem substituída
            const lockTimer = setTimeout(() => {
              if (typeof cmHaptic === 'function') cmHaptic(10);
              showToast('A pílula "Todas" é fixa na primeira posição.', 'info');
            }, HOLD_MS + 60);
            const clearLock = () => {
              clearTimeout(lockTimer);
              if (isTouch) {
                window.removeEventListener('touchmove', checkLockMove);
                window.removeEventListener('touchend', clearLock);
                window.removeEventListener('touchcancel', clearLock);
              } else {
                window.removeEventListener('mousemove', checkLockMove);
                window.removeEventListener('mouseup', clearLock);
              }
            };
            const checkLockMove = (ev) => {
              const pt = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
              if (Math.hypot(pt.clientX - startX, pt.clientY - startY) > MOVE_CANCEL_PX) clearLock();
            };
            if (isTouch) {
              window.addEventListener('touchmove', checkLockMove, { passive: true });
              window.addEventListener('touchend', clearLock);
              window.addEventListener('touchcancel', clearLock);
            } else {
              window.addEventListener('mousemove', checkLockMove, { passive: true });
              window.addEventListener('mouseup', clearLock);
            }
            return;
          }

          // Se já está no modo de reordenação, arrasta imediatamente ao mover o dedo/mouse!
          if (state.tabsReorderMode) {
            let started = false;
            const onPreMove = (ev) => {
              const pt = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
              if (!started && Math.hypot(pt.clientX - startX, pt.clientY - startY) >= 4) {
                started = true;
                cleanupPre();
                pill.dataset.justDragged = String(Date.now());
                startDrag(pill, startX, startY, isTouch);
              }
            };
            const cleanupPre = () => {
              if (isTouch) {
                window.removeEventListener('touchmove', onPreMove);
                window.removeEventListener('touchend', cleanupPre);
                window.removeEventListener('touchcancel', cleanupPre);
              } else {
                window.removeEventListener('mousemove', onPreMove);
                window.removeEventListener('mouseup', cleanupPre);
              }
            };
            if (isTouch) {
              window.addEventListener('touchmove', onPreMove, { passive: false });
              window.addEventListener('touchend', cleanupPre);
              window.addEventListener('touchcancel', cleanupPre);
            } else {
              window.addEventListener('mousemove', onPreMove);
              window.addEventListener('mouseup', cleanupPre);
            }
            return;
          }

          // Modo normal: segurar por 280ms ativa a seleção de todas as pílulas e inicia o arraste
          const clearHold = () => {
            if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
            pill.classList.remove('is-holding');
            if (isTouch) {
              window.removeEventListener('touchmove', checkCancel);
              window.removeEventListener('touchend', clearHold);
              window.removeEventListener('touchcancel', clearHold);
            } else {
              window.removeEventListener('mousemove', checkCancel);
              window.removeEventListener('mouseup', clearHold);
            }
            window.removeEventListener('scroll', clearHold, true);
          };

          const checkCancel = (ev) => {
            const pt = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
            if (Math.hypot(pt.clientX - sx, pt.clientY - sy) > MOVE_CANCEL_PX) {
              clearHold();
            }
          };

          clearHold();
          sx = startX;
          sy = startY;
          pill.classList.add('is-holding');

          if (isTouch) {
            window.addEventListener('touchmove', checkCancel, { passive: true });
            window.addEventListener('touchend', clearHold);
            window.addEventListener('touchcancel', clearHold);
          } else {
            window.addEventListener('mousemove', checkCancel, { passive: true });
            window.addEventListener('mouseup', clearHold);
          }
          window.addEventListener('scroll', clearHold, true);

          holdTimer = setTimeout(() => {
            pill.dataset.justDragged = String(Date.now());
            clearHold();
            startDrag(pill, sx, sy, isTouch);
          }, HOLD_MS);
        };

        let lastTouchTs = 0;
        pill.addEventListener('touchstart', (e) => {
          if (!e.touches || e.touches.length !== 1) return;
          lastTouchTs = Date.now();
          const t = e.touches[0];
          attachPress(t.clientX, t.clientY, true);
        }, { passive: true });

        pill.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          if ((Date.now() - lastTouchTs) < 500) return;
          attachPress(e.clientX, e.clientY, false);
        });
      });
    }

    // MODAL DE PÍLULA PERSONALIZADA (#custom-tab-modal)
    let _customTabDraft = null;

    function _renderCustomTabPickList() {
      if (!_customTabDraft) return;
      const listEl = $('custom-tab-pick-list');
      const sCountEl = $('ctab-songs-count');
      const pCountEl = $('ctab-pls-count');
      if (sCountEl) sCountEl.textContent = String(_customTabDraft.songIds.size);
      if (pCountEl) pCountEl.textContent = String(_customTabDraft.playlistIds.size);

      document.querySelectorAll('#custom-tab-pick-tabs [data-ctab-src]').forEach(btn => {
        const isAct = btn.dataset.ctabSrc === _customTabDraft.src;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });

      if (!listEl) return;
      const q = (_customTabDraft.query || '').toLowerCase().trim();
      const checkSvg = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

      if (_customTabDraft.src === 'playlists') {
        const pls = (state.playlists || []).filter(pl => !q || (pl.name || '').toLowerCase().includes(q));
        if (!pls.length) {
          listEl.innerHTML = `<div class="ctab-empty-pick">${q ? 'Nenhum setlist encontrado.' : 'Nenhum setlist criado ainda.'}</div>`;
          return;
        }
        listEl.innerHTML = pls.map(pl => {
          const sel = _customTabDraft.playlistIds.has(pl.id);
          const cnt = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
          return `
            <button type="button" class="ctab-pick-row ${sel ? 'is-selected' : ''}" data-ctab-toggle-pl="${escapeHtml(pl.id)}">
              <div class="ctab-pick-info">
                <div class="ctab-pick-title">${escapeHtml(pl.name)}</div>
                <div class="ctab-pick-sub">${cnt} ${cnt === 1 ? 'música' : 'músicas'}</div>
              </div>
              <span class="ctab-pick-check" aria-hidden="true">${checkSvg}</span>
            </button>`;
        }).join('');
        listEl.querySelectorAll('[data-ctab-toggle-pl]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.ctabTogglePl;
            if (!id) return;
            if (_customTabDraft.playlistIds.has(id)) _customTabDraft.playlistIds.delete(id);
            else _customTabDraft.playlistIds.add(id);
            _renderCustomTabPickList();
          });
        });
      } else {
        const songs = (state.songs || [])
          .filter(s => !q || (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q))
          .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
        if (!songs.length) {
          listEl.innerHTML = `<div class="ctab-empty-pick">${q ? 'Nenhuma música encontrada.' : 'Nenhuma música no repertório.'}</div>`;
          return;
        }
        listEl.innerHTML = songs.map(s => {
          const sel = _customTabDraft.songIds.has(s.id);
          return `
            <button type="button" class="ctab-pick-row ${sel ? 'is-selected' : ''}" data-ctab-toggle-song="${escapeHtml(s.id)}">
              <div class="ctab-pick-info">
                <div class="ctab-pick-title">${escapeHtml(s.title)}</div>
                <div class="ctab-pick-sub">${escapeHtml(s.artist || 'Artista')}${s.key ? ` · ${escapeHtml(s.key)}` : ''}</div>
              </div>
              <span class="ctab-pick-check" aria-hidden="true">${checkSvg}</span>
            </button>`;
        }).join('');
        listEl.querySelectorAll('[data-ctab-toggle-song]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.ctabToggleSong;
            if (!id) return;
            if (_customTabDraft.songIds.has(id)) _customTabDraft.songIds.delete(id);
            else _customTabDraft.songIds.add(id);
            _renderCustomTabPickList();
          });
        });
      }
    }

    async function deleteCustomTabById(tabId) {
      const list = Array.isArray(state.customTabs) ? state.customTabs : [];
      const target = list.find(t => t && t.id === tabId);
      if (!target) return false;
      const ok = await cmConfirm(`Deseja excluir a pílula "${target.name}"?`, {
        title: 'Excluir pílula',
        confirmLabel: 'Excluir',
        danger: true
      });
      if (!ok) return false;
      state.customTabs = list.filter(t => t && t.id !== tabId);
      if (typeof saveCustomTabs === 'function') saveCustomTabs(false);
      const tabKey = 'custom:' + tabId;
      if (state.homePrefs && Array.isArray(state.homePrefs.tabsOrder)) {
        state.homePrefs.tabsOrder = state.homePrefs.tabsOrder.filter(k => k !== tabKey);
        if (typeof saveHomePrefs === 'function') saveHomePrefs();
      }
      if (state.activeTab === tabKey) {
        state.activeTab = 'Todas';
      }
      if ($('style-tabs')) $('style-tabs').dataset.lastHtml = '';
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
      showToast(`Pílula "${target.name}" excluída.`, 'success');
      return true;
    }

    function closeCustomTabModal(skipHistory) {
      const modal = $('custom-tab-modal');
      _customTabDraft = null;
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 160);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('custom-tab-modal');
    }

    function openCustomTabModal(editTabId) {
      const modal = $('custom-tab-modal');
      if (!modal) return;
      const list = Array.isArray(state.customTabs) ? state.customTabs : [];
      const existing = editTabId ? list.find(t => t && t.id === editTabId) : null;

      _customTabDraft = {
        editId: existing ? existing.id : null,
        src: 'songs',
        query: '',
        songIds: new Set(existing && Array.isArray(existing.songIds) ? existing.songIds.filter(id => state.songs.some(s => s.id === id)) : []),
        playlistIds: new Set(existing && Array.isArray(existing.playlistIds) ? existing.playlistIds.filter(id => state.playlists.some(p => p.id === id)) : [])
      };

      if ($('custom-tab-modal-title')) $('custom-tab-modal-title').textContent = existing ? 'Editar pílula' : 'Nova pílula';
      if ($('custom-tab-name-input')) $('custom-tab-name-input').value = existing ? existing.name : '';
      if ($('custom-tab-filter-input')) $('custom-tab-filter-input').value = '';
      if ($('btn-custom-tab-delete')) $('btn-custom-tab-delete').classList.toggle('view-hidden', !existing);

      if (!window._cmCustomTabModalBound) {
        window._cmCustomTabModalBound = true;
        if ($('btn-close-custom-tab-modal')) {
          $('btn-close-custom-tab-modal').addEventListener('click', () => closeCustomTabModal());
        }
        if ($('btn-custom-tab-cancel')) {
          $('btn-custom-tab-cancel').addEventListener('click', () => closeCustomTabModal());
        }
        modal.addEventListener('click', (e) => {
          if (e.target === modal) closeCustomTabModal();
        });
        document.querySelectorAll('#custom-tab-pick-tabs [data-ctab-src]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (!_customTabDraft) return;
            _customTabDraft.src = btn.dataset.ctabSrc === 'playlists' ? 'playlists' : 'songs';
            _renderCustomTabPickList();
          });
        });
        if ($('custom-tab-filter-input')) {
          $('custom-tab-filter-input').addEventListener('input', (e) => {
            if (!_customTabDraft) return;
            _customTabDraft.query = e.target.value || '';
            _renderCustomTabPickList();
          });
        }
        if ($('btn-custom-tab-delete')) {
          $('btn-custom-tab-delete').addEventListener('click', async () => {
            if (!_customTabDraft || !_customTabDraft.editId) return;
            const idToDel = _customTabDraft.editId;
            const deleted = await deleteCustomTabById(idToDel);
            if (deleted) closeCustomTabModal();
          });
        }
        if ($('btn-custom-tab-save')) {
          $('btn-custom-tab-save').addEventListener('click', () => {
            if (!_customTabDraft) return;
            const inp = $('custom-tab-name-input');
            const name = String((inp && inp.value) || '').trim().slice(0, 32);
            if (!name) {
              showToast('Digite um nome para a pílula.');
              if (inp) inp.focus();
              return;
            }
            if (!Array.isArray(state.customTabs)) state.customTabs = [];
            const songIds = Array.from(_customTabDraft.songIds);
            const playlistIds = Array.from(_customTabDraft.playlistIds);
            let targetKey = '';
            if (_customTabDraft.editId) {
              const cur = state.customTabs.find(t => t && t.id === _customTabDraft.editId);
              if (cur) {
                cur.name = name;
                cur.songIds = songIds;
                cur.playlistIds = playlistIds;
                targetKey = 'custom:' + cur.id;
              }
            } else {
              const newId = uid('ctab');
              state.customTabs.push({
                id: newId,
                name,
                songIds,
                playlistIds,
                createdAt: Date.now()
              });
              targetKey = 'custom:' + newId;
              const hpCur = state.homePrefs || (typeof loadHomePrefs === 'function' ? loadHomePrefs() : {});
              const curOrder = Array.isArray(hpCur.tabsOrder) ? [...hpCur.tabsOrder] : [];
              if (!curOrder.includes(targetKey)) curOrder.push(targetKey);
              state.homePrefs = Object.assign({}, hpCur, {
                tabsOrder: typeof sanitizeHomeTabsOrder === 'function' ? sanitizeHomeTabsOrder(curOrder, state.customTabs) : curOrder
              });
              if (typeof saveHomePrefs === 'function') saveHomePrefs();
            }
            if (typeof saveCustomTabs === 'function') saveCustomTabs(false);
            closeCustomTabModal();
            if (targetKey) {
              state.activeTab = targetKey;
            }
            if ($('style-tabs')) $('style-tabs').dataset.lastHtml = '';
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
            showToast(`Pílula "${name}" salva!`, 'success');
          });
        }
      }

      _renderCustomTabPickList();
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('custom-tab-modal');
      if (!existing && $('custom-tab-name-input')) {
        setTimeout(() => {
          const inp = $('custom-tab-name-input');
          if (inp) inp.focus();
        }, 60);
      }
    }

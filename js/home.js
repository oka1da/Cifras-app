    // DRAWER
    function openSideDrawer() {
      const dr = $('side-drawer');
      if (dr && dr.classList.contains('open')) return;
      dr.classList.add('open');
      $('drawer-backdrop').classList.add('open');
      pushNav('drawer');
    }
    function closeSideDrawer(skipHistory) {
      const dr = $('side-drawer');
      const wasOpen = !!(dr && dr.classList.contains('open'));
      if (dr) dr.classList.remove('open');
      if ($('drawer-backdrop')) $('drawer-backdrop').classList.remove('open');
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

    function renderHome() {
      updateStyleDatalist();
      const songPlaylistMap = new Map();
      state.playlists.forEach(pl => {
        (pl.songIds || []).forEach(id => {
          if (!songPlaylistMap.has(id)) songPlaylistMap.set(id, pl.name);
        });
      });
      const homeSongs = state.songs.filter(s => !songPlaylistMap.has(s.id));
      const hp = state.homePrefs || { showRecent: true, recentExpandedLimit: 10, showStyleTabs: true, showStageBtn: true, playlistsLimit: 3, sortMode: 'freq' };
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
      if (tabsEl) tabsEl.classList.toggle('view-hidden', !hp.showStyleTabs);
      const extraStyles = allStyles.filter(st => st !== 'Todas' && st !== 'Playlists' && st.toLowerCase() !== 'online');
      const allTabs = ['Todas', 'Playlists', ...extraStyles];
      if (!hp.showStyleTabs || !allTabs.includes(state.activeTab)) state.activeTab = 'Todas';
      tabsEl.innerHTML = allTabs.map(tab => `
        <button class="tab-pill ${state.activeTab === tab ? 'active' : ''}" data-tab="${escapeHtml(tab)}">${escapeHtml(tab)}</button>
      `).join('');

      tabsEl.querySelectorAll('.tab-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          const nextTab = btn.dataset.tab;
          state.activeTab = nextTab;
          state.selectedHomeStyle = null;
          if (nextTab && nextTab !== 'Todas' && nextTab !== 'Playlists') {
            recordStyleUsage(nextTab);
          }
          renderHome();
        });
      });

      const q = state.searchQuery.trim().toLowerCase();
      const filteredSongs = homeSongs.filter(s => {
        if (!q) return true;
        return (s.title || '').toLowerCase().includes(q) ||
               (s.artist || '').toLowerCase().includes(q) ||
               (s.style || '').toLowerCase().includes(q);
      });

      const contentEl = $('home-content');
      const blocks = { recent: '', resume: '', playlists: '', styles: '' };
      let html = '';
      const reorderMode = !!state.homeReorderMode;
      if (reorderMode) {
        state.activeTab = 'Todas';
        state.searchQuery = '';
      }

      // 1. ÚLTIMAS TOCADAS — Cards limpos lado a lado (até 10 músicas)
      const pp = state.playerPrefs || loadPlayerPrefs();
      const activeResume = (pp.showResumeCard !== false && state.activeTab === 'Todas' && !q)
        ? getActiveResumeSession()
        : null;
      if (activeResume) scheduleResumeExpiryTimer();

      if (hp.showRecent && state.activeTab === 'Todas' && !q) {
        const recentDefaultCount = 4;
        const recentExpandedLimit = Math.max(recentDefaultCount, Math.min(20, Math.round(Number(hp.recentExpandedLimit) || 10)));
        let recentSongs = state.recentSongIds
          .filter(id => !activeResume || id !== activeResume.songId)
          .map(id => state.songs.find(s => s.id === id))
          .filter(Boolean)
          .slice(0, recentExpandedLimit);
        if (recentSongs.length === 0 && state.songs.length > 0) {
          recentSongs = state.songs
            .filter(s => !activeResume || s.id !== activeResume.songId)
            .slice(0, recentExpandedLimit);
        }
        if (recentSongs.length > 0) {
          const hasMoreRecent = recentSongs.length > recentDefaultCount;
          if (!hasMoreRecent && state.recentSongsExpanded) state.recentSongsExpanded = false;
          const isRecentExpanded = hasMoreRecent && !!state.recentSongsExpanded;
          html += `
            <section class="recent-section" aria-label="Últimas tocadas">
              <div class="recent-header">
                <h2>Últimas tocadas</h2>
                ${hasMoreRecent ? `
                  <button type="button" class="recent-toggle-btn ${isRecentExpanded ? 'is-expanded' : ''}" id="btn-toggle-recent-all" aria-expanded="${isRecentExpanded ? 'true' : 'false'}">
                    ${isRecentExpanded ? 'Ver menos' : 'Ver mais'}
                  </button>
                ` : ''}
              </div>
              <div class="recent-strip ${isRecentExpanded ? 'is-expanded' : ''}" id="recent-songs-strip">
                ${recentSongs.map((s, idx) => `
                  <article class="recent-card ${idx >= recentDefaultCount ? 'recent-card-extra' : ''} ${idx >= recentDefaultCount && !isRecentExpanded ? 'view-hidden' : ''}" data-open-recent="${escapeHtml(s.id)}">
                    <div class="recent-card-title-wrap"><span class="recent-card-title">${escapeHtml(s.title)}</span></div>
                    <div class="recent-card-bottom">
                      <div class="recent-card-artist-wrap"><span class="recent-card-artist">${escapeHtml(s.artist)}${s.capo ? ` · <span class="recent-card-capo">Capo ${s.capo}ª</span>` : ''}</span></div>
                      <span class="recent-card-key">${escapeHtml(s.key || 'C')}</span>
                    </div>
                  </article>
                `).join('')}
              </div>
            </section>
          `;
        }
      }

      // 1.5. CONTINUAR TOCANDO — Card abaixo de Últimas tocadas
      blocks.recent = html;
      html = '';
      if (activeResume) {
        const sizeCls = `resume-size-${pp.resumeCardSize || 'normal'}`;
        const resumeSong = state.songs.find(x => x.id === activeResume.songId) || null;
        const resolvedStyle = (typeof resolveSongStyle === 'function')
          ? resolveSongStyle(activeResume.style || (resumeSong && resumeSong.style) || '', activeResume.artist || (resumeSong && resumeSong.artist) || '', activeResume.title || '')
          : (activeResume.style || '');
        const resumePl = (activeResume.playlistId && state.playlists.find(p => p.id === activeResume.playlistId))
          || state.playlists.find(p => (p.songIds || []).includes(activeResume.songId))
          || null;
        const pills = [];
        if (activeResume.liveKey) pills.push(`<span class="resume-pill resume-pill-key">${escapeHtml(activeResume.liveKey)}</span>`);
        if (Number(activeResume.liveCapo) > 0) pills.push(`<span class="resume-pill">Capo ${Number(activeResume.liveCapo)}ª</span>`);
        if (resolvedStyle && resolvedStyle.toLowerCase() !== 'online') pills.push(`<span class="resume-pill">${escapeHtml(resolvedStyle)}</span>`);
        if (resumePl) pills.push(`<span class="resume-pill resume-pill-playlist" title="Playlist"><svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>${escapeHtml(resumePl.name)}</span>`);
        html += `
          <section class="resume-section ${sizeCls}" id="resume-playing-section" aria-label="Continuar tocando">
            <div class="resume-header">
              <h2>Continuar tocando</h2>
              <div class="resume-card-head-btns">
                <button type="button" class="resume-head-btn" id="btn-resume-settings" title="Configurar Continuar tocando" aria-label="Configurar Continuar tocando">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </button>
                <button type="button" class="resume-head-btn" id="btn-resume-dismiss" title="Dispensar" aria-label="Dispensar Continuar tocando">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            </div>
            <div class="resume-card" id="resume-playing-card">
              <button type="button" class="resume-card-body" id="btn-resume-play" aria-label="Continuar tocando ${escapeHtml(activeResume.title)}">
                <div class="resume-card-info">
                  <div class="resume-card-title">${escapeHtml(activeResume.title)}</div>
                  ${activeResume.artist ? `<div class="resume-card-artist">${escapeHtml(activeResume.artist)}</div>` : ''}
                  <div class="resume-card-pills">${pills.join('')}</div>
                </div>
                <span class="resume-arrow-cue" aria-hidden="true">
                  <svg class="ico-svg" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
              </button>
            </div>
          </section>
        `;
      } else if (reorderMode) {
        html += `
          <section class="resume-section resume-placeholder" aria-label="Continuar tocando (exemplo)">
            <div class="resume-header">
              <h2>Continuar tocando</h2>
            </div>
            <div class="resume-card resume-card-placeholder">
              <div class="resume-placeholder-body">Aparece aqui quando houver uma música em andamento</div>
            </div>
          </section>
        `;
      }
      blocks.resume = html;
      html = '';

      // 2. SEÇÃO E CARD DE PLAYLISTS
      if (state.activeTab === 'Todas' || state.activeTab === 'Playlists') {
        const filteredPls = state.playlists.filter(pl => {
          if (!q) return true;
          if ((pl.name || '').toLowerCase().includes(q)) return true;
          return pl.songIds.some(id => {
            const s = state.songs.find(x => x.id === id);
            return s && ((s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q));
          });
        });

        const recentOrderMap = new Map(state.recentPlaylistIds.map((id, i) => [id, i]));
        const sortedRecentPls = [...filteredPls].sort((a, b) => {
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

        const showAllPlaylistsTab = state.activeTab === 'Playlists';
        const plLimit = Math.max(1, Math.min(10, Number(hp.playlistsLimit) || 3));
        const topThreePls = showAllPlaylistsTab ? sortedRecentPls : sortedRecentPls.slice(0, plLimit);
        const remainingPls = showAllPlaylistsTab ? [] : sortedRecentPls.slice(plLimit);
        if (remainingPls.length === 0 && state.playlistsPanelOpen) {
          state.playlistsPanelOpen = false;
        }
        const isPanelOpen = remainingPls.length > 0 && !!state.playlistsPanelOpen;
        const visiblePls = isPanelOpen ? sortedRecentPls : topThreePls;

        const renderHubMiniCard = (pl) => {
          const cnt = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
          return `
            <div class="hub-pl-mini-card" data-mini-pl-card="${escapeHtml(pl.id)}">
              <button type="button" class="hub-pl-mini-open" data-open-hub-pl="${escapeHtml(pl.id)}">
                <span class="hub-pl-mini-name" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
              </button>
              <div class="hub-pl-mini-actions">
                <span class="hub-pl-mini-meta" title="${cnt} ${cnt === 1 ? 'música' : 'músicas'}">${cnt}</span>
                <button type="button" class="hub-pl-pill-icon" data-mini-play-toggle="${escapeHtml(pl.id)}" title="Opções de reprodução" aria-label="Opções de reprodução">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                </button>
                <button type="button" class="hub-pl-pill-icon" data-mini-cfg-toggle="${escapeHtml(pl.id)}" title="Configurações da playlist" aria-label="Configurações da playlist">
                  <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              </div>
              <div class="hub-pl-play-popover view-hidden" data-mini-play-pop="${escapeHtml(pl.id)}" data-mini-pop="play" role="group" aria-label="Modo de reprodução">
                <button type="button" class="hub-pl-pill-icon" data-mini-seq-pl="${escapeHtml(pl.id)}" title="Tocar em sequência com rolagem" aria-label="Tocar em sequência">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h11"/><path d="m18 15 3 3-3 3"/></svg>
                </button>
                <button type="button" class="hub-pl-pill-icon" data-mini-shuf-pl="${escapeHtml(pl.id)}" title="Tocar aleatório com rolagem" aria-label="Tocar aleatório">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>
                </button>
                <button type="button" class="hub-pl-pill-icon danger" data-mini-cancel-pl="${escapeHtml(pl.id)}" title="Cancelar" aria-label="Cancelar">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
              <div class="hub-pl-play-popover view-hidden" data-mini-play-pop="${escapeHtml(pl.id)}" data-mini-pop="cfg" role="group" aria-label="Configurações da playlist">
                <button type="button" class="hub-pl-pill-icon" data-mini-edit-pl="${escapeHtml(pl.id)}" title="Editar playlist" aria-label="Editar playlist">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
                <button type="button" class="hub-pl-pill-icon danger" data-mini-del-pl="${escapeHtml(pl.id)}" title="Excluir playlist" aria-label="Excluir playlist">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
                </button>
                <button type="button" class="hub-pl-pill-icon danger" data-mini-cancel-pl="${escapeHtml(pl.id)}" title="Cancelar" aria-label="Cancelar">
                  <svg viewBox="0 0 24 24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            </div>
          `;
        };

        html += `
          <section class="home-hub-section" aria-label="Playlists">
            <div class="hub-section-header">
              <h2>Playlists <span class="count-badge">${filteredPls.length}</span></h2>
              <div class="hub-header-actions">
                ${hp.showStageBtn ? `
                  <button type="button" class="hub-new-btn hub-stage-btn ${state.stageMode ? 'is-on' : ''}" id="btn-hub-stage-mode" aria-pressed="${state.stageMode ? 'true' : 'false'}" title="Configurar Modo Palco">
                    <span class="stage-status-dot" aria-hidden="true"></span>
                    <span>Modo Palco</span>
                  </button>
                ` : ''}
                <button type="button" class="hub-new-btn hub-icon-btn" id="btn-hub-playlist-settings" title="Configurações das playlists" aria-label="Configurações das playlists"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
                <button type="button" class="hub-new-btn hub-icon-btn" id="btn-hub-new-playlist" title="Nova playlist" aria-label="Nova playlist"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg></button>
              </div>
            </div>
            <div class="playlists-hub-card ${isPanelOpen ? 'open' : ''}" id="playlists-hub-card">
              <div class="playlists-hub-main">
                <div class="playlists-hub-right">
                  ${topThreePls.length === 0
                    ? `<div class="hub-pl-empty">Nenhuma playlist ainda</div>`
                    : `<div class="hub-pl-cards">${topThreePls.map(renderHubMiniCard).join('')}</div>${remainingPls.length > 0 ? `<div class="hub-pl-cards hub-pl-extra-cards ${isPanelOpen ? '' : 'view-hidden'}" id="hub-pl-extra-cards">${remainingPls.map(renderHubMiniCard).join('')}</div>` : ''}`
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

      // 3. CIFRAS AGRUPADAS POR ESTILO
      blocks.playlists = html;
      html = '';
      if (state.activeTab !== 'Playlists') {
        const styleSourceSongs = state.activeTab === 'Todas'
          ? filteredSongs
          : state.songs.filter(s => {
              if (!q) return true;
              return (s.title || '').toLowerCase().includes(q) ||
                     (s.artist || '').toLowerCase().includes(q) ||
                     (s.style || '').toLowerCase().includes(q);
            });
        const grouped = {};
        for (const s of styleSourceSongs) {
          const st = (s.style || 'Outros').trim();
          if (state.activeTab !== 'Todas' && st !== state.activeTab) continue;
          if (!grouped[st]) grouped[st] = [];
          grouped[st].push(s);
        }
        const groupNames = Object.keys(grouped).sort((a, b) => a.localeCompare(b, 'pt-BR'));

        if (groupNames.length === 0) {
          if (state.activeTab !== 'Todas' || state.playlists.length === 0 || state.songs.length === 0) {
            html += `<div class="empty-state">Nenhuma cifra encontrada. Use o menu para adicionar novas cifras.</div>`;
          }
        } else {
          for (const st of groupNames) {
            const list = grouped[st].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
            html += `<section class="section-block">
              <div class="section-title">
                <h2>${escapeHtml(st)} <span class="count-badge">${list.length}</span></h2>
              </div>
              <div class="songs-grid">
                ${list.map(s => `
                  <article class="song-card" data-open-song="${escapeHtml(s.id)}">
                    <div class="song-card-top">
                      <div class="song-card-info">
                        <div class="song-title">${escapeHtml(s.title)}</div>
                        <div class="song-artist">${escapeHtml(s.artist)}</div>
                      </div>
                      <div class="song-badges-right">
                        ${s.capo ? `<span class="capo-pill">Capo ${s.capo}ª</span>` : ''}
                        <span class="key-badge">${escapeHtml(s.key || 'C')}</span>
                      </div>
                    </div>
                    <div class="song-meta">
                      <div class="song-tags-left">
                        <span>${escapeHtml(s.style || 'Outros')}</span>
                      </div>
                      <div class="song-meta-right">
                        <button type="button" class="btn-sm song-action-pill" data-edit-song="${escapeHtml(s.id)}" title="Editar cifra" aria-label="Editar cifra"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
                        <button type="button" class="btn-sm song-action-pill" data-move-song-pl="${escapeHtml(s.id)}" title="Mover para playlist" aria-label="Mover para playlist"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg></button>
                        <button type="button" class="btn-sm btn-danger song-action-pill" data-del-song="${escapeHtml(s.id)}" title="Excluir cifra" aria-label="Excluir cifra"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg></button>
                      </div>
                    </div>
                  </article>
                `).join('')}
              </div>
            </section>`;
          }
        }
      }

      blocks.styles = html;
      html = '';
      const order = sanitizeHomeSectionOrder(hp.sectionOrder);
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
                <button type="button" class="home-block-arrow" data-reorder-move="up" data-reorder-key="${key}" aria-label="Mover para cima" ${i === 0 ? 'disabled' : ''}>▲</button>
                <button type="button" class="home-block-arrow" data-reorder-move="down" data-reorder-key="${key}" aria-label="Mover para baixo" ${i === lastIdxWithContent ? 'disabled' : ''}>▼</button>
              </span>
            </div>
            <div class="home-block-body">${blocks[key]}</div>
          </div>`;
      });

      contentEl.classList.toggle('is-reordering', reorderMode);
      contentEl.innerHTML = html;
      bindHomeEvents();
      if (reorderMode) bindHomeReorderEvents();
    }

    function enterHomeReorderMode() {
      state.homeReorderMode = true;
      if (typeof closeSettingsModal === 'function') closeSettingsModal();
      renderHome();
      const el = $('home-content');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      showToast('Arraste os cards ou use ▲ ▼ para reorganizar.', 'info');
    }

    function exitHomeReorderMode() {
      state.homeReorderMode = false;
      renderHome();
      showToast('Ordem da tela inicial salva!', 'success');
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
          e.preventDefault();
          const block = handle.closest('.home-block');
          if (!block) return;
          const startY = e.clientY;
          block.classList.add('is-dragging');
          try { handle.setPointerCapture(e.pointerId); } catch (err) {}
          const onMove = (ev) => {
            const dy = ev.clientY - startY;
            block.style.transform = `translateY(${dy}px)`;
            const blocksEls = Array.from(contentEl.querySelectorAll('.home-block.is-reorderable')).filter(b => b !== block);
            const myRect = block.getBoundingClientRect();
            const myMid = myRect.top + myRect.height / 2;
            for (const other of blocksEls) {
              const r = other.getBoundingClientRect();
              const mid = r.top + r.height / 2;
              const before = other.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING;
              if (before && myMid < mid) {
                const prevTop = block.getBoundingClientRect().top;
                contentEl.insertBefore(block, other);
                const newTop = block.getBoundingClientRect().top;
                block.dataset.dragOffset = String((Number(block.dataset.dragOffset) || 0) + (prevTop - newTop));
                block.style.transform = `translateY(${dy + (Number(block.dataset.dragOffset) || 0)}px)`;
                break;
              } else if (!before && myMid > mid) {
                const prevTop = block.getBoundingClientRect().top;
                contentEl.insertBefore(block, other.nextSibling);
                const newTop = block.getBoundingClientRect().top;
                block.dataset.dragOffset = String((Number(block.dataset.dragOffset) || 0) + (prevTop - newTop));
                block.style.transform = `translateY(${dy + (Number(block.dataset.dragOffset) || 0)}px)`;
                break;
              }
            }
          };
          const onUp = () => {
            handle.removeEventListener('pointermove', onMove);
            handle.removeEventListener('pointerup', onUp);
            handle.removeEventListener('pointercancel', onUp);
            block.classList.remove('is-dragging');
            block.style.transform = '';
            delete block.dataset.dragOffset;
            const newVisible = Array.from(contentEl.querySelectorAll('.home-block.is-reorderable')).map(b => b.dataset.homeBlock);
            const hp = state.homePrefs || loadHomePrefs();
            const hidden = sanitizeHomeSectionOrder(hp.sectionOrder).filter(k => !newVisible.includes(k));
            state.homePrefs = Object.assign({}, hp, { sectionOrder: sanitizeHomeSectionOrder([...newVisible, ...hidden]) });
            saveHomePrefs();
            renderHome();
          };
          handle.addEventListener('pointermove', onMove);
          handle.addEventListener('pointerup', onUp);
          handle.addEventListener('pointercancel', onUp);
        });
      });
    }

    function bindHomeEvents() {
      const contentEl = $('home-content');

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
          const extraWrap = $('hub-pl-extra-cards');
          const remCount = togglePlPill.dataset.remainingCount || '';
          if (hubCard) hubCard.classList.toggle('open', isOpen);
          if (extraWrap) extraWrap.classList.toggle('view-hidden', !isOpen);
          togglePlPill.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          const lbl = togglePlPill.querySelector('span');
          if (lbl) lbl.textContent = isOpen ? 'Ver menos' : `Ver mais (${remCount})`;
          if (isOpen && extraWrap) {
            syncPlaylistNameMarquees(extraWrap);
          }
        });
      }

      const hubStageBtn = $('btn-hub-stage-mode');
      if (hubStageBtn) {
        hubStageBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openStageModeModal();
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

      contentEl.querySelectorAll('[data-open-hub-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaylistViewModal(btn.dataset.openHubPl);
        });
      });

      const MINI_TOGGLES = '[data-mini-play-toggle], [data-mini-cfg-toggle]';
      const miniToggleId = (tBtn) => tBtn.dataset.miniPlayToggle || tBtn.dataset.miniCfgToggle;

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
            document.querySelectorAll('[data-mini-play-toggle], [data-mini-cfg-toggle]').forEach(b => b.classList.remove('active'));
            if (hadOpen) syncPlaylistNameMarquees();
          }
        });
      }

      const bindMiniToggle = (selector, kind) => {
        contentEl.querySelectorAll(selector).forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const pid = miniToggleId(btn);
            const card = btn.closest('[data-mini-pl-card]');
            const pop = card && card.querySelector(`[data-mini-pop="${kind}"]`);
            if (!card || !pop) return;
            const willOpen = pop.classList.contains('view-hidden');
            closeAllMiniPlayPops(willOpen ? pid : null);
            // fecha o outro popover do mesmo cartão (reprodução x configurações)
            card.querySelectorAll('[data-mini-pop]').forEach(o => { if (o !== pop) o.classList.add('view-hidden'); });
            card.querySelectorAll(MINI_TOGGLES).forEach(o => { if (o !== btn) o.classList.remove('active'); });
            pop.classList.toggle('view-hidden', !willOpen);
            card.classList.toggle('has-play-open', willOpen);
            btn.classList.toggle('active', willOpen);
            syncPlaylistNameMarquees();
          });
        });
      };
      bindMiniToggle('[data-mini-play-toggle]', 'play');
      bindMiniToggle('[data-mini-cfg-toggle]', 'cfg');

      contentEl.querySelectorAll('[data-mini-cancel-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllMiniPlayPops(null);
          syncPlaylistNameMarquees();
        });
      });

      syncPlaylistNameMarquees();

      const launchPlaylistWithScrollMenu = (pl, idx, seq, shuf) => {
        const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
        if (!validIds.length) { showToast('Playlist vazia.'); return; }
        closeAllMiniPlayPops(null);
        state.sequenceEnabled = !!seq;
        state.shuffleEnabled = !!shuf;
        openPlaylistAsPlayer(validIds[idx], pl.id, idx);
      };

      contentEl.querySelectorAll('[data-mini-seq-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pl = state.playlists.find(p => p.id === btn.dataset.miniSeqPl);
          if (pl) launchPlaylistWithScrollMenu(pl, 0, true, false);
        });
      });

      contentEl.querySelectorAll('[data-mini-shuf-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pl = state.playlists.find(p => p.id === btn.dataset.miniShufPl);
          if (pl) {
            const validIds = pl.songIds.filter(id => state.songs.some(s => s.id === id));
            const startIdx = validIds.length ? Math.floor(Math.random() * validIds.length) : 0;
            launchPlaylistWithScrollMenu(pl, startIdx, false, true);
          }
        });
      });

      contentEl.querySelectorAll('[data-mini-edit-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllMiniPlayPops(null);
          openPlaylistModal(btn.dataset.miniEditPl);
        });
      });

      contentEl.querySelectorAll('[data-mini-del-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.dataset.miniDelPl;
          const pl = state.playlists.find(p => p.id === id);
          if (pl && confirm(`Excluir a playlist "${pl.name}"?`)) {
            state.playlists = state.playlists.filter(p => p.id !== id);
            state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== id);
            try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
            saveData();
            renderHome();
            showToast('Playlist excluída.');
          }
        });
      });

      const recentStrip = $('recent-songs-strip');
      const btnToggleRecentAll = $('btn-toggle-recent-all');
      if (btnToggleRecentAll) {
        btnToggleRecentAll.addEventListener('click', () => {
          state.recentSongsExpanded = !state.recentSongsExpanded;
          const expanded = !!state.recentSongsExpanded;
          btnToggleRecentAll.classList.toggle('is-expanded', expanded);
          btnToggleRecentAll.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          btnToggleRecentAll.textContent = expanded ? 'Ver menos' : 'Ver mais';
          if (recentStrip) {
            recentStrip.classList.toggle('is-expanded', expanded);
            recentStrip.querySelectorAll('.recent-card-extra').forEach(card => {
              card.classList.toggle('view-hidden', !expanded);
            });
          }
        });
      }

      const btnResumePlay = $('btn-resume-play');
      if (btnResumePlay) {
        btnResumePlay.addEventListener('click', () => {
          resumeLastSession();
        });
      }
      const btnResumeSettings = $('btn-resume-settings');
      if (btnResumeSettings) {
        btnResumeSettings.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openSettingsModal === 'function') openSettingsModal('player');
        });
      }
      const btnResumeDismiss = $('btn-resume-dismiss');
      if (btnResumeDismiss) {
        btnResumeDismiss.addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = getActiveResumeSession();
          clearResumeSession();
          if (cur && cur.songId) recordRecentSong(cur.songId);
          renderHome();
        });
      }

      contentEl.querySelectorAll('[data-open-recent]').forEach(el => {
        el.addEventListener('click', () => {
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

      contentEl.querySelectorAll('[data-open-song]').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          openSongAsPlayer(el.dataset.openSong, null, 0);
        });
      });

      contentEl.querySelectorAll('[data-edit-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openSongModal(btn.dataset.editSong);
        });
      });

      contentEl.querySelectorAll('[data-move-song-pl]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openMoveToPlaylistModal(btn.dataset.moveSongPl);
        });
      });

      contentEl.querySelectorAll('[data-del-song]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.dataset.delSong;
          const song = state.songs.find(s => s.id === id);
          if (!song) return;
          if (!confirm(`Deseja realmente excluir a cifra "${song.title}"?`)) return;
          state.songs = state.songs.filter(s => s.id !== id);
          state.playlists.forEach(p => { p.songIds = p.songIds.filter(sid => sid !== id); });
          state.recentSongIds = state.recentSongIds.filter(sid => sid !== id);
          try { localStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(state.recentSongIds)); } catch (err) {}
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
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.dataset.delPl;
          const pl = state.playlists.find(p => p.id === id);
          if (pl && confirm(`Excluir a playlist "${pl.name}"?`)) {
            state.playlists = state.playlists.filter(p => p.id !== id);
            state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== id);
            try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
            saveData();
            renderHome();
            showToast('Playlist excluída.');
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
          showToast('Sequência ativada!');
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
          showToast('Modo aleatório ativado!');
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


    // PERSISTENCE
    function cleanSongTitleText(title) {
      return String(title || '')
        .replace(/\s*[\(\[]\s*cifra\s+verificada\s*[\)\]]/gi, '')
        .replace(/\s*[-–|]\s*cifra\s+verificada\b/gi, '')
        .replace(/\bcifra\s+verificada\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function normalizeScrollTiming(raw, song) {
      const base = (raw && typeof raw === 'object') ? raw : {};
      let durationSec = Number(base.durationSec);
      if (!Number.isFinite(durationSec) || durationSec < 25 || durationSec > 1800) {
        const parsedSongDur = (typeof parseDurationToSec === 'function' && song)
          ? parseDurationToSec(song.duration)
          : 0;
        durationSec = (parsedSongDur >= 25 && parsedSongDur <= 1800) ? parsedSongDur : 0;
      } else {
        durationSec = Math.round(durationSec);
      }

      const validSources = ['deezer', 'manual', 'calibrated', 'html', 'estimated'];
      const durationSource = validSources.includes(base.durationSource)
        ? base.durationSource
        : (durationSec > 0 ? 'deezer' : 'estimated');

      const rawIntro = Number(base.introDelaySec);
      const introDelaySec = Number.isFinite(rawIntro)
        ? Math.max(0, Math.min(45, Math.round(rawIntro * 10) / 10))
        : 0;

      const rawPace = Number(base.paceFactor);
      const paceFactor = Number.isFinite(rawPace)
        ? Math.max(0.4, Math.min(2.5, Math.round(rawPace * 1000) / 1000))
        : 1;

      const anchors = Array.isArray(base.anchors)
        ? base.anchors
            .map(a => ({
              rawLine: Number(a && a.rawLine),
              sec: Number(a && a.sec)
            }))
            .filter(a => Number.isInteger(a.rawLine) && a.rawLine >= 0 && Number.isFinite(a.sec) && a.sec >= 0)
            .sort((a, b) => a.rawLine - b.rawLine || a.sec - b.sec)
        : [];

      return { durationSec, durationSource, introDelaySec, paceFactor, anchors };
    }

    function ensureSongOriginals(song) {
      if (!song) return song;
      if (typeof song.title === 'string' && /cifra\s+verificada/i.test(song.title)) {
        const cleanedTitle = cleanSongTitleText(song.title);
        if (cleanedTitle) song.title = cleanedTitle;
      }
      if (!song.originalKey) {
        song.originalKey = song.key || detectKeyFromContent(song.content);
      }
      if (typeof song.originalCapo !== 'number') {
        song.originalCapo = Number(song.capo || 0);
      }
      if (typeof song.originalContent !== 'string') {
        song.originalContent = song.content || '';
      }
      if (!Number.isFinite(Number(song.updatedAt))) {
        song.updatedAt = 0;
      }
      if (song.scrollTiming && typeof song.scrollTiming === 'object') {
        song.scrollTiming = normalizeScrollTiming(song.scrollTiming, song);
      }
      return song;
    }

    function hasSavedOriginalDiff(song) {
      if (!song) return false;
      ensureSongOriginals(song);
      return (song.content || '') !== (song.originalContent || '') ||
             (song.key || '') !== (song.originalKey || '') ||
             Number(song.capo || 0) !== Number(song.originalCapo || 0);
    }

    function createDefaultData() {
      return { songs: [], playlists: [] };
    }

    // GOOGLE DRIVE SYNC ENGINE
    const GDRIVE_CLIENT_ID_KEY = 'ciframaster_gdrive_client_id';
    const GDRIVE_TOKEN_KEY = 'ciframaster_gdrive_token';
    const GDRIVE_USER_KEY = 'ciframaster_gdrive_user';
    const GDRIVE_FILE_ID_KEY = 'ciframaster_gdrive_file_id';
    const GDRIVE_LAST_SYNC_KEY = 'ciframaster_gdrive_last_sync';
    const GDRIVE_FILENAME = 'ciframaster-repertorio.json';
    const GDRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';

    const DEFAULT_GDRIVE_CLIENT_ID = '500095451824-536fp1g3f5f8f62og16t5lg0oom9incd.apps.googleusercontent.com';
    const LEGACY_BROKEN_CLIENT_ID = '500095451824-536fp1g3f5f8f62og16t5lg0oom9lncd.apps.googleusercontent.com';

    let gdriveState = {
      clientId: DEFAULT_GDRIVE_CLIENT_ID,
      accessToken: '',
      expiresAt: 0,
      userEmail: '',
      userName: '',
      userPicture: '',
      fileId: '',
      lastSyncAt: '',
      tokenClient: null,
      syncTimer: null,
      refreshTimer: null,
      refreshPromise: null,
      _pendingSyncAfterAuth: 'full',
      _fetchingPicture: false,
      _serverConfigLoaded: false,
      isSyncing: false,
      hasSyncError: false,
      lastErrorMsg: '',
      _lastErrorToastAt: 0
    };

    function setGoogleDriveError(hasErr, msg) {
      gdriveState.hasSyncError = !!hasErr;
      gdriveState.lastErrorMsg = hasErr ? String(msg || 'Falha na sincronização') : '';
      updateGoogleDriveUI();
    }

    function notifyDriveFailure(msg, forceToast) {
      const text = String(msg || 'Falha ao sincronizar com o Google Drive.');
      setGoogleDriveError(true, text);
      const allowBgToast = !state.syncPrefs || state.syncPrefs.showSyncToast !== false;
      const now = Date.now();
      if (forceToast || (allowBgToast && now - (gdriveState._lastErrorToastAt || 0) > 15000)) {
        gdriveState._lastErrorToastAt = now;
        showToast(text, 'error');
      }
    }

    function loadGoogleDriveSession() {
      try {
        let savedCid = (localStorage.getItem(GDRIVE_CLIENT_ID_KEY) || '').trim();
        if (savedCid === LEGACY_BROKEN_CLIENT_ID) {
          savedCid = DEFAULT_GDRIVE_CLIENT_ID;
          localStorage.setItem(GDRIVE_CLIENT_ID_KEY, savedCid);
        }
        gdriveState.clientId = savedCid || DEFAULT_GDRIVE_CLIENT_ID;
        gdriveState.fileId = (localStorage.getItem(GDRIVE_FILE_ID_KEY) || '').trim();
        gdriveState.lastSyncAt = (localStorage.getItem(GDRIVE_LAST_SYNC_KEY) || '').trim();
        const uRaw = localStorage.getItem(GDRIVE_USER_KEY);
        if (uRaw) {
          const u = JSON.parse(uRaw);
          gdriveState.userEmail = u.email || '';
          gdriveState.userName = u.name || '';
          gdriveState.userPicture = u.picture || '';
        }
        const tRaw = localStorage.getItem(GDRIVE_TOKEN_KEY);
        if (tRaw) {
          const t = JSON.parse(tRaw);
          if (t && t.accessToken && t.expiresAt && Date.now() < t.expiresAt - 30000) {
            gdriveState.accessToken = t.accessToken;
            gdriveState.expiresAt = t.expiresAt;
            scheduleSilentGoogleRefresh();
          }
        }
      } catch (e) {}
    }

    async function fetchServerGoogleClientId(force) {
      if (gdriveState._serverConfigLoaded && !force && gdriveState.clientId) {
        return gdriveState.clientId;
      }
      try {
        const resp = await fetch('/api/google/config', { cache: 'no-store' });
        if (resp.ok) {
          const data = await resp.json();
          gdriveState._serverConfigLoaded = true;
          const serverCid = (data && data.client_id ? String(data.client_id) : '').trim().replace(/^["']|["']$/g, '');
          if (serverCid) {
            if (gdriveState.clientId !== serverCid) {
              gdriveState.clientId = serverCid;
              gdriveState.tokenClient = null;
            }
            localStorage.setItem(GDRIVE_CLIENT_ID_KEY, gdriveState.clientId);
            return gdriveState.clientId;
          }
        }
      } catch (e) {}
      return gdriveState.clientId;
    }

    function updateGoogleDriveUI() {
      const statusEl = $('drawer-google-status');
      const btnConnect = $('drawer-google-connect');
      const btnSync = $('drawer-google-sync');
      const subRow = $('drawer-google-subrow');

      const hasToken = !!(gdriveState.accessToken && Date.now() < gdriveState.expiresAt - 15000);
      const hasAccount = !!(hasToken || gdriveState.userEmail);

      if (statusEl && btnConnect) {
        if (hasToken) {
          const label = gdriveState.userEmail || gdriveState.userName || 'Conta Google conectada';
          statusEl.innerHTML = `<span style="color:var(--text);font-weight:700;">● Conectado</span><br><span style="font-size:0.78rem;word-break:break-all;">${escapeHtml(label)}</span>`;
          btnConnect.textContent = 'Conta Conectada';
          btnConnect.classList.remove('btn-primary');
          if (btnSync) btnSync.classList.remove('view-hidden');
          if (subRow) subRow.classList.remove('view-hidden');
        } else if (hasAccount) {
          statusEl.innerHTML = `<span style="color:var(--text);font-weight:700;">● Sessão expirada</span><br><span style="font-size:0.78rem;word-break:break-all;">${escapeHtml(gdriveState.userEmail)}</span>`;
          btnConnect.textContent = 'Reconectar';
          btnConnect.classList.add('btn-primary');
          if (btnSync) btnSync.classList.add('view-hidden');
          if (subRow) subRow.classList.remove('view-hidden');
        } else {
          statusEl.textContent = 'Conecte sua conta Google para salvar e sincronizar suas cifras no Drive.';
          btnConnect.textContent = 'Conectar Google';
          btnConnect.classList.add('btn-primary');
          if (btnSync) btnSync.classList.add('view-hidden');
          if (subRow) subRow.classList.add('view-hidden');
        }
      }

      const dockAccBtn = $('btn-home-account');
      const dockAccIcon = $('home-dock-account-icon');
      const dockAccAvatar = $('home-dock-account-avatar');
      if (dockAccIcon && dockAccAvatar) {
        if (hasAccount && gdriveState.userPicture) {
          if (dockAccAvatar.getAttribute('src') !== gdriveState.userPicture) {
            dockAccAvatar.src = gdriveState.userPicture;
          }
          dockAccAvatar.alt = gdriveState.userName ? `Foto de ${gdriveState.userName}` : 'Foto da conta Google';
          dockAccIcon.classList.add('view-hidden');
          dockAccAvatar.classList.remove('view-hidden');
        } else {
          dockAccAvatar.classList.add('view-hidden');
          dockAccAvatar.removeAttribute('src');
          dockAccIcon.classList.remove('view-hidden');
          if (hasToken && !gdriveState.userPicture && !gdriveState._fetchingPicture) {
            gdriveState._fetchingPicture = true;
            fetchGoogleUserInfo().then(() => {
              gdriveState._fetchingPicture = false;
              if (gdriveState.userPicture) updateGoogleDriveUI();
            }).catch(() => {
              gdriveState._fetchingPicture = false;
            });
          }
        }
      }
      const hasAccountIssue = !!(gdriveState.hasSyncError || (hasAccount && !hasToken));
      const dockAccAlert = $('home-dock-account-alert');
      if (dockAccAlert) {
        dockAccAlert.classList.toggle('view-hidden', !hasAccountIssue);
      }
      if (dockAccBtn) {
        if (hasAccountIssue) {
          dockAccBtn.title = gdriveState.lastErrorMsg || 'Falha na conta ou sincronização';
        } else {
          dockAccBtn.title = hasAccount
            ? (gdriveState.userName || gdriveState.userEmail || 'Conta Google conectada')
            : 'Conta Google';
        }
      }

      syncAccountModalUI();
    }

    function formatLastSyncDateTime(iso) {
      if (!iso) return 'Nunca sincronizado';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Nunca sincronizado';
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function recordGoogleDriveSync(ts) {
      const iso = ts || new Date().toISOString();
      gdriveState.lastSyncAt = iso;
      try { localStorage.setItem(GDRIVE_LAST_SYNC_KEY, iso); } catch (e) {}
      syncAccountModalUI();
      if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
    }

    function syncAccountModalUI() {
      const nameEl = $('acc-modal-name');
      const emailEl = $('acc-modal-email');
      const driveBadge = $('acc-modal-drive-badge');
      const lastSyncEl = $('acc-modal-last-sync');
      const sessionEl = $('acc-modal-session');
      const alertRow = $('acc-modal-alert-row');
      const repEl = $('acc-modal-repertoire');
      const iconEl = $('acc-modal-icon');
      const avatarEl = $('acc-modal-avatar');
      const btnConnect = $('btn-acc-connect');
      const btnSync = $('btn-acc-sync');
      const btnDisconnect = $('btn-acc-disconnect');
      if (!nameEl) return;

      const hasToken = !!(gdriveState.accessToken && Date.now() < gdriveState.expiresAt - 15000);
      const hasAccount = !!(hasToken || gdriveState.userEmail);
      const songCount = Array.isArray(state.songs) ? state.songs.length : 0;
      const plCount = Array.isArray(state.playlists) ? state.playlists.length : 0;

      if (lastSyncEl) {
        lastSyncEl.textContent = gdriveState.lastSyncAt ? formatLastSyncDateTime(gdriveState.lastSyncAt) : 'Ainda não feito';
      }

      if (repEl) {
        repEl.textContent = `${songCount} ${songCount === 1 ? 'cifra' : 'cifras'} · ${plCount} ${plCount === 1 ? 'setlist' : 'setlists'}`;
      }

      if (hasAccount && gdriveState.userPicture && avatarEl && iconEl) {
        if (avatarEl.getAttribute('src') !== gdriveState.userPicture) {
          avatarEl.src = gdriveState.userPicture;
        }
        iconEl.classList.add('view-hidden');
        avatarEl.classList.remove('view-hidden');
      } else if (avatarEl && iconEl) {
        avatarEl.classList.add('view-hidden');
        avatarEl.removeAttribute('src');
        iconEl.classList.remove('view-hidden');
      }

      if (hasToken) {
        nameEl.textContent = gdriveState.userName || 'Conta Google';
        emailEl.textContent = gdriveState.userEmail || 'Backup ativo no Google Drive';
        if (driveBadge) {
          driveBadge.textContent = gdriveState.hasSyncError ? 'Atenção' : 'Ativo';
          driveBadge.classList.toggle('is-on', !gdriveState.hasSyncError);
          driveBadge.classList.toggle('is-warn', !!gdriveState.hasSyncError);
        }
        if (alertRow) alertRow.classList.toggle('view-hidden', !gdriveState.hasSyncError);
        if (sessionEl) {
          sessionEl.textContent = gdriveState.hasSyncError
            ? (gdriveState.lastErrorMsg || 'Falha na última sincronização. Tente novamente.')
            : 'Conectado';
        }
        if (btnConnect) btnConnect.classList.add('view-hidden');
        if (btnSync) btnSync.classList.remove('view-hidden');
        if (btnDisconnect) btnDisconnect.classList.remove('view-hidden');
      } else if (hasAccount) {
        nameEl.textContent = gdriveState.userName || 'Conta Google';
        emailEl.textContent = gdriveState.userEmail || 'Sessão expirada';
        if (driveBadge) {
          driveBadge.textContent = 'Expirada';
          driveBadge.classList.remove('is-on');
          driveBadge.classList.add('is-warn');
        }
        if (alertRow) alertRow.classList.remove('view-hidden');
        if (sessionEl) {
          sessionEl.textContent = 'Sua sessão Google expirou. Reconecte para voltar a sincronizar.';
        }
        if (btnConnect) {
          btnConnect.textContent = 'Reconectar conta Google';
          btnConnect.classList.remove('view-hidden');
        }
        if (btnSync) btnSync.classList.add('view-hidden');
        if (btnDisconnect) btnDisconnect.classList.remove('view-hidden');
      } else {
        nameEl.textContent = 'Modo local';
        emailEl.textContent = 'Conecte sua conta Google para salvar seu repertório na nuvem';
        if (driveBadge) {
          driveBadge.textContent = 'Offline';
          driveBadge.classList.remove('is-on', 'is-warn');
        }
        if (alertRow) alertRow.classList.add('view-hidden');
        if (sessionEl) sessionEl.textContent = 'Não conectado';
        if (btnConnect) {
          btnConnect.textContent = 'Conectar conta Google';
          btnConnect.classList.remove('view-hidden');
        }
        if (btnSync) btnSync.classList.add('view-hidden');
        if (btnDisconnect) btnDisconnect.classList.add('view-hidden');
      }
    }

    function openAccountModal() {
      syncAccountModalUI();
      const modal = $('account-modal');
      if (!modal) return;
      cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('account-modal');
    }

    function closeAccountModal(skipHistory) {
      const modal = $('account-modal');
      if (!modal) return;
      const wasOpen = !modal.classList.contains('view-hidden');
      if (!wasOpen) return;
      if (skipHistory === 'replace') {
        cancelHideAnim(modal);
        modal.classList.add('view-hidden');
        if (typeof markNavReplace === 'function') markNavReplace('account-modal');
        return;
      }
      hideWithAnim(modal, 170);
      if (skipHistory !== true && typeof popNav === 'function') popNav('account-modal');
    }

    function scheduleSilentGoogleRefresh() {
      if (gdriveState.refreshTimer) {
        clearTimeout(gdriveState.refreshTimer);
        gdriveState.refreshTimer = null;
      }
      if (!gdriveState.accessToken || !gdriveState.expiresAt || !gdriveState.userEmail) return;
      const msUntilRefresh = Math.max(15000, (gdriveState.expiresAt - Date.now()) - 180000);
      gdriveState.refreshTimer = setTimeout(() => {
        trySilentGoogleRefresh();
      }, msUntilRefresh);
    }

    async function waitForGoogleGsi(maxMs) {
      const deadline = Date.now() + (maxMs || 2500);
      while (Date.now() < deadline) {
        if (window.google && window.google.accounts && window.google.accounts.oauth2) return true;
        await new Promise(r => setTimeout(r, 150));
      }
      return !!(window.google && window.google.accounts && window.google.accounts.oauth2);
    }

    async function handleTokenResponse(tokenResp) {
      const syncMode = gdriveState._pendingSyncAfterAuth || 'full';
      gdriveState._pendingSyncAfterAuth = 'full';
      const resolveSilent = gdriveState._silentResolve;
      gdriveState._silentResolve = null;

      if (!tokenResp || tokenResp.error || !tokenResp.access_token) {
        if (resolveSilent) resolveSilent(false);
        if (syncMode !== 'none') notifyDriveFailure('Não foi possível autenticar com o Google.', true);
        else if (gdriveState.userEmail) setGoogleDriveError(true, 'Sessão Google expirada.');
        return;
      }
      const expiresIn = parseInt(tokenResp.expires_in, 10) || 3500;
      gdriveState.accessToken = tokenResp.access_token;
      gdriveState.expiresAt = Date.now() + expiresIn * 1000;
      gdriveState.hasSyncError = false;
      gdriveState.lastErrorMsg = '';
      localStorage.setItem(GDRIVE_TOKEN_KEY, JSON.stringify({
        accessToken: gdriveState.accessToken,
        expiresAt: gdriveState.expiresAt
      }));
      scheduleSilentGoogleRefresh();
      await fetchGoogleUserInfo();
      updateGoogleDriveUI();
      if (resolveSilent) resolveSilent(true);
      if (syncMode === 'none') return;
      const pulled = await syncFromGoogleDrive(false);
      if (!pulled) {
        await pushToGoogleDriveNow(false);
      }
    }

    function openDirectGooglePopupLogin() {
      const cid = gdriveState.clientId;
      if (!cid) {
        showToast('Configure o Client ID OAuth no Google Cloud para login direto.');
        return;
      }
      const stateNonce = 'cm_' + Math.random().toString(36).slice(2);
      const redirectUri = location.origin + location.pathname;
      const authUrl =
        'https://accounts.google.com/o/oauth2/v2/auth' +
        '?client_id=' + encodeURIComponent(cid) +
        '&redirect_uri=' + encodeURIComponent(redirectUri) +
        '&response_type=token' +
        '&scope=' + encodeURIComponent(GDRIVE_SCOPES) +
        '&state=' + encodeURIComponent(stateNonce) +
        '&prompt=' + encodeURIComponent('consent');

      const w = 480, h = 620;
      const left = Math.max(0, Math.round((window.screen.width - w) / 2));
      const top = Math.max(0, Math.round((window.screen.height - h) / 2));
      const popup = window.open(authUrl, 'google_drive_login', `width=${w},height=${h},left=${left},top=${top},scrollbars=yes,resizable=yes`);
      if (!popup) {
        location.href = authUrl;
        return;
      }
      const timer = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(timer);
            return;
          }
          if (popup.location && popup.location.origin === location.origin) {
            const hash = popup.location.hash || '';
            popup.close();
            clearInterval(timer);
            const params = new URLSearchParams(hash.replace(/^#/, ''));
            const accessToken = params.get('access_token');
            const expiresIn = params.get('expires_in');
            const error = params.get('error');
            if (error) {
              showToast('Login Google cancelado.');
              return;
            }
            if (accessToken) {
              handleTokenResponse({ access_token: accessToken, expires_in: expiresIn });
            }
          }
        } catch (e) {}
      }, 250);
    }

    function ensureGoogleTokenClient() {
      if (!gdriveState.clientId) return null;
      if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
        return null;
      }
      if (!gdriveState.tokenClient || gdriveState._boundClientId !== gdriveState.clientId) {
        gdriveState._boundClientId = gdriveState.clientId;
        gdriveState.tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: gdriveState.clientId,
          scope: GDRIVE_SCOPES,
          callback: handleTokenResponse,
          error_callback: () => {
            gdriveState._pendingSyncAfterAuth = 'full';
            if (gdriveState._silentResolve) {
              const fn = gdriveState._silentResolve;
              gdriveState._silentResolve = null;
              fn(false);
            }
          }
        });
      }
      return gdriveState.tokenClient;
    }

    async function trySilentGoogleRefresh() {
      if (hasValidGoogleToken()) return true;
      if (!gdriveState.userEmail) return false;
      if (gdriveState.refreshPromise) return gdriveState.refreshPromise;

      gdriveState.refreshPromise = (async () => {
        try {
          await fetchServerGoogleClientId();
          const ready = await waitForGoogleGsi(2500);
          if (!ready) return false;
          const tc = ensureGoogleTokenClient();
          if (!tc) return false;
          return await new Promise((resolve) => {
            const timeoutId = setTimeout(() => {
              if (gdriveState._silentResolve) {
                gdriveState._silentResolve = null;
                gdriveState._pendingSyncAfterAuth = 'full';
                resolve(false);
              }
            }, 6000);
            gdriveState._pendingSyncAfterAuth = 'none';
            gdriveState._silentResolve = (ok) => {
              clearTimeout(timeoutId);
              resolve(!!ok);
            };
            try {
              tc.requestAccessToken({ prompt: '', login_hint: gdriveState.userEmail });
            } catch (e) {
              clearTimeout(timeoutId);
              gdriveState._silentResolve = null;
              gdriveState._pendingSyncAfterAuth = 'full';
              resolve(false);
            }
          });
        } catch (e) {
          return false;
        } finally {
          gdriveState.refreshPromise = null;
        }
      })();
      return gdriveState.refreshPromise;
    }

    async function connectGoogleDrive(silent) {
      await fetchServerGoogleClientId(!silent);
      if (!gdriveState.clientId) {
        if (!silent) showToast('Login Google indisponível no momento.');
        return false;
      }
      if (silent) return trySilentGoogleRefresh();
      await waitForGoogleGsi(2000);
      const tc = ensureGoogleTokenClient();
      if (tc) {
        try {
          gdriveState._pendingSyncAfterAuth = 'full';
          const reqOpts = gdriveState.userEmail
            ? { prompt: 'select_account', login_hint: gdriveState.userEmail }
            : { prompt: 'consent' };
          tc.requestAccessToken(reqOpts);
          return true;
        } catch (e) {}
      }
      openDirectGooglePopupLogin();
      return true;
    }

    function disconnectGoogleDrive() {
      const tok = gdriveState.accessToken;
      if (tok && window.google && window.google.accounts && window.google.accounts.oauth2) {
        try { window.google.accounts.oauth2.revoke(tok, () => {}); } catch (e) {}
      }
      if (gdriveState.refreshTimer) {
        clearTimeout(gdriveState.refreshTimer);
        gdriveState.refreshTimer = null;
      }
      gdriveState.accessToken = '';
      gdriveState.expiresAt = 0;
      gdriveState.userEmail = '';
      gdriveState.userName = '';
      gdriveState.userPicture = '';
      gdriveState.fileId = '';
      gdriveState.lastSyncAt = '';
      gdriveState.hasSyncError = false;
      gdriveState.lastErrorMsg = '';
      localStorage.removeItem(GDRIVE_TOKEN_KEY);
      localStorage.removeItem(GDRIVE_USER_KEY);
      localStorage.removeItem(GDRIVE_FILE_ID_KEY);
      localStorage.removeItem(GDRIVE_LAST_SYNC_KEY);
      updateGoogleDriveUI();
      if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
    }

    async function fetchGoogleUserInfo() {
      if (!gdriveState.accessToken) return;
      try {
        const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${gdriveState.accessToken}` }
        });
        if (resp.ok) {
          const info = await resp.json();
          gdriveState.userEmail = info.email || '';
          gdriveState.userName = info.name || '';
          gdriveState.userPicture = info.picture || '';
          localStorage.setItem(GDRIVE_USER_KEY, JSON.stringify({
            email: gdriveState.userEmail,
            name: gdriveState.userName,
            picture: gdriveState.userPicture
          }));
        }
      } catch (e) {}
    }

    function hasValidGoogleToken() {
      return !!(gdriveState.accessToken && Date.now() < gdriveState.expiresAt - 20000);
    }

    async function findGoogleDriveRepertoireFileId() {
      if (!hasValidGoogleToken()) return null;
      const q = encodeURIComponent(`name = '${GDRIVE_FILENAME}' and trashed = false`);
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=5`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${gdriveState.accessToken}` }
      });
      if (resp.status === 401) {
        gdriveState.accessToken = '';
        gdriveState.expiresAt = 0;
        localStorage.removeItem(GDRIVE_TOKEN_KEY);
        updateGoogleDriveUI();
        return null;
      }
      if (!resp.ok) return null;
      const data = await resp.json();
      const files = Array.isArray(data.files) ? data.files : [];
      if (files.length > 0) {
        gdriveState.fileId = files[0].id;
        localStorage.setItem(GDRIVE_FILE_ID_KEY, gdriveState.fileId);
        return gdriveState.fileId;
      }
      return null;
    }

    async function pushToGoogleDriveNow(showFeedback, _retried) {
      if (!hasValidGoogleToken()) {
        const refreshed = await trySilentGoogleRefresh();
        if (!refreshed) {
          if (gdriveState.userEmail) {
            notifyDriveFailure('Falha ao salvar no Drive: reconecte sua conta.', !!showFeedback);
          } else if (showFeedback) {
            showToast('Conecte sua conta Google para salvar no Drive.', 'error');
          }
          return false;
        }
      }
      if (gdriveState.isSyncing) return false;
      gdriveState.isSyncing = true;
      try {
        let fileId = gdriveState.fileId || await findGoogleDriveRepertoireFileId();
        const delLog = (typeof loadDeletedLog === 'function') ? loadDeletedLog() : { songs: {}, playlists: {} };
        const payloadObj = {
          songs: state.songs,
          playlists: state.playlists,
          deleted: delLog,
          updatedAt: new Date().toISOString()
        };
        if (!state.syncPrefs || state.syncPrefs.includePrefsInBackup !== false) {
          payloadObj.prefs = {
            homePrefs: Object.assign({}, state.homePrefs || loadHomePrefs(), {
              sectionOrder: sanitizeHomeSectionOrder(state.homePrefs && state.homePrefs.sectionOrder)
            }),
            playerPrefs: state.playerPrefs,
            autoScrollOnOpen: !!state.autoScrollOnOpen,
            autoScrollDelaySec: state.autoScrollDelaySec,
            theme: document.documentElement.getAttribute('data-theme') || 'dark',
            themeDarkVariant: getThemeVariant('dark'),
            themeLightVariant: getThemeVariant('light'),
            themeAccent: getThemeAccent(),
            favorites: state.favorites || (typeof loadFavorites === 'function' ? loadFavorites() : { songIds: [], playlistIds: [], queues: [] }),
            customTabs: Array.isArray(state.customTabs) ? state.customTabs : (typeof loadCustomTabs === 'function' ? loadCustomTabs() : []),
            fontSize: state.fontSize,
            showChordDiagrams: state.showChordDiagrams !== false,
            chordDiagramsPosition: state.chordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll',
            chordDiagramsLayout: state.chordDiagramsLayout === 'grid' ? 'grid' : 'strip',
            chordDiagramsScale: Number.isFinite(Number(state.chordDiagramsScale)) ? Math.max(0.6, Math.min(1, Math.round(Number(state.chordDiagramsScale) * 20) / 20)) : 1,
            chordDiagramsTwoRows: !!state.chordDiagramsTwoRows,
            leftHandedChords: !!state.leftHandedChords,
            simplifyAll: !!state.simplifyAll,
            hideIntroAll: !!state.hideIntroAll,
            hideTabsAll: !!state.hideTabsAll,
            hideChordsAll: !!state.hideChordsAll,
            hideSectionsAll: !!state.hideSectionsAll,
            hideHeaderAll: !!state.hideHeaderAll,
            hideHeaderOnScrollAll: !!state.hideHeaderOnScrollAll,
            playlistPrefs: state.playlistPrefs,
            stagePrefs: state.stagePrefs || (typeof loadStagePrefs === 'function' ? loadStagePrefs() : undefined)
          };
        }
        const payload = JSON.stringify(payloadObj, null, 2);

        const metadata = {
          name: GDRIVE_FILENAME,
          mimeType: 'application/json'
        };
        const boundary = '-------ciframaster_boundary_' + Date.now();
        const CRLF = '\r\n';
        const multipartBody =
          `--${boundary}${CRLF}` +
          `Content-Type: application/json; charset=UTF-8${CRLF}${CRLF}` +
          `${JSON.stringify(metadata)}${CRLF}` +
          `--${boundary}${CRLF}` +
          `Content-Type: application/json; charset=UTF-8${CRLF}${CRLF}` +
          `${payload}${CRLF}` +
          `--${boundary}--`;

        const uploadUrl = fileId
          ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id`
          : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id`;
        const method = fileId ? 'PATCH' : 'POST';

        let resp = await fetch(uploadUrl, {
          method,
          headers: {
            Authorization: `Bearer ${gdriveState.accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`
          },
          body: multipartBody
        });

        // If stored fileId was deleted externally, recreate file
        if (resp.status === 404 && fileId) {
          gdriveState.fileId = '';
          localStorage.removeItem(GDRIVE_FILE_ID_KEY);
          resp = await fetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${gdriveState.accessToken}`,
              'Content-Type': `multipart/related; boundary=${boundary}`
            },
            body: multipartBody
          });
        }

        if (resp.status === 401) {
          gdriveState.accessToken = '';
          gdriveState.expiresAt = 0;
          localStorage.removeItem(GDRIVE_TOKEN_KEY);
          if (!_retried && gdriveState.userEmail) {
            gdriveState.isSyncing = false;
            const refreshed = await trySilentGoogleRefresh();
            if (refreshed) return pushToGoogleDriveNow(showFeedback, true);
          }
          notifyDriveFailure('Sessão Google expirada. Reconecte sua conta.', !!showFeedback);
          return false;
        }
        if (!resp.ok) {
          const errTxt = await resp.text().catch(() => '');
          let detailMsg = '';
          try {
            const errJson = JSON.parse(errTxt);
            detailMsg = (errJson && errJson.error && (errJson.error.message || errJson.error.status)) || '';
          } catch (e) {}
          const errMessage = detailMsg
            ? `Falha ao salvar no Drive (${resp.status}): ${detailMsg.slice(0, 80)}`
            : `Falha ao salvar no Google Drive (${resp.status}).`;
          notifyDriveFailure(errMessage, !!showFeedback);
          return false;
        }
        const resData = await resp.json().catch(() => ({}));
        if (resData && resData.id) {
          gdriveState.fileId = resData.id;
          localStorage.setItem(GDRIVE_FILE_ID_KEY, gdriveState.fileId);
        }
        setGoogleDriveError(false, '');
        recordGoogleDriveSync();
        return true;
      } catch (e) {
        notifyDriveFailure('Falha ao salvar no Google Drive (sem conexão).', !!showFeedback);
        return false;
      } finally {
        gdriveState.isSyncing = false;
      }
    }

    function scheduleGoogleDriveSave() {
      if (state.syncPrefs && state.syncPrefs.autoSyncOnEdit === false) return;
      if (!hasValidGoogleToken() && !gdriveState.userEmail) return;
      if (gdriveState.syncTimer) clearTimeout(gdriveState.syncTimer);
      gdriveState.syncTimer = setTimeout(async () => {
        await pushToGoogleDriveNow(false);
      }, 600);
    }

    function mergeRepertoireWithRemote(remoteData) {
      const localDel = (typeof loadDeletedLog === 'function') ? loadDeletedLog() : { songs: {}, playlists: {} };
      const remoteDel = (remoteData && remoteData.deleted && typeof remoteData.deleted === 'object')
        ? {
            songs: (remoteData.deleted.songs && typeof remoteData.deleted.songs === 'object') ? remoteData.deleted.songs : {},
            playlists: (remoteData.deleted.playlists && typeof remoteData.deleted.playlists === 'object') ? remoteData.deleted.playlists : {}
          }
        : { songs: {}, playlists: {} };

      const mergedDelSongs = Object.assign({}, localDel.songs);
      Object.entries(remoteDel.songs).forEach(([id, ts]) => {
        mergedDelSongs[id] = Math.max(Number(mergedDelSongs[id]) || 0, Number(ts) || 0);
      });
      const mergedDelPls = Object.assign({}, localDel.playlists);
      Object.entries(remoteDel.playlists).forEach(([id, ts]) => {
        mergedDelPls[id] = Math.max(Number(mergedDelPls[id]) || 0, Number(ts) || 0);
      });
      if (typeof saveDeletedLog === 'function') {
        saveDeletedLog({ songs: mergedDelSongs, playlists: mergedDelPls });
      }

      const remoteFallbackTs = remoteData && remoteData.updatedAt ? (Date.parse(remoteData.updatedAt) || 0) : 0;
      const isDefaultOnlyLocal = state.songs.length > 0 && state.songs.every(s => String(s.id || '').startsWith('ex-')) &&
        state.playlists.length <= 1 && (!state.playlists[0] || state.playlists[0].id === 'pl-acustico');

      const remoteSongs = Array.isArray(remoteData.songs) ? remoteData.songs : [];
      const remotePls = Array.isArray(remoteData.playlists) ? remoteData.playlists : [];

      if (isDefaultOnlyLocal && remoteSongs.length > 0) {
        return { songs: remoteSongs.map(s => ({ ...s })), playlists: remotePls.map(p => ({ ...p })), needsPushBack: false, mergedCount: 0 };
      }

      const mergeCollection = (localList, remoteList, delMap) => {
        const localMap = new Map(localList.map(item => [item.id, item]));
        const remoteMap = new Map(remoteList.map(item => [item.id, item]));
        const allIds = new Set([...remoteMap.keys(), ...localMap.keys()]);
        const out = [];
        let localWonOrExtra = 0;

        for (const id of allIds) {
          const loc = localMap.get(id);
          const rem = remoteMap.get(id);
          const delTs = Number(delMap[id]) || 0;
          const locTs = loc ? (Number(loc.updatedAt) || 0) : -1;
          const remTs = rem ? (Number(rem.updatedAt) || remoteFallbackTs || 0) : -1;

          if (delTs > 0 && delTs >= locTs && delTs >= remTs) {
            if (rem) localWonOrExtra++;
            continue;
          }
          if (loc && !rem) {
            out.push({ ...loc });
            localWonOrExtra++;
          } else if (rem && !loc) {
            out.push({ ...rem });
          } else if (loc && rem) {
            if (locTs > remTs) {
              out.push({ ...loc });
              localWonOrExtra++;
            } else {
              out.push({ ...rem });
            }
          }
        }
        return { items: out, localWonOrExtra };
      };

      const localPlMapForArt = new Map((state.playlists || []).map(pl => [pl.id, pl]));
      const songsMerged = mergeCollection(state.songs || [], remoteSongs, mergedDelSongs);
      const plsMerged = mergeCollection(state.playlists || [], remotePls, mergedDelPls);
      const validSongIds = new Set(songsMerged.items.map(s => s.id));
      const cleanPls = plsMerged.items.map(p => {
        const cleanedIds = Array.isArray(p.songIds) ? p.songIds.filter(sid => validSongIds.has(sid)) : [];
        const outPl = { ...p, songIds: cleanedIds };
        const locPl = localPlMapForArt.get(p.id);
        if (locPl && Array.isArray(locPl.coverArts) && locPl.coverArts.length > 0 && (!Array.isArray(outPl.coverArts) || outPl.coverArts.length === 0)) {
          outPl.coverArts = locPl.coverArts;
          if (locPl.coverArtsSig) outPl.coverArtsSig = locPl.coverArtsSig;
        }
        return outPl;
      });

      return {
        songs: songsMerged.items,
        playlists: cleanPls,
        needsPushBack: (songsMerged.localWonOrExtra + plsMerged.localWonOrExtra) > 0,
        mergedCount: songsMerged.localWonOrExtra + plsMerged.localWonOrExtra
      };
    }

    async function syncFromGoogleDrive(showFeedback, _retried) {
      if (!hasValidGoogleToken()) {
        const refreshed = await trySilentGoogleRefresh();
        if (!refreshed) {
          if (gdriveState.userEmail) {
            notifyDriveFailure('Falha ao sincronizar: reconecte sua conta Google.', !!showFeedback);
          } else if (showFeedback) {
            showToast('Conecte sua conta Google primeiro.', 'error');
          }
          return false;
        }
      }
      try {
        const fileId = gdriveState.fileId || await findGoogleDriveRepertoireFileId();
        if (!fileId) {
          await pushToGoogleDriveNow(showFeedback);
          return false;
        }
        const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
          headers: { Authorization: `Bearer ${gdriveState.accessToken}` }
        });
        if (resp.status === 401 && !_retried && gdriveState.userEmail) {
          gdriveState.accessToken = '';
          gdriveState.expiresAt = 0;
          localStorage.removeItem(GDRIVE_TOKEN_KEY);
          const refreshed = await trySilentGoogleRefresh();
          if (refreshed) return syncFromGoogleDrive(showFeedback, true);
        }
        if (!resp.ok) {
          notifyDriveFailure('Falha ao sincronizar com o Google Drive.', !!showFeedback);
          return false;
        }
        const data = await resp.json();
        if (Array.isArray(data.songs) && data.songs.length > 0) {
          const prevSnap = JSON.stringify({
            songs: state.songs,
            playlists: state.playlists,
            homePrefs: state.homePrefs,
            playerPrefs: state.playerPrefs
          });
          const curThemeMode = document.documentElement.getAttribute('data-theme') || 'dark';
          const curThemeVar = document.documentElement.getAttribute('data-theme-variant') || getThemeVariant(curThemeMode);

          const mergeRes = mergeRepertoireWithRemote(data);
          let prefsNeedsPushBack = false;
          state.songs = mergeRes.songs.map(ensureSongOriginals);
          state.playlists = mergeRes.playlists;
          if (data.prefs && typeof data.prefs === 'object' && (!state.syncPrefs || state.syncPrefs.includePrefsInBackup !== false)) {
            if (data.prefs.playerPrefs && typeof data.prefs.playerPrefs === 'object') {
              const prevPp = JSON.stringify(state.playerPrefs || {});
              state.playerPrefs = Object.assign({}, state.playerPrefs || loadPlayerPrefs(), data.prefs.playerPrefs);
              if (JSON.stringify(state.playerPrefs) !== prevPp) {
                savePlayerPrefs();
                applyPlayerPrefs();
              }
            }
            if (data.prefs.homePrefs && typeof data.prefs.homePrefs === 'object') {
              const localHp = state.homePrefs || loadHomePrefs();
              const localHpTs = Number(localHp.updatedAt || 0);
              const remoteHpTs = Number(data.prefs.homePrefs.updatedAt || 0);
              if (localHpTs > remoteHpTs) {
                prefsNeedsPushBack = true;
              } else {
                const prevHp = JSON.stringify(localHp);
                const mergedHp = Object.assign({}, localHp, data.prefs.homePrefs);
                mergedHp.sectionOrder = sanitizeHomeSectionOrder(mergedHp.sectionOrder);
                mergedHp.updatedAt = Math.max(localHpTs, remoteHpTs);
                state.homePrefs = mergedHp;
                if (JSON.stringify(state.homePrefs) !== prevHp) {
                  saveHomePrefs(true);
                }
              }
            } else if (state.homePrefs && Number(state.homePrefs.updatedAt || 0) > 0) {
              prefsNeedsPushBack = true;
            }
            if (typeof data.prefs.autoScrollOnOpen === 'boolean') {
              state.autoScrollOnOpen = data.prefs.autoScrollOnOpen;
              try { localStorage.setItem('ciframaster_auto_scroll_on_open', state.autoScrollOnOpen ? '1' : '0'); } catch (e) {}
            }
            if (Number.isFinite(Number(data.prefs.autoScrollDelaySec))) {
              state.autoScrollDelaySec = Math.max(0, Math.min(30, Math.round(Number(data.prefs.autoScrollDelaySec))));
              try { localStorage.setItem('ciframaster_auto_scroll_delay', String(state.autoScrollDelaySec)); } catch (e) {}
            }
            if (data.prefs.themeDarkVariant && THEME_VARIANTS.dark[data.prefs.themeDarkVariant]) {
              try { localStorage.setItem(THEME_DARK_VARIANT_KEY, data.prefs.themeDarkVariant); } catch (e) {}
            }
            if (data.prefs.themeLightVariant && THEME_VARIANTS.light[data.prefs.themeLightVariant]) {
              try { localStorage.setItem(THEME_LIGHT_VARIANT_KEY, data.prefs.themeLightVariant); } catch (e) {}
            }
            if (data.prefs.theme === 'dark' || data.prefs.theme === 'light') {
              const nextThemeVar = getThemeVariant(data.prefs.theme);
              if (data.prefs.theme !== curThemeMode || nextThemeVar !== curThemeVar) {
                applyTheme(data.prefs.theme, nextThemeVar, true);
              }
            }
            if (data.prefs.favorites && typeof data.prefs.favorites === 'object') {
              const remFav = typeof normalizeFavoritesObj === 'function' ? normalizeFavoritesObj(data.prefs.favorites) : data.prefs.favorites;
              const locFav = state.favorites || (typeof loadFavorites === 'function' ? loadFavorites() : { songIds: [], playlistIds: [], queues: [] });
              const mergedSongs = Array.from(new Set([...(locFav.songIds || []), ...(remFav.songIds || [])]));
              const mergedPls = Array.from(new Set([...(locFav.playlistIds || []), ...(remFav.playlistIds || [])]));
              const qMap = new Map();
              [...(remFav.queues || []), ...(locFav.queues || [])].forEach(q => {
                if (q && q.id) qMap.set(q.id, q);
              });
              state.favorites = { songIds: mergedSongs, playlistIds: mergedPls, queues: Array.from(qMap.values()) };
              if (typeof saveFavorites === 'function') saveFavorites(true);
            }
            if (Array.isArray(data.prefs.customTabs)) {
              const remTabs = typeof normalizeCustomTabsList === 'function' ? normalizeCustomTabsList(data.prefs.customTabs) : [];
              const locTabs = Array.isArray(state.customTabs) ? state.customTabs : (typeof loadCustomTabs === 'function' ? loadCustomTabs() : []);
              const tMap = new Map();
              remTabs.forEach(t => tMap.set(t.id, t));
              locTabs.forEach(t => tMap.set(t.id, t));
              state.customTabs = Array.from(tMap.values()).slice(0, 20);
              if (typeof saveCustomTabs === 'function') saveCustomTabs(true);
            }
                        if (data.prefs.themeAccent && THEME_ACCENTS.includes(data.prefs.themeAccent) && data.prefs.themeAccent !== getThemeAccent()) {
              applyThemeAccent(data.prefs.themeAccent, false);
            }
            if (typeof data.prefs.showChordDiagrams === 'boolean') {
              state.showChordDiagrams = data.prefs.showChordDiagrams;
            }
            if (data.prefs.chordDiagramsPosition === 'scroll' || data.prefs.chordDiagramsPosition === 'fixed') {
              state.chordDiagramsPosition = data.prefs.chordDiagramsPosition;
            }
            if (typeof data.prefs.fontSize === 'number' && data.prefs.fontSize >= 10 && data.prefs.fontSize <= 28) {
              state.fontSize = Math.round(data.prefs.fontSize * 2) / 2;
              state.maxAllowedFontSize = state.fontSize;
            }
            if (data.prefs.chordDiagramsLayout === 'strip' || data.prefs.chordDiagramsLayout === 'grid') {
              state.chordDiagramsLayout = data.prefs.chordDiagramsLayout;
            }
            if (typeof data.prefs.chordDiagramsScale === 'number' && data.prefs.chordDiagramsScale >= 0.6 && data.prefs.chordDiagramsScale <= 1) {
              state.chordDiagramsScale = Math.round(data.prefs.chordDiagramsScale * 20) / 20;
              document.documentElement.style.setProperty('--chord-diag-scale', String(state.chordDiagramsScale));
            }
            if (typeof data.prefs.chordDiagramsTwoRows === 'boolean') {
              state.chordDiagramsTwoRows = data.prefs.chordDiagramsTwoRows;
            }
            if (typeof data.prefs.leftHandedChords === 'boolean') {
              state.leftHandedChords = data.prefs.leftHandedChords;
            }
            if (typeof data.prefs.simplifyAll === 'boolean') {
              state.simplifyAll = data.prefs.simplifyAll;
            }
            if (typeof data.prefs.hideIntroAll === 'boolean') {
              state.hideIntroAll = data.prefs.hideIntroAll;
            }
            if (typeof data.prefs.hideTabsAll === 'boolean') {
              state.hideTabsAll = data.prefs.hideTabsAll;
            }
            if (typeof data.prefs.hideChordsAll === 'boolean') {
              state.hideChordsAll = data.prefs.hideChordsAll;
            }
            if (typeof data.prefs.hideSectionsAll === 'boolean') {
              state.hideSectionsAll = data.prefs.hideSectionsAll;
            }
            if (typeof data.prefs.hideHeaderAll === 'boolean') {
              state.hideHeaderAll = data.prefs.hideHeaderAll;
            }
            if (typeof data.prefs.hideHeaderOnScrollAll === 'boolean') {
              state.hideHeaderOnScrollAll = data.prefs.hideHeaderOnScrollAll;
            }
            if (data.prefs.playlistPrefs && typeof data.prefs.playlistPrefs === 'object') {
              state.playlistPrefs = Object.assign({}, loadPlaylistPrefs(), data.prefs.playlistPrefs);
              try { localStorage.setItem(PLAYLIST_PREFS_KEY, JSON.stringify(state.playlistPrefs)); } catch (e) {}
            }
            if (data.prefs.stagePrefs && typeof data.prefs.stagePrefs === 'object') {
              state.stagePrefs = Object.assign({}, loadStagePrefs(), data.prefs.stagePrefs);
              if (typeof saveStagePrefs === 'function') saveStagePrefs(true);
              if (typeof syncStageModeUI === 'function') syncStageModeUI();
            }
            saveFontPrefs();
          }
          const afterSnap = JSON.stringify({
            songs: state.songs,
            playlists: state.playlists,
            homePrefs: state.homePrefs,
            playerPrefs: state.playerPrefs
          });
          if (afterSnap !== prevSnap) {
            saveData(true);
            renderHome({ skipEntryAnim: true });
          }
          if (gdriveState.hasSyncError) {
            setGoogleDriveError(false, '');
          }
          recordGoogleDriveSync();
          if (mergeRes.needsPushBack || prefsNeedsPushBack) {
            scheduleGoogleDriveSave();
          }
          return true;
        }
      } catch (e) {
        notifyDriveFailure('Falha ao sincronizar com o Google Drive.', !!showFeedback);
      }
      return false;
    }

    // ARMAZENAMENTO PRINCIPAL EM INDEXEDDB (COM MIGRAÇÃO AUTOMÁTICA DO LOCALSTORAGE)
    const CifraMasterIDB = {
      dbName: 'ciframaster_db',
      storeName: 'kv',
      _dbPromise: null,
      open() {
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        if (this._dbPromise) return this._dbPromise;
        this._dbPromise = new Promise((resolve) => {
          try {
            const req = indexedDB.open(this.dbName, 1);
            req.onupgradeneeded = (ev) => {
              const db = ev.target.result;
              if (!db.objectStoreNames.contains(this.storeName)) {
                db.createObjectStore(this.storeName);
              }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
          } catch (e) {
            resolve(null);
          }
        });
        return this._dbPromise;
      },
      async get(key) {
        const db = await this.open();
        if (!db) return null;
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(this.storeName, 'readonly');
            const req = tx.objectStore(this.storeName).get(key);
            req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
            req.onerror = () => resolve(null);
          } catch (e) {
            resolve(null);
          }
        });
      },
      async set(key, value) {
        const db = await this.open();
        if (!db) return false;
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(this.storeName, 'readwrite');
            tx.objectStore(this.storeName).put(value, key);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
      }
    };

    async function loadData() {
      loadGoogleDriveSession();
      try {
        const idbHomePrefs = await CifraMasterIDB.get(HOME_PREFS_KEY);
        if (idbHomePrefs && typeof idbHomePrefs === 'object') {
          const curHp = state.homePrefs || loadHomePrefs();
          const curTs = Number(curHp.updatedAt || 0);
          const idbTs = Number(idbHomePrefs.updatedAt || 0);
          const hasLocal = !!localStorage.getItem(HOME_PREFS_KEY);
          if (!hasLocal || idbTs > curTs) {
            state.homePrefs = Object.assign({}, curHp, idbHomePrefs, {
              sectionOrder: sanitizeHomeSectionOrder(idbHomePrefs.sectionOrder),
              updatedAt: idbTs
            });
            saveHomePrefs(true);
          }
        }
      } catch (e) {}
      try {
        let parsed = null;
        const idbData = await CifraMasterIDB.get(STORAGE_KEY);
        if (idbData && typeof idbData === 'object' && Array.isArray(idbData.songs)) {
          parsed = idbData;
        } else {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.songs)) {
              CifraMasterIDB.set(STORAGE_KEY, {
                songs: parsed.songs,
                playlists: Array.isArray(parsed.playlists) ? parsed.playlists : []
              }).catch(() => {});
            }
          }
        }
        if (!parsed) {
          const def = createDefaultData();
          state.songs = def.songs;
          state.playlists = def.playlists;
          saveData(true);
          if (hasValidGoogleToken()) {
            await syncFromGoogleDrive(false);
          }
          return;
        }
        state.songs = (Array.isArray(parsed.songs) ? parsed.songs : []).map(ensureSongOriginals);
        state.playlists = Array.isArray(parsed.playlists) ? parsed.playlists : [];
      } catch (e) {
        const def = createDefaultData();
        state.songs = def.songs;
        state.playlists = def.playlists;
      }
    }

    let _idbSaveTimer = null;
    function saveData(skipRemote) {
      const payload = {
        songs: state.songs,
        playlists: state.playlists
      };
      let lsSaved = false;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        lsSaved = true;
      } catch (e) {
        // Se o repertório ultrapassar a cota de ~5MB do localStorage, o IndexedDB segura com folga
      }
      clearTimeout(_idbSaveTimer);
      _idbSaveTimer = setTimeout(() => {
        CifraMasterIDB.set(STORAGE_KEY, payload).then((ok) => {
          if (!ok && !lsSaved) {
            showToast('Erro ao salvar no navegador.', 'error');
          }
        });
      }, 40);
      if (!skipRemote) {
        scheduleGoogleDriveSave();
      }
    }

    function restoreExamples() {
      let added = 0;
      for (const ex of EXAMPLE_SONGS) {
        if (!state.songs.some(s => s.id === ex.id)) {
          state.songs.push({ ...ex });
          added++;
        }
      }
      if (!state.playlists.some(p => p.id === 'pl-acustico')) {
        state.playlists.unshift({
          id: 'pl-acustico',
          name: 'Repertório Acústico',
          songIds: ['ex-tempo-perdido', 'ex-anna-julia', 'ex-anunciacao']
        });
      }
      saveData();
      renderHome();
      showToast(added > 0 ? `${added} músicas de exemplo restauradas!` : 'Todas as músicas de exemplo já estão no repertório.');
    }

    // THEME
    const CIFRA_FONTS = {
      roboto: "'Roboto Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace",
      jetbrains: "'JetBrains Mono', 'Roboto Mono', monospace",
      fira: "'Fira Code', 'Roboto Mono', monospace",
      courier: "'Courier Prime', 'Courier New', monospace",
      source: "'Source Code Pro', 'Roboto Mono', monospace"
    };

    function applyFontFamily(key) {
      const k = CIFRA_FONTS[key] ? key : 'roboto';
      state.fontFamily = k;
      document.documentElement.style.setProperty('--user-cifra-font', CIFRA_FONTS[k]);
    }

    function loadFontPrefs() {
      try {
        const raw = localStorage.getItem(FONT_PREFS_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && typeof p.size === 'number' && p.size >= 10 && p.size <= 28) {
            state.fontSize = Math.round(p.size * 2) / 2;
          }
          if (p && typeof p.weight === 'number' && p.weight >= 100 && p.weight <= 700) {
            state.fontWeight = Math.round(p.weight / 50) * 50;
          }
          if (p && typeof p.family === 'string' && CIFRA_FONTS[p.family]) {
            state.fontFamily = p.family;
          }
          if (p && p.colors && typeof p.colors === 'object') {
            ['lyrics', 'chords', 'sections'].forEach(k => {
              const v = typeof p.colors[k] === 'string' ? p.colors[k].trim() : '';
              if (/^#[0-9a-fA-F]{3,8}$/.test(v)) state.fontColors[k] = v;
            });
          }
          if (p && typeof p.showChordDiagrams === 'boolean') {
            state.showChordDiagrams = p.showChordDiagrams;
          }
          if (p && (p.chordDiagramsPosition === 'scroll' || p.chordDiagramsPosition === 'fixed')) {
            state.chordDiagramsPosition = p.chordDiagramsPosition;
          }
          if (p && (p.chordDiagramsLayout === 'strip' || p.chordDiagramsLayout === 'grid')) {
            state.chordDiagramsLayout = p.chordDiagramsLayout;
          }
          if (p && typeof p.chordDiagramsScale === 'number' && p.chordDiagramsScale >= 0.6 && p.chordDiagramsScale <= 1) {
            state.chordDiagramsScale = Math.round(p.chordDiagramsScale * 20) / 20;
          }
          if (p && typeof p.chordDiagramsTwoRows === 'boolean') {
            state.chordDiagramsTwoRows = p.chordDiagramsTwoRows;
          }
          if (p && typeof p.leftHandedChords === 'boolean') {
            state.leftHandedChords = p.leftHandedChords;
          }
          if (p && typeof p.simplifyAll === 'boolean') {
            state.simplifyAll = p.simplifyAll;
          }
          if (p && typeof p.hideIntroAll === 'boolean') {
            state.hideIntroAll = p.hideIntroAll;
          }
          if (p && typeof p.hideTabsAll === 'boolean') {
            state.hideTabsAll = p.hideTabsAll;
          }
          if (p && typeof p.hideChordsAll === 'boolean') {
            state.hideChordsAll = p.hideChordsAll;
          }
          if (p && typeof p.hideSectionsAll === 'boolean') {
            state.hideSectionsAll = p.hideSectionsAll;
          }
          if (p && typeof p.hideHeaderAll === 'boolean') {
            state.hideHeaderAll = p.hideHeaderAll;
          }
          if (p && typeof p.hideHeaderOnScrollAll === 'boolean') {
            state.hideHeaderOnScrollAll = p.hideHeaderOnScrollAll;
          }
        }
      } catch (e) {}
      applyFontFamily(state.fontFamily);
      applyReaderColors();
      const diagSc = Number.isFinite(Number(state.chordDiagramsScale)) ? Math.max(0.6, Math.min(1, Math.round(Number(state.chordDiagramsScale) * 20) / 20)) : 1;
      state.chordDiagramsScale = diagSc;
      document.documentElement.style.setProperty('--chord-diag-scale', String(diagSc));
    }

    function saveFontPrefs() {
      try {
        localStorage.setItem(FONT_PREFS_KEY, JSON.stringify({
          size: state.fontSize,
          weight: state.fontWeight,
          family: state.fontFamily || 'roboto',
          colors: state.fontColors,
          showChordDiagrams: state.showChordDiagrams !== false,
          chordDiagramsPosition: state.chordDiagramsPosition === 'fixed' ? 'fixed' : 'scroll',
          chordDiagramsLayout: state.chordDiagramsLayout === 'grid' ? 'grid' : 'strip',
          chordDiagramsScale: Number.isFinite(Number(state.chordDiagramsScale)) ? Math.max(0.6, Math.min(1, Math.round(Number(state.chordDiagramsScale) * 20) / 20)) : 1,
          chordDiagramsTwoRows: !!state.chordDiagramsTwoRows,
            leftHandedChords: !!state.leftHandedChords,
          simplifyAll: !!state.simplifyAll,
          hideIntroAll: !!state.hideIntroAll,
          hideTabsAll: !!state.hideTabsAll,
          hideChordsAll: !!state.hideChordsAll,
          hideSectionsAll: !!state.hideSectionsAll,
          hideHeaderAll: !!state.hideHeaderAll,
          hideHeaderOnScrollAll: !!state.hideHeaderOnScrollAll
        }));
      } catch (e) {}
    }

    const MAX_RECENT_SONGS = 20;
    const QUEUE_RECENT_MIGRATED_KEY = 'ciframaster_queue_recent_migrated_v1';

    function normalizeRecentResume(rs) {
      if (!rs || typeof rs !== 'object' || !rs.songId) return null;
      return {
        songId: String(rs.songId),
        playlistIdx: Math.max(0, Number(rs.playlistIdx) || 0),
        sequenceEnabled: !!rs.sequenceEnabled,
        shuffleEnabled: !!rs.shuffleEnabled,
        shuffleOrder: Array.isArray(rs.shuffleOrder) ? rs.shuffleOrder.map(Number).filter(Number.isFinite) : [],
        shufflePos: Math.max(0, Number(rs.shufflePos) || 0),
        liveKey: rs.liveKey ? String(rs.liveKey) : '',
        liveCapo: Math.max(0, Math.min(11, Number(rs.liveCapo) || 0)),
        scrollSpeed: Number.isFinite(Number(rs.scrollSpeed)) ? Number(rs.scrollSpeed) : 3,
        scrollTop: Math.max(0, Number(rs.scrollTop) || 0),
        savedAt: Number(rs.savedAt) || Date.now()
      };
    }

    function normalizeRecentEntry(raw) {
      if (!raw) return null;
      if (typeof raw === 'string') {
        const clean = raw.trim();
        return clean ? { type: 'song', id: clean } : null;
      }
      if (typeof raw !== 'object') return null;
      if (raw.type === 'song' && raw.id) {
        return { type: 'song', id: String(raw.id) };
      }
      if (raw.type === 'playlist' && raw.id) {
        const out = {
          type: 'playlist',
          id: String(raw.id),
          mode: raw.mode === 'shuf' ? 'shuf' : (raw.mode === 'seq' ? 'seq' : '')
        };
        const rs = normalizeRecentResume(raw.resumeState);
        if (rs) out.resumeState = rs;
        return out;
      }
      if (raw.type === 'queue' && Array.isArray(raw.songIds) && raw.songIds.length) {
        const cleanIds = raw.songIds.filter(Boolean).map(String);
        if (!cleanIds.length) return null;
        const out = {
          type: 'queue',
          id: String(raw.id || raw.queueId || ('q-' + Date.now().toString(36))),
          name: String(raw.name || 'Fila de reprodução').trim() || 'Fila de reprodução',
          nameEdited: !!raw.nameEdited,
          sourcePlaylistId: raw.sourcePlaylistId ? String(raw.sourcePlaylistId) : null,
          sourcePlaylistName: raw.sourcePlaylistName ? String(raw.sourcePlaylistName) : '',
          songIds: cleanIds,
          mode: raw.mode === 'shuf' ? 'shuf' : (raw.mode === 'seq' ? 'seq' : '')
        };
        const rs = normalizeRecentResume(raw.resumeState);
        if (rs) out.resumeState = rs;
        return out;
      }
      return null;
    }

    function getRecentEntryKey(entry) {
      const n = normalizeRecentEntry(entry);
      if (!n) return '';
      return `${n.type}:${n.id}`;
    }

    function _persistRecentLists() {
      try {
        localStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(state.recentSongIds || []));
      } catch (e) {}
      if (state.stageMode) {
        try {
          localStorage.setItem(STAGE_RECENT_SONGS_KEY, JSON.stringify(state.stageRecentSongIds || []));
        } catch (e) {}
      }
    }

    function _dedupeRecentInsert(list, entry) {
      const norm = normalizeRecentEntry(entry);
      if (!norm) return Array.isArray(list) ? list : [];
      const key = getRecentEntryKey(norm);
      const queueSig = norm.type === 'queue'
        ? `${norm.name.toLowerCase()}::${norm.songIds.join(',')}`
        : '';
      let prevResume = null;
      const filtered = (Array.isArray(list) ? list : [])
        .map(normalizeRecentEntry)
        .filter(item => {
          if (!item) return false;
          const sameKey = getRecentEntryKey(item) === key;
          const sameSig = !!(queueSig && item.type === 'queue' && `${item.name.toLowerCase()}::${item.songIds.join(',')}` === queueSig);
          if (sameKey || sameSig) {
            if (!prevResume && item.resumeState) prevResume = item.resumeState;
            return false;
          }
          return true;
        });
      if (!norm.resumeState && prevResume) {
        norm.resumeState = prevResume;
      }
      return [norm, ...filtered].slice(0, MAX_RECENT_SONGS);
    }

    function recordRecentEntry(entry) {
      const norm = normalizeRecentEntry(entry);
      if (!norm) return;
      state.recentSongIds = _dedupeRecentInsert(state.recentSongIds, norm);
      if (state.stageMode) {
        state.stageRecentSongIds = _dedupeRecentInsert(state.stageRecentSongIds, norm);
      }
      _persistRecentLists();
    }

    function loadRecentSongs() {
      try {
        const raw = localStorage.getItem(RECENT_SONGS_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            state.recentSongIds = arr.map(normalizeRecentEntry).filter(Boolean).slice(0, MAX_RECENT_SONGS);
          }
        }
      } catch (e) {}
      // Migração única: se já havia uma fila ativa antes da remoção do card separado, inclui em Últimas tocadas
      try {
        if (localStorage.getItem(QUEUE_RECENT_MIGRATED_KEY) !== '1') {
          const q = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
          if (q && Array.isArray(q.songIds) && q.songIds.length > 0) {
            const qId = q.queueId || ('q-' + (Number(q.createdAt) || Date.now()).toString(36));
            state.recentSongIds = _dedupeRecentInsert(state.recentSongIds, {
              type: 'queue',
              id: qId,
              name: q.name || 'Fila de reprodução',
              nameEdited: !!q.nameEdited,
              sourcePlaylistId: q.sourcePlaylistId || null,
              sourcePlaylistName: q.sourcePlaylistName || '',
              songIds: [...q.songIds],
              mode: ''
            });
            localStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(state.recentSongIds));
          }
          localStorage.setItem(QUEUE_RECENT_MIGRATED_KEY, '1');
        }
      } catch (e) {}
      try {
        const rawStage = localStorage.getItem(STAGE_RECENT_SONGS_KEY);
        if (rawStage && state.stageMode) {
          const arrStage = JSON.parse(rawStage);
          if (Array.isArray(arrStage)) {
            state.stageRecentSongIds = arrStage.map(normalizeRecentEntry).filter(Boolean).slice(0, MAX_RECENT_SONGS);
          }
        } else {
          state.stageRecentSongIds = [];
        }
      } catch (e) { state.stageRecentSongIds = []; }
      try {
        const rawPl = localStorage.getItem(RECENT_PLAYLISTS_KEY);
        if (rawPl) {
          const arrPl = JSON.parse(rawPl);
          if (Array.isArray(arrPl)) state.recentPlaylistIds = arrPl.slice(0, 20);
        }
      } catch (e) {}
      try {
        const rawSu = localStorage.getItem(STYLE_USAGE_KEY);
        if (rawSu) {
          const obj = JSON.parse(rawSu);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) state.styleUsage = obj;
        }
      } catch (e) {}
      try {
        const rawPu = localStorage.getItem(PLAYLIST_USAGE_KEY);
        if (rawPu) {
          const obj = JSON.parse(rawPu);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) state.playlistUsage = obj;
        }
      } catch (e) {}
    }

    function recordStyleUsage(styleName) {
      const st = (styleName || '').trim();
      if (!st || st === 'Todas' || st === 'Playlists' || st === 'Setlists') return;
      const prev = state.styleUsage[st] || { count: 0, lastUsed: 0 };
      state.styleUsage[st] = { count: (prev.count || 0) + 1, lastUsed: Date.now() };
      try {
        localStorage.setItem(STYLE_USAGE_KEY, JSON.stringify(state.styleUsage));
      } catch (e) {}
    }

    function resetStageRecentSongs() {
      state.stageRecentSongIds = [];
      try {
        localStorage.removeItem(STAGE_RECENT_SONGS_KEY);
      } catch (e) {}
    }

    function recordRecentSong(songId) {
      if (!songId) return;
      recordRecentEntry({ type: 'song', id: songId });
      const song = state.songs.find(s => s.id === songId);
      if (song) recordStyleUsage(song.style || 'Outros');
    }

    function recordRecentPlaylistPlayback(plId, mode) {
      if (!plId || (typeof QUEUE_PLAYLIST_ID !== 'undefined' && plId === QUEUE_PLAYLIST_ID) || plId === '__custom_queue__') return;
      recordRecentEntry({
        type: 'playlist',
        id: plId,
        mode: mode === 'shuf' ? 'shuf' : (mode === 'seq' ? 'seq' : '')
      });
    }

    function recordRecentQueuePlayback(queueObj, mode) {
      if (!queueObj || !Array.isArray(queueObj.songIds) || !queueObj.songIds.length) return;
      const qId = queueObj.queueId || ('q-' + (Number(queueObj.createdAt) || Date.now()).toString(36));
      recordRecentEntry({
        type: 'queue',
        id: qId,
        name: queueObj.name || 'Fila de reprodução',
        nameEdited: !!queueObj.nameEdited,
        sourcePlaylistId: queueObj.sourcePlaylistId || null,
        sourcePlaylistName: queueObj.sourcePlaylistName || '',
        songIds: [...queueObj.songIds],
        mode: mode === 'shuf' ? 'shuf' : (mode === 'seq' ? 'seq' : '')
      });
    }

    function updateRecentQueueEntry(queueObj) {
      if (!queueObj || !queueObj.queueId) return;
      const patchList = (list) => (Array.isArray(list) ? list : []).map(raw => {
        const item = normalizeRecentEntry(raw);
        if (!item) return null;
        if (item.type === 'queue' && item.id === String(queueObj.queueId)) {
          return {
            ...item,
            name: String(queueObj.name || item.name || 'Fila de reprodução').trim() || 'Fila de reprodução',
            nameEdited: !!queueObj.nameEdited,
            sourcePlaylistId: queueObj.sourcePlaylistId || item.sourcePlaylistId || null,
            sourcePlaylistName: queueObj.sourcePlaylistName || item.sourcePlaylistName || '',
            songIds: Array.isArray(queueObj.songIds) ? [...queueObj.songIds] : item.songIds
          };
        }
        return item;
      }).filter(Boolean);
      state.recentSongIds = patchList(state.recentSongIds);
      if (state.stageMode) state.stageRecentSongIds = patchList(state.stageRecentSongIds);
      _persistRecentLists();
    }

    function removeRecentEntryByKey(entryKey, forStageOnly) {
      if (!entryKey) return;
      const filterOut = (list) => (Array.isArray(list) ? list : [])
        .map(normalizeRecentEntry)
        .filter(item => item && getRecentEntryKey(item) !== entryKey);
      if (forStageOnly) {
        state.stageRecentSongIds = filterOut(state.stageRecentSongIds);
        try { localStorage.setItem(STAGE_RECENT_SONGS_KEY, JSON.stringify(state.stageRecentSongIds)); } catch (e) {}
      } else {
        state.recentSongIds = filterOut(state.recentSongIds);
        try { localStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(state.recentSongIds)); } catch (e) {}
      }
    }

    function pruneDeletedFromRecent(opts) {
      const delSongId = opts && opts.songId ? String(opts.songId) : '';
      const delPlId = opts && opts.playlistId ? String(opts.playlistId) : '';
      const cleanList = (list) => (Array.isArray(list) ? list : [])
        .map(normalizeRecentEntry)
        .map(item => {
          if (!item) return null;
          if (delSongId && item.type === 'song' && item.id === delSongId) return null;
          if (delPlId && item.type === 'playlist' && item.id === delPlId) return null;
          if (delSongId && item.type === 'queue') {
            const kept = item.songIds.filter(id => id !== delSongId);
            return kept.length ? { ...item, songIds: kept } : null;
          }
          return item;
        })
        .filter(Boolean);
      state.recentSongIds = cleanList(state.recentSongIds);
      state.stageRecentSongIds = cleanList(state.stageRecentSongIds);
      _persistRecentLists();
      if (typeof pruneDeletedFromFavorites === 'function') pruneDeletedFromFavorites(opts);
      if (typeof pruneDeletedFromCustomTabs === 'function') pruneDeletedFromCustomTabs(opts);
    }

    function saveRecentEntryResumeState(type, id, resumeObj) {
      if (!type || !id) return;
      const cleanResume = normalizeRecentResume(resumeObj);
      if (!cleanResume) return;
      const targetKey = `${type}:${id}`;
      const patch = (list) => (Array.isArray(list) ? list : []).map(raw => {
        const item = normalizeRecentEntry(raw);
        if (!item) return null;
        if (getRecentEntryKey(item) === targetKey) {
          return {
            ...item,
            mode: cleanResume.shuffleEnabled ? 'shuf' : (cleanResume.sequenceEnabled ? 'seq' : (item.mode || '')),
            resumeState: cleanResume
          };
        }
        return item;
      }).filter(Boolean);
      state.recentSongIds = patch(state.recentSongIds);
      if (state.stageMode) state.stageRecentSongIds = patch(state.stageRecentSongIds);
      _persistRecentLists();
    }

    // FAVORITAS (SETLISTS, FILAS E MÚSICAS)
    function saveFavorites(skipRemote) {
      state.favorites = typeof normalizeFavoritesObj === 'function'
        ? normalizeFavoritesObj(state.favorites)
        : (state.favorites || { songIds: [], playlistIds: [], queues: [] });
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
      } catch (e) {}
      if (!skipRemote && typeof scheduleGoogleDriveSave === 'function') {
        scheduleGoogleDriveSave();
      }
    }

    function isFavoriteSong(songId) {
      const f = state.favorites || { songIds: [] };
      return !!(songId && Array.isArray(f.songIds) && f.songIds.includes(String(songId)));
    }

    function toggleFavoriteSong(songId) {
      if (!songId) return false;
      const id = String(songId);
      const f = state.favorites || (state.favorites = loadFavorites());
      const had = f.songIds.includes(id);
      if (had) f.songIds = f.songIds.filter(x => x !== id);
      else f.songIds = [id, ...f.songIds];
      saveFavorites(false);
      return !had;
    }

    function isFavoritePlaylist(plId) {
      const f = state.favorites || { playlistIds: [] };
      return !!(plId && Array.isArray(f.playlistIds) && f.playlistIds.includes(String(plId)));
    }

    function toggleFavoritePlaylist(plId) {
      if (!plId) return false;
      const id = String(plId);
      const f = state.favorites || (state.favorites = loadFavorites());
      const had = f.playlistIds.includes(id);
      if (had) f.playlistIds = f.playlistIds.filter(x => x !== id);
      else f.playlistIds = [id, ...f.playlistIds];
      saveFavorites(false);
      return !had;
    }

    function isFavoriteQueue(queueId) {
      const f = state.favorites || { queues: [] };
      return !!(queueId && Array.isArray(f.queues) && f.queues.some(q => q && q.id === String(queueId)));
    }

    function toggleFavoriteQueue(queueObj) {
      if (!queueObj) return false;
      const qId = String(queueObj.id || queueObj.queueId || '');
      if (!qId) return false;
      const f = state.favorites || (state.favorites = loadFavorites());
      const had = f.queues.some(q => q && q.id === qId);
      if (had) {
        f.queues = f.queues.filter(q => q && q.id !== qId);
      } else {
        const cleanIds = Array.isArray(queueObj.songIds)
          ? queueObj.songIds.filter(id => state.songs.some(s => s.id === id))
          : [];
        if (!cleanIds.length) return false;
        f.queues = [{
          id: qId,
          name: String(queueObj.name || 'Fila de reprodução').trim() || 'Fila de reprodução',
          nameEdited: !!queueObj.nameEdited,
          sourcePlaylistId: queueObj.sourcePlaylistId ? String(queueObj.sourcePlaylistId) : null,
          sourcePlaylistName: queueObj.sourcePlaylistName ? String(queueObj.sourcePlaylistName) : '',
          songIds: cleanIds,
          createdAt: Number(queueObj.createdAt) || Date.now()
        }, ...f.queues];
      }
      saveFavorites(false);
      return !had;
    }

    function updateFavoriteQueueEntry(queueObj) {
      if (!queueObj || !queueObj.queueId) return;
      const qId = String(queueObj.queueId);
      const f = state.favorites;
      if (!f || !Array.isArray(f.queues) || !f.queues.some(q => q && q.id === qId)) return;
      const cleanIds = Array.isArray(queueObj.songIds) ? [...queueObj.songIds] : [];
      if (!cleanIds.length) {
        f.queues = f.queues.filter(q => q && q.id !== qId);
      } else {
        f.queues = f.queues.map(q => (q && q.id === qId) ? {
          ...q,
          name: String(queueObj.name || q.name || 'Fila de reprodução').trim() || 'Fila de reprodução',
          nameEdited: !!queueObj.nameEdited,
          sourcePlaylistId: queueObj.sourcePlaylistId || q.sourcePlaylistId || null,
          sourcePlaylistName: queueObj.sourcePlaylistName || q.sourcePlaylistName || '',
          songIds: cleanIds
        } : q);
      }
      saveFavorites(false);
    }

    function pruneDeletedFromFavorites(opts) {
      const f = state.favorites;
      if (!f) return;
      const delSongId = opts && opts.songId ? String(opts.songId) : '';
      const delPlId = opts && opts.playlistId ? String(opts.playlistId) : '';
      let changed = false;
      if (delSongId && Array.isArray(f.songIds) && f.songIds.includes(delSongId)) {
        f.songIds = f.songIds.filter(id => id !== delSongId);
        changed = true;
      }
      if (delPlId && Array.isArray(f.playlistIds) && f.playlistIds.includes(delPlId)) {
        f.playlistIds = f.playlistIds.filter(id => id !== delPlId);
        changed = true;
      }
      if (delSongId && Array.isArray(f.queues)) {
        const nextQ = f.queues.map(q => {
          if (!q || !Array.isArray(q.songIds)) return null;
          const kept = q.songIds.filter(id => id !== delSongId);
          if (kept.length !== q.songIds.length) changed = true;
          return kept.length ? { ...q, songIds: kept } : null;
        }).filter(Boolean);
        f.queues = nextQ;
      }
      if (changed) saveFavorites(true);
    }

    function saveCustomTabs(skipRemote) {
      state.customTabs = typeof normalizeCustomTabsList === 'function'
        ? normalizeCustomTabsList(state.customTabs)
        : (Array.isArray(state.customTabs) ? state.customTabs : []);
      try {
        localStorage.setItem(CUSTOM_TABS_KEY, JSON.stringify(state.customTabs));
      } catch (e) {}
      if (!skipRemote && typeof scheduleGoogleDriveSave === 'function') {
        scheduleGoogleDriveSave();
      }
    }

    function pruneDeletedFromCustomTabs(opts) {
      if (!Array.isArray(state.customTabs) || !state.customTabs.length) return;
      const delSongId = opts && opts.songId ? String(opts.songId) : '';
      const delPlId = opts && opts.playlistId ? String(opts.playlistId) : '';
      let changed = false;
      state.customTabs = state.customTabs.map(t => {
        if (!t) return t;
        let next = t;
        if (delSongId && Array.isArray(t.songIds) && t.songIds.includes(delSongId)) {
          next = { ...next, songIds: t.songIds.filter(id => id !== delSongId) };
          changed = true;
        }
        if (delPlId && Array.isArray(t.playlistIds) && t.playlistIds.includes(delPlId)) {
          next = { ...next, playlistIds: t.playlistIds.filter(id => id !== delPlId) };
          changed = true;
        }
        return next;
      });
      if (changed) saveCustomTabs(true);
    }

    function recordRecentPlaylist(plId) {
      if (!plId || (typeof QUEUE_PLAYLIST_ID !== 'undefined' && plId === QUEUE_PLAYLIST_ID) || plId === '__custom_queue__') return;
      state.recentPlaylistIds = [plId, ...state.recentPlaylistIds.filter(id => id !== plId)].slice(0, 20);
      const prev = state.playlistUsage[plId] || { count: 0, lastUsed: 0 };
      state.playlistUsage[plId] = { count: (prev.count || 0) + 1, lastUsed: Date.now() };
      try {
        localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds));
        localStorage.setItem(PLAYLIST_USAGE_KEY, JSON.stringify(state.playlistUsage));
      } catch (e) {}
    }

    const THEME_DARK_VARIANT_KEY = 'ciframaster_theme_dark_variant';
    const THEME_LIGHT_VARIANT_KEY = 'ciframaster_theme_light_variant';
    const THEME_ACCENT_KEY = 'ciframaster_accent';
    const THEME_ACCENTS = ['amber', 'amber-soft', 'amber-mist', 'sky', 'teal', 'rose', 'violet', 'slate', 'mono'];
    const THEME_LEGACY_ACCENTS = { cyan: 'sky', green: 'teal', coral: 'rose' };
    const THEME_LEGACY_VARIANTS = {
      dark: { grafite: 'obsidian', ardosia: 'noturno', carvao: 'suave', altocontraste: 'amoled' },
      light: { classico: 'claro', papel: 'areia', suave: 'nuvem', gelo: 'nuvem' }
    };
    const THEME_VARIANTS = {
      dark: {
        obsidian: { label: 'Obsidiana',    bg: '#09090b' },
        amoled:   { label: 'AMOLED',       bg: '#000000' },
        suave:    { label: 'Escuro Suave', bg: '#14151a' },
        noturno:  { label: 'Noturno',      bg: '#0e131b' }
      },
      light: {
        claro: { label: 'Claro', bg: '#f5f5f7' },
        areia: { label: 'Areia', bg: '#f5f1ea' },
        nuvem: { label: 'Nuvem', bg: '#ebedf2' }
      }
    };

    function getDefaultThemeVariant(mode) {
      return mode === 'light' ? 'claro' : 'obsidian';
    }

    function normalizeThemeVariant(mode, rawVariant) {
      const m = mode === 'light' ? 'light' : 'dark';
      const mapped = (THEME_LEGACY_VARIANTS[m] && THEME_LEGACY_VARIANTS[m][rawVariant]) || rawVariant;
      return (THEME_VARIANTS[m] && THEME_VARIANTS[m][mapped]) ? mapped : getDefaultThemeVariant(m);
    }

    function normalizeThemeAccent(rawAccent) {
      const mapped = THEME_LEGACY_ACCENTS[rawAccent] || rawAccent;
      return THEME_ACCENTS.includes(mapped) ? mapped : 'amber';
    }

    function getThemeVariant(mode) {
      const m = mode === 'light' ? 'light' : 'dark';
      const key = m === 'light' ? THEME_LIGHT_VARIANT_KEY : THEME_DARK_VARIANT_KEY;
      let saved = '';
      try { saved = localStorage.getItem(key) || ''; } catch (e) {}
      return normalizeThemeVariant(m, saved);
    }

    function updateThemeColorMeta(theme, variant) {
      const m = theme === 'light' ? 'light' : 'dark';
      const v = normalizeThemeVariant(m, variant || getThemeVariant(m));
      const bg = (THEME_VARIANTS[m] && THEME_VARIANTS[m][v] && THEME_VARIANTS[m][v].bg) || (m === 'light' ? '#f5f5f7' : '#09090b');
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', bg);
    }

    function syncThemeIcon(theme) {
      const btn = $('btn-header-toggle-theme');
      if (!btn) return;
      const isDark = (theme || document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
      if (isDark) {
        btn.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
        btn.title = 'Mudar para modo claro';
        btn.setAttribute('aria-label', 'Mudar para modo claro');
      } else {
        btn.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
        btn.title = 'Mudar para modo escuro';
        btn.setAttribute('aria-label', 'Mudar para modo escuro');
      }
    }

    function applyTheme(mode, variant, silent) {
      const m = mode === 'light' ? 'light' : 'dark';
      const v = variant ? normalizeThemeVariant(m, variant) : getThemeVariant(m);
      document.documentElement.setAttribute('data-theme', m);
      document.documentElement.setAttribute('data-theme-variant', v);
      updateThemeColorMeta(m, v);
      syncThemeIcon(m);
      try {
        localStorage.setItem(THEME_KEY, m);
        localStorage.setItem(m === 'light' ? THEME_LIGHT_VARIANT_KEY : THEME_DARK_VARIANT_KEY, v);
      } catch (e) {}
      if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
    }

    function getThemeAccent() {
      let saved = '';
      try { saved = localStorage.getItem(THEME_ACCENT_KEY) || ''; } catch (e) {}
      return normalizeThemeAccent(saved);
    }

    function applyThemeAccent(accentId, skipSave) {
      const clean = normalizeThemeAccent(accentId);
      document.documentElement.setAttribute('data-accent', clean);
      if (!skipSave) {
        try { localStorage.setItem(THEME_ACCENT_KEY, clean); } catch (e) {}
      }
      if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
    }

    function initTheme() {
      let saved = 'dark';
      try { saved = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) {}
      applyTheme(saved, getThemeVariant(saved), true);
      applyThemeAccent(getThemeAccent(), true);
      loadFontPrefs();
      loadRecentSongs();
    }

    function toggleTheme() {
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next, getThemeVariant(next), false);
    }


'use strict';

      // Busca unificada da home (tela cheia, sem contornos).
      // Estados: 'top' = campo vazio (mais acessadas do dia) · 'typing' = autopreenchimento · 'results' = resultados.
      let homeSearchOnlineItems = [];
      let homeSearchOnlineMessage = '';
      let homeTopExpanded = false;
      let homeStylesExpanded = false;
      let homeAllStylesCache = null;
      let homeAllStylesLoading = false;
      let homeSelectedStyle = '';
      let homeStyleMode = 'top';
      let homePopupAnimDir = '';
      const homeStyleCache = {};
      let homeSearchTimer = null;
      let homeSearchAbort = null;
      let homeSearchRequestId = 0;
      let homeSearchMode = 'top';
      let homeSuggestApiItems = [];
      let homeSuggestApiQuery = '';
      let homeSuggestTimer = null;
      let homeSuggestAbort = null;
      let homeCurrentSuggestions = [];
      let homeNavIdx = -1;

      const HOME_TOP_FALLBACK = [
        { title: 'Evidências', artist: 'Chitãozinho & Xororó', key: 'E', style: 'Sertanejo', source: 'Cifra Club' },
        { title: 'Tempo Perdido', artist: 'Legião Urbana', key: 'C', style: 'Rock', source: 'Cifra Club' },
        { title: 'Boate Azul', artist: 'Bruno & Marrone', key: 'Am', style: 'Sertanejo', source: 'Cifras.com.br' },
        { title: 'Porque Ele Vive', artist: 'Harpa Cristã', key: 'G', style: 'Gospel', source: 'Cifra Club' },
        { title: 'Anna Júlia', artist: 'Los Hermanos', key: 'C', style: 'Rock', source: 'E-Chords' },
        { title: 'Anunciação', artist: 'Alceu Valença', key: 'G', style: 'MPB', source: 'Cifra Club' },
        { title: 'Deixa Acontecer', artist: 'Grupo Revelação', key: 'A', style: 'Pagode', source: 'Cifras.com.br' },
        { title: 'Garota de Ipanema', artist: 'Tom Jobim & Vinícius', key: 'F', style: 'MPB', source: 'Cifra Club' },
        { title: 'A Casa É Sua', artist: 'Casa Worship', key: 'G', style: 'Gospel', source: 'Cifra Club' },
        { title: 'A Sua Maneira', artist: 'Capital Inicial', key: 'Bm', style: 'Rock', source: 'Cifras.com.br' },
        { title: 'Cheia de Manias', artist: 'Raça Negra', key: 'G', style: 'Pagode', source: 'Cifra Club' },
        { title: 'Xote dos Milagres', artist: 'Falamansa', key: 'Em', style: 'Forró', source: 'Cifra Club' },
        { title: 'Vamos Fugir', artist: 'Skank', key: 'A', style: 'Reggae', source: 'E-Chords' },
        { title: 'Trevo (Tu)', artist: 'ANAVITÓRIA', key: 'G', style: 'Pop', source: 'Cifra Club' },
        { title: 'Ainda Bem', artist: 'Marisa Monte', key: 'C', style: 'MPB', source: 'Letras.mus.br' },
        { title: 'Pais e Filhos', artist: 'Legião Urbana', key: 'G', style: 'Rock', source: 'Cifra Club' }
      ];

      const HOME_STYLE_CARDS = [
        { name: 'Sertanejo', sub: 'Modão e hits' },
        { name: 'Rock', sub: 'Nacional e clássico' },
        { name: 'MPB', sub: 'Clássicos brasileiros' },
        { name: 'Gospel', sub: 'Louvor e adoração' },
        { name: 'Pagode', sub: 'Samba e pagode' },
        { name: 'Pop', sub: 'Hits e pop nacional' },
        { name: 'Forró', sub: 'Xote e pé de serra' },
        { name: 'Reggae', sub: 'Roots e nacional' }
      ];

      const HOME_ALL_STYLES_FALLBACK = [
        'Afrobeats', 'Alternativo / Indie', 'Arrocha', 'Axé', 'Bachata', 'Blues',
        'Bolero', 'Bossa Nova', 'Brega', 'Brega-funk', 'Cha-Cha', 'Clássico',
        'Corridos', 'Country', 'Cuarteto', 'Cumbia', 'Dance', 'Dancehall',
        'Dembow', 'Disco', 'Eletrônica', 'Emocore', 'Experimental', 'Fado',
        'Flamenco', 'Folk', 'Forró', 'Funk', 'Funk Internacional', 'Gospel/Religioso',
        'Grunge', 'Guarânia', 'Gótico', 'Hard Rock', 'Hardcore', 'Heavy Metal',
        'Hip Hop/Rap', 'House', 'Hyperpop', 'Industrial', 'Infantil', 'Instrumental',
        'J-Pop/J-Rock', 'Jazz', 'Jovem Guarda', 'K-Pop', 'MPB', 'Mambo',
        'Marchas/Hinos', 'Mariachi', 'Merengue', 'Metal', 'Música andina',
        'Música de Banda', 'Nativista', 'New Age', 'New Wave', 'Pagode', 'Piseiro',
        'Pop', 'Pop Rock', 'Post-Rock', 'Power-Pop', 'Psicodelia', 'Punk Rock',
        'R&B', 'Ranchera', 'Reggae', 'Reggaeton', 'Regional', 'Rock',
        'Rock Alternativo', 'Rock Progressivo', 'Rock and Roll', 'Rockabilly',
        'Romântico', 'Salsa', 'Samba', 'Samba Enredo', 'Sertanejo', 'Ska',
        'Soft Rock', 'Soul', 'Surf Music', 'Tango', 'Tecnopop', 'Trap', 'Trova',
        'Vallenato', 'Velha Guarda', 'World Music', 'Xote', 'Zamba', 'Zouk'
      ].map(name => ({ name }));

      const HOME_INVALID_SONG_TITLES = new Set([
        'ver mais', 'ver todas', 'ver todos', 'ver tudo', 'saiba mais', 'leia mais',
        'mais acessadas', 'mais tocadas', 'mais musicas', 'mais cifras', 'mais artistas',
        'carregar mais', 'mostrar mais', 'opcoes', 'todas', 'todos', 'artistas populares',
        'novas aulas', 'assine', 'assinar', 'entrar', 'criar conta', 'cifra club'
      ]);

      function filterValidOnlineSongs(items) {
        if (!Array.isArray(items)) return [];
        return items.filter(it => {
          if (!it || !it.title) return false;
          const tn = homeNorm(it.title);
          if (!tn || tn.length < 2 || HOME_INVALID_SONG_TITLES.has(tn)) return false;
          if (/^(ver mais|ver tod|saiba mais|como tocar |ensinando |aula de |curso de )/.test(tn)) return false;
          const u = String(it.url || '').toLowerCase();
          if (u && /\/(mais-acessadas|artistas|aulas|cursos|ver-mais|estilos)\/?$/.test(u)) return false;
          return true;
        });
      }

      function getExtraHomeStylesList() {
        const primarySet = new Set(HOME_STYLE_CARDS.map(s => homeNorm(s.name)));
        primarySet.add('gospel/religioso');
        const source = Array.isArray(homeAllStylesCache) && homeAllStylesCache.length
          ? homeAllStylesCache
          : HOME_ALL_STYLES_FALLBACK;
        const out = [];
        const seen = new Set();
        for (const item of source) {
          const name = typeof item === 'string' ? item : (item && item.name ? String(item.name).trim() : '');
          const norm = homeNorm(name);
          if (!name || !norm || primarySet.has(norm) || seen.has(norm)) continue;
          seen.add(norm);
          out.push({ name, slug: (item && item.slug) || '' });
        }
        return out;
      }

      async function ensureAllHomeStylesLoaded() {
        if (Array.isArray(homeAllStylesCache) && homeAllStylesCache.length) return;
        if (homeAllStylesLoading) return;
        homeAllStylesLoading = true;
        try {
          const resp = await fetch('/api/styles');
          if (resp.ok) {
            const data = await resp.json();
            if (Array.isArray(data.styles) && data.styles.length >= 10) {
              homeAllStylesCache = data.styles;
              if (homeStylesExpanded && homeSearchMode === 'top') {
                renderRepertoireSearchPopup();
              }
            }
          }
        } catch (err) {
          // fallback embutido já está disponível
        } finally {
          homeAllStylesLoading = false;
        }
      }

      const HOME_STYLE_TOP_FALLBACK = {
        Sertanejo: [
          { title: 'Evidências', artist: 'Chitãozinho & Xororó', key: 'E' },
          { title: 'Boate Azul', artist: 'Bruno & Marrone', key: 'Am' },
          { title: 'Dormi na Praça', artist: 'Bruno & Marrone', key: 'G' },
          { title: 'Fio de Cabelo', artist: 'Chitãozinho & Xororó', key: 'G' },
          { title: 'Sinônimos', artist: 'Chitãozinho & Xororó', key: 'E' },
          { title: 'Choram as Rosas', artist: 'Bruno & Marrone', key: 'C' },
          { title: 'Telefone Mudo', artist: 'Trio Parada Dura', key: 'A' },
          { title: 'Ainda Ontem Chorei de Saudade', artist: 'João Mineiro & Marciano', key: 'C' },
          { title: 'É o Amor', artist: 'Zezé Di Camargo & Luciano', key: 'A' },
          { title: 'Borbulhas de Amor', artist: 'Fagner', key: 'E' }
        ],
        Rock: [
          { title: 'Tempo Perdido', artist: 'Legião Urbana', key: 'C' },
          { title: 'Pais e Filhos', artist: 'Legião Urbana', key: 'G' },
          { title: 'Anna Júlia', artist: 'Los Hermanos', key: 'C' },
          { title: 'A Sua Maneira', artist: 'Capital Inicial', key: 'Bm' },
          { title: 'Mulher de Fases', artist: 'Raimundos', key: 'A' },
          { title: 'Primeiros Erros', artist: 'Capital Inicial', key: 'D' },
          { title: 'O Segundo Sol', artist: 'Cássia Eller', key: 'A' },
          { title: 'Céu Azul', artist: 'Charlie Brown Jr.', key: 'C' },
          { title: 'Só Os Loucos Sabem', artist: 'Charlie Brown Jr.', key: 'G' },
          { title: 'Eduardo e Mônica', artist: 'Legião Urbana', key: 'E' }
        ],
        MPB: [
          { title: 'Anunciação', artist: 'Alceu Valença', key: 'G' },
          { title: 'Garota de Ipanema', artist: 'Tom Jobim & Vinícius', key: 'F' },
          { title: 'Ainda Bem', artist: 'Marisa Monte', key: 'C' },
          { title: 'Sozinho', artist: 'Caetano Veloso', key: 'G' },
          { title: 'Oceano', artist: 'Djavan', key: 'D' },
          { title: 'Chão de Giz', artist: 'Zé Ramalho', key: 'G' },
          { title: 'Velha Infância', artist: 'Tribalistas', key: 'F#m' },
          { title: 'Flor de Lis', artist: 'Djavan', key: 'C' },
          { title: 'Asa Branca', artist: 'Luiz Gonzaga', key: 'G' },
          { title: 'Você É Linda', artist: 'Caetano Veloso', key: 'G' }
        ],
        Gospel: [
          { title: 'Porque Ele Vive', artist: 'Harpa Cristã', key: 'G' },
          { title: 'A Casa É Sua', artist: 'Casa Worship', key: 'G' },
          { title: 'Lugar Secreto', artist: 'Gabriela Rocha', key: 'C' },
          { title: 'Ousado Amor', artist: 'Isaías Saad', key: 'E' },
          { title: 'Ninguém Explica Deus', artist: 'Preto no Branco', key: 'C' },
          { title: 'Me Atraiu', artist: 'Gabriela Rocha', key: 'A' },
          { title: 'Bondade de Deus', artist: 'Isaías Saad', key: 'G' },
          { title: 'Raridade', artist: 'Anderson Freire', key: 'G' },
          { title: 'A Ele a Glória', artist: 'Diante do Trono', key: 'Em' },
          { title: 'Acalma o Meu Coração', artist: 'Anderson Freire', key: 'C' }
        ],
        Pagode: [
          { title: 'Deixa Acontecer', artist: 'Grupo Revelação', key: 'A' },
          { title: 'Cheia de Manias', artist: 'Raça Negra', key: 'G' },
          { title: 'Tá Escrito', artist: 'Grupo Revelação', key: 'C' },
          { title: 'Péssimo Negócio', artist: 'Dilsinho', key: 'G' },
          { title: 'A Amizade', artist: 'Fundo de Quintal', key: 'G' },
          { title: 'Fulminante', artist: 'Mumuzinho', key: 'C' },
          { title: 'Coração Radiante', artist: 'Grupo Revelação', key: 'A' },
          { title: 'Sinais', artist: 'Sorriso Maroto', key: 'G' },
          { title: 'Marrom Bombom', artist: 'Os Morenos', key: 'G' },
          { title: 'Lancinho', artist: 'Turma do Pagode', key: 'G' }
        ],
        Pop: [
          { title: 'Trevo (Tu)', artist: 'ANAVITÓRIA', key: 'G' },
          { title: 'Pupila', artist: 'ANAVITÓRIA & Vitor Kley', key: 'G' },
          { title: 'O Sol', artist: 'Vitor Kley', key: 'A' },
          { title: 'Meu Abrigo', artist: 'Melim', key: 'G' },
          { title: 'Ouvi Dizer', artist: 'Melim', key: 'C' },
          { title: 'Trem-Bala', artist: 'Ana Vilela', key: 'G' },
          { title: 'A Lenda', artist: 'Sandy & Junior', key: 'G' },
          { title: 'Era Uma Vez', artist: 'Kell Smith', key: 'C' },
          { title: 'Pra Você Guardei o Amor', artist: 'Nando Reis', key: 'D' },
          { title: 'Amei Te Ver', artist: 'Tiago Iorc', key: 'G' }
        ],
        'Forró': [
          { title: 'Xote dos Milagres', artist: 'Falamansa', key: 'Em' },
          { title: 'Rindo à Toa', artist: 'Falamansa', key: 'G' },
          { title: 'Xote da Alegria', artist: 'Falamansa', key: 'C' },
          { title: 'Esperando na Janela', artist: 'Gilberto Gil', key: 'G' },
          { title: 'Asa Branca', artist: 'Luiz Gonzaga', key: 'G' },
          { title: 'Numa Sala de Reboco', artist: 'Luiz Gonzaga', key: 'Am' },
          { title: 'Espumas ao Vento', artist: 'Fagner', key: 'Am' },
          { title: 'Morena Tropicana', artist: 'Alceu Valença', key: 'Am' }
        ],
        Reggae: [
          { title: 'Vamos Fugir', artist: 'Skank', key: 'A' },
          { title: 'Presente de Um Beija-Flor', artist: 'Natiruts', key: 'G' },
          { title: 'Liberdade Pra Dentro da Cabeça', artist: 'Natiruts', key: 'A' },
          { title: 'Quero Ser Feliz Também', artist: 'Natiruts', key: 'Bm' },
          { title: 'Me Namora', artist: 'Natiruts', key: 'G' },
          { title: 'Desenho de Deus', artist: 'Armandinho', key: 'G' },
          { title: 'Outra Vida', artist: 'Armandinho', key: 'C' },
          { title: 'A Sombra da Maldade', artist: 'Cidade Negra', key: 'G' }
        ]
      };

      const HOME_STYLE_LIST = [
        'Sertanejo', 'Sertanejo Universitário', 'MPB', 'Rock Nacional', 'Rock', 'Pop', 'Pop Rock',
        'Gospel', 'Louvor', 'Worship', 'Pagode', 'Samba', 'Forró', 'Piseiro', 'Bossa Nova', 'Axé',
        'Funk', 'Reggae', 'Blues', 'Jazz', 'Country', 'Folk', 'Indie', 'Heavy Metal', 'Punk',
        'Rap', 'Hip Hop', 'Infantil', 'Brega', 'Romântica'
      ];
      const homeNorm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const HOME_ICONS = {
        song: '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        artist: '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>',
        style: '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>',
        search: '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>'
      };
      const HOME_TAGS = { song: 'Música', artist: 'Artista', style: 'Estilo' };

      function beginHomeSearchRequest() {
        clearTimeout(homeSearchTimer);
        homeSearchRequestId++;
        if (homeSearchAbort) {
          try { homeSearchAbort.abort(); } catch (e) {}
          homeSearchAbort = null;
        }
        return homeSearchRequestId;
      }

      function cancelHomeSuggest() {
        clearTimeout(homeSuggestTimer);
        if (homeSuggestAbort) {
          try { homeSuggestAbort.abort(); } catch (e) {}
          homeSuggestAbort = null;
        }
      }

      function syncHomeSearchViewport() {
        const popup = $('home-search-popup');
        if (!popup) return;
        const header = document.querySelector('#home-view .home-header');
        if (header) {
          popup.style.setProperty('--search-top', Math.round(header.getBoundingClientRect().bottom) + 'px');
        }
        const vv = window.visualViewport;
        if (vv) {
          const kbInset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
          popup.style.setProperty('--kb-inset', kbInset + 'px');
        } else {
          popup.style.setProperty('--kb-inset', '0px');
        }
      }

      function enterRepertoireSearchMode() {
        const homeView = $('home-view');
        const wasSearching = homeView.classList.contains('is-repertoire-searching');
        homeView.classList.add('is-repertoire-searching');
        $('home-search-backdrop').classList.remove('view-hidden');
        $('home-cancel-search').classList.remove('view-hidden');
        $('home-search').setAttribute('aria-expanded', 'true');
        if ($('btn-home-search')) $('btn-home-search').classList.add('active');
        if ($('btn-home-dock-home')) $('btn-home-dock-home').classList.remove('active');
        if (!wasSearching && typeof pushNav === 'function') {
          pushNav('home-search');
        }
        syncHomeSearchViewport();
      }

      function exitRepertoireSearchMode(clearInput, skipHistory) {
        const homeView = $('home-view');
        const wasSearching = homeView.classList.contains('is-repertoire-searching');
        beginHomeSearchRequest();
        cancelHomeSuggest();
        homeView.classList.remove('is-repertoire-searching');
        $('home-search-backdrop').classList.add('view-hidden');
        if ($('btn-home-search')) $('btn-home-search').classList.remove('active');
        if ($('btn-home-dock-home')) $('btn-home-dock-home').classList.add('active');
        $('home-cancel-search').classList.add('view-hidden');
        const searchEl = $('home-search');
        searchEl.setAttribute('aria-expanded', 'false');
        if (document.activeElement === searchEl) {
          searchEl.blur();
        }
        const popup = $('home-search-popup');
        popup.classList.add('view-hidden');
        popup.innerHTML = '';
        popup.style.setProperty('--kb-inset', '0px');
        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = '';
        homeTopExpanded = false;
        homeStylesExpanded = false;
        homeSelectedStyle = '';
        homeSearchMode = 'top';
        homeSuggestApiItems = [];
        homeSuggestApiQuery = '';
        homeCurrentSuggestions = [];
        homeNavIdx = -1;
        if (clearInput) {
          state.searchQuery = '';
          $('home-search').value = '';
        }
        if (wasSearching) {
          if (skipHistory === 'replace') {
            if (typeof markNavReplace === 'function') markNavReplace('home-search');
          } else if (skipHistory !== true && typeof popNav === 'function') {
            popNav('home-search');
          }
        }
      }

      // ---------- Autopreenchimento: músicas, artistas e estilos ----------
      function buildHomeSuggestions(rawQuery) {
        const qn = homeNorm(rawQuery);
        if (!qn) return [];
        const seen = new Set();
        const artists = [], songs = [], styles = [];
        const push = (arr, it, cap) => {
          const key = it.type + '|' + homeNorm(it.label) + '|' + homeNorm(it.sub || '');
          if (seen.has(key) || arr.length >= cap) return;
          seen.add(key);
          arr.push(it);
        };

        // Do repertório e catálogo local (instantâneo: músicas e artistas)
        const localPool = [...state.songs, ...HOME_TOP_FALLBACK];
        const repoArtists = [...new Set(localPool.map(s => (s.artist || '').trim()).filter(Boolean))];
        repoArtists
          .filter(a => homeNorm(a).includes(qn))
          .sort((a, b) => (homeNorm(b).startsWith(qn) ? 1 : 0) - (homeNorm(a).startsWith(qn) ? 1 : 0))
          .forEach(a => push(artists, { type: 'artist', label: a, query: a }, 4));

        localPool
          .filter(s => homeNorm(s.title).includes(qn) || homeNorm(s.artist).includes(qn))
          .sort((a, b) => (homeNorm(b.title).startsWith(qn) ? 1 : 0) - (homeNorm(a.title).startsWith(qn) ? 1 : 0))
          .forEach(s => push(songs, { type: 'song', label: s.title, sub: s.artist || '', query: `${s.title} ${s.artist || ''}`.trim() }, 5));

        // Da busca online (chega alguns instantes depois)
        const tokens = qn.split(/\s+/).filter(Boolean);
        const apiFresh = homeSuggestApiQuery === rawQuery.trim();
        homeSuggestApiItems.forEach(it => {
          if (!it || !it.label) return;
          if (!apiFresh) {
            const hay = homeNorm(`${it.label} ${it.sub || ''} ${it.query || ''}`);
            if (!tokens.every(t => hay.includes(t))) return;
          }
          if (it.type === 'artist') push(artists, { type: 'artist', label: it.label, query: it.query || it.label }, 4);
          else push(songs, { type: 'song', label: it.label, sub: it.sub || '', query: it.query || it.label }, 5);
        });

        // Estilos musicais (lista padrão + os do seu repertório)
        const allStyles = [...new Set([...HOME_STYLE_LIST, ...state.songs.map(s => (s.style || '').trim()).filter(Boolean)])];
        allStyles
          .filter(st => homeNorm(st).includes(qn))
          .sort((a, b) => (homeNorm(b).startsWith(qn) ? 1 : 0) - (homeNorm(a).startsWith(qn) ? 1 : 0))
          .forEach(st => push(styles, { type: 'style', label: st, query: st }, 3));

        const stylePrefix = styles.some(st => homeNorm(st.label).startsWith(qn));
        return stylePrefix ? [...styles, ...artists, ...songs] : [...artists, ...songs, ...styles];
      }

      function queueHomeSuggest(query) {
        cancelHomeSuggest();
        if (query.length < 2 || /^https?:\/\//i.test(query)) return;
        homeSuggestTimer = setTimeout(async () => {
          homeSuggestAbort = new AbortController();
          try {
            const resp = await fetch(`/api/suggest?q=${encodeURIComponent(query)}`, { signal: homeSuggestAbort.signal });
            if (!resp.ok) return;
            const data = await resp.json();
            if (homeSearchMode !== 'typing' || ($('home-search').value || '').trim() !== query) return;
            homeSuggestApiItems = Array.isArray(data.suggestions) ? data.suggestions : [];
            homeSuggestApiQuery = query;
            renderRepertoireSearchPopup();
          } catch (err) { /* sem sugestões online: segue só com as locais */ }
        }, 160);
      }

      // ---------- Renderização ----------
      function getHomeSourceLabel(item) {
        if (!item) return '';
        if (item.source) return String(item.source).trim();
        const u = String(item.url || '').toLowerCase();
        if (u.includes('cifraclub')) return 'Cifra Club';
        if (u.includes('cifras.com.br')) return 'Cifras.com.br';
        if (u.includes('e-chords')) return 'E-Chords';
        if (u.includes('letras.mus.br')) return 'Letras.mus.br';
        return '';
      }

      function prioritizeCifraClubResults(items) {
        if (!Array.isArray(items)) return [];
        const filtered = items.filter(it => {
          const src = getHomeSourceLabel(it).toLowerCase();
          const u = String((it && it.url) || '').toLowerCase();
          return !src.includes('ultimate guitar') && !u.includes('ultimate-guitar');
        });
        const cc = [];
        const others = [];
        for (const it of filtered) {
          const src = getHomeSourceLabel(it).toLowerCase();
          if (src === 'cifra club' || String((it && it.url) || '').toLowerCase().includes('cifraclub')) {
            cc.push(it);
          } else {
            others.push(it);
          }
        }
        return [...cc, ...others];
      }

      function homeOnlineRowsHtml(items, withRank, showSource, maxItems, startOffset) {
        const offset = Number.isFinite(startOffset) ? startOffset : 0;
        const limit = Number.isFinite(maxItems) ? maxItems : 25;
        return items.slice(offset, offset + limit).map((item, relIdx) => {
          const idx = offset + relIdx;
          const sourceLabel = showSource ? getHomeSourceLabel(item) : '';
          const stagger = Math.min(relIdx, 12);
          return `
            <div class="rep-popup-item" style="--stagger-i:${stagger}" role="option" tabindex="0" data-nav data-act="online" data-idx="${idx}">
              ${withRank ? `<span class="rep-popup-rank">${idx + 1}</span>` : ''}
              <div class="rep-popup-text">
                <div class="rep-popup-main">${escapeHtml(item.title)}</div>
                <div class="rep-popup-sub">${escapeHtml(item.artist || 'Artista não informado')}</div>
              </div>
              <div class="rep-popup-meta">
                ${sourceLabel ? `<span class="rep-popup-source">${escapeHtml(sourceLabel)}</span>` : ''}
                ${item.key ? `<span class="key-badge">${escapeHtml(item.key)}</span>` : ''}
                <button type="button" class="rep-popup-save-btn" data-act="online-save" data-idx="${idx}" title="Baixar e salvar cifra" aria-label="Baixar e salvar ${escapeHtml(item.title)}">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }

      function homeRepoRowsHtml(list, showSource) {
        return list.map(s => {
          const pl = state.playlists.find(p => (p.songIds || []).includes(s.id));
          const sub = pl ? `${s.artist} · ${pl.name}` : `${s.artist} · ${s.style || 'Outros'}`;
          return `
            <button type="button" class="rep-popup-item" role="option" data-nav data-act="rep" data-id="${escapeHtml(s.id)}">
              <span class="rep-popup-ico">${HOME_ICONS.song}</span>
              <div class="rep-popup-text">
                <div class="rep-popup-main">${escapeHtml(s.title)}</div>
                <div class="rep-popup-sub">${escapeHtml(sub)}</div>
              </div>
              <div class="rep-popup-meta">
                ${showSource ? '<span class="rep-popup-source">Repertório</span>' : ''}
                <span class="key-badge">${escapeHtml(s.key || 'C')}</span>
              </div>
            </button>
          `;
        }).join('');
      }

      function renderRepertoireSearchPopup() {
        const popup = $('home-search-popup');
        const rawQuery = ($('home-search').value || '').trim();
        const q = homeNorm(rawQuery);
        syncHomeSearchViewport();
        const prevScroll = popup.scrollTop;
        let html = '';

        const dirAnimCls = homePopupAnimDir === 'from-right'
          ? 'rep-anim-from-right'
          : (homePopupAnimDir === 'from-left' ? 'rep-anim-from-left' : '');
        homePopupAnimDir = '';

        if (homeSearchMode === 'style' && homeSelectedStyle) {
          const isAllMode = homeStyleMode === 'all';
          const body = homeSearchOnlineItems.length
            ? homeOnlineRowsHtml(homeSearchOnlineItems, true, false, isAllMode ? 100 : 25, 0)
            : `<div class="rep-popup-empty">${escapeHtml(homeSearchOnlineMessage || 'Nenhuma cifra encontrada neste estilo.')}</div>`;
          html = `
            <section class="rep-style-view-wrap" aria-label="${escapeHtml(homeSelectedStyle)}">
              <div class="rep-style-view-head">
                <div class="rep-style-view-left">
                  <button type="button" class="rep-style-back-btn" data-act="style-back" aria-label="Voltar">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    Voltar
                  </button>
                  <span class="rep-style-view-title">${escapeHtml(homeSelectedStyle)}</span>
                </div>
                ${homeSearchOnlineItems.length ? `<span class="rep-style-view-count">${homeSearchOnlineItems.length} cifras</span>` : ''}
              </div>
              <div class="rep-style-mode-bar ${isAllMode ? 'is-all' : ''}" id="rep-style-mode-bar" role="tablist" aria-label="Filtro do estilo">
                <span class="rep-style-mode-pill" aria-hidden="true"></span>
                <button type="button" class="rep-style-mode-btn ${!isAllMode ? 'active' : ''}" data-act="style-mode" data-mode="top" role="tab" aria-selected="${!isAllMode ? 'true' : 'false'}">Mais acessadas</button>
                <button type="button" class="rep-style-mode-btn ${isAllMode ? 'active' : ''}" data-act="style-mode" data-mode="all" role="tab" aria-selected="${isAllMode ? 'true' : 'false'}">Ver todas</button>
              </div>
              <div class="rep-style-list-stage ${dirAnimCls}">${body}</div>
            </section>
          `;
        } else if (!q || homeSearchMode === 'top') {
          const totalTop = homeSearchOnlineItems.length;
          const canToggleTop = totalTop > 5;
          const isExpandedTop = canToggleTop && homeTopExpanded;
          const primaryTopHtml = totalTop
            ? homeOnlineRowsHtml(homeSearchOnlineItems, true, false, 5, 0)
            : `<div class="rep-popup-empty">${escapeHtml(homeSearchOnlineMessage || 'Nenhuma música encontrada.')}</div>`;
          const extraTopHtml = canToggleTop
            ? homeOnlineRowsHtml(homeSearchOnlineItems, true, false, 20, 5)
            : '';

          html = `
            <div class="rep-top-view-stage ${dirAnimCls}">
              <section aria-label="Mais acessadas hoje">
                <div class="rep-popup-section-head">
                  <div class="rep-popup-section-title">Mais acessadas hoje</div>
                  ${canToggleTop ? `
                    <button type="button" class="rep-popup-toggle-btn rep-popup-toggle-btn-top is-expanded ${isExpandedTop ? 'is-visible' : ''}" id="rep-top-toggle-top" data-act="toggle-top-more" aria-expanded="${isExpandedTop ? 'true' : 'false'}">
                      <span>Ver menos</span>
                      <svg class="ico-svg ico-svg-sm rep-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                  ` : ''}
                </div>
                ${primaryTopHtml}
                ${canToggleTop ? `
                  <div class="rep-top-extra-collapse ${isExpandedTop ? 'is-open' : ''}" id="rep-top-extra-collapse" aria-hidden="${isExpandedTop ? 'false' : 'true'}">
                    <div class="rep-top-extra-inner">${extraTopHtml}</div>
                  </div>
                  <div class="rep-popup-more-wrap">
                    <button type="button" class="rep-popup-toggle-btn ${isExpandedTop ? 'is-expanded' : ''}" id="rep-top-toggle-bottom" data-act="toggle-top-more" aria-expanded="${isExpandedTop ? 'true' : 'false'}">
                      <span>${isExpandedTop ? 'Ver menos' : 'Ver mais'}</span>
                      <svg class="ico-svg ico-svg-sm rep-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                  </div>
                ` : ''}
              </section>
              <div class="rep-styles-collapse ${isExpandedTop ? 'is-collapsed' : ''}" id="rep-styles-collapse" aria-hidden="${isExpandedTop ? 'true' : 'false'}">
                <div class="rep-styles-inner">
                  <section class="rep-popup-styles-section" aria-label="Estilos musicais">
                    <div class="rep-popup-section-head">
                      <div class="rep-popup-section-title">Estilos musicais</div>
                      <button type="button" class="rep-popup-toggle-btn rep-popup-toggle-btn-top is-expanded ${homeStylesExpanded ? 'is-visible' : ''}" id="rep-styles-toggle-top" data-act="toggle-styles-more" aria-expanded="${homeStylesExpanded ? 'true' : 'false'}">
                        <span>Ver menos</span>
                        <svg class="ico-svg ico-svg-sm rep-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                      </button>
                    </div>
                    <div class="rep-style-grid">
                      ${HOME_STYLE_CARDS.map((st, idx) => `
                        <button type="button" class="rep-style-card" style="--stagger-i:${Math.min(idx, 10)}" data-act="style-card" data-style="${escapeHtml(st.name)}">
                          <div class="rep-style-card-left">
                            <span class="rep-style-card-ico">${HOME_ICONS.song}</span>
                            <div class="rep-style-card-info">
                              <div class="rep-style-card-name">${escapeHtml(st.name)}</div>
                              <div class="rep-style-card-sub">${escapeHtml(st.sub)}</div>
                            </div>
                          </div>
                          <svg class="ico-svg ico-svg-sm rep-style-card-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                        </button>
                      `).join('')}
                    </div>
                    <div class="rep-styles-extra-collapse ${homeStylesExpanded ? 'is-open' : ''}" id="rep-styles-extra-collapse" aria-hidden="${homeStylesExpanded ? 'false' : 'true'}">
                      <div class="rep-styles-extra-inner">
                        <div class="rep-style-all-grid">
                          ${getExtraHomeStylesList().map(st => `
                            <button type="button" class="rep-style-chip-card" data-act="style-card" data-style="${escapeHtml(st.name)}">
                              <span class="rep-style-chip-name">${escapeHtml(st.name)}</span>
                              <svg class="ico-svg ico-svg-sm rep-style-card-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                            </button>
                          `).join('')}
                        </div>
                      </div>
                    </div>
                    <div class="rep-popup-more-wrap">
                      <button type="button" class="rep-popup-toggle-btn ${homeStylesExpanded ? 'is-expanded' : ''}" id="rep-styles-toggle-bottom" data-act="toggle-styles-more" aria-expanded="${homeStylesExpanded ? 'true' : 'false'}">
                        <span>${homeStylesExpanded ? 'Ver menos' : 'Ver mais estilos'}</span>
                        <svg class="ico-svg ico-svg-sm rep-toggle-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            </div>`;
        } else {
          const matches = state.songs.filter(s =>
            homeNorm(s.title).includes(q) || homeNorm(s.artist).includes(q) || homeNorm(s.style).includes(q)
          );

          if (homeSearchMode === 'typing') {
            homeCurrentSuggestions = buildHomeSuggestions(rawQuery);
            const sugRows = homeCurrentSuggestions.map((it, idx) => `
              <button type="button" class="rep-popup-item" role="option" data-nav data-act="sug" data-idx="${idx}">
                <span class="rep-popup-ico">${HOME_ICONS[it.type] || HOME_ICONS.song}</span>
                <div class="rep-popup-text">
                  <div class="rep-popup-main">${highlightMatchHtml(it.label, rawQuery)}</div>
                  ${it.sub ? `<div class="rep-popup-sub">${escapeHtml(it.sub)}</div>` : ''}
                </div>
                <span class="rep-popup-tag">${HOME_TAGS[it.type] || ''}</span>
              </button>
            `).join('');
            html = `
              <button type="button" class="rep-popup-item" role="option" data-nav data-act="search">
                <span class="rep-popup-ico">${HOME_ICONS.search}</span>
                <div class="rep-popup-text"><div class="rep-popup-main">Buscar “${escapeHtml(rawQuery)}”</div></div>
              </button>
              ${sugRows}
              ${matches.length ? `<section aria-label="No repertório"><div class="rep-popup-section-title">No repertório</div>${homeRepoRowsHtml(matches.slice(0, 5))}</section>` : ''}
            `;
          } else {
            const online = homeSearchOnlineItems.length
              ? homeOnlineRowsHtml(homeSearchOnlineItems, false, true)
              : `<div class="rep-popup-empty">${escapeHtml(homeSearchOnlineMessage || 'Nenhum resultado encontrado.')}</div>`;
            html = `
              ${matches.length ? `<section aria-label="No repertório"><div class="rep-popup-section-title">No repertório</div>${homeRepoRowsHtml(matches.slice(0, 20), true)}</section>` : ''}
              <section aria-label="Resultados"><div class="rep-popup-section-title">Resultados</div>${online}</section>
            `;
          }
        }

        homeNavIdx = -1;
        popup.innerHTML = html;
        popup.classList.remove('view-hidden');
        popup.scrollTop = prevScroll;
      }

      // ---------- Dados ----------
      async function performHomeOnlineSearch(query, requestId) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const qn = homeNorm(query);
          const fallbackMatches = HOME_TOP_FALLBACK.filter(item =>
            homeNorm(item.title).includes(qn) ||
            homeNorm(item.artist).includes(qn) ||
            homeNorm(item.style).includes(qn)
          );
          homeSearchOnlineItems = prioritizeCifraClubResults(fallbackMatches);
          homeSearchOnlineMessage = homeSearchOnlineItems.length ? '' : 'Sem conexão com a internet. Exibindo apenas cifras do seu repertório.';
          renderRepertoireSearchPopup();
          return;
        }
        const ctrl = new AbortController();
        homeSearchAbort = ctrl;
        let timedOut = false;
        const timeoutId = setTimeout(() => {
          timedOut = true;
          try { ctrl.abort(); } catch (e) {}
        }, 15000);
        try {
          const resp = await fetch(`/api/search?q=${encodeURIComponent(query)}&source=Todos`, {
            signal: ctrl.signal
          });
          if (!resp.ok) throw new Error('Servidor de busca indisponível');
          const data = await resp.json();
          if (requestId !== homeSearchRequestId) return;
          homeSearchOnlineItems = prioritizeCifraClubResults(Array.isArray(data.results) ? data.results : []);
          homeSearchOnlineMessage = homeSearchOnlineItems.length ? '' : 'Nenhum resultado encontrado.';
        } catch (err) {
          if (err && err.name === 'AbortError' && !timedOut) return;
          if (requestId !== homeSearchRequestId) return;
          const qn = homeNorm(query);
          const fallbackMatches = HOME_TOP_FALLBACK.filter(item =>
            homeNorm(item.title).includes(qn) ||
            homeNorm(item.artist).includes(qn) ||
            homeNorm(item.style).includes(qn)
          );
          homeSearchOnlineItems = prioritizeCifraClubResults(fallbackMatches);
          homeSearchOnlineMessage = homeSearchOnlineItems.length
            ? ''
            : (timedOut ? 'A busca demorou demais. Tente novamente.' : 'Nenhum resultado encontrado.');
        } finally {
          clearTimeout(timeoutId);
          if (requestId === homeSearchRequestId) {
            if (homeSearchAbort === ctrl) homeSearchAbort = null;
            renderRepertoireSearchPopup();
          }
        }
      }

      function runHomeSearch(query) {
        const q = (query || '').trim();
        if (!q) return;
        cancelHomeSuggest();
        if (/^https?:\/\//i.test(q)) {
          loadOnlineCifraByUrl(q, null);
          return;
        }
        enterRepertoireSearchMode();
        $('home-search').value = q;
        state.searchQuery = q;
        homeSearchMode = 'results';
        const requestId = beginHomeSearchRequest();
        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = 'Buscando...';
        renderRepertoireSearchPopup();
        $('home-search-popup').scrollTop = 0;
        performHomeOnlineSearch(q, requestId);
      }

      async function loadHomeStyleSongs(styleName, mode) {
        const st = (styleName || '').trim();
        if (!st) return;
        const cleanMode = mode === 'all' ? 'all' : 'top';
        cancelHomeSuggest();
        enterRepertoireSearchMode();
        $('home-search').value = '';
        state.searchQuery = '';
        homeSelectedStyle = st;
        homeStyleMode = cleanMode;
        homeSearchMode = 'style';
        const cacheKey = `${st}::${cleanMode}`;
        const requestId = beginHomeSearchRequest();

        if (Array.isArray(homeStyleCache[cacheKey]) && homeStyleCache[cacheKey].length > 0) {
          homeSearchOnlineItems = homeStyleCache[cacheKey];
          homeSearchOnlineMessage = '';
          renderRepertoireSearchPopup();
          $('home-search-popup').scrollTop = 0;
          return;
        }

        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = cleanMode === 'all'
          ? `Carregando lista completa de ${st} no Cifra Club...`
          : `Carregando mais acessadas de ${st}...`;
        renderRepertoireSearchPopup();
        $('home-search-popup').scrollTop = 0;
        const ctrl = new AbortController();
        homeSearchAbort = ctrl;
        let timedOut = false;
        const timeoutId = setTimeout(() => { timedOut = true; try { ctrl.abort(); } catch (e) {} }, 15000);
        try {
          const resp = await fetch(`/api/style?name=${encodeURIComponent(st)}&mode=${encodeURIComponent(cleanMode)}`, { signal: ctrl.signal });
          if (!resp.ok) throw new Error('Falha ao carregar estilo');
          const data = await resp.json();
          if (requestId !== homeSearchRequestId) return;
          const results = filterValidOnlineSongs(Array.isArray(data.results) ? data.results : []);
          if (results.length) {
            homeStyleCache[cacheKey] = results;
            homeSearchOnlineItems = results;
            homeSearchOnlineMessage = '';
          } else {
            const fb = HOME_STYLE_TOP_FALLBACK[st] || [];
            homeSearchOnlineItems = fb;
            homeSearchOnlineMessage = fb.length ? '' : 'Nenhuma cifra encontrada neste estilo.';
          }
        } catch (err) {
          if (err && err.name === 'AbortError' && !timedOut) return;
          if (requestId !== homeSearchRequestId) return;
          const fb = HOME_STYLE_TOP_FALLBACK[st] || [];
          homeSearchOnlineItems = fb;
          homeSearchOnlineMessage = fb.length ? '' : 'Nenhuma cifra encontrada neste estilo.';
        } finally {
          clearTimeout(timeoutId);
          if (requestId === homeSearchRequestId) {
            if (homeSearchAbort === ctrl) homeSearchAbort = null;
            renderRepertoireSearchPopup();
          }
        }
      }

      async function loadHomeTopSongs() {
        homeSearchMode = 'top';
        const requestId = beginHomeSearchRequest();
        if (Array.isArray(onlineTopCache) && onlineTopCache.length > 0) {
          homeSearchOnlineItems = onlineTopCache;
          homeSearchOnlineMessage = '';
          renderRepertoireSearchPopup();
          return;
        }

        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = 'Carregando as mais acessadas de hoje...';
        renderRepertoireSearchPopup();
        homeSearchAbort = new AbortController();
        try {
          const resp = await fetch('/api/top', { signal: homeSearchAbort.signal });
          if (!resp.ok) throw new Error('Falha ao carregar');
          const data = await resp.json();
          if (requestId !== homeSearchRequestId) return;
          const results = filterValidOnlineSongs(Array.isArray(data.results) ? data.results : []);
          if (results.length) onlineTopCache = results;
          homeSearchOnlineItems = results;
          homeSearchOnlineMessage = results.length ? '' : 'Nenhuma música encontrada.';
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          if (requestId !== homeSearchRequestId) return;
          homeSearchOnlineItems = HOME_TOP_FALLBACK.slice();
          homeSearchOnlineMessage = '';
        } finally {
          if (requestId === homeSearchRequestId) {
            homeSearchAbort = null;
            renderRepertoireSearchPopup();
          }
        }
      }

      function onHomeSearchTyped() {
        enterRepertoireSearchMode();
        const query = ($('home-search').value || '').trim();
        if (query) {
          homeSearchMode = 'typing';
          beginHomeSearchRequest();
          renderRepertoireSearchPopup();
          queueHomeSuggest(query);
        } else {
          cancelHomeSuggest();
          homeSuggestApiItems = [];
          homeSuggestApiQuery = '';
          loadHomeTopSongs();
        }
      }

      // ---------- Eventos ----------

function initHomeSearchListeners() {
      $('home-search-popup').addEventListener('click', (e) => {
        const el = e.target.closest('[data-act]');
        if (!el) return;
        e.stopPropagation();
        const act = el.dataset.act;
        if (act === 'search') {
          $('home-search').blur();
          runHomeSearch($('home-search').value);
        } else if (act === 'sug') {
          const it = homeCurrentSuggestions[parseInt(el.dataset.idx, 10)];
          if (!it) return;
          $('home-search').blur();
          runHomeSearch(it.query || it.label);
        } else if (act === 'rep') {
          const sid = el.dataset.id;
          exitRepertoireSearchMode(true, 'replace');
          const pl = state.playlists.find(p => (p.songIds || []).includes(sid));
          if (pl) {
            const validIds = pl.songIds.filter(id => state.songs.some(x => x.id === id));
            const idx = Math.max(0, validIds.indexOf(sid));
            openSongAsPlayer(sid, pl.id, idx);
          } else {
            openSongAsPlayer(sid, null, 0);
          }
        } else if (act === 'toggle-top-more') {
          homeTopExpanded = !homeTopExpanded;
          const extraWrap = $('rep-top-extra-collapse');
          const stylesWrap = $('rep-styles-collapse');
          const topBtn = $('rep-top-toggle-top');
          const botBtn = $('rep-top-toggle-bottom');
          if (extraWrap && stylesWrap) {
            extraWrap.classList.toggle('is-open', homeTopExpanded);
            extraWrap.setAttribute('aria-hidden', homeTopExpanded ? 'false' : 'true');
            stylesWrap.classList.toggle('is-collapsed', homeTopExpanded);
            stylesWrap.setAttribute('aria-hidden', homeTopExpanded ? 'true' : 'false');
            if (topBtn) {
              topBtn.classList.toggle('is-visible', homeTopExpanded);
              topBtn.setAttribute('aria-expanded', homeTopExpanded ? 'true' : 'false');
            }
            if (botBtn) {
              botBtn.classList.toggle('is-expanded', homeTopExpanded);
              botBtn.setAttribute('aria-expanded', homeTopExpanded ? 'true' : 'false');
              const sp = botBtn.querySelector('span');
              if (sp) sp.textContent = homeTopExpanded ? 'Ver menos' : 'Ver mais';
            }
            if (!homeTopExpanded) {
              const pop = $('home-search-popup');
              if (pop && pop.scrollTop > 40) {
                pop.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }
          } else {
            renderRepertoireSearchPopup();
          }
        } else if (act === 'toggle-styles-more') {
          homeStylesExpanded = !homeStylesExpanded;
          if (homeStylesExpanded) ensureAllHomeStylesLoaded();
          const extraWrap = $('rep-styles-extra-collapse');
          const topBtn = $('rep-styles-toggle-top');
          const botBtn = $('rep-styles-toggle-bottom');
          if (extraWrap) {
            extraWrap.classList.toggle('is-open', homeStylesExpanded);
            extraWrap.setAttribute('aria-hidden', homeStylesExpanded ? 'false' : 'true');
            if (topBtn) {
              topBtn.classList.toggle('is-visible', homeStylesExpanded);
              topBtn.setAttribute('aria-expanded', homeStylesExpanded ? 'true' : 'false');
            }
            if (botBtn) {
              botBtn.classList.toggle('is-expanded', homeStylesExpanded);
              botBtn.setAttribute('aria-expanded', homeStylesExpanded ? 'true' : 'false');
              const sp = botBtn.querySelector('span');
              if (sp) sp.textContent = homeStylesExpanded ? 'Ver menos' : 'Ver mais estilos';
            }
          } else {
            renderRepertoireSearchPopup();
          }
        } else if (act === 'style-card') {
          const styleName = el.dataset.style || '';
          if (!styleName) return;
          $('home-search').blur();
          homePopupAnimDir = 'from-right';
          loadHomeStyleSongs(styleName, 'top');
        } else if (act === 'style-mode') {
          const nextMode = el.dataset.mode === 'all' ? 'all' : 'top';
          if (homeSelectedStyle && nextMode !== homeStyleMode) {
            homePopupAnimDir = nextMode === 'all' ? 'from-right' : 'from-left';
            const modeBar = $('rep-style-mode-bar');
            if (modeBar) {
              modeBar.classList.toggle('is-all', nextMode === 'all');
              modeBar.querySelectorAll('.rep-style-mode-btn').forEach(b => {
                const isAct = b.dataset.mode === nextMode;
                b.classList.toggle('active', isAct);
                b.setAttribute('aria-selected', isAct ? 'true' : 'false');
              });
            }
            loadHomeStyleSongs(homeSelectedStyle, nextMode);
          }
        } else if (act === 'style-back') {
          homeSelectedStyle = '';
          homeStyleMode = 'top';
          homePopupAnimDir = 'from-left';
          loadHomeTopSongs();
        } else if (act === 'online' || act === 'online-save') {
          const item = homeSearchOnlineItems[parseInt(el.dataset.idx, 10)];
          const isDirectSave = act === 'online-save';
          if (item && item.url) {
            const metaWithStyle = (homeSearchMode === 'style' && homeSelectedStyle && !item.style)
              ? { ...item, style: homeSelectedStyle }
              : item;
            if (isDirectSave) showToast(`Abrindo "${item.title}" para salvar...`, 'info');
            loadOnlineCifraByUrl(item.url, metaWithStyle);
          } else if (item) {
            const localSong = state.songs.find(s => homeNorm(s.title) === homeNorm(item.title));
            if (localSong && !isDirectSave) {
              exitRepertoireSearchMode(true, 'replace');
              openSongAsPlayer(localSong.id, null, 0);
            } else {
              runHomeSearch(`${item.title} ${item.artist || ''}`.trim());
            }
          }
        }
      });

      window.addEventListener('ciframaster:open-style', (e) => {
        const st = e && e.detail && e.detail.style;
        if (st) loadHomeStyleSongs(st);
      });

      $('home-search').addEventListener('input', () => {
        state.searchQuery = $('home-search').value;
        onHomeSearchTyped();
      });
      $('home-search').addEventListener('focus', () => {
        onHomeSearchTyped();
      });
      $('home-search').addEventListener('click', () => {
        if (!$('home-view').classList.contains('is-repertoire-searching') || $('home-search-popup').classList.contains('view-hidden')) {
          onHomeSearchTyped();
        }
      });
      $('home-search').addEventListener('keydown', (e) => {
        const rows = Array.from($('home-search-popup').querySelectorAll('[data-nav]'));
        if (e.key === 'Escape') {
          e.preventDefault();
          $('home-search').blur();
          exitRepertoireSearchMode(true);
        } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
          e.preventDefault();
          homeNavIdx = e.key === 'ArrowDown'
            ? (homeNavIdx + 1) % rows.length
            : (homeNavIdx - 1 + rows.length) % rows.length;
          rows.forEach((r, i) => r.classList.toggle('is-active', i === homeNavIdx));
          rows[homeNavIdx].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (homeNavIdx >= 0 && rows[homeNavIdx]) rows[homeNavIdx].click();
          else {
            $('home-search').blur();
            runHomeSearch($('home-search').value);
          }
        }
      });

      const btnHomeSearch = $('btn-home-search');
      if (btnHomeSearch) {
        btnHomeSearch.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof metronomeState !== 'undefined' && metronomeState.open && typeof closeMetronomeView === 'function') {
            closeMetronomeView(true);
          }
          if (typeof tunerState !== 'undefined' && tunerState.open && typeof closeTunerView === 'function') {
            closeTunerView(true);
          }
          enterRepertoireSearchMode();
          const inp = $('home-search');
          if (inp) inp.focus();
          if ($('home-search-popup').classList.contains('view-hidden')) {
            onHomeSearchTyped();
          }
        });
      }

      $('home-cancel-search').addEventListener('click', () => {
        $('home-search').blur();
        exitRepertoireSearchMode(true);
      });
      $('home-search-backdrop').addEventListener('click', () => {
        $('home-search').blur();
        exitRepertoireSearchMode(true);
      });
      document.addEventListener('click', (e) => {
        if (e.target.closest('#online-preview-modal, #chord-modal, #home-dock-wrap, #btn-home-search, #inline-tap-pills, #inline-chord-picker, #direct-chord-mover, #online-playlist-popover, #online-pl-backdrop, #online-direct-bottom-bar')) return;
        if (!e.target.closest('#home-search-wrap') && $('home-view').classList.contains('is-repertoire-searching')) {
          exitRepertoireSearchMode(true);
        }
      });

      if (window.visualViewport) {
        const onViewportChange = () => {
          if ($('home-view').classList.contains('is-repertoire-searching')) {
            syncHomeSearchViewport();
          }
        };
        window.visualViewport.addEventListener('resize', onViewportChange);
        window.visualViewport.addEventListener('scroll', onViewportChange);
      }

}

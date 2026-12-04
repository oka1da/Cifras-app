/* CifraMaster On-Device Native Scraper & Search Engine (CapacitorHttp + DOMParser)
 * Ported from app.py — runs 100% locally inside the Android APK without Render.
 */
(function (global) {
  'use strict';

  const BROWSER_HEADERS = {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'pt-BR,pt;q=0.9'
  };

  function getSiteReferer(url) {
    try {
      const p = new URL(url);
      const h = p.hostname.toLowerCase();
      if (h.includes('cifraclub.com.br') || h.includes('sscdn.co')) return 'https://www.cifraclub.com.br/';
      if (h.includes('cifras.com.br')) return 'https://www.cifras.com.br/';
      if (h.includes('e-chords.com')) return 'https://www.e-chords.com/';
      if (h.includes('letras.mus.br')) return 'https://www.letras.mus.br/';
      return p.origin + '/';
    } catch (e) {
      return 'https://www.cifraclub.com.br/';
    }
  }

  const ALLOWED_DOMAINS = [
    'cifraclub.com.br',
    'm.cifraclub.com.br',
    'cifras.com.br',
    'www.cifras.com.br',
    'e-chords.com',
    'www.e-chords.com',
    'www.letras.mus.br',
    'letras.mus.br'
  ];

  const CC_NON_SONG_PREFIXES = new Set([
    'mais-acessadas', 'estilos', 'aulas', 'blog', 'afinador', 'dicionario',
    'app', 'enviar-cifra', 'musicos', 'listas', 'busca', 'academy', 'pro',
    'palco', 'letras', 'videos', 'partituras', 'tabs', 'contato', 'sobre',
    'termos', 'privacidade', 'ajuda', 'entrar', 'cadastro', 'conta'
  ]);

  const STYLE_SLUG_MAP = {
    'sertanejo': 'sertanejo',
    'sertanejo universitario': 'sertanejo',
    'rock': 'rock',
    'rock nacional': 'rock',
    'mpb': 'mpb',
    'gospel': 'gospelreligioso',
    'louvor': 'gospelreligioso',
    'worship': 'gospelreligioso',
    'pagode': 'pagode',
    'samba': 'samba',
    'pop': 'pop',
    'pop rock': 'pop-rock',
    'forro': 'forro',
    'piseiro': 'forro',
    'reggae': 'reggae',
    'bossa nova': 'bossa-nova',
    'axe': 'axe',
    'funk': 'funk',
    'blues': 'blues',
    'jazz': 'jazz',
    'country': 'country',
    'folk': 'folk',
    'indie': 'indie',
    'heavy metal': 'heavy-metal',
    'punk': 'punk-rock',
    'rap': 'hip-hop-rap',
    'hip hop': 'hip-hop-rap'
  };

  const STYLE_NORMALIZE_MAP = {
    'gospelreligioso': 'Gospel',
    'gospel/religioso': 'Gospel',
    'gospel religioso': 'Gospel',
    'gospel': 'Gospel',
    'religioso': 'Gospel',
    'louvor': 'Gospel',
    'worship': 'Gospel',
    'sertanejo': 'Sertanejo',
    'sertanejo universitario': 'Sertanejo',
    'rock': 'Rock',
    'rock and roll': 'Rock',
    'rock nacional': 'Rock Nacional',
    'pop rock': 'Pop Rock',
    'pop-rock': 'Pop Rock',
    'pop': 'Pop',
    'mpb': 'MPB',
    'bossa nova': 'Bossa Nova',
    'bossa-nova': 'Bossa Nova',
    'pagode': 'Pagode',
    'samba': 'Samba',
    'forro': 'Forró',
    'piseiro': 'Forró',
    'reggae': 'Reggae',
    'axe': 'Axé',
    'funk': 'Funk',
    'blues': 'Blues',
    'jazz': 'Jazz',
    'country': 'Country',
    'folk': 'Folk',
    'indie': 'Indie',
    'heavy metal': 'Heavy Metal',
    'metal': 'Heavy Metal',
    'punk': 'Punk',
    'punk rock': 'Punk',
    'rap': 'Rap',
    'hip hop': 'Hip Hop',
    'hip-hop-rap': 'Hip Hop',
    'romantica': 'Romântica',
    'brega': 'Brega',
    'infantil': 'Infantil',
    'jovem guarda': 'Jovem Guarda',
    'classic rock': 'Rock',
    'hard rock': 'Rock',
    'alternative': 'Indie',
    'alternativo': 'Indie',
    'soul': 'Soul',
    'r&b': 'R&B'
  };

  const INVALID_STYLE_NAMES = new Set([
    '', 'online', 'home', 'inicio', 'início', 'cifra club', 'cifraclub',
    'cifras', 'cifras.com.br', 'e-chords', 'letras', 'letras.mus.br',
    'mais acessadas', 'estilos', 'musicas', 'músicas', 'artistas', 'chords', 'tabs'
  ]);

  const TOP_CACHE = { ts: 0, results: [] };
  const STYLE_CACHE = {};
  const CACHE_TTL_MS = 15 * 60 * 1000;

  function isNative() {
    try {
      const cap = global.Capacitor;
      return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    } catch (e) {
      return false;
    }
  }

  function getCapacitorHttp() {
    try {
      const cap = global.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.CapacitorHttp) {
        return cap.Plugins.CapacitorHttp;
      }
    } catch (e) {}
    return null;
  }

  async function nativeHttpGet(url, extraHeaders, responseType) {
    const headers = Object.assign(
      {},
      BROWSER_HEADERS,
      { 'Referer': getSiteReferer(url) },
      extraHeaders || {}
    );
    const capHttp = getCapacitorHttp();
    if (capHttp && typeof capHttp.get === 'function') {
      const res = await capHttp.get({
        url: url,
        headers: headers,
        responseType: responseType || 'text',
        connectTimeout: 12000,
        readTimeout: 12000
      });
      const status = Number(res && res.status) || 0;
      const rawData = res ? res.data : '';
      const text = typeof rawData === 'string' ? rawData : JSON.stringify(rawData || '');
      return { status: status, text: text, data: rawData };
    }
    const resp = await fetch(url, { headers: headers });
    const text = await resp.text();
    return { status: resp.status, text: text, data: text };
  }

  function cleanText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function stripAccents(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function slugify(s) {
    return stripAccents(String(s || '').toLowerCase())
      .replace(/&/g, ' e ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function titleCaseSlug(slug) {
    return String(slug || '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function cleanDeezerTitleForSlug(title) {
    let t = String(title || '').replace(/\s*[\(\[].*?[\)\]]/g, '');
    t = t.replace(/\s*[-–]\s*(?:ao vivo|live|ac[uú]stic[oa]|remaster.*|vers[aã]o.*|radio edit|part\.?.*|feat\.?.*)$/i, '');
    t = t.replace(/\s+(?:feat\.?|ft\.?|part\.?)\s+.*$/i, '');
    return t.trim() || String(title || '').trim();
  }

  function makeDeezerSongItem(title, artist, targetSource) {
    const cleanTitle = cleanDeezerTitleForSlug(title);
    const aSlug = slugify(artist);
    const tSlug = slugify(cleanTitle);
    if (!aSlug || !tSlug) return null;
    if (targetSource === 'Cifras.com.br') {
      return {
        key: aSlug + '|' + tSlug,
        item: {
          title: cleanTitle,
          artist: artist,
          source: 'Cifras.com.br',
          url: `https://www.cifras.com.br/cifra/${aSlug}/${tSlug}`,
          alt_url: `https://www.cifraclub.com.br/${aSlug}/${tSlug}/`
        }
      };
    }
    return {
      key: aSlug + '|' + tSlug,
      item: {
        title: cleanTitle,
        artist: artist,
        source: 'Cifra Club',
        url: `https://www.cifraclub.com.br/${aSlug}/${tSlug}/`,
        alt_url: `https://www.cifras.com.br/cifra/${aSlug}/${tSlug}`
      }
    };
  }

  function parseJsonLoose(raw) {
    if (raw && typeof raw === 'object') return raw;
    let txt = String(raw || '').trim();
    if (!txt) return null;
    if (!txt.startsWith('{') && !txt.startsWith('[')) {
      const m = txt.match(/(\{[\s\S]*\})/);
      if (m) txt = m[1];
    }
    return JSON.parse(txt);
  }

  function parseHtml(htmlText) {
    return new DOMParser().parseFromString(String(htmlText || ''), 'text/html');
  }

  function normalizeStyleName(raw) {
    const txt = cleanText(raw);
    if (!txt) return '';
    const norm = stripAccents(txt.toLowerCase()).replace(/\s+/g, ' ').replace(/^[\s\-\/|,;]+|[\s\-\/|,;]+$/g, '');
    if (INVALID_STYLE_NAMES.has(norm) || norm.length > 35) return '';
    if (STYLE_NORMALIZE_MAP[norm]) return STYLE_NORMALIZE_MAP[norm];
    const normDash = norm.replace(/-/g, ' ');
    if (STYLE_NORMALIZE_MAP[normDash]) return STYLE_NORMALIZE_MAP[normDash];
    return txt;
  }

  // ---- SEARCH PROVIDERS ----
  async function searchCifraClubSolr(q, rows) {
    const results = [];
    const url = `https://solr.sscdn.co/cc/h2/?q=${encodeURIComponent(q)}&rows=${rows || 25}`;
    try {
      const res = await nativeHttpGet(url, {
        'Referer': 'https://www.cifraclub.com.br/',
        'Origin': 'https://www.cifraclub.com.br',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      });
      if (res.status !== 200) return results;
      const data = parseJsonLoose(res.data || res.text);
      const docs = (data && data.response && data.response.docs) || [];
      for (const d of docs) {
        const docType = String(d.t || '').trim();
        if (docType === '1') continue; // artist-only doc
        const dns = String(d.dns || '').replace(/^\/+|\/+$/g, '');
        const slug = String(d.url || '').replace(/^\/+|\/+$/g, '');
        const title = String(d.txt || '').trim();
        const artist = String(d.art || '').trim();
        if (dns && slug && title && !slug.includes('/')) {
          results.push({
            title: title,
            artist: artist || titleCaseSlug(dns),
            source: 'Cifra Club',
            url: `https://www.cifraclub.com.br/${dns}/${slug}/`,
            alt_url: `https://www.cifras.com.br/cifra/${dns}/${slug}`
          });
          if (results.length >= (rows || 25)) break;
        }
      }
    } catch (e) {}
    return results;
  }

  async function suggestCifraClubSolr(q) {
    const suggestions = [];
    const seen = new Set();
    const url = `https://solr.sscdn.co/cc/h2/?q=${encodeURIComponent(q)}&rows=12`;
    try {
      const res = await nativeHttpGet(url, {
        'Referer': 'https://www.cifraclub.com.br/',
        'Origin': 'https://www.cifraclub.com.br',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      });
      if (res.status !== 200) return suggestions;
      const data = parseJsonLoose(res.data || res.text);
      const docs = (data && data.response && data.response.docs) || [];
      for (const d of docs) {
        const docType = String(d.t || '').trim();
        const title = String(d.txt || '').trim();
        const artist = String(d.art || '').trim();
        if (docType === '1' && (artist || title)) {
          const label = artist || title;
          const k = 'artist|' + label.toLowerCase();
          if (!seen.has(k)) {
            seen.add(k);
            suggestions.push({ type: 'artist', label: label, query: label });
          }
        } else if (title) {
          const k = 'song|' + title.toLowerCase() + '|' + artist.toLowerCase();
          if (!seen.has(k)) {
            seen.add(k);
            suggestions.push({
              type: 'song',
              label: title,
              sub: artist,
              query: artist ? `${title} ${artist}` : title
            });
          }
        }
        if (suggestions.length >= 10) break;
      }
    } catch (e) {}
    return suggestions;
  }

  async function searchEChords(q) {
    const results = [];
    const url = `https://www.e-chords.com/search-all/${encodeURIComponent(q)}`;
    try {
      const res = await nativeHttpGet(url);
      if (res.status !== 200 || !res.text) return results;
      const doc = parseHtml(res.text);
      const seen = new Set();
      doc.querySelectorAll("a[href*='/chords/']").forEach((a) => {
        if (results.length >= 25) return;
        let href = (a.getAttribute('href') || '').trim();
        if (!href) return;
        if (href.startsWith('/')) href = 'https://www.e-chords.com' + href;
        if (!href.includes('/chords/') || seen.has(href)) return;
        const title = cleanText(a.textContent);
        if (!title || title.length < 2) return;
        seen.add(href);
        let artist = 'E-Chords';
        try {
          const parts = new URL(href).pathname.split('/').filter(Boolean);
          if (parts.length >= 3) artist = titleCaseSlug(parts[1]);
        } catch (e) {}
        results.push({ title: title, artist: artist, source: 'E-Chords', url: href });
      });
    } catch (e) {}
    return results;
  }

  async function searchLetrasSolr(q) {
    const results = [];
    const url = `https://solr.sscdn.co/letras/m1/?q=${encodeURIComponent(q)}`;
    try {
      const res = await nativeHttpGet(url, {
        'Referer': 'https://www.letras.mus.br/',
        'Origin': 'https://www.letras.mus.br'
      });
      if (res.status !== 200) return results;
      const data = parseJsonLoose(res.data || res.text);
      const docs = (data && data.response && data.response.docs) || [];
      for (const d of docs) {
        const dns = String(d.dns || '').replace(/^\/+|\/+$/g, '');
        const slug = String(d.url || '').replace(/^\/+|\/+$/g, '');
        const title = String(d.txt || '').trim();
        const artist = String(d.art || '').trim();
        if (dns && slug && title) {
          results.push({
            title: title,
            artist: artist || titleCaseSlug(dns),
            source: 'Letras.mus.br',
            url: `https://www.letras.mus.br/${dns}/${slug}/`
          });
          if (results.length >= 25) break;
        }
      }
    } catch (e) {}
    return results;
  }

  async function searchDeezerArtistTop(q, targetSource) {
    const results = [];
    const qSlug = slugify(q);
    if (!qSlug) return results;
    try {
      const artRes = await nativeHttpGet(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=3`);
      if (artRes.status !== 200) return results;
      const artData = parseJsonLoose(artRes.data || artRes.text);
      const artists = (artData && artData.data) || [];
      let matched = null;
      for (const art of artists) {
        const aSlug = slugify(art.name || '');
        if (aSlug === qSlug || qSlug.includes(aSlug) || aSlug.includes(qSlug)) {
          matched = art;
          break;
        }
      }
      if (!matched || !matched.id) return results;
      const topRes = await nativeHttpGet(`https://api.deezer.com/artist/${matched.id}/top?limit=30`);
      if (topRes.status !== 200) return results;
      const topData = parseJsonLoose(topRes.data || topRes.text);
      const seen = new Set();
      for (const it of (topData && topData.data) || []) {
        const title = String(it.title_short || it.title || '').trim();
        const artName = String((it.artist && it.artist.name) || matched.name || '').trim();
        if (!title || !artName) continue;
        const built = makeDeezerSongItem(title, artName, targetSource || 'Cifra Club');
        if (!built || seen.has(built.key)) continue;
        seen.add(built.key);
        results.push(built.item);
        if (results.length >= 25) break;
      }
    } catch (e) {}
    return results;
  }

  async function searchDeezerCatalog(q, targetSource) {
    const results = [];
    try {
      const res = await nativeHttpGet(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=30&order=RANKING`);
      if (res.status !== 200) return results;
      const data = parseJsonLoose(res.data || res.text);
      const seen = new Set();
      for (const it of (data && data.data) || []) {
        const title = String(it.title_short || it.title || '').trim();
        const artist = String((it.artist && it.artist.name) || '').trim();
        if (!title || !artist) continue;
        const built = makeDeezerSongItem(title, artist, targetSource || 'Cifra Club');
        if (!built || seen.has(built.key)) continue;
        seen.add(built.key);
        results.push(built.item);
        if (results.length >= 25) break;
      }
    } catch (e) {}
    return results;
  }

  async function handleSearch(q, source) {
    const results = [];
    const seenUrls = new Set();
    const seenPairs = new Set();

    const addUnique = (items, dedupePair) => {
      for (const it of items || []) {
        const u = String(it.url || '').replace(/\/+$/, '');
        const pair = slugify(it.title || '') + '|' + slugify(it.artist || '');
        if (!u || seenUrls.has(u)) continue;
        if (dedupePair && !pair.startsWith('|') && seenPairs.has(pair)) continue;
        seenUrls.add(u);
        if (!pair.startsWith('|')) seenPairs.add(pair);
        results.push(it);
      }
    };

    if (source === 'Cifra Club') {
      const [ccRes, topRes] = await Promise.all([
        searchCifraClubSolr(q, 25),
        searchDeezerArtistTop(q, 'Cifra Club')
      ]);
      addUnique(ccRes, false);
      addUnique(topRes, true);
      if (results.length < 25) {
        const dzRes = await searchDeezerCatalog(q, 'Cifra Club');
        addUnique(dzRes, true);
      }
    } else if (source === 'E-Chords') {
      addUnique(await searchEChords(q), false);
    } else if (source === 'Letras.mus.br') {
      addUnique(await searchLetrasSolr(q), false);
    } else if (source === 'Cifras.com.br') {
      addUnique(await searchDeezerArtistTop(q, 'Cifras.com.br'), false);
      if (results.length < 25) {
        addUnique(await searchDeezerCatalog(q, 'Cifras.com.br'), true);
      }
    } else {
      // "Todos": Cifra Club real Solr results FIRST, then Deezer/Cifra Club, then E-Chords
      const [ccRes, topRes, ecRes] = await Promise.all([
        searchCifraClubSolr(q, 25),
        searchDeezerArtistTop(q, 'Cifra Club'),
        searchEChords(q)
      ]);
      addUnique(ccRes, false);
      addUnique(topRes, true);
      if (results.length < 20) {
        const dzRes = await searchDeezerCatalog(q, 'Cifra Club');
        addUnique(dzRes, true);
      }
      addUnique(ecRes.slice(0, 15), true);
    }

    return { results: results.slice(0, 45) };
  }

  // ---- TOP & STYLE SCRAPING ----
  function parseCifraClubListFromHtml(htmlText, includeSource) {
    const doc = parseHtml(htmlText);
    const results = [];
    const seen = new Set();
    const links = doc.querySelectorAll('ol li a[href], .top-list a[href], .list-links a[href], a[href]');
    for (const a of links) {
      if (results.length >= 25) break;
      const href = (a.getAttribute('href') || '').trim();
      if (!href || href.startsWith('#') || href.startsWith('javascript')) continue;
      let path = '';
      if (href.startsWith('http')) {
        try {
          const parsed = new URL(href);
          if (!parsed.hostname.toLowerCase().includes('cifraclub.com.br')) continue;
          path = parsed.pathname;
        } catch (e) { continue; }
      } else if (href.startsWith('/')) {
        path = href;
      } else {
        continue;
      }
      const parts = path.split('?')[0].split('#')[0].split('/').filter(Boolean);
      if (parts.length !== 2) continue;
      const artistSlug = parts[0].toLowerCase();
      const songSlug = parts[1].toLowerCase();
      if (CC_NON_SONG_PREFIXES.has(artistSlug) || songSlug.endsWith('.html')) continue;
      const key = artistSlug + '|' + songSlug;
      if (seen.has(key)) continue;

      const strong = a.querySelector('strong, .song-name, b');
      const span = a.querySelector('span, .artist-name, small');
      let title = strong ? cleanText(strong.textContent) : '';
      let artist = span ? cleanText(span.textContent) : '';

      if (!title) {
        const attrTitle = cleanText(a.getAttribute('title') || '');
        if (attrTitle.includes(' - ')) {
          const p = attrTitle.split(' - ');
          title = cleanText(p[0]);
          artist = artist || cleanText(p[1]);
        } else {
          const rawTxt = cleanText(a.textContent);
          if (rawTxt.includes(' - ')) {
            const p = rawTxt.split(' - ');
            title = cleanText(p[0]);
            artist = artist || cleanText(p[1]);
          } else if (rawTxt && rawTxt.length <= 80) {
            title = rawTxt;
          }
        }
      }
      if (!title || title.length < 2) continue;
      if (!artist) artist = titleCaseSlug(artistSlug);

      seen.add(key);
      const obj = {
        title: title,
        artist: artist,
        url: `https://www.cifraclub.com.br/${artistSlug}/${songSlug}/`,
        alt_url: `https://www.cifras.com.br/cifra/${artistSlug}/${songSlug}`
      };
      if (includeSource) obj.source = 'Cifra Club';
      results.push(obj);
    }
    return results;
  }

  async function handleTop() {
    const now = Date.now();
    if (TOP_CACHE.results.length && now - TOP_CACHE.ts < CACHE_TTL_MS) {
      return { results: TOP_CACHE.results, cached: true };
    }
    let results = [];
    for (const targetUrl of [
      'https://www.cifraclub.com.br/mais-acessadas/',
      'https://m.cifraclub.com.br/mais-acessadas/'
    ]) {
      try {
        const res = await nativeHttpGet(targetUrl);
        if (res.status === 200 && res.text) {
          results = parseCifraClubListFromHtml(res.text, true);
          if (results.length >= 6) break;
        }
      } catch (e) {}
    }
    if (results.length < 5) {
      try {
        const dz = await nativeHttpGet('https://api.deezer.com/chart/0/tracks?limit=25');
        if (dz.status === 200) {
          const data = parseJsonLoose(dz.data || dz.text);
          const seen = new Set(results.map((r) => r.url.replace(/\/+$/, '')));
          for (const it of (data && data.data) || []) {
            const built = makeDeezerSongItem(it.title_short || it.title, it.artist && it.artist.name, 'Cifra Club');
            if (!built) continue;
            const u = built.item.url.replace(/\/+$/, '');
            if (!seen.has(u)) {
              seen.add(u);
              results.push(built.item);
            }
          }
        }
      } catch (e) {}
    }
    if (results.length) {
      TOP_CACHE.ts = now;
      TOP_CACHE.results = results.slice(0, 25);
    }
    return { results: results.slice(0, 25), cached: false };
  }

  async function handleStyle(styleName) {
    const key = String(styleName || '').trim().toLowerCase();
    const now = Date.now();
    if (STYLE_CACHE[key] && now - STYLE_CACHE[key].ts < CACHE_TTL_MS) {
      return { style: styleName, results: STYLE_CACHE[key].results, cached: true };
    }
    const norm = stripAccents(key);
    const slug = STYLE_SLUG_MAP[norm] || norm.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    let results = [];
    if (slug) {
      for (const targetUrl of [
        `https://m.cifraclub.com.br/mais-acessadas/${slug}/`,
        `https://www.cifraclub.com.br/mais-acessadas/${slug}/`
      ]) {
        try {
          const res = await nativeHttpGet(targetUrl);
          if (res.status === 200 && res.text) {
            results = parseCifraClubListFromHtml(res.text, false);
            if (results.length >= 5) break;
          }
        } catch (e) {}
      }
    }
    if (results.length < 5 && styleName) {
      const solrFallback = await searchCifraClubSolr(styleName, 20);
      if (solrFallback.length) {
        results = solrFallback.map(({ source, ...rest }) => rest);
      }
    }
    if (results.length) {
      STYLE_CACHE[key] = { ts: now, results: results.slice(0, 25) };
    }
    return { style: styleName, results: results.slice(0, 25), cached: false };
  }

  // ---- CHORD EXTRACTION (DOMParser) ----
  function extractStyleFromDoc(doc, artist) {
    const artistLow = cleanText(artist).toLowerCase();

    // 1) JSON-LD genre or BreadcrumbList
    const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (const sc of ldScripts) {
      const raw = (sc.textContent || '').trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (!node || typeof node !== 'object') continue;
          let g = node.genre;
          if (Array.isArray(g) && g.length) g = g[0];
          if (typeof g === 'string') {
            const st = normalizeStyleName(g);
            if (st && st.toLowerCase() !== artistLow) return st;
          }
          if (node['@type'] === 'BreadcrumbList' && Array.isArray(node.itemListElement)) {
            for (const it of node.itemListElement.slice(1, 3)) {
              const nm = (it && (it.name || (it.item && it.item.name))) || '';
              const st = normalizeStyleName(nm);
              if (st && st.toLowerCase() !== artistLow) return st;
            }
          }
        }
      } catch (e) {}
    }

    // 2) Breadcrumb links
    for (const sel of [
      "[itemtype*='BreadcrumbList'] a",
      "nav[aria-label*='breadcrumb' i] a",
      '.breadcrumb a',
      '#breadcrumb a',
      'ol.breadcrumb a'
    ]) {
      const links = doc.querySelectorAll(sel);
      if (links.length >= 2) {
        for (let i = 1; i < Math.min(3, links.length); i++) {
          const a = links[i];
          const href = (a.getAttribute('href') || '').toLowerCase();
          if (href.includes('/estilos/') || href.includes('/mais-acessadas/') || links.length >= 3) {
            const st = normalizeStyleName(a.textContent);
            if (st && st.toLowerCase() !== artistLow) return st;
          }
        }
      }
    }

    // 3) Explicit /estilos/ links
    for (const a of doc.querySelectorAll("a[href*='/estilos/']")) {
      const st = normalizeStyleName(a.textContent);
      if (st && st.toLowerCase() !== artistLow) return st;
    }

    // 4) Inline scripts
    for (const sc of doc.querySelectorAll('script')) {
      const rawJs = sc.textContent || '';
      if (!rawJs || (!rawJs.includes('genre') && !rawJs.includes('style') && !rawJs.includes('estilo'))) continue;
      const m = rawJs.match(/"(?:genre|genreName|musicGenre|styleName|estilo)"\s*:\s*"([^"\\]{2,32})"/);
      if (m) {
        const st = normalizeStyleName(m[1]);
        if (st && st.toLowerCase() !== artistLow) return st;
      }
    }
    return '';
  }

  function extractCifraClubVersions(doc, currentUrl) {
    let parts = [];
    try {
      parts = new URL(currentUrl).pathname.split('/').filter(Boolean);
    } catch (e) { return []; }
    if (parts.length < 2) return [];
    const artistSlug = parts[0];
    const songSlug = parts[1];
    const basePath = `/${artistSlug}/${songSlug}/`;
    const baseFull = `https://www.cifraclub.com.br${basePath}`;
    const normCurrent = currentUrl.split('?')[0].split('#')[0].replace(/\/+$/, '').replace('://m.cifraclub.com.br', '://www.cifraclub.com.br');

    const ignoreTokens = [
      'imprimir', 'letra', 'video', 'aula', 'videoaula', 'partitura',
      'baixar', 'download', 'pdf', 'enviar', 'corrigir', 'comentarios',
      'favoritar', 'playlist', 'ouvir', 'traducao', 'significado'
    ];
    const isValidTail = (tail) => {
      if (!tail || tail.includes('/')) return false;
      const low = tail.toLowerCase();
      if (ignoreTokens.some((tok) => low.includes(tok))) return false;
      if (/\.(jpg|jpeg|png|gif|svg|webp|css|js|json|xml|ico)$/.test(low)) return false;
      return true;
    };

    const versions = [];
    const seen = new Set();
    const addVer = (label, url) => {
      let cleanUrl = String(url || '').split('?')[0].split('#')[0].trim();
      if (!cleanUrl) return;
      if (cleanUrl.startsWith('/')) cleanUrl = 'https://www.cifraclub.com.br' + cleanUrl;
      cleanUrl = cleanUrl.replace('://m.cifraclub.com.br', '://www.cifraclub.com.br');
      const key = cleanUrl.replace(/\/+$/, '');
      if (seen.has(key)) return;
      seen.add(key);
      let lbl = cleanText(label);
      if (!lbl || lbl.length > 45) {
        if (key.toLowerCase().includes('simplificada')) lbl = 'Simplificada';
        else if (key === baseFull.replace(/\/+$/, '')) lbl = 'Principal';
        else lbl = titleCaseSlug(key.split('/').pop().replace(/\.html$/i, '')) || 'Versão';
      }
      versions.push({
        label: lbl,
        url: cleanUrl,
        active: key === normCurrent || key + '/imprimir.html' === normCurrent
      });
    };

    addVer('Principal', baseFull);
    doc.querySelectorAll('a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      if (!href || href.startsWith('#') || href.startsWith('javascript')) return;
      const fullHref = href.startsWith('http') ? href : (href.startsWith('/') ? 'https://www.cifraclub.com.br' + href : '');
      if (!fullHref || !fullHref.includes(basePath)) return;
      const tail = fullHref.split(basePath)[1].split('?')[0].split('#')[0].replace(/^\/+|\/+$/g, '');
      if (!isValidTail(tail)) return;
      addVer(a.textContent || a.getAttribute('title') || '', fullHref);
    });
    addVer('Simplificada', baseFull + 'simplificada.html');
    if (versions.length && !versions.some((v) => v.active)) versions[0].active = true;
    return versions.slice(0, 25);
  }

  function extractCifraClub(doc, currentUrl) {
    const titleEl = doc.querySelector('h1.t1') || doc.querySelector('h1');
    const artistEl =
      doc.querySelector('h2.t3 a') ||
      doc.querySelector('h2.t3') ||
      doc.querySelector('.t3 a') ||
      doc.querySelector("[itemprop='byArtist']");
    const keyEl = doc.querySelector('#cifra_tom a') || doc.querySelector('#cifra_tom');
    const pre = doc.querySelector('.cifra_cnt pre') || doc.querySelector('pre');

    let title = titleEl ? cleanText(titleEl.textContent) : '';
    let artist = artistEl ? cleanText(artistEl.textContent) : '';
    const invalidArtists = new Set(['menu principal', 'menu', 'navegação', 'navegacao', 'cifra club', 'cifraclub', '']);
    if (invalidArtists.has(artist.toLowerCase())) artist = '';

    if (!artist || !title) {
      const og = doc.querySelector("meta[property='og:title']");
      let metaTitle = (og && og.getAttribute('content')) || (doc.title || '');
      metaTitle = metaTitle.replace(/\s*[-|–]\s*Cifra\s*Club.*$/i, '').replace(/\s*\(cifra\).*$/i, '').trim();
      if (metaTitle.includes(' - ')) {
        const parts = metaTitle.split(' - ');
        if (!title && parts[0].trim()) title = cleanText(parts[0]);
        if (!artist && parts.length >= 2) {
          const cand = cleanText(parts[parts.length - 1]);
          if (!invalidArtists.has(cand.toLowerCase())) artist = cand;
        }
      }
    }
    if (!artist && currentUrl) {
      try {
        const parts = new URL(currentUrl).pathname.split('/').filter(Boolean);
        if (parts.length) artist = titleCaseSlug(parts[0]);
      } catch (e) {}
    }

    let key = keyEl ? cleanText(keyEl.textContent) : '';
    key = key.replace(/^Tom:\s*/i, '').trim();
    const style = extractStyleFromDoc(doc, artist);
    const content = pre ? pre.textContent : '';
    const versions = currentUrl ? extractCifraClubVersions(doc, currentUrl) : [];
    return { title, artist, key, style, content, versions, source: 'Cifra Club' };
  }

  function extractCifrasComBr(doc) {
    const titleEl = doc.querySelector('h1');
    const artistEl = doc.querySelector('h2 a') || doc.querySelector('h2');
    const pre = doc.querySelector('pre#cifra') || doc.querySelector('pre.cifra') || doc.querySelector('pre');
    const title = titleEl ? cleanText(titleEl.textContent) : '';
    const artist = artistEl ? cleanText(artistEl.textContent) : '';
    return {
      title,
      artist,
      key: '',
      style: extractStyleFromDoc(doc, artist),
      content: pre ? pre.textContent : '',
      versions: [],
      source: 'Cifras.com.br'
    };
  }

  function extractEChords(doc) {
    const titleEl = doc.querySelector('h1');
    const artistEl = doc.querySelector('h2 a') || doc.querySelector('h2');
    const pre = doc.querySelector('pre#core') || doc.querySelector('pre');
    const title = titleEl ? cleanText(titleEl.textContent) : '';
    const artist = artistEl ? cleanText(artistEl.textContent) : '';
    return {
      title,
      artist,
      key: '',
      style: extractStyleFromDoc(doc, artist),
      content: pre ? pre.textContent : '',
      versions: [],
      source: 'E-Chords'
    };
  }

  function extractGeneric(doc, host) {
    const titleEl = doc.querySelector('h1') || doc.querySelector('title');
    const title = titleEl ? cleanText(titleEl.textContent) : 'Cifra Importada';
    const pres = Array.from(doc.querySelectorAll('pre'));
    let content = '';
    if (pres.length) {
      pres.sort((a, b) => (b.textContent || '').length - (a.textContent || '').length);
      content = pres[0].textContent || '';
    } else {
      const lyric = doc.querySelector('.lyric-original') || doc.querySelector('article');
      if (lyric) content = lyric.textContent || '';
    }
    return {
      title,
      artist: '',
      key: '',
      style: extractStyleFromDoc(doc, ''),
      content,
      versions: [],
      source: host.includes('letras.mus.br') ? 'Letras.mus.br' : host
    };
  }

  async function fetchAndParseUrl(url) {
    let host = '';
    try {
      const parsed = new URL(url);
      host = parsed.hostname.toLowerCase();
    } catch (e) {
      return { data: null, err: 'URL inválida' };
    }
    const res = await nativeHttpGet(url);
    if (res.status !== 200 || !res.text) {
      return { data: null, err: `HTTP ${res.status} em ${host}` };
    }
    const doc = parseHtml(res.text);
    let parsed;
    if (host.includes('cifraclub.com.br')) parsed = extractCifraClub(doc, url);
    else if (host.includes('cifras.com.br')) parsed = extractCifrasComBr(doc);
    else if (host.includes('e-chords.com')) parsed = extractEChords(doc);
    else parsed = extractGeneric(doc, host);

    if (!parsed.content || !parsed.content.trim()) {
      return { data: null, err: `Sem cifra extraível em ${host}` };
    }
    let content = parsed.content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^\n+|\n+$/g, '');
    content = content.replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '');
    content = content.replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ');
    return {
      data: {
        title: parsed.title || 'Cifra Online',
        artist: parsed.artist || parsed.source,
        key: parsed.key || '',
        style: parsed.style || '',
        source: parsed.source,
        url: url,
        content: content,
        versions: parsed.versions || []
      },
      err: null
    };
  }

  async function handleCifra(params) {
    const url = (params.get('url') || '').trim();
    const altUrl = (params.get('alt_url') || '').trim();
    const title = (params.get('title') || '').trim();
    const artist = (params.get('artist') || '').trim();

    const urlsToTry = [url];
    if (url.includes('www.cifraclub.com.br')) {
      const mUrl = url.replace('://www.cifraclub.com.br', '://m.cifraclub.com.br');
      urlsToTry.push(mUrl);
      if (!mUrl.replace(/\/+$/, '').endsWith('.html')) {
        urlsToTry.push(mUrl.replace(/\/+$/, '') + '/imprimir.html');
      }
    }
    if (url.includes('cifraclub.com.br') && !url.replace(/\/+$/, '').endsWith('.html')) {
      urlsToTry.push(url.replace(/\/+$/, '') + '/imprimir.html');
    }
    if (altUrl) urlsToTry.push(altUrl);

    for (const u of urlsToTry) {
      let host = '';
      try {
        const p = new URL(u);
        if (p.protocol !== 'http:' && p.protocol !== 'https:') throw new Error('bad');
        host = p.hostname.toLowerCase();
      } catch (e) {
        return { status: 400, data: { detail: 'URL inválida.' } };
      }
      if (!ALLOWED_DOMAINS.some((d) => host === d || host.endsWith('.' + d))) {
        return { status: 400, data: { detail: 'Domínio não suportado.' } };
      }
    }

    const errors = [];
    const tried = new Set();
    for (const u of urlsToTry) {
      const k = u.replace(/\/+$/, '');
      if (tried.has(k)) continue;
      tried.add(k);
      try {
        const out = await fetchAndParseUrl(u);
        if (out.data) return { status: 200, data: out.data };
        if (out.err) errors.push(out.err);
      } catch (e) {
        errors.push(String(e && e.message ? e.message : e));
      }
    }

    const searchQ = `${title} ${artist}`.trim();
    if (searchQ) {
      let matches = await searchCifraClubSolr(searchQ, 5);
      if (!matches.length && title) matches = await searchCifraClubSolr(title, 5);
      for (const cand of matches.slice(0, 3)) {
        const cUrls = [cand.url];
        if (cand.url && cand.url.includes('www.cifraclub.com.br')) {
          cUrls.push(cand.url.replace('://www.cifraclub.com.br', '://m.cifraclub.com.br'));
          cUrls.push(cand.url.replace(/\/+$/, '') + '/imprimir.html');
        }
        if (cand.alt_url) cUrls.push(cand.alt_url);
        for (const cu of cUrls) {
          if (!cu) continue;
          const ck = cu.replace(/\/+$/, '');
          if (tried.has(ck)) continue;
          tried.add(ck);
          try {
            const out = await fetchAndParseUrl(cu);
            if (out.data) return { status: 200, data: out.data };
            if (out.err) errors.push(out.err);
          } catch (e) {}
        }
      }
    }

    return {
      status: 502,
      data: { detail: 'Não foi possível baixar a cifra (' + errors.slice(0, 3).join(' | ') + ').' }
    };
  }

  async function handleApiRequest(pathWithQuery) {
    const parsed = new URL(pathWithQuery, 'https://local.ciframaster');
    const pathname = parsed.pathname;
    const params = parsed.searchParams;

    if (pathname === '/api/google/config') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          configured: true,
          client_id: '500095451824-536fp1g3f5f8f62og16t5lg0oom9incd.apps.googleusercontent.com'
        })
      };
    }
    if (pathname === '/api/search') {
      const q = (params.get('q') || '').trim();
      const source = params.get('source') || 'Todos';
      const data = q ? await handleSearch(q, source) : { results: [] };
      return { ok: true, status: 200, json: async () => data };
    }
    if (pathname === '/api/suggest') {
      const q = (params.get('q') || '').trim();
      const suggestions = q.length >= 2 ? await suggestCifraClubSolr(q) : [];
      return { ok: true, status: 200, json: async () => ({ suggestions }) };
    }
    if (pathname === '/api/top') {
      const data = await handleTop();
      return { ok: true, status: 200, json: async () => data };
    }
    if (pathname === '/api/style') {
      const name = (params.get('name') || '').trim();
      const data = await handleStyle(name);
      return { ok: true, status: 200, json: async () => data };
    }
    if (pathname === '/api/cifra') {
      const res = await handleCifra(params);
      return { ok: res.status >= 200 && res.status < 300, status: res.status, json: async () => res.data };
    }
    return { ok: false, status: 404, json: async () => ({ detail: 'Endpoint não suportado' }) };
  }

  global.NativeCifraEngine = {
    isNative: isNative,
    handleApiRequest: handleApiRequest
  };
})(window);

    // CHORD / TRANSPOSITION ENGINE
    function normalizeLineChars(line) {
      return String(line || '')
        .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
        .replace(/[\u200b-\u200f\ufeff\u00ad\u2060]/g, '')
        .replace(/\t/g, '  ');
    }

    function stripChordWrap(tok) {
      const clean = String(tok || '').replace(/[\u200b-\u200f\ufeff\u00ad\u2060]/g, '');
      const m = clean.match(/^([(\[{|]*)(.*?)([)\]}.,;*↓↑~!?|:]*)$/);
      return m ? { pre: m[1], core: m[2], post: m[3] } : { pre: '', core: clean, post: '' };
    }

    function isChordToken(tok) {
      const clean = String(tok || '').replace(/[\u200b-\u200f\ufeff\u00ad\u2060]/g, '');
      if (!clean || clean.length > 26) return false;
      const { core } = stripChordWrap(clean);
      if (!core || core.length > 22) return false;
      if (/^[A-G]$/.test(core)) return true;
      return CHORD_TOKEN_RE.test(core);
    }

    function isTabLine(line) {
      const clean = normalizeLineChars(line).trim();
      if (!clean) return false;
      // Standard guitar/bass/ukulele tab line: e|---0---2---| or E:---3---| or |---0---|
      const m = clean.match(/^(?:[eEBGDAa][#b]?|[1-6])?\s*[|:](.+)$/);
      if (!m) return false;
      const body = m[1];
      if (!/^[-0-9hHpPsSbBrRtTvV\/\\~^xX()|*.\s]+$/.test(body)) return false;
      const dashCount = (body.match(/-/g) || []).length;
      return dashCount >= 3 || (dashCount >= 1 && body.includes('|'));
    }

    function stripTablature(content) {
      const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
      const isTab = lines.map(l => isTabLine(l));
      let removed = 0;
      const kept = [];

      for (let i = 0; i < lines.length; i++) {
        if (isTab[i]) {
          removed++;
          continue;
        }
        const trimmed = normalizeLineChars(lines[i]).trim();
        // Skip orphaned tab labels right above a tab block (e.g. "Parte 1 de 2", "[Tab - Intro]")
        const nextIsTab = (i + 1 < lines.length && isTab[i + 1]) || (i + 2 < lines.length && !lines[i + 1].trim() && isTab[i + 2]);
        if (nextIsTab && (/^parte\s+\d+\s+de\s+\d+$/i.test(trimmed) || /^\[\s*tab\b[^\]]*\]$/i.test(trimmed) || /^tab\s*:?$/i.test(trimmed))) {
          removed++;
          continue;
        }
        kept.push(lines[i]);
      }

      // Collapse 3+ consecutive blank lines into 2
      const cleaned = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      return { text: cleaned, removed };
    }

    function stripIntroAndSolos(content) {
      const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
      const kept = [];
      let removed = 0;
      let skippingBlock = false;

      const isIntroOrSoloHeader = (trimmed) => {
        if (/^\[\s*(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio|tab\s*-?\s*(?:intro|solo))\b[^\]]*\]/i.test(trimmed)) return true;
        if (/^(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio)(?:\s*\d*)?\s*:/i.test(trimmed)) return true;
        return false;
      };

      const isOtherSectionHeader = (trimmed) => {
        if (/^\[[^\]]+\]/.test(trimmed) && !isIntroOrSoloHeader(trimmed)) return true;
        if (/^(?:primeira|segunda|terceira|quarta|parte|verso|estrofe|refr[ãa]o|pr[ée]-refr[ãa]o|ponte|final|coda|outro|base)\b[^:]*:/i.test(trimmed)) return true;
        return false;
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = normalizeLineChars(line).trim();

        if (isIntroOrSoloHeader(trimmed)) {
          removed++;
          // If it's a single-line inline intro like "[Intro] G D Em C", only skip subsequent chord/tab lines
          skippingBlock = true;
          continue;
        }

        if (skippingBlock) {
          if (trimmed === '') {
            // Blank line ends the intro/solo block
            skippingBlock = false;
            kept.push(line);
            continue;
          }
          if (isOtherSectionHeader(trimmed)) {
            skippingBlock = false;
            kept.push(line);
            continue;
          }
          if (isChordLine(line) || isTabLine(line) || /^\(?\s*(?:\d+x|x\d+|dedilhado|batida|abafado|base|repita)[^)]*\)?$/i.test(trimmed)) {
            removed++;
            continue;
          }
          // Hit actual lyrics -> stop skipping
          skippingBlock = false;
        }

        kept.push(line);
      }

      const cleaned = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      return { text: cleaned, removed };
    }

    function isChordLine(line) {
      const cleanLine = normalizeLineChars(line);
      const trimmed = cleanLine.trim();
      if (!trimmed) return false;
      if (isTabLine(trimmed)) return false;
      if (/^\[[^\]]+\]$/.test(trimmed)) return false;

      // Remove leading section tag like "[Intro]" or "Intro:" when evaluating tokens
      const withoutTag = trimmed
        .replace(/^\[[^\]]+\]\s*/, '')
        .replace(/^(?:Intro|Introdução|Introducao|Solo|Refrão|Refrao|Ponte|Final|Base|Riff|Tab|Parte\s*\d*|Pré-Refrão|Pre-Refrao|Verso|Estrofe|Passagem|Interlúdio|Interludio|Coda|Outro)\s*:\s*/i, '')
        .replace(/\((?:\d+x|x\d+|dedilhado|solo|batida|abafado|parada|repita[^)]*|2x|3x|4x)\)/gi, ' ');
      if (!withoutTag.trim()) return false;

      const rawTokens = withoutTag.trim().split(/[\s|]+/).filter(Boolean);
      let chordCount = 0;
      let nonChordCount = 0;
      for (const t of rawTokens) {
        if (isChordToken(t)) {
          chordCount++;
        } else if (t.includes('-') && t.split('-').filter(Boolean).length >= 2 && t.split('-').filter(Boolean).every(p => isChordToken(p))) {
          chordCount += t.split('-').filter(Boolean).length;
        } else if (/^(\||\/|\\|-|–|—|->|=>|~|\*|:|x\d+|\d+x|\(\d+x\)|\(x\d+\)|\(|\)|↓|↑|\.\.\.|[0-9]+x)$/i.test(t)) {
          // allowed musical separator/annotation
        } else {
          nonChordCount++;
        }
      }
      if (chordCount === 0) return false;
      if (nonChordCount === 0) return true;
      // Allow brief annotations (e.g. "C  (dedilhado)" or "Am  D  (2x)") on chord lines
      return chordCount >= nonChordCount;
    }

    function noteToIndex(note) {
      let i = NOTES_SHARP.indexOf(note);
      if (i !== -1) return i;
      return NOTES_FLAT.indexOf(note);
    }

    function indexToNote(idx, useFlats) {
      const n = ((idx % 12) + 12) % 12;
      return useFlats ? NOTES_FLAT[n] : NOTES_SHARP[n];
    }

    function parseKeyRoot(keyStr) {
      if (!keyStr) return { root: 'C', minor: false, idx: 0 };
      const m = keyStr.match(/^([A-G][#b]?)(m?)/);
      if (!m) return { root: 'C', minor: false, idx: 0 };
      return { root: m[1], minor: m[2] === 'm', idx: Math.max(0, noteToIndex(m[1])) };
    }

    function transposeKeyName(keyStr, semitones) {
      const { idx, minor } = parseKeyRoot(keyStr);
      const nextIdx = ((idx + semitones) % 12 + 12) % 12;
      const preferFlat = FLAT_KEYS.has(keyStr) && semitones !== 0;
      const note = indexToNote(nextIdx, preferFlat);
      return note + (minor ? 'm' : '');
    }

    function transposeChordToken(token, semitones, useFlats) {
      if (!isChordToken(token) || semitones === 0) return token;
      const { pre, core, post } = stripChordWrap(token);
      const transposedCore = core
        .replace(/^([A-G][#b]?)/, (root) => {
          const idx = noteToIndex(root);
          return idx === -1 ? root : indexToNote(idx + semitones, useFlats);
        })
        .replace(/\/([A-G][#b]?)$/, (_, bass) => {
          const idx = noteToIndex(bass);
          return idx === -1 ? '/' + bass : '/' + indexToNote(idx + semitones, useFlats);
        });
      return pre + transposedCore + post;
    }

    function transposeLinePreserveSpacing(line, semitones, useFlats) {
      const cleanLine = normalizeLineChars(line);
      if (!isChordLine(cleanLine) || semitones === 0) return cleanLine;
      line = cleanLine;
      const regex = /\S+/g;
      let match;
      const items = [];
      while ((match = regex.exec(line)) !== null) {
        items.push({ text: match[0], pos: match.index });
      }
      let out = '';
      for (const item of items) {
        const transposed = transposeChordToken(item.text, semitones, useFlats);
        let pad = item.pos - out.length;
        if (pad < 1 && out.length > 0) pad = 1;
        if (pad > 0) out += ' '.repeat(pad);
        out += transposed;
      }
      return out;
    }

    function transposeContent(content, semitones, targetKey) {
      if (!semitones) return content;
      const useFlats = FLAT_KEYS.has(targetKey || '');
      return content.split('\n').map(line => transposeLinePreserveSpacing(line, semitones, useFlats)).join('\n');
    }

    function detectKeyFromContent(content) {
      const lines = (content || '').split('\n');
      for (const line of lines) {
        if (isChordLine(line)) {
          const tokens = line.trim().split(/\s+/);
          for (const t of tokens) {
            if (isChordToken(t)) {
              const m = t.match(/^([A-G][#b]?)(m(?![a-z]))?/);
              if (m) return m[1] + (m[2] || '');
            }
          }
        }
      }
      return 'C';
    }

    function getTabLineIndices(content) {
      const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
      const isTab = lines.map(l => isTabLine(l));
      const hidden = new Set();
      for (let i = 0; i < lines.length; i++) {
        if (isTab[i]) {
          hidden.add(i);
          continue;
        }
        const trimmed = normalizeLineChars(lines[i]).trim();
        const nextIsTab = (i + 1 < lines.length && isTab[i + 1]) || (i + 2 < lines.length && !lines[i + 1].trim() && isTab[i + 2]);
        if (nextIsTab && (/^parte\s+\d+\s+de\s+\d+$/i.test(trimmed) || /^\[\s*tab\b[^\]]*\]$/i.test(trimmed) || /^tab\s*:?$/i.test(trimmed))) {
          hidden.add(i);
        }
      }
      return hidden;
    }

    function getIntroSoloLineIndices(content) {
      const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
      const hidden = new Set();
      let skippingBlock = false;

      const isIntroOrSoloHeader = (trimmed) => {
        if (/^\[\s*(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio|tab\s*-?\s*(?:intro|solo))\b[^\]]*\]/i.test(trimmed)) return true;
        if (/^(?:intro|introdu[çc][ãa]o|solo|riff|interl[úu]dio)(?:\s*\d*)?\s*:/i.test(trimmed)) return true;
        return false;
      };

      const isOtherSectionHeader = (trimmed) => {
        if (/^\[[^\]]+\]/.test(trimmed) && !isIntroOrSoloHeader(trimmed)) return true;
        if (/^(?:primeira|segunda|terceira|quarta|parte|verso|estrofe|refr[ãa]o|pr[ée]-refr[ãa]o|ponte|final|coda|outro|base)\b[^:]*:/i.test(trimmed)) return true;
        return false;
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = normalizeLineChars(line).trim();

        if (isIntroOrSoloHeader(trimmed)) {
          hidden.add(i);
          skippingBlock = true;
          continue;
        }

        if (skippingBlock) {
          if (trimmed === '' || isOtherSectionHeader(trimmed)) {
            skippingBlock = false;
            continue;
          }
          if (isChordLine(line) || isTabLine(line) || /^\(?\s*(?:\d+x|x\d+|dedilhado|batida|abafado|base|repita)[^)]*\)?$/i.test(trimmed)) {
            hidden.add(i);
            continue;
          }
          skippingBlock = false;
        }
      }
      return hidden;
    }

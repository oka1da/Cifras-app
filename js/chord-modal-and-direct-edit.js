    // FULLSCREEN
    document.addEventListener('fullscreenchange', () => {
      if (!$('reader-view').classList.contains('view-hidden')) {
        fitLyricsToScreen($('cifra-content').textContent);
        refreshTitleMarquees();
      }
    });
    window.addEventListener('resize', () => {
      if (!$('reader-view').classList.contains('view-hidden')) {
        fitLyricsToScreen($('cifra-content').textContent);
        refreshTitleMarquees();
      } else {
        syncPlaylistNameMarquees();
      }
    });

    // CHORD DIAGRAM ENGINE & REPLACE MODAL (100% OFFLINE)
    const OPEN_CHORDS = {
      'C':      [[-1,3,2,0,1,0]],
      'Cm':     [[-1,3,5,5,4,3]],
      'C7':     [[-1,3,2,3,1,0]],
      'Cm7':    [[-1,3,5,3,4,3]],
      'C7M':    [[-1,3,2,0,0,0]],
      'C9':     [[-1,3,2,0,3,0], [-1,3,2,3,3,0]],
      'Cadd9':  [[-1,3,2,0,3,0]],
      'Csus4':  [[-1,3,3,0,1,1]],
      'C/G':    [[3,3,2,0,1,0]],
      'C/E':    [[0,3,2,0,1,0]],
      'D':      [[-1,-1,0,2,3,2]],
      'Dm':     [[-1,-1,0,2,3,1]],
      'D7':     [[-1,-1,0,2,1,2]],
      'Dm7':    [[-1,-1,0,2,1,1]],
      'D7M':    [[-1,-1,0,2,2,2]],
      'D9':     [[-1,-1,0,2,3,0]],
      'Dadd9':  [[-1,-1,0,2,3,0]],
      'Dsus4':  [[-1,-1,0,2,3,3]],
      'Dsus2':  [[-1,-1,0,2,3,0]],
      'D4':     [[-1,-1,0,2,3,3]],
      'D/F#':   [[2,0,0,2,3,2]],
      'D/A':    [[-1,0,0,2,3,2]],
      'E':      [[0,2,2,1,0,0]],
      'Em':     [[0,2,2,0,0,0]],
      'E7':     [[0,2,0,1,0,0], [0,2,2,1,3,0]],
      'Em7':    [[0,2,2,0,3,0], [0,2,0,0,0,0]],
      'E7M':    [[0,2,1,1,0,0]],
      'Esus4':  [[0,2,2,2,0,0]],
      'E4':     [[0,2,2,2,0,0]],
      'E/G#':   [[4,2,2,1,0,0]],
      'F':      [[1,3,3,2,1,1], [-1,-1,3,2,1,1]],
      'Fm':     [[1,3,3,1,1,1]],
      'F7':     [[1,3,1,2,1,1]],
      'Fm7':    [[1,3,1,1,1,1]],
      'F7M':    [[-1,-1,3,2,1,0], [1,-1,2,2,1,0]],
      'F#':     [[2,4,4,3,2,2]],
      'F#m':    [[2,4,4,2,2,2]],
      'F#7':    [[2,4,2,3,2,2]],
      'F#m7':   [[2,4,2,2,2,2], [2,-1,2,2,2,0]],
      'G':      [[3,2,0,0,0,3], [3,2,0,0,3,3]],
      'Gm':     [[3,5,5,3,3,3]],
      'G7':     [[3,2,0,0,0,1]],
      'Gm7':    [[3,5,3,3,3,3], [3,-1,3,3,3,-1]],
      'G7M':    [[3,2,0,0,0,2], [3,-1,4,4,3,-1]],
      'G6':     [[3,2,0,0,0,0]],
      'G9':     [[3,0,0,2,0,3]],
      'G/B':    [[-1,2,0,0,3,3], [-1,2,0,0,0,3]],
      'A':      [[-1,0,2,2,2,0]],
      'Am':     [[-1,0,2,2,1,0]],
      'A7':     [[-1,0,2,0,2,0]],
      'Am7':    [[-1,0,2,0,1,0]],
      'A7M':    [[-1,0,2,1,2,0]],
      'A9':     [[-1,0,2,2,0,0]],
      'Aadd9':  [[-1,0,2,2,0,0]],
      'Asus4':  [[-1,0,2,2,3,0]],
      'A4':     [[-1,0,2,2,3,0]],
      'A7sus4': [[-1,0,2,0,3,0]],
      'A/C#':   [[-1,4,2,2,2,0]],
      'Am/G':   [[3,0,2,2,1,0]],
      'Bb':     [[-1,1,3,3,3,1]],
      'Bbm':    [[-1,1,3,3,2,1]],
      'B':      [[-1,2,4,4,4,2]],
      'Bm':     [[-1,2,4,4,3,2]],
      'B7':     [[-1,2,1,2,0,2], [-1,2,4,2,4,2]],
      'Bm7':    [[-1,2,4,2,3,2], [-1,2,0,2,0,2]],
      'B/D#':   [[-1,-1,1,4,4,2]]
    };

    function getMovableShapes(rootIdx, suffix) {
      const shapes = [];
      const eFret = ((rootIdx - 4) % 12 + 12) % 12; // E = 4
      const aFret = ((rootIdx - 9) % 12 + 12) % 12; // A = 9
      const s = (suffix || '').replace(/\s+/g, '');

      const eMap = {
        '':       [0,2,2,1,0,0],
        'm':      [0,2,2,0,0,0],
        '7':      [0,2,0,1,0,0],
        'm7':     [0,2,0,0,0,0],
        '7M':     [0,-1,1,1,0,-1],
        'maj7':   [0,-1,1,1,0,-1],
        'sus4':   [0,2,2,2,0,0],
        '4':      [0,2,2,2,0,0],
        'dim':    [0,-1,2,0,2,-1],
        '°':      [0,-1,2,0,2,-1],
        'º':      [0,-1,2,0,2,-1],
        'aug':    [0,3,2,1,1,0],
        '6':      [0,-1,2,1,2,-1],
        'm7(b5)': [0,-1,0,0,-1,-1]
      };
      const aMap = {
        '':       [-1,0,2,2,2,0],
        'm':      [-1,0,2,2,1,0],
        '7':      [-1,0,2,0,2,0],
        'm7':     [-1,0,2,0,1,0],
        '7M':     [-1,0,2,1,2,0],
        'maj7':   [-1,0,2,1,2,0],
        'sus4':   [-1,0,2,2,3,0],
        '4':      [-1,0,2,2,3,0],
        'sus2':   [-1,0,2,2,0,0],
        '9':      [-1,0,2,0,0,0],
        'add9':   [-1,0,2,2,0,0],
        'dim':    [-1,0,1,2,1,-1],
        '°':      [-1,0,1,2,1,-1],
        'º':      [-1,0,1,2,1,-1],
        'm7(b5)': [-1,0,1,0,1,-1],
        '6':      [-1,0,2,2,2,2]
      };

      let key = s;
      if (!(key in eMap) && !(key in aMap)) {
        if (/^m.*7/.test(s)) key = 'm7';
        else if (/^m/.test(s)) key = 'm';
        else if (/7M|maj7|7\+/.test(s)) key = '7M';
        else if (/7/.test(s)) key = '7';
        else if (/sus4|4/.test(s)) key = 'sus4';
        else if (/9/.test(s)) key = '9';
        else if (/dim|°|º/.test(s)) key = 'dim';
        else key = '';
      }

      if (aMap[key] && aFret > 0) {
        shapes.push(aMap[key].map(v => v < 0 ? -1 : v + aFret));
      }
      if (eMap[key] && eFret > 0) {
        shapes.push(eMap[key].map(v => v < 0 ? -1 : v + eFret));
      }
      return shapes;
    }

    function lookupChordVoicings(chordStr) {
      const { core } = stripChordWrap(chordStr || '');
      if (!core) return [];
      const results = [];
      const seen = new Set();
      const add = (arr) => {
        const k = arr.join(',');
        if (!seen.has(k)) { seen.add(k); results.push(arr); }
      };

      // Exact match in OPEN_CHORDS
      if (OPEN_CHORDS[core]) OPEN_CHORDS[core].forEach(add);

      // Enharmonic / alias normalization
      const m = core.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
      if (m) {
        const root = m[1];
        const suffix = (m[2] || '').replace(/maj7/i, '7M').replace(/7\+/g, '7M');
        const bass = m[3] || '';
        const rootIdx = noteToIndex(root);
        if (rootIdx !== -1) {
          const sharpRoot = NOTES_SHARP[rootIdx];
          const flatRoot = NOTES_FLAT[rootIdx];
          const candidates = [
            sharpRoot + suffix + (bass ? '/' + bass : ''),
            flatRoot + suffix + (bass ? '/' + bass : ''),
            sharpRoot + suffix,
            flatRoot + suffix
          ];
          for (const c of candidates) {
            if (OPEN_CHORDS[c]) OPEN_CHORDS[c].forEach(add);
          }
          getMovableShapes(rootIdx, suffix).forEach(add);
        }
      }
      return results;
    }

    function renderChordSvg(frets) {
      if (!frets || frets.length !== 6) {
        return `<div style="padding:24px;color:var(--text-muted);font-size:0.86rem;">Diagrama não disponível para este acorde.</div>`;
      }
      const pressed = frets.filter(f => f > 0);
      const minFret = pressed.length ? Math.min(...pressed) : 1;
      const maxFret = pressed.length ? Math.max(...pressed) : 1;
      const baseFret = maxFret <= 5 ? 1 : minFret;

      const W = 190, H = 205;
      const x0 = 36, y0 = 36, sGap = 24, fGap = 30;
      const numFrets = 5;
      let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;">`;

      // Nut or fret indicator
      if (baseFret === 1) {
        svg += `<rect x="${x0 - 1}" y="${y0 - 4}" width="${sGap * 5 + 2}" height="5" rx="2" fill="var(--text)"/>`;
      } else {
        svg += `<text x="${x0 - 10}" y="${y0 + fGap * 0.65}" text-anchor="end" font-size="13" font-weight="700" fill="var(--accent)" font-family="var(--mono)">${baseFret}ª</text>`;
      }

      // Fret lines
      for (let f = 0; f <= numFrets; f++) {
        const y = y0 + f * fGap;
        svg += `<line x1="${x0}" y1="${y}" x2="${x0 + sGap * 5}" y2="${y}" stroke="var(--border)" stroke-width="1.5"/>`;
      }
      // String lines
      for (let s = 0; s < 6; s++) {
        const x = x0 + s * sGap;
        svg += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y0 + fGap * numFrets}" stroke="var(--text-muted)" stroke-width="${1.8 - s * 0.14}"/>`;
      }

      // Detect barre on minFret if >= 2 strings use minFret and no open string between them
      const minIndices = [];
      frets.forEach((f, i) => { if (f === minFret && minFret > 0) minIndices.push(i); });
      if (minIndices.length >= 2) {
        const firstS = minIndices[0], lastS = minIndices[minIndices.length - 1];
        let validBarre = true;
        for (let s = firstS; s <= lastS; s++) {
          if (frets[s] < minFret) { validBarre = false; break; }
        }
        if (validBarre && (minFret - baseFret + 1) >= 1 && (minFret - baseFret + 1) <= numFrets) {
          const by = y0 + (minFret - baseFret + 0.5) * fGap;
          const bx1 = x0 + firstS * sGap;
          const bx2 = x0 + lastS * sGap;
          svg += `<line x1="${bx1}" y1="${by}" x2="${bx2}" y2="${by}" stroke="var(--accent)" stroke-width="14" stroke-linecap="round" opacity="0.88"/>`;
        }
      }

      // Dots, X, O
      const stringNames = ['E','A','D','G','B','e'];
      for (let s = 0; s < 6; s++) {
        const x = x0 + s * sGap;
        const f = frets[s];
        if (f < 0) {
          svg += `<text x="${x}" y="${y0 - 12}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-muted)" font-family="var(--mono)">×</text>`;
        } else if (f === 0) {
          svg += `<circle cx="${x}" cy="${y0 - 16}" r="5" fill="none" stroke="var(--text-muted)" stroke-width="1.8"/>`;
        } else {
          const rel = f - baseFret + 1;
          if (rel >= 1 && rel <= numFrets) {
            const cy = y0 + (rel - 0.5) * fGap;
            svg += `<circle cx="${x}" cy="${cy}" r="8.5" fill="var(--accent)"/>`;
          }
        }
        svg += `<text x="${x}" y="${y0 + fGap * numFrets + 16}" text-anchor="middle" font-size="11" fill="var(--text-muted)" font-family="var(--mono)">${stringNames[s]}</text>`;
      }
      svg += `</svg>`;
      return svg;
    }

    function extractUniqueChordsFromContent(content) {
      const rawLines = String(content || '').replace(/\r\n/g, '\n').split('\n');
      const seen = new Set();
      const list = [];
      for (let li = 0; li < rawLines.length; li++) {
        const cleanLine = normalizeLineChars(rawLines[li]);
        if (!isChordLine(cleanLine)) continue;
        const mTag = cleanLine.match(/^(\s*\[[^\]]+\])(.*)$/);
        const seg = mTag ? mTag[2] : cleanLine;
        const regex = /\S+/g;
        let m, occ = 0;
        while ((m = regex.exec(seg)) !== null) {
          const tok = m[0];
          if (isChordToken(tok)) {
            const { core } = stripChordWrap(tok);
            if (core && !seen.has(core)) {
              seen.add(core);
              list.push({ chord: core, lineIdx: li, occ });
            }
            occ++;
          }
        }
      }
      return list;
    }

    function renderMiniChordSvg(frets) {
      if (!frets || frets.length !== 6) {
        return '<span class="chord-mini-empty">—</span>';
      }
      const pressed = frets.filter(f => f > 0);
      const minFret = pressed.length ? Math.min(...pressed) : 1;
      const maxFret = pressed.length ? Math.max(...pressed) : 1;
      const baseFret = maxFret <= 5 ? 1 : minFret;

      const W = 58, H = 62;
      const x0 = 13, y0 = 13, sGap = 7.4, fGap = 9.2;
      const numFrets = 5;
      let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;

      if (baseFret === 1) {
        svg += `<rect x="${x0 - 0.5}" y="${y0 - 2}" width="${(sGap * 5 + 1).toFixed(1)}" height="2.4" rx="1" fill="var(--text)"/>`;
      } else {
        svg += `<text x="${x0 - 3}" y="${(y0 + fGap * 0.72).toFixed(1)}" text-anchor="end" font-size="6.8" font-weight="800" fill="var(--accent)" font-family="var(--mono)">${baseFret}ª</text>`;
      }

      for (let f = 0; f <= numFrets; f++) {
        const y = (y0 + f * fGap).toFixed(1);
        svg += `<line x1="${x0}" y1="${y}" x2="${(x0 + sGap * 5).toFixed(1)}" y2="${y}" stroke="var(--border)" stroke-width="0.9"/>`;
      }
      for (let s = 0; s < 6; s++) {
        const x = (x0 + s * sGap).toFixed(1);
        svg += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${(y0 + fGap * numFrets).toFixed(1)}" stroke="var(--text-muted)" stroke-width="0.9"/>`;
      }

      const minIndices = [];
      frets.forEach((f, i) => { if (f === minFret && minFret > 0) minIndices.push(i); });
      if (minIndices.length >= 2) {
        const firstS = minIndices[0], lastS = minIndices[minIndices.length - 1];
        let validBarre = true;
        for (let s = firstS; s <= lastS; s++) {
          if (frets[s] < minFret) { validBarre = false; break; }
        }
        if (validBarre && (minFret - baseFret + 1) >= 1 && (minFret - baseFret + 1) <= numFrets) {
          const by = (y0 + (minFret - baseFret + 0.5) * fGap).toFixed(1);
          const bx1 = (x0 + firstS * sGap).toFixed(1);
          const bx2 = (x0 + lastS * sGap).toFixed(1);
          svg += `<line x1="${bx1}" y1="${by}" x2="${bx2}" y2="${by}" stroke="var(--accent)" stroke-width="5.2" stroke-linecap="round" opacity="0.9"/>`;
        }
      }

      for (let s = 0; s < 6; s++) {
        const x = (x0 + s * sGap).toFixed(1);
        const f = frets[s];
        if (f < 0) {
          svg += `<text x="${x}" y="${y0 - 4}" text-anchor="middle" font-size="6.8" font-weight="700" fill="var(--text-muted)" font-family="var(--mono)">×</text>`;
        } else if (f === 0) {
          svg += `<circle cx="${x}" cy="${y0 - 6.2}" r="2.1" fill="none" stroke="var(--text-muted)" stroke-width="1"/>`;
        } else {
          const rel = f - baseFret + 1;
          if (rel >= 1 && rel <= numFrets) {
            const cy = (y0 + (rel - 0.5) * fGap).toFixed(1);
            svg += `<circle cx="${x}" cy="${cy}" r="3.1" fill="var(--accent)"/>`;
          }
        }
      }
      svg += '</svg>';
      return svg;
    }

    function renderChordDiagramsStripHtml(content) {
      const chords = extractUniqueChordsFromContent(content);
      if (!chords.length) return '';
      return chords.map(c => {
        const voicings = lookupChordVoicings(c.chord);
        const svg = voicings.length > 0 ? renderMiniChordSvg(voicings[0]) : renderMiniChordSvg(null);
        return `
          <button type="button" class="chord-mini-card" data-mini-chord="${escapeHtml(c.chord)}" data-line="${c.lineIdx}" data-occ="${c.occ}" title="Ver forma ou trocar ${escapeHtml(c.chord)}" aria-label="Acorde ${escapeHtml(c.chord)}">
            <span class="chord-mini-name">${escapeHtml(c.chord)}</span>
            <span class="chord-mini-svg">${svg}</span>
          </button>
        `;
      }).join('');
    }

    let activeChordModalCtx = null;

    function updateChordModalDiagram(chordName) {
      const voicings = lookupChordVoicings(chordName);
      if (!activeChordModalCtx) return;
      activeChordModalCtx.voicings = voicings;
      if (activeChordModalCtx.varIdx >= voicings.length) activeChordModalCtx.varIdx = 0;

      const activeCapo = activeChordModalCtx.isOnline
        ? Number((state.selectedOnlineSong && state.selectedOnlineSong.capo) || 0)
        : Number(state.liveCapo || 0);

      $('chord-modal-title').textContent = `Acorde: ${chordName}`;
      const nav = $('chord-var-nav');
      if (voicings.length > 0) {
        $('chord-svg-container').innerHTML = renderChordSvg(voicings[activeChordModalCtx.varIdx]);
        if (voicings.length > 1) {
          nav.classList.remove('view-hidden');
          $('chord-var-label').textContent = `Forma ${activeChordModalCtx.varIdx + 1}/${voicings.length}`;
        } else {
          nav.classList.add('view-hidden');
        }
        $('chord-diagram-note').textContent = activeCapo > 0
          ? `Forma tocada com Capo na ${activeCapo}ª casa`
          : 'Afinação padrão (E A D G B e)';
      } else {
        $('chord-svg-container').innerHTML = renderChordSvg(null);
        nav.classList.add('view-hidden');
        $('chord-diagram-note').textContent = 'Você ainda pode trocar e salvar este acorde abaixo.';
      }
    }

    function openChordModal(lineIdx, occIdx, displayChord, opts) {
      const isOnline = !!(opts && opts.isOnline);
      const fromDiagramBar = !!(opts && opts.fromDiagramBar);
      if (!isOnline) {
        stopAutoScroll();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
      activeChordModalCtx = {
        lineIdx,
        occIdx,
        originalDisplayChord: displayChord,
        isOnline,
        fromDiagramBar,
        voicings: [],
        varIdx: 0
      };
      const btnOne = $('btn-chord-replace-one');
      if (btnOne) btnOne.classList.toggle('view-hidden', fromDiagramBar);
      $('chord-replace-input').value = displayChord;
      updateChordModalDiagram(displayChord);
      const modal = $('chord-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (modal) modal.classList.remove('view-hidden');
      if (!wasOpen) pushNav('chord-modal');
    }

    function closeChordModal(skipHistory) {
      const modal = $('chord-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) popNav('chord-modal');
    }

    function replaceChordTokenInLine(line, targetOcc, newTok, matchOldCore) {
      const cleanLine = normalizeLineChars(line);
      if (!isChordLine(cleanLine)) return { line: cleanLine, count: 0 };
      const mTag = cleanLine.match(/^(\s*\[[^\]]+\])(.*)$/);
      const prefix = mTag ? mTag[1] : '';
      const seg = mTag ? mTag[2] : cleanLine;

      const regex = /\S+/g;
      let m, occ = 0, count = 0;
      const items = [];
      while ((m = regex.exec(seg)) !== null) {
        const tok = m[0];
        let replaced = tok;
        if (isChordToken(tok)) {
          if (targetOcc !== null && occ === targetOcc) {
            const { pre, post } = stripChordWrap(tok);
            replaced = pre + newTok + post;
            count++;
          } else if (targetOcc === null && stripChordWrap(tok).core === matchOldCore) {
            const { pre, post } = stripChordWrap(tok);
            replaced = pre + newTok + post;
            count++;
          }
          occ++;
        }
        items.push({ text: replaced, pos: m.index });
      }
      if (count === 0) return { line: cleanLine, count: 0 };

      let out = '';
      for (const it of items) {
        let pad = it.pos - out.length;
        if (pad < 1 && out.length > 0) pad = 1;
        if (pad > 0) out += ' '.repeat(pad);
        out += it.text;
      }
      return { line: prefix + out, count };
    }

    function applyChordReplacement(replaceAll) {
      if (!activeChordModalCtx) return;
      const rawInput = ($('chord-replace-input').value || '').trim();
      if (!rawInput) {
        showToast('Digite o novo acorde.');
        return;
      }

      const isOnline = !!activeChordModalCtx.isOnline;
      const song = isOnline ? state.selectedOnlineSong : state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;

      let totalShift = 0;
      let useFlatsBase = false;
      if (isOnline) {
        const capo = Number(song.capo || 0);
        totalShift = -capo;
        useFlatsBase = FLAT_KEYS.has(song.key || 'C');
      } else {
        const baseKey = song.key || detectKeyFromContent(song.content);
        const baseIdx = parseKeyRoot(baseKey).idx;
        const targetIdx = parseKeyRoot(state.liveKey).idx;
        const keyShift = ((targetIdx - baseIdx) % 12 + 12) % 12;
        const capoShift = -state.liveCapo;
        totalShift = keyShift + capoShift;
        useFlatsBase = FLAT_KEYS.has(baseKey);
      }

      const newStoredCore = stripChordWrap(
        transposeChordToken(rawInput, -totalShift, useFlatsBase)
      ).core;
      const oldStoredCore = stripChordWrap(
        transposeChordToken(activeChordModalCtx.originalDisplayChord, -totalShift, useFlatsBase)
      ).core;

      const lines = String(song.content || '').replace(/\r\n/g, '\n').split('\n');
      let totalReplaced = 0;

      if (replaceAll) {
        for (let i = 0; i < lines.length; i++) {
          const res = replaceChordTokenInLine(lines[i], null, newStoredCore, oldStoredCore);
          lines[i] = res.line;
          totalReplaced += res.count;
        }
      } else {
        const li = activeChordModalCtx.lineIdx;
        if (lines[li] !== undefined) {
          const res = replaceChordTokenInLine(lines[li], activeChordModalCtx.occIdx, newStoredCore, null);
          lines[li] = res.line;
          totalReplaced += res.count;
        }
      }

      if (totalReplaced === 0) {
        showToast('Não foi possível localizar o acorde para substituir.');
        return;
      }

      song.content = lines.join('\n');
      if (isOnline) {
        if (typeof renderOnlinePreviewContent === 'function') renderOnlinePreviewContent();
        closeChordModal();
        showToast(replaceAll
          ? `${totalReplaced} ocorrência(s) trocada(s) para ${rawInput}!`
          : `Acorde trocado para ${rawInput}!`);
      } else {
        if (typeof touchSong === 'function') touchSong(song);
        saveData();
        renderReader();
        closeChordModal();
        showToast(replaceAll
          ? `${totalReplaced} ocorrência(s) trocada(s) para ${rawInput}!`
          : `Acorde trocado para ${rawInput} e salvo!`);
      }
    }


    function hideInlineChordPicker() {
      const picker = $('inline-chord-picker');
      const manualRow = $('inline-chord-manual-row');
      if (picker) picker.classList.add('view-hidden');
      if (manualRow) manualRow.classList.add('view-hidden');
    }

    function hideInlineTapUI() {
      const pills = $('inline-tap-pills');
      const marker = $('inline-tap-marker');
      if (pills) pills.classList.add('view-hidden');
      if (marker) marker.classList.add('view-hidden');
      hideInlineChordPicker();
    }

    const POP_KEY_ROOTS = ['A', 'Bb', 'B', 'C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#'];

    function syncCtrlPops(song, baseKey) {
      const live = parseKeyRoot(state.liveKey);
      const orig = parseKeyRoot(baseKey);
      // grade de tons (maiores ou menores, conforme a cifra)
      const kg = $('key-pop-grid');
      if (kg) {
        const mode = live.minor ? 'm' : 'M';
        if (kg.dataset.mode !== mode) {
          kg.dataset.mode = mode;
          kg.innerHTML = '';
          POP_KEY_ROOTS.forEach(r => {
            const name = r + (live.minor ? 'm' : '');
            const c = document.createElement('button');
            c.type = 'button';
            c.className = 'ctrl-pop-chip';
            c.dataset.key = name;
            c.textContent = name;
            c.addEventListener('click', () => {
              state.liveKey = name;
              state.liveModified = true;
              renderReader();
            });
            kg.appendChild(c);
          });
        }
        kg.querySelectorAll('.ctrl-pop-chip').forEach(c => {
          c.classList.toggle('active', parseKeyRoot(c.dataset.key).idx === live.idx);
        });
      }
      // grade de casas do capo (0 a 12)
      const cg = $('capo-pop-grid');
      if (cg) {
        if (!cg.children.length) {
          for (let n = 0; n <= 12; n++) {
            const c = document.createElement('button');
            c.type = 'button';
            c.className = 'ctrl-pop-chip';
            c.dataset.capo = String(n);
            c.textContent = String(n);
            c.addEventListener('click', () => {
              state.liveCapo = n;
              state.liveModified = true;
              renderReader();
            });
            cg.appendChild(c);
          }
        }
        cg.querySelectorAll('.ctrl-pop-chip').forEach(c => {
          c.classList.toggle('active', Number(c.dataset.capo) === state.liveCapo);
        });
      }
      // botões de salvar (só aparecem quando alterar algo) e ícone de restaurar (volta ao tom/capo original de quando baixou)
      ensureSongOriginals(song);
      const downloadedKey = song.originalKey || baseKey;
      const downloadedCapo = Number(song.originalCapo || 0);
      const dlKeyParsed = parseKeyRoot(downloadedKey);

      const keyChangedFromSaved = live.idx !== orig.idx || live.minor !== orig.minor || (state.liveKey !== baseKey);
      const capoChangedFromSaved = Number(state.liveCapo || 0) !== Number(song.capo || 0);
      const anyPendingChange = keyChangedFromSaved || capoChangedFromSaved || !!state.liveModified;

      const canRestoreOrigKey = live.idx !== dlKeyParsed.idx || live.minor !== dlKeyParsed.minor || (state.liveKey !== downloadedKey);
      const canRestoreOrigCapo = Number(state.liveCapo || 0) !== downloadedCapo;

      const keySaveBtn = $('btn-key-save');
      if (keySaveBtn) {
        keySaveBtn.classList.toggle('view-hidden', !anyPendingChange);
        keySaveBtn.disabled = !anyPendingChange;
      }
      const capoSaveBtn = $('btn-capo-save');
      if (capoSaveBtn) {
        capoSaveBtn.classList.toggle('view-hidden', !anyPendingChange);
        capoSaveBtn.disabled = !anyPendingChange;
      }

      const keyResetIcon = $('btn-key-reset-icon');
      if (keyResetIcon) {
        keyResetIcon.disabled = !canRestoreOrigKey;
        keyResetIcon.title = `Restaurar tom original (${downloadedKey})`;
      }
      const capoResetIcon = $('btn-capo-reset-icon');
      if (capoResetIcon) {
        capoResetIcon.disabled = !canRestoreOrigCapo;
        capoResetIcon.title = downloadedCapo > 0 ? `Restaurar capo original (${downloadedCapo}ª)` : 'Restaurar capo original (sem capo)';
      }

      const bBotSave = $('btn-save-live-key');
      const bBotRest = $('btn-bottom-restore-live');
      if (bBotSave) bBotSave.disabled = !anyPendingChange && !state.directDirty;
      if (bBotRest) bBotRest.disabled = !canRestoreOrigKey && !canRestoreOrigCapo && !anyPendingChange && !state.directDirty;
    }

    function restoreLiveKey() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      ensureSongOriginals(song);
      const downloadedKey = song.originalKey || song.key || detectKeyFromContent(song.content);
      const savedKey = song.key || detectKeyFromContent(song.content);
      state.liveKey = downloadedKey;
      const savedParsed = parseKeyRoot(savedKey);
      const dlParsed = parseKeyRoot(downloadedKey);
      const keyDiffersFromSaved = dlParsed.idx !== savedParsed.idx || dlParsed.minor !== savedParsed.minor || downloadedKey !== savedKey;
      const capoDiffersFromSaved = Number(state.liveCapo || 0) !== Number(song.capo || 0);
      state.liveModified = keyDiffersFromSaved || capoDiffersFromSaved;
      renderReader();
      showToast(`Tom original restaurado: ${downloadedKey}`);
    }

    function restoreLiveCapo() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      ensureSongOriginals(song);
      const downloadedCapo = Number(song.originalCapo || 0);
      state.liveCapo = downloadedCapo;
      const savedKey = song.key || detectKeyFromContent(song.content);
      const savedParsed = parseKeyRoot(savedKey);
      const liveParsed = parseKeyRoot(state.liveKey);
      const keyDiffersFromSaved = liveParsed.idx !== savedParsed.idx || liveParsed.minor !== savedParsed.minor || state.liveKey !== savedKey;
      const capoDiffersFromSaved = Number(state.liveCapo || 0) !== Number(song.capo || 0);
      state.liveModified = keyDiffersFromSaved || capoDiffersFromSaved;
      renderReader();
      showToast(downloadedCapo > 0 ? `Capo original restaurado (${downloadedCapo}ª casa)` : 'Capo original restaurado (sem capo)');
    }

    function cancelCtrlPopChanges(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (song) {
        state.liveKey = song.key || detectKeyFromContent(song.content);
        state.liveCapo = Number(song.capo || 0);
        state.liveModified = false;
      }
      closeCtrlPops();
      renderReader();
    }

    const CTRL_POPS = { capo: 'capo-pop', key: 'key-pop', scroll: 'scroll-pop', adjust: 'adjust-pop', adjustScope: 'adjust-scope-pop', font: 'font-pop', restoreConfirm: 'restore-confirm-pop' };
    const CTRL_POP_BTNS = { capo: 'btn-open-capo-pop', key: 'btn-open-key-pop', scroll: 'btn-open-scroll-pop', adjust: 'btn-open-adjust-pop', adjustScope: 'btn-open-adjust-pop', font: 'btn-open-adjust-pop' };

    function updateFloatingActionRowVisibility() {
      const saveRow = $('save-live-key-row');
      if (!saveRow) return;
      const song = state.songs.find(s => s.id === state.currentSongId);
      const isBlockingPopOpen = ($('key-pop') && !$('key-pop').classList.contains('view-hidden')) ||
                                ($('capo-pop') && !$('capo-pop').classList.contains('view-hidden')) ||
                                ($('adjust-pop') && !$('adjust-pop').classList.contains('view-hidden')) ||
                                ($('adjust-scope-pop') && !$('adjust-scope-pop').classList.contains('view-hidden')) ||
                                ($('font-pop') && !$('font-pop').classList.contains('view-hidden')) ||
                                ($('restore-confirm-pop') && !$('restore-confirm-pop').classList.contains('view-hidden'));
      const inDirectEdit = !!state.directEditMode;
      const hasOrigDiff = hasSavedOriginalDiff(song);
      const hasPending = !!(state.liveModified || state.directDirty);
      const showActionRow = !isBlockingPopOpen && (inDirectEdit || hasPending);
      saveRow.classList.toggle('view-hidden', !showActionRow);

      const saveBtn = $('btn-save-live-key');
      const restoreBtn = $('btn-bottom-restore-live');
      const cancelBtn = $('btn-cancel-direct-edit');
      if (saveBtn) {
        saveBtn.classList.toggle('view-hidden', !hasPending);
        saveBtn.disabled = !hasPending;
      }
      if (restoreBtn) {
        const showRestore = hasPending || (inDirectEdit && hasOrigDiff);
        restoreBtn.classList.toggle('view-hidden', !showRestore);
        restoreBtn.disabled = !showRestore;
      }
      if (cancelBtn) {
        cancelBtn.classList.toggle('view-hidden', !(inDirectEdit || state.directDirty));
      }

      const undoRow = $('direct-undo-row');
      const undoBtn = $('btn-direct-undo');
      const redoBtn = $('btn-direct-redo');
      if (undoRow) {
        const hasUndo = state.directUndoStack.length > 0 || (inDirectEdit && !!activeInlineCommit && state.directDirty);
        const hasRedo = state.directRedoStack.length > 0;
        const showUndoRow = !isBlockingPopOpen && inDirectEdit && (hasUndo || hasRedo);
        undoRow.classList.toggle('view-hidden', !showUndoRow);
        if (undoBtn) undoBtn.disabled = !hasUndo;
        if (redoBtn) redoBtn.disabled = !hasRedo;
      }
    }

    function closeCtrlPops(skipHistory, instant) {
      const anyPopOpen = Object.values(CTRL_POPS).some(id => {
        const el = $(id);
        return !!(el && !el.classList.contains('view-hidden') && !el.classList.contains('is-closing'));
      }) || !!($('ctrl-pop-backdrop') && !$('ctrl-pop-backdrop').classList.contains('view-hidden') && !$('ctrl-pop-backdrop').classList.contains('is-closing'));
      const scrollCardWasOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
      const idsToClose = ['ctrl-pop-backdrop'].concat(Object.values(CTRL_POPS));
      idsToClose.forEach(id => {
        const el = $(id);
        if (!el) return;
        if (instant || typeof hideWithAnim !== 'function') {
          if (typeof cancelHideAnim === 'function') cancelHideAnim(el);
          el.classList.add('view-hidden');
        } else if (!el.classList.contains('view-hidden')) {
          hideWithAnim(el, 160, () => {
            syncCountdownBadgePosition();
            updateFloatingActionRowVisibility();
          });
        }
      });
      Object.values(CTRL_POP_BTNS).forEach(id => {
        const el = $(id);
        if (el) el.classList.remove('active');
      });
      // Card fechado durante a rolagem: o menu compacto assume, com o botão de restaurar
      const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
      const controlsCollapsed = !!($('reader-controls') && $('reader-controls').classList.contains('collapsed'));
      if (scrollCardWasOpen && readerOpen && controlsCollapsed) {
        if (state.isScrolling || state.micScrollEnabled) {
          $('floating-controls-dock').classList.add('visible');
          syncFloatingScrollControls();
          syncMiniExpandScrollButton();
        } else {
          expandControlsBar();
        }
      }
      syncCountdownBadgePosition();
      updateFloatingActionRowVisibility();
      if (anyPopOpen && skipHistory !== true && typeof popNav === 'function') {
        popNav('ctrl-pop');
      }
    }

    function openCtrlPop(which) {
      closeCtrlPops(true, true);
      const bd = $('ctrl-pop-backdrop');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(bd);
      if (bd) bd.classList.remove('view-hidden');
      const pop = $(CTRL_POPS[which]);
      if (!pop) return;
      if (typeof cancelHideAnim === 'function') cancelHideAnim(pop);
      if (which === 'font') syncFontPop();
      if (which === 'adjust') { if (typeof setAdjustSubView === 'function') setAdjustSubView(state._adjustReturnSubView || 'main'); state._adjustReturnSubView = null; syncAdjustPop(); }
      if (which === 'scroll') { syncScrollPopPlaylistNav(); syncStageModeUI(); }
      pop.classList.remove('view-hidden');
      const btn = $(CTRL_POP_BTNS[which]);
      if (btn) btn.classList.add('active');
      // ancora o pop-up logo acima da barra de controles (perto do polegar)
      const dockEl = document.querySelector('.reader-dock');
      const anchorEl = (dockEl && dockEl.offsetParent !== null) ? dockEl : ($('save-live-key-row') || $('reader-controls'));
      if (anchorEl) {
        const top = anchorEl.getBoundingClientRect().top;
        pop.style.bottom = Math.max(12, Math.round(window.innerHeight - top + 10)) + 'px';
      }
      updateFloatingActionRowVisibility();
      if (typeof pushNav === 'function') pushNav('ctrl-pop');
    }

    function toggleCtrlPop(which) {
      const pop = $(CTRL_POPS[which]);
      if (pop && !pop.classList.contains('view-hidden')) closeCtrlPops();
      else openCtrlPop(which);
    }

    function hidePencilPopups(skipHistory) {
      closeCtrlPops(skipHistory === true);
      const menu = $('pencil-menu-popover');
      const mover = $('direct-chord-mover');
      if (menu) menu.classList.add('view-hidden');
      if (mover) mover.classList.add('view-hidden');
      hideInlineTapUI();
    }


    function setAdjustSubView(view) {
      const mode = (view === 'hide' || view === 'meta') ? view : 'main';
      const isSub = mode !== 'main';
      const mainEl = $('adjust-view-main');
      const hideEl = $('adjust-view-hide');
      const metaEl = $('adjust-view-meta');
      const backBtn = $('btn-adjust-back');
      const icoEl = $('adjust-head-ico');
      const lblEl = $('adjust-head-label');
      if (mainEl) mainEl.classList.toggle('view-hidden', isSub);
      if (hideEl) hideEl.classList.toggle('view-hidden', mode !== 'hide');
      if (metaEl) metaEl.classList.toggle('view-hidden', mode !== 'meta');
      if (backBtn) backBtn.classList.toggle('view-hidden', !isSub);
      if (icoEl) icoEl.classList.toggle('view-hidden', isSub);
      if (lblEl) {
        lblEl.textContent = mode === 'hide'
          ? 'Ocultar da cifra'
          : (mode === 'meta' ? 'Afinação e nota' : 'Ajustes');
      }
    }

    function duplicateSongById(songId, openAfter) {
      const orig = state.songs.find(s => s.id === songId);
      if (!orig) return null;
      const baseTitle = (orig.title || 'Sem título').trim();
      const copyTitle = baseTitle.endsWith('(Cópia)') ? baseTitle + ' 2' : `${baseTitle} (Cópia)`;
      const clone = {
        ...orig,
        id: uid('song'),
        title: copyTitle,
        updatedAt: Date.now()
      };
      state.songs.push(clone);
      saveData();
      renderHome();
      showToast(`Cifra duplicada: "${clone.title}"`, 'success');
      if (openAfter && typeof openSongAsPlayer === 'function') {
        openSongAsPlayer(clone.id, null, 0);
      }
      return clone;
    }

    async function exportOrShareSongById(songId, useLiveState) {
      const song = state.songs.find(s => s.id === songId);
      if (!song) return;
      const baseKey = song.key || detectKeyFromContent(song.content);
      const keyOut = (useLiveState && state.currentSongId === song.id && state.liveKey) ? state.liveKey : baseKey;
      const capoOut = (useLiveState && state.currentSongId === song.id) ? (Number(state.liveCapo) || 0) : (Number(song.capo) || 0);
      const baseIdx = parseKeyRoot(baseKey).idx;
      const targetIdx = parseKeyRoot(keyOut).idx;
      const keyShift = ((targetIdx - baseIdx) % 12 + 12) % 12;
      const totalShift = keyShift - capoOut;
      const shapeKey = transposeKeyName(keyOut, -capoOut);
      const contentOut = transposeContent(String(song.content || ''), totalShift, shapeKey);

      const tuningMeta = song.tuning && typeof getSongTuningMeta === 'function' ? getSongTuningMeta(song.tuning) : null;
      const header = [
        `${song.title || 'Sem título'} — ${song.artist || 'Artista'}`,
        `Tom: ${keyOut}${capoOut > 0 ? ` | Capo: ${capoOut}ª casa` : ''}${tuningMeta && song.tuning ? ` | Afinação: ${tuningMeta.shortLabel}` : ''}`,
        song.notes ? `Nota: ${song.notes}` : '',
        '='.repeat(42),
        ''
      ].filter(Boolean).join('\n');
      const fullText = header + '\n' + contentOut.trim() + '\n';

      if (navigator.share) {
        try {
          await navigator.share({
            title: `${song.title || 'Cifra'} (${keyOut})`,
            text: fullText
          });
          showToast('Cifra compartilhada!', 'success');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      const safeFile = (song.title || 'cifra').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'cifra';
      const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeFile}-${keyOut.replace('#', 's')}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Cifra exportada em ${keyOut}${capoOut > 0 ? ` (Capo ${capoOut}ª)` : ''}!`, 'success');
    }

    function getEffectiveDiagramsEnabledForSong(song) {
      if (!song) return false;
      if (state.sessionHideDiagrams === true) return false;
      if (state.sessionHideDiagrams === false) return true;
      if (song.showChordDiagrams === false) return false;
      if (song.diagramsForceShow === true) return true;
      return state.stageMode
        ? (state.stageShowChordDiagrams !== false)
        : (state.showChordDiagrams !== false);
    }

    function getEffectiveHideIntroForSong(song) {
      if (!song) return false;
      if (state.sessionHideIntro === true) return true;
      if (state.sessionHideIntro === false) return false;
      if (song.hideIntro === true) return true;
      if (song.hideIntro === false) return false;
      return !!state.hideIntroAll;
    }

    function getEffectiveHideTabsForSong(song) {
      if (!song) return false;
      if (state.sessionHideTabs === true) return true;
      if (state.sessionHideTabs === false) return false;
      if (song.hideTabs === true) return true;
      if (song.hideTabs === false) return false;
      return !!state.hideTabsAll;
    }

    function syncAdjustPop() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (typeof syncReaderZoomButtonsUI === 'function') syncReaderZoomButtonsUI();
      if (!song) return;

      const sourceContent = (state.directDraftContent !== null && (state.directEditMode || state.directDirty))
        ? state.directDraftContent
        : (song.content || '');

      const hasIntro = (typeof getIntroSoloLineIndices === 'function') ? getIntroSoloLineIndices(sourceContent).size > 0 : false;
      const hasTabs = (typeof getTabLineIndices === 'function') ? getTabLineIndices(sourceContent).size > 0 : false;
      const hasChords = (typeof extractUniqueChordsFromContent === 'function') ? extractUniqueChordsFromContent(sourceContent).length > 0 : true;

      const diagVisible = getEffectiveDiagramsEnabledForSong(song);
      const introHidden = getEffectiveHideIntroForSong(song);
      const tabsHidden = getEffectiveHideTabsForSong(song);
      const globalDiagHidden = state.stageMode ? (state.stageShowChordDiagrams === false) : (state.showChordDiagrams === false);

      const syncCard = (btnId, statusId, isHidden, isUnavailable, sessionFlag, songHidden, globalHidden) => {
        const btn = $(btnId);
        const st = $(statusId);
        if (!btn || !st) return;
        btn.disabled = isUnavailable;
        btn.classList.toggle('is-unavailable', isUnavailable);
        btn.classList.toggle('is-hidden-item', !isUnavailable && isHidden);
        if (isUnavailable) {
          st.textContent = '—';
        } else if (isHidden) {
          if (sessionFlag === true) st.textContent = '1x';
          else if (songHidden) st.textContent = 'Música';
          else if (globalHidden) st.textContent = 'Todas';
          else st.textContent = 'Oculto';
        } else {
          st.textContent = 'Visível';
        }
      };

      syncCard('btn-adjust-vis-diagrams', 'adjust-status-diagrams', !diagVisible, !hasChords, state.sessionHideDiagrams, song.showChordDiagrams === false, globalDiagHidden);
      syncCard('btn-adjust-vis-intro', 'adjust-status-intro', introHidden, !hasIntro, state.sessionHideIntro, song.hideIntro === true, !!state.hideIntroAll);
      syncCard('btn-adjust-vis-tabs', 'adjust-status-tabs', tabsHidden, !hasTabs, state.sessionHideTabs, song.hideTabs === true, !!state.hideTabsAll);

      // Resumo compacto na linha "Ocultar da cifra" do menu principal
      const sumEl = $('adjust-hide-summary');
      if (sumEl) {
        const hiddenNames = [];
        if (hasChords && !diagVisible) hiddenNames.push('Formas');
        if (hasIntro && introHidden) hiddenNames.push('Intro');
        if (hasTabs && tabsHidden) hiddenNames.push('Tabs');
        sumEl.classList.toggle('has-hidden', hiddenNames.length > 0);
        if (hiddenNames.length === 0) sumEl.textContent = 'Nenhum';
        else if (hiddenNames.length === 1) sumEl.textContent = hiddenNames[0];
        else sumEl.textContent = `${hiddenNames.length} ocultos`;
      }

      // Resumo de Afinação e Nota rápida + inputs
      const metaSum = $('adjust-meta-summary');
      const tunSel = $('adjust-song-tuning');
      const noteInp = $('adjust-song-notes');
      const tuningId = (song.tuning || '').trim();
      const noteTxt = (song.notes || '').trim();
      if (tunSel) tunSel.value = tuningId;
      if (noteInp && document.activeElement !== noteInp) noteInp.value = noteTxt;
      if (metaSum) {
        const meta = (typeof getSongTuningMeta === 'function') ? getSongTuningMeta(tuningId) : { shortLabel: 'Padrão' };
        const hasCustom = !!tuningId || !!noteTxt;
        metaSum.classList.toggle('has-hidden', hasCustom);
        if (tuningId && noteTxt) metaSum.textContent = `${meta.shortLabel} · Nota`;
        else if (tuningId) metaSum.textContent = meta.shortLabel;
        else if (noteTxt) metaSum.textContent = 'Com nota';
        else metaSum.textContent = 'Padrão';
      }

      // Modo 2 colunas (visível no dock quando em paisagem / tela larga)
      const twoColRow = $('adjust-twocol-row');
      const twoColChk = $('adjust-twocol-toggle');
      const wideEnough = (window.innerWidth || 0) >= 680;
      if (twoColRow) twoColRow.classList.toggle('view-hidden', !wideEnough);
      if (twoColChk) twoColChk.checked = !!(state.playerPrefs && state.playerPrefs.twoColumns);
    }

    function openAdjustScopePop(kind, action) {
      const act = action === 'show' ? 'show' : 'hide';
      state.pendingAdjustHideKind = kind;
      state.pendingAdjustHideAction = act;
      const labels = {
        diagrams: 'Formas',
        intro: 'Intro/Solo',
        tabs: 'Tabs'
      };
      const verb = act === 'show' ? 'Exibir' : 'Ocultar';
      const titleEl = $('adjust-scope-title');
      if (titleEl) titleEl.textContent = `${verb} ${labels[kind] || 'da cifra'}`;
      const onceSub = $('adjust-scope-once-sub');
      const songSub = $('adjust-scope-song-sub');
      const allSub = $('adjust-scope-all-sub');
      if (onceSub) onceSub.textContent = act === 'show' ? 'Mostra apenas agora' : 'Volta ao abrir de novo';
      if (songSub) songSub.textContent = act === 'show' ? 'Exibe sempre nesta cifra' : 'Salva apenas nesta cifra';
      if (allSub) allSub.textContent = act === 'show' ? 'Exibe em todo o repertório' : 'Oculta em todo o repertório';
      openCtrlPop('adjustScope');
    }

    function toggleAdjustVisibilityItem(kind) {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;

      if (kind === 'diagrams') {
        const visible = getEffectiveDiagramsEnabledForSong(song);
        if (visible) {
          openAdjustScopePop('diagrams', 'hide');
          return;
        }
        const globalHidden = state.stageMode ? (state.stageShowChordDiagrams === false) : (state.showChordDiagrams === false);
        if (globalHidden && state.sessionHideDiagrams !== true && song.showChordDiagrams !== false) {
          openAdjustScopePop('diagrams', 'show');
          return;
        }
        state.sessionHideDiagrams = null;
        if (song.showChordDiagrams === false) {
          song.showChordDiagrams = true;
          saveData();
        }
        renderReader();
        syncAdjustPop();
        showToast('Formas exibidas!', 'info');
      } else if (kind === 'intro') {
        const hidden = getEffectiveHideIntroForSong(song);
        if (!hidden) {
          openAdjustScopePop('intro', 'hide');
          return;
        }
        if (state.hideIntroAll && state.sessionHideIntro !== true && song.hideIntro !== true) {
          openAdjustScopePop('intro', 'show');
          return;
        }
        state.sessionHideIntro = null;
        if (song.hideIntro === true) {
          delete song.hideIntro;
          saveData();
        }
        renderReader();
        syncAdjustPop();
        showToast('Intro/Solo exibidos!', 'info');
      } else if (kind === 'tabs') {
        const hidden = getEffectiveHideTabsForSong(song);
        if (!hidden) {
          openAdjustScopePop('tabs', 'hide');
          return;
        }
        if (state.hideTabsAll && state.sessionHideTabs !== true && song.hideTabs !== true) {
          openAdjustScopePop('tabs', 'show');
          return;
        }
        state.sessionHideTabs = null;
        if (song.hideTabs === true) {
          delete song.hideTabs;
          saveData();
        }
        renderReader();
        syncAdjustPop();
        showToast('Tabs exibidas!', 'info');
      }
    }

    function applyAdjustHideScope(scope) {
      const song = state.songs.find(s => s.id === state.currentSongId);
      const kind = state.pendingAdjustHideKind;
      const isShow = state.pendingAdjustHideAction === 'show';
      state.pendingAdjustHideKind = null;
      state.pendingAdjustHideAction = 'hide';
      if (!song || !kind) {
        state._adjustReturnSubView = 'hide';
        openCtrlPop('adjust');
        return;
      }

      const labels = { diagrams: 'Formas', intro: 'Intro/Solo', tabs: 'Tabs' };
      const lbl = labels[kind] || 'Item';

      if (kind === 'diagrams') {
        if (scope === 'once') {
          state.sessionHideDiagrams = !isShow;
        } else if (scope === 'always') {
          state.sessionHideDiagrams = null;
          if (isShow) {
            song.showChordDiagrams = true;
            song.diagramsForceShow = true;
          } else {
            song.showChordDiagrams = false;
            delete song.diagramsForceShow;
          }
          saveData();
        } else if (scope === 'all') {
          state.sessionHideDiagrams = null;
          state.showChordDiagrams = isShow;
          if (state.stageMode) {
            state.stageShowChordDiagrams = isShow;
            try { localStorage.setItem('ciframaster_stage_show_diagrams', isShow ? '1' : '0'); } catch (e) {}
          }
          state.songs.forEach(s => {
            delete s.diagramsForceShow;
            if (isShow) s.showChordDiagrams = true;
            else if (s.showChordDiagrams === false) delete s.showChordDiagrams;
          });
          saveFontPrefs();
          saveData();
          if (typeof syncStageModeUI === 'function') syncStageModeUI();
          if (typeof syncSettingsModalUI === 'function') syncSettingsModalUI();
        }
      } else if (kind === 'intro') {
        if (scope === 'once') {
          state.sessionHideIntro = !isShow;
        } else if (scope === 'always') {
          state.sessionHideIntro = null;
          song.hideIntro = !isShow;
          saveData();
        } else if (scope === 'all') {
          state.sessionHideIntro = null;
          state.hideIntroAll = !isShow;
          state.songs.forEach(s => { delete s.hideIntro; });
          saveFontPrefs();
          saveData();
        }
      } else if (kind === 'tabs') {
        if (scope === 'once') {
          state.sessionHideTabs = !isShow;
        } else if (scope === 'always') {
          state.sessionHideTabs = null;
          song.hideTabs = !isShow;
          saveData();
        } else if (scope === 'all') {
          state.sessionHideTabs = null;
          state.hideTabsAll = !isShow;
          state.songs.forEach(s => { delete s.hideTabs; });
          saveFontPrefs();
          saveData();
        }
      }

      const verbPast = isShow ? 'exibidas' : 'ocultadas';
      const scopeMsg = scope === 'once'
        ? 'somente desta vez'
        : (scope === 'all' ? 'em todas as músicas' : 'nesta música');
      showToast(`${lbl} ${verbPast} ${scopeMsg}.`, 'info');

      renderReader();
      state._adjustReturnSubView = 'hide';
      openCtrlPop('adjust');
    }

    function syncEditButtonAppearance() {
      const btn = $('btn-edit-current');
      if (!btn) return;
      btn.title = 'Editar Cifra';
      btn.setAttribute('aria-label', 'Editar Cifra');
      btn.classList.remove('cancel-direct-pill');
    }

    function pushDirectUndoSnapshot(prevContent) {
      if (typeof prevContent !== 'string') return;
      const last = state.directUndoStack[state.directUndoStack.length - 1];
      if (last === prevContent) return;
      state.directUndoStack.push(prevContent);
      if (state.directUndoStack.length > 50) state.directUndoStack.shift();
      state.directRedoStack = [];
    }

    function performDirectUndo() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      if (activeInlineCommit) {
        activeInlineCommit(true);
        suppressBlurUntil = 0;
      }
      if (!state.directUndoStack.length) return;
      const current = state.directDraftContent !== null ? state.directDraftContent : (song.content || '');
      const prev = state.directUndoStack.pop();
      state.directRedoStack.push(current);
      state.directDraftContent = prev;
      state.directDirty = (state.directDraftContent !== (song.content || ''));
      state.activeDirectChord = null;
      hideInlineTapUI();
      renderReader();
    }

    function performDirectRedo() {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      if (activeInlineCommit) {
        activeInlineCommit(true);
        suppressBlurUntil = 0;
      }
      if (!state.directRedoStack.length) return;
      const current = state.directDraftContent !== null ? state.directDraftContent : (song.content || '');
      const next = state.directRedoStack.pop();
      state.directUndoStack.push(current);
      state.directDraftContent = next;
      state.directDirty = (state.directDraftContent !== (song.content || ''));
      state.activeDirectChord = null;
      hideInlineTapUI();
      renderReader();
    }

    function setDirectEditMode(mode, cancelChanges, skipHistory) {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      const wasEditing = !!state.directEditMode;
      state.directEditMode = mode || null;
      if (state.directEditMode) {
        if (state.directDraftContent === null) {
          state.directDraftContent = song.content || '';
        }
        state.directUndoStack = [];
        state.directRedoStack = [];
        state.inlineEditingLineIdx = null;
        state.activeDirectChord = null;
        hidePencilPopups(true);
        if (!wasEditing && typeof pushNav === 'function') pushNav('direct-edit');
        showToast('Edição direta ativada: toque na letra para digitar, na área de acordes para digitar ou adicionar (＋), ou em um acorde para mover/deletar.');
      } else {
        state.inlineEditingLineIdx = null;
        state.activeDirectChord = null;
        if (cancelChanges) {
          state.directDraftContent = null;
          state.directDirty = false;
          state.directUndoStack = [];
          state.directRedoStack = [];
          showToast('Edição cancelada.');
        }
        hidePencilPopups(true);
        if (wasEditing && skipHistory !== true && typeof popNav === 'function') popNav('direct-edit');
      }
      syncEditButtonAppearance();
      renderReader();
    }

    function getTargetChordLineIndex(rawLines, clickedLineIdx) {
      const cur = rawLines[clickedLineIdx] || '';
      if (isChordLine(cur) || cur.trim() === '') {
        return clickedLineIdx;
      }
      if (clickedLineIdx > 0 && isChordLine(rawLines[clickedLineIdx - 1])) {
        return clickedLineIdx - 1;
      }
      if (clickedLineIdx > 0 && rawLines[clickedLineIdx - 1].trim() === '') {
        rawLines[clickedLineIdx - 1] = '';
        return clickedLineIdx - 1;
      }
      rawLines.splice(clickedLineIdx, 0, '');
      return clickedLineIdx;
    }

    function findChordTokensInLine(line) {
      const cleanLine = normalizeLineChars(line || '');
      const mTag = cleanLine.match(/^(\s*\[[^\]]+\])(.*)$/);
      const prefixLen = mTag ? mTag[1].length : 0;
      const seg = mTag ? mTag[2] : cleanLine;
      const regex = /\S+/g;
      let m, occ = 0;
      const tokens = [];
      while ((m = regex.exec(seg)) !== null) {
        if (isChordToken(m[0])) {
          tokens.push({ occ, start: prefixLen + m.index, len: m[0].length, text: m[0] });
          occ++;
        }
      }
      return tokens;
    }

    function getHarmonicFieldChords(keyStr) {
      const { root, minor, idx } = parseKeyRoot(keyStr || 'C');
      const useFlats = FLAT_KEYS.has(keyStr) || root.includes('b');
      const n = (semi) => indexToNote(idx + semi, useFlats);
      if (minor) {
        return [
          n(0) + 'm',
          n(2) + '°',
          n(3),
          n(5) + 'm',
          n(7) + 'm',
          n(7) + '7',
          n(8),
          n(10)
        ];
      }
      return [
        n(0),
        n(2) + 'm',
        n(4) + 'm',
        n(5),
        n(7),
        n(7) + '7',
        n(9) + 'm',
        n(11) + '°'
      ];
    }

    let activeChordPickerTap = null;

    function openInlineChordPicker(tap) {
      const isOnline = !!(tap && tap.isOnline);
      const song = isOnline ? state.selectedOnlineSong : state.songs.find(s => s.id === state.currentSongId);
      const picker = $('inline-chord-picker');
      const pillsWrap = $('inline-chord-picker-pills');
      const manualRow = $('inline-chord-manual-row');
      const manualInp = $('inline-chord-manual-input');
      if (!song || !picker || !pillsWrap) return;

      activeChordPickerTap = tap;
      const liveKey = isOnline ? (song.key || detectKeyFromContent(song.content)) : (state.liveKey || song.key || detectKeyFromContent(song.content));
      const activeCapo = isOnline ? Number(song.capo || 0) : (state.liveCapo || 0);
      const shapeKey = transposeKeyName(liveKey, -activeCapo);
      const chords = getHarmonicFieldChords(shapeKey);

      pillsWrap.innerHTML =
        chords.map(c => `<button type="button" class="chord-picker-btn" data-pick-chord="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('') +
        `<button type="button" class="chord-picker-manual-btn" id="btn-chord-picker-manual" title="Digitar acorde manualmente">Manual</button>` +
        `<button type="button" class="chord-picker-close-btn" id="btn-chord-picker-close" aria-label="Fechar"><svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>`;

      if (manualRow) manualRow.classList.add('view-hidden');
      if (manualInp) manualInp.value = '';

      pillsWrap.querySelectorAll('[data-pick-chord]').forEach(btn => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const chosen = btn.dataset.pickChord;
          const t = activeChordPickerTap;
          activeChordPickerTap = null;
          hideInlineChordPicker();
          if (t && chosen) {
            if (t.mode === 'replace') {
              if (t.isOnline) replaceOnlineDirectChord(chosen);
              else replaceActiveDirectChord(chosen);
            } else if (t.isOnline) {
              addOnlineInlineChordAtClick(t.rawLineIdx, t.clientX, t.sliceOffset, chosen);
            } else {
              addInlineChordAtClick(t.rawLineIdx, t.clientX, t.sliceOffset, chosen);
            }
          }
        });
      });

      const manualBtn = $('btn-chord-picker-manual');
      if (manualBtn) {
        manualBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (!manualRow || !manualInp) return;
          const willShow = manualRow.classList.contains('view-hidden');
          manualRow.classList.toggle('view-hidden', !willShow);
          manualBtn.classList.toggle('active', willShow);
          if (willShow) {
            manualInp.value = '';
            manualInp.focus();
          }
        });
      }

      const closeBtn = $('btn-chord-picker-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          activeChordPickerTap = null;
          hideInlineChordPicker();
        });
      }

      // Position pill box cleanly inside viewport near the tapped spot
      picker.style.visibility = 'hidden';
      picker.classList.remove('view-hidden');
      const pw = picker.offsetWidth || 280;
      const ph = picker.offsetHeight || 80;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const anchorX = typeof tap.clientX === 'number' ? tap.clientX : vw / 2;
      const anchorY = typeof tap.clientY === 'number' ? tap.clientY : vh / 2;

      const left = Math.max(12, Math.min(vw - pw - 12, anchorX - pw / 2));
      let top = anchorY - ph - 14;
      if (top < 56) top = Math.min(vh - ph - 16, anchorY + 22);

      picker.style.left = left + 'px';
      picker.style.top = Math.max(54, top) + 'px';
      picker.style.visibility = '';
    }

    function addInlineChordAtClick(rawLineIdx, clientX, sliceOffset, chosenChord) {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      const rawChord = (typeof chosenChord === 'string' ? chosenChord : '').trim();
      if (!rawChord) return;

      const baseKey = song.key || detectKeyFromContent(song.content);
      const baseIdx = parseKeyRoot(baseKey).idx;
      const targetIdx = parseKeyRoot(state.liveKey).idx;
      const keyShift = ((targetIdx - baseIdx) % 12 + 12) % 12;
      const totalShift = keyShift - (state.liveCapo || 0);
      const cleanChord = totalShift !== 0
        ? transposeChordToken(rawChord, -totalShift, FLAT_KEYS.has(baseKey))
        : rawChord;

      const baseLines = (state.directDraftContent !== null ? state.directDraftContent : song.content || '')
        .replace(/\r\n/g, '\n').split('\n');
      while (baseLines.length <= rawLineIdx) baseLines.push('');

      const targetLineIdx = getTargetChordLineIndex(baseLines, rawLineIdx);
      const cifraEl = $('cifra-content');
      const rect = cifraEl ? cifraEl.getBoundingClientRect() : { left: 18 };
      const charW = Math.max(6.5, getActiveReaderFontSize() * 0.6);
      const baseOffset = (typeof sliceOffset === 'number' && !Number.isNaN(sliceOffset)) ? sliceOffset : 0;
      let col = Math.max(0, baseOffset + Math.round((clientX - rect.left) / charW));

      let line = normalizeLineChars(baseLines[targetLineIdx] || '');
      if (col >= line.length) {
        if (line.length > 0 && col === line.length && !line.endsWith(' ')) {
          line += ' ';
          col = line.length;
        }
        line = line.padEnd(col, ' ') + cleanChord;
      } else {
        if (col > 0 && line[col - 1] !== ' ' && line[col] !== ' ') {
          while (col < line.length && line[col] !== ' ') col++;
        }
        const before = line.slice(0, col);
        const after = line.slice(col);
        const padLeft = (before.length > 0 && !before.endsWith(' ')) ? ' ' : '';
        col = before.length + padLeft.length;
        const leadingSpaces = (after.match(/^ +/) || [''])[0].length;
        let consume = 0;
        if (leadingSpaces >= cleanChord.length + 1) consume = cleanChord.length;
        else if (leadingSpaces > 0) consume = Math.max(0, leadingSpaces - 1);
        const rest = after.slice(consume);
        const padRight = (rest.length > 0 && !rest.startsWith(' ')) ? ' ' : '';
        line = before + padLeft + cleanChord + padRight + rest;
      }

      pushDirectUndoSnapshot(state.directDraftContent !== null ? state.directDraftContent : (song.content || ''));
      baseLines[targetLineIdx] = line;
      state.directDraftContent = baseLines.join('\n');
      state.directDirty = true;

      const tokens = findChordTokensInLine(line);
      const addedTok = tokens.find(t => t.start === col) || tokens[tokens.length - 1];
      state.activeDirectChord = addedTok ? { lineIdx: targetLineIdx, occ: addedTok.occ } : null;

      const saveRow = $('save-live-key-row');
      if (saveRow) saveRow.classList.remove('view-hidden');
      renderReader();
    }

    function shiftActiveDirectChord(delta) {
      if (!state.activeDirectChord) return;
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      if (state.directDraftContent === null) state.directDraftContent = song.content || '';

      const lines = state.directDraftContent.replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = state.activeDirectChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;

      let line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      const { start, len, text: tok } = target;
      if (delta < 0) {
        if (start <= 0) return;
        // Never merge into a previous chord; require at least 1 space gap if another non-space precedes
        if (line[start - 1] !== ' ') return;
        if (start >= 2 && line[start - 2] !== ' ') return;
        line = line.slice(0, start - 1) + tok + ' ' + line.slice(start + len);
      } else {
        const after = line.slice(start + len);
        if (after.startsWith('  ')) {
          line = line.slice(0, start) + ' ' + tok + after.slice(1);
        } else if (after === '' || after === ' ') {
          line = line.slice(0, start) + ' ' + tok;
        } else if (after.startsWith(' ')) {
          // Keep at least 1 space before next chord by inserting a space
          line = line.slice(0, start) + ' ' + tok + after;
        } else {
          line = line.slice(0, start) + ' ' + tok + ' ' + after;
        }
      }

      pushDirectUndoSnapshot(state.directDraftContent);
      lines[lineIdx] = line;
      state.directDraftContent = lines.join('\n');
      state.directDirty = true;
      const saveRow = $('save-live-key-row');
      if (saveRow) saveRow.classList.remove('view-hidden');
      renderReader();
    }

    function deleteActiveDirectChord() {
      if (!state.activeDirectChord) return;
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      if (state.directDraftContent === null) state.directDraftContent = song.content || '';

      const lines = state.directDraftContent.replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = state.activeDirectChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;

      let line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      const { start, len } = target;
      pushDirectUndoSnapshot(state.directDraftContent);
      const updated = (line.slice(0, start) + ' '.repeat(len) + line.slice(start + len)).replace(/\s+$/, '');
      lines[lineIdx] = updated;

      state.directDraftContent = lines.join('\n');
      state.directDirty = true;
      state.activeDirectChord = null;
      const mover = $('direct-chord-mover');
      if (mover) mover.classList.add('view-hidden');
      const saveRow = $('save-live-key-row');
      if (saveRow) saveRow.classList.remove('view-hidden');
      renderReader();
    }

    function replaceLineChordToken(line, target, newChord) {
      const before = line.slice(0, target.start);
      const after = line.slice(target.start + target.len);
      const diff = newChord.length - target.len;
      if (diff < 0) {
        return (before + newChord + (after.trim() ? ' '.repeat(-diff) : '') + after).replace(/\s+$/, '');
      }
      if (diff > 0 && after.startsWith(' ')) {
        const leadingSpaces = (after.match(/^ +/) || [''])[0].length;
        const consume = Math.min(diff, Math.max(0, leadingSpaces - 1));
        return before + newChord + after.slice(consume);
      }
      return before + newChord + after;
    }

    function replaceActiveDirectChord(newChord) {
      const cleanChord = String(newChord || '').trim();
      if (!cleanChord || !state.activeDirectChord) return;
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song) return;
      if (state.directDraftContent === null) state.directDraftContent = song.content || '';

      const lines = state.directDraftContent.replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = state.activeDirectChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;

      const line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      pushDirectUndoSnapshot(state.directDraftContent);
      lines[lineIdx] = replaceLineChordToken(line, target, cleanChord);
      state.directDraftContent = lines.join('\n');
      state.directDirty = true;
      const saveRow = $('save-live-key-row');
      if (saveRow) saveRow.classList.remove('view-hidden');
      renderReader();
    }

    function renderPlacedChordsOnReader() {
      const mover = $('direct-chord-mover');
      if (!mover) return;
      if (!state.directEditMode || !state.activeDirectChord) {
        mover.classList.add('view-hidden');
        return;
      }
      const selEl = $('cifra-content') && $('cifra-content').querySelector('.chord-clickable.direct-chord-selected');
      if (!selEl) {
        mover.classList.add('view-hidden');
        return;
      }
      const rect = selEl.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      mover.style.visibility = 'hidden';
      mover.classList.remove('view-hidden');
      const halfW = Math.ceil((mover.offsetWidth || 180) / 2);
      const margin = 10;
      const clampedX = Math.max(halfW + margin, Math.min(window.innerWidth - halfW - margin, centerX));
      mover.style.left = clampedX + 'px';
      mover.style.top = Math.max(54, rect.top - 8) + 'px';
      mover.style.visibility = '';
    }

    let activeInlineCommit = null;
    let suppressBlurUntil = 0;

    function positionAddChordPillAtCaret(editableEl, rawLineIdx, fallbackX) {
      if (!editableEl) return;
      const isOnline = !!onlineDirectEditing;
      const fontSizeActive = isOnline ? (typeof getOnlineDirectFontSize === 'function' ? getOnlineDirectFontSize() : getActiveReaderFontSize()) : getActiveReaderFontSize();
      const charW = Math.max(6.5, fontSizeActive * 0.6);
      let caretX = typeof fallbackX === 'number' ? fallbackX : null;
      let caretTop = null;
      try {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editableEl.contains(sel.anchorNode)) {
          const r = sel.getRangeAt(0).cloneRange();
          r.collapse(true);
          const rects = r.getClientRects();
          if (rects && rects.length > 0 && rects[0].height > 0) {
            caretX = rects[0].left;
            caretTop = rects[0].top;
          } else {
            const rect = editableEl.getBoundingClientRect();
            caretX = rect.left + (sel.anchorOffset || 0) * charW;
            caretTop = rect.top;
          }
        }
      } catch (e) {}

      const fallbackRect = editableEl.getBoundingClientRect();
      if (caretX === null || Number.isNaN(caretX)) caretX = fallbackRect.left + 20;
      if (caretTop === null || Number.isNaN(caretTop)) caretTop = fallbackRect.top;

      const clampedX = Math.max(36, Math.min(window.innerWidth - 36, caretX));
      const pills = $('inline-tap-pills');
      const addBtn = $('btn-inline-add-chord');
      const editBtn = $('btn-inline-edit-line');
      const marker = $('inline-tap-marker');
      if (marker) marker.classList.add('view-hidden');
      if (addBtn) addBtn.classList.remove('view-hidden');
      if (editBtn) editBtn.classList.add('view-hidden');
      if (pills) {
        pills.style.left = clampedX + 'px';
        pills.style.top = Math.max(52, caretTop - 6) + 'px';
        pills.classList.remove('view-hidden');
      }
      return caretX;
    }

    function openInlineLineEditor(rawLineIdx, blockEl, clientX, isChordArea, onCaretMove) {
      const song = state.songs.find(s => s.id === state.currentSongId);
      if (!song || !blockEl) return;
      state.activeDirectChord = null;
      const mover = $('direct-chord-mover');
      if (mover) mover.classList.add('view-hidden');

      const initialDraftSnapshot = (state.directDraftContent !== null ? state.directDraftContent : song.content || '').replace(/\r\n/g, '\n');
      const lines = initialDraftSnapshot.split('\n');
      const idx = Math.max(0, Math.min(lines.length - 1, rawLineIdx));
      state.inlineEditingLineIdx = idx;

      const fullLine = normalizeLineChars(lines[idx] || '');
      const hasSlice = blockEl.dataset.sliceStart !== undefined && blockEl.dataset.sliceEnd !== undefined;
      const sStart = hasSlice ? Math.max(0, Math.min(fullLine.length, parseInt(blockEl.dataset.sliceStart, 10) || 0)) : 0;
      const sEnd = hasSlice ? Math.max(sStart, Math.min(fullLine.length, parseInt(blockEl.dataset.sliceEnd, 10) || fullLine.length)) : fullLine.length;
      const initialSegment = hasSlice ? fullLine.slice(sStart, sEnd).replace(/\s+$/, '') : fullLine;

      const buildUpdatedLine = (editedSeg) => {
        if (!hasSlice) return editedSeg;
        const prefix = fullLine.slice(0, sStart);
        const suffix = fullLine.slice(sEnd);
        const needSpaceAfter = suffix.length > 0 && !suffix.startsWith(' ') && editedSeg.length > 0 && !editedSeg.endsWith(' ');
        return prefix + editedSeg + (needSpaceAfter ? ' ' : '') + suffix;
      };

      const editable = document.createElement('div');
      editable.className = 'inline-direct-editable' + (isChordArea ? ' is-chord-editable' : '');
      editable.contentEditable = 'true';
      editable.spellcheck = false;

      blockEl.innerHTML = '';
      blockEl.appendChild(editable);

      const rect = editable.getBoundingClientRect();
      const charW = Math.max(6.5, getActiveReaderFontSize() * 0.6);
      const tappedCol = (typeof clientX === 'number')
        ? Math.max(0, Math.round((clientX - rect.left) / charW))
        : initialSegment.length;

      const fullWidthCols = Math.max(tappedCol, Math.ceil((Math.max(rect.width, window.innerWidth - 36)) / charW));
      let displaySegment = initialSegment;
      if (isChordArea && fullWidthCols > displaySegment.length) {
        displaySegment = displaySegment.padEnd(Math.min(fullWidthCols, 180), ' ');
      }
      editable.textContent = displaySegment;
      editable.focus();

      // Position cursor directly at the tapped spot (even in the right corner)
      try {
        const textNode = editable.firstChild;
        if (textNode && textNode.nodeType === 3) {
          const pos = Math.max(0, Math.min(textNode.length, tappedCol));
          const range = document.createRange();
          const sel = window.getSelection();
          range.setStart(textNode, pos);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch (e) {}

      const syncCaretPill = (evX) => {
        if (!isChordArea) return;
        const cx = positionAddChordPillAtCaret(editable, idx, evX);
        if (typeof onCaretMove === 'function' && typeof cx === 'number') {
          onCaretMove(cx);
        }
      };

      if (isChordArea) {
        requestAnimationFrame(() => syncCaretPill(clientX));
      }

      let committed = false;
      const commitLine = (skipRender) => {
        if (committed) return;
        committed = true;
        activeInlineCommit = null;
        let newSeg = (editable.textContent || '').replace(/\u00a0/g, ' ');
        if (isChordArea) newSeg = newSeg.replace(/\s+$/, '');
        const updatedLine = buildUpdatedLine(newSeg);
        lines[idx] = updatedLine;
        const finalDraft = lines.join('\n');
        if (finalDraft !== initialDraftSnapshot) {
          pushDirectUndoSnapshot(initialDraftSnapshot);
          state.directDraftContent = finalDraft;
          state.directDirty = (finalDraft !== (song.content || ''));
          updateFloatingActionRowVisibility();
        }
        state.inlineEditingLineIdx = null;
        if (!skipRender) {
          renderReader();
        }
      };
      activeInlineCommit = commitLine;

      editable.addEventListener('input', () => {
        const newSeg = (editable.textContent || '').replace(/\u00a0/g, ' ');
        lines[idx] = buildUpdatedLine(newSeg);
        state.directDraftContent = lines.join('\n');
        state.directDirty = true;
        updateFloatingActionRowVisibility();
        syncCaretPill();
      });

      // Follow cursor when user taps/clicks elsewhere on the same line (including far right corner)
      const placeCaretAtClientX = (cx) => {
        if (!isChordArea || typeof cx !== 'number') return;
        const r = editable.getBoundingClientRect();
        const col = Math.max(0, Math.round((cx - r.left) / charW));
        let txt = (editable.textContent || '').replace(/ /g, ' ');
        if (col > txt.length) {
          txt = txt.padEnd(Math.min(col, 180), ' ');
          editable.textContent = txt;
        }
        try {
          const tn = editable.firstChild;
          if (tn && tn.nodeType === 3) {
            const pos = Math.max(0, Math.min(tn.length, col));
            const rng = document.createRange();
            const sel = window.getSelection();
            rng.setStart(tn, pos);
            rng.collapse(true);
            sel.removeAllRanges();
            sel.addRange(rng);
          }
        } catch (e) {}
      };

      const trySelectChordAtClientX = (cx) => {
        if (!isChordArea || typeof cx !== 'number') return false;
        const r = editable.getBoundingClientRect();
        const colInSeg = Math.floor((cx - r.left) / charW);
        if (colInSeg < 0) return false;
        const curSeg = (editable.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+$/, '');
        const fullCurrentLine = buildUpdatedLine(curSeg);
        const absCol = (hasSlice ? sStart : 0) + colInSeg;
        const tokens = findChordTokensInLine(fullCurrentLine);
        const hit = tokens.find(t => absCol >= t.start && absCol < t.start + t.len);
        if (!hit) return false;
        commitLine(true);
        suppressBlurUntil = 0;
        hideInlineTapUI();
        state.activeDirectChord = { lineIdx: idx, occ: hit.occ };
        renderReader();
        return true;
      };

      editable.addEventListener('click', (ev) => {
        if (trySelectChordAtClientX(ev.clientX)) {
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        placeCaretAtClientX(ev.clientX);
        syncCaretPill(ev.clientX);
      });
      editable.addEventListener('keyup', () => {
        syncCaretPill();
      });
      editable.addEventListener('touchend', (ev) => {
        const touchX = ev.changedTouches && ev.changedTouches[0] ? ev.changedTouches[0].clientX : undefined;
        setTimeout(() => {
          if (!editable.isConnected) return;
          placeCaretAtClientX(touchX);
          syncCaretPill(touchX);
        }, 15);
      }, { passive: true });

      editable.addEventListener('blur', () => {
        if (!editable.isConnected) {
          activeInlineCommit = null;
          return;
        }
        if (performance.now() < suppressBlurUntil) {
          return;
        }
        commitLine(false);
      });

      editable.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          editable.blur();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          committed = true;
          activeInlineCommit = null;
          state.inlineEditingLineIdx = null;
          renderReader();
        }
      });
    }


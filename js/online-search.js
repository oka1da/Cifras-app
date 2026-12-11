    function pushOnlineUndoSnapshot(prevContent) {
      if (typeof prevContent !== 'string') return;
      const last = onlineUndoStack[onlineUndoStack.length - 1];
      if (last === prevContent) return;
      onlineUndoStack.push(prevContent);
      if (onlineUndoStack.length > 50) onlineUndoStack.shift();
      onlineRedoStack = [];
    }

    function updateOnlineDirectBarUI() {
      const bar = $('online-direct-bottom-bar');
      const undoRow = $('online-direct-undo-row');
      const undoBtn = $('btn-online-undo');
      const redoBtn = $('btn-online-redo');
      const restoreBtn = $('btn-online-direct-restore');
      if (!bar) return;
      bar.classList.toggle('view-hidden', !onlineDirectEditing);
      if (!onlineDirectEditing) return;

      const hasUndo = onlineUndoStack.length > 0;
      const hasRedo = onlineRedoStack.length > 0;
      if (undoRow) undoRow.classList.toggle('view-hidden', !(hasUndo || hasRedo));
      if (undoBtn) undoBtn.disabled = !hasUndo;
      if (redoBtn) redoBtn.disabled = !hasRedo;

      const item = state.selectedOnlineSong;
      if (restoreBtn && item) {
        const diffOrig = (item.content || '') !== (item.originalContent || '') ||
                         (item.key || '') !== (item.originalKey || '') ||
                         Number(item.capo || 0) !== Number(item.originalCapo || 0);
        restoreBtn.disabled = !diffOrig;
      }
    }

    function positionOnlineDirectChordMover() {
      const mover = $('direct-chord-mover');
      if (!mover) return;
      if (!onlineDirectEditing || !onlineActiveChord) {
        if (!state.directEditMode) mover.classList.add('view-hidden');
        return;
      }
      const selEl = $('online-prev-content') && $('online-prev-content').querySelector('.chord-clickable.direct-chord-selected');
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

    function renderOnlinePreviewContent() {
      const item = state.selectedOnlineSong;
      if (!item) return;
      const capo = Number(item.capo || 0);
      $('online-key-val').textContent = item.key || 'C';
      const capoValEl = $('online-capo-val');
      if (capoValEl) capoValEl.textContent = capo > 0 ? `${capo}ª` : '0';
      $('online-prev-artist').textContent = `${item.artist || 'Artista não informado'} · ${item.key || 'C'}${capo > 0 ? ' · Capo ' + capo + 'ª' : ''}${item.bpm ? ' · ' + item.bpm + ' BPM' : ''}`;
      if ($('btn-online-strip-tabs')) {
        $('btn-online-strip-tabs').classList.toggle('btn-primary', !!item.hideTabs);
        $('btn-online-strip-tabs').setAttribute('aria-pressed', item.hideTabs ? 'true' : 'false');
      }
      if ($('btn-online-strip-intro')) {
        $('btn-online-strip-intro').classList.toggle('btn-primary', !!item.hideIntro);
        $('btn-online-strip-intro').setAttribute('aria-pressed', item.hideIntro ? 'true' : 'false');
      }

      const container = $('online-prev-content');
      const scrollWrap = $('online-prev-scroll');
      const baseFont = (typeof state !== 'undefined' && state.fontSize) ? state.fontSize : 16;
      const fontSizePx = onlineDirectEditing
        ? Math.max(11.5, Math.round((baseFont - 3) * 2) / 2)
        : Math.max(13.5, Math.min(20, baseFont));
      const sidePad = onlineDirectEditing ? 84 : 36;
      const wrapW = (scrollWrap && scrollWrap.clientWidth) || window.innerWidth || 360;
      const availW = Math.max(200, Math.min(960, wrapW - sidePad));
      const approxCharW = Math.max(6.2, fontSizePx * 0.6);
      const maxWrapCols = Math.max(18, Math.floor(availW / approxCharW) - 2);

      const shapeKey = transposeKeyName(item.key || 'C', -capo);
      let previewText = capo > 0 ? transposeContent(String(item.content || ''), -capo, shapeKey) : String(item.content || '');
      if (!onlineDirectEditing) {
        if (item.hideTabs && typeof stripTablature === 'function') {
          previewText = stripTablature(previewText).text;
        }
        if (item.hideIntro && typeof stripIntroAndSolos === 'function') {
          previewText = stripIntroAndSolos(previewText).text;
        }
      }
      const rawLines = previewText.split('\n');
      const blocks = [];
      let idxLine = 0;

      function renderOnlineChordSeg(seg, lineIdx, occOffset) {
        const regex = /\S+/g;
        let m, last = 0, out = '', occ = occOffset || 0;
        while ((m = regex.exec(seg)) !== null) {
          if (m.index > last) out += escapeHtml(seg.slice(last, m.index));
          const tok = m[0];
          if (isChordToken(tok)) {
            const isSel = onlineDirectEditing && onlineActiveChord &&
              onlineActiveChord.lineIdx === lineIdx && onlineActiveChord.occ === occ;
            out += `<span class="chord-clickable${isSel ? ' direct-chord-selected' : ''}" data-line="${lineIdx}" data-occ="${occ}" data-chord="${escapeHtml(tok)}">${escapeHtml(tok)}</span>`;
            occ++;
          } else {
            out += escapeHtml(tok);
          }
          last = m.index + tok.length;
        }
        if (last < seg.length) out += escapeHtml(seg.slice(last));
        return { html: out, nextOcc: occ };
      }

      function renderOnlineSingleChordLine(cleanLine, lineIdx, occOffset) {
        const startOcc = occOffset || 0;
        const mTag = cleanLine.match(/^(\s*\[[^\]]+\])(.*)$/);
        if (mTag) {
          const segRes = renderOnlineChordSeg(mTag[2], lineIdx, startOcc);
          return {
            html: `<div class="chord-line"><span class="section-line">${escapeHtml(mTag[1])}</span>${segRes.html}</div>`,
            nextOcc: segRes.nextOcc
          };
        }
        const segRes = renderOnlineChordSeg(cleanLine, lineIdx, startOcc);
        return {
          html: `<div class="chord-line">${segRes.html}</div>`,
          nextOcc: segRes.nextOcc
        };
      }

      const pushBlock = (rawIdx, kind, innerHtml, sStart, sEnd, extraAttrs) => {
        if (!onlineDirectEditing) {
          blocks.push(innerHtml);
          return;
        }
        const sliceAttrs = (typeof sStart === 'number' && typeof sEnd === 'number')
          ? ` data-slice-start="${sStart}" data-slice-end="${sEnd}"`
          : '';
        const extra = extraAttrs ? ` ${extraAttrs}` : '';
        blocks.push(`<div class="cifra-row-block" data-raw-line="${rawIdx}" data-line-kind="${kind}"${sliceAttrs}${extra}>${innerHtml}</div>`);
      };

      while (idxLine < rawLines.length) {
        const cleanLine = normalizeLineChars(rawLines[idxLine]);
        if (/^\s*\[[^\]]+\]\s*$/.test(cleanLine)) {
          pushBlock(idxLine, 'section', `<div class="section-line">${escapeHtml(cleanLine)}</div>`);
          idxLine++;
          continue;
        }
        if (isChordLine(cleanLine)) {
          const nextLine = idxLine + 1 < rawLines.length ? normalizeLineChars(rawLines[idxLine + 1]) : '';
          const hasLyricBelow = nextLine.trim() !== '' && !isChordLine(nextLine) && !/^\s*\[[^\]]+\]\s*$/.test(nextLine);
          const chordLen = cleanLine.replace(/\s+$/, '').length;
          const lyricLen = hasLyricBelow ? nextLine.replace(/\s+$/, '').length : 0;
          const longer = chordLen > maxWrapCols || lyricLen > maxWrapCols;
          if (hasLyricBelow && longer) {
            const pairs = wrapPairedLines(cleanLine, nextLine, maxWrapCols);
            let chordOcc = 0;
            for (const p of pairs) {
              if (p.chord.trim()) {
                const res = renderOnlineSingleChordLine(p.chord, idxLine, chordOcc);
                chordOcc = res.nextOcc;
                pushBlock(idxLine, 'chord', res.html, p.start, p.end);
              } else if (onlineDirectEditing) {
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
              if (p.chord.trim() || onlineDirectEditing) {
                let cHtml = `<div class="chord-line">&nbsp;</div>`;
                if (p.chord.trim()) {
                  const res = renderOnlineSingleChordLine(p.chord, idxLine, chordOcc);
                  chordOcc = res.nextOcc;
                  cHtml = res.html;
                }
                pushBlock(idxLine, 'chord', cHtml, p.start, p.end);
              }
            }
            idxLine++;
            continue;
          }
          pushBlock(idxLine, 'chord', renderOnlineSingleChordLine(cleanLine, idxLine, 0).html);
          idxLine++;
          continue;
        }
        const kind = cleanLine.trim() === '' ? 'empty' : 'lyric';
        const prevRawLine = idxLine > 0 ? normalizeLineChars(rawLines[idxLine - 1]) : '';
        const prevIsChord = idxLine > 0 && isChordLine(prevRawLine);
        if (cleanLine.replace(/\s+$/, '').length > maxWrapCols) {
          const wrapped = wrapPairedLines('', cleanLine, maxWrapCols);
          wrapped.forEach((wl, wIdx) => {
            if (onlineDirectEditing && kind === 'lyric' && (wIdx > 0 || !prevIsChord)) {
              pushBlock(idxLine, 'chord-slot', `<div class="chord-line">&nbsp;</div>`, wl.start, wl.end, `data-for-lyric-line="${idxLine}"`);
            }
            pushBlock(idxLine, kind, `<div>${wl.lyric === '' ? '&nbsp;' : escapeHtml(wl.lyric)}</div>`, wl.start, wl.end);
          });
        } else {
          if (onlineDirectEditing && kind === 'lyric' && !prevIsChord) {
            pushBlock(idxLine, 'chord-slot', `<div class="chord-line">&nbsp;</div>`, undefined, undefined, `data-for-lyric-line="${idxLine}"`);
          }
          pushBlock(idxLine, kind, `<div>${cleanLine === '' ? '&nbsp;' : escapeHtml(cleanLine)}</div>`);
        }
        idxLine++;
      }

      const onlineDiagEl = $('online-prev-diagrams');
      const toggleDiagBtn = $('btn-online-toggle-diagrams');
      const includeDiag = item.showChordDiagrams !== false;
      if (toggleDiagBtn) {
        toggleDiagBtn.textContent = includeDiag ? 'Remover Formas' : 'Incluir Formas';
        toggleDiagBtn.classList.toggle('is-removed', !includeDiag);
      }
      if (onlineDiagEl) {
        const diagHtml = (!onlineDirectEditing && includeDiag && typeof renderChordDiagramsStripHtml === 'function')
          ? renderChordDiagramsStripHtml(previewText)
          : '';
        if (diagHtml) {
          onlineDiagEl.innerHTML = diagHtml;
          onlineDiagEl.classList.toggle('is-grid', state.chordDiagramsLayout === 'grid');
          onlineDiagEl.classList.remove('view-hidden');
        } else {
          onlineDiagEl.innerHTML = '';
          onlineDiagEl.classList.add('view-hidden');
        }
      }

      onlineActiveInlineCommit = null;
      container.innerHTML = blocks.join('');
      container.style.fontSize = fontSizePx + 'px';
      container.style.fontWeight = String((typeof state !== 'undefined' && state.fontWeight) || 500);
      container.classList.toggle('reader-direct-lyrics', onlineDirectEditing);
      container.classList.toggle('reader-direct-chords', onlineDirectEditing);
      positionOnlineDirectChordMover();
      updateOnlineDirectBarUI();
    }

    function getOnlineDirectFontSize() {
      const base = (typeof state !== 'undefined' && state.fontSize) ? state.fontSize : 16;
      return Math.max(11.5, Math.round((base - 3) * 2) / 2);
    }

    function enterOnlineDirectEdit() {
      const item = state.selectedOnlineSong;
      if (!item) return;
      const wasEditing = !!onlineDirectEditing;
      closeOnlinePlaylistPopover(true);
      onlineDirectEditing = true;
      onlineEditSnapshotBefore = {
        content: item.content || '',
        key: item.key || 'C',
        capo: Number(item.capo || 0)
      };
      onlineUndoStack = [];
      onlineRedoStack = [];
      onlineActiveChord = null;
      onlineActiveInlineCommit = null;
      pendingOnlineInlineTap = null;
      hideInlineTapUI();
      $('online-preview-modal').classList.add('is-online-direct-editing');
      if (!wasEditing && typeof pushNav === 'function') pushNav('online-direct-edit');
      renderOnlinePreviewContent();
      showToast('Edição direta ativada: toque na letra para digitar, na área de acordes para digitar ou adicionar (＋), ou em um acorde para mover/deletar.');
    }

    function exitOnlineDirectEdit(cancelChanges, skipHistory) {
      const wasEditing = !!onlineDirectEditing;
      const item = state.selectedOnlineSong;
      if (onlineActiveInlineCommit) {
        onlineActiveInlineCommit(true);
        suppressBlurUntil = 0;
      }
      if (cancelChanges && item && onlineEditSnapshotBefore) {
        item.content = onlineEditSnapshotBefore.content;
        item.key = onlineEditSnapshotBefore.key;
        item.capo = onlineEditSnapshotBefore.capo;
        showToast('Edição cancelada.');
      } else if (!cancelChanges) {
        showToast('Alterações aplicadas!');
      }
      onlineDirectEditing = false;
      onlineEditSnapshotBefore = null;
      onlineUndoStack = [];
      onlineRedoStack = [];
      onlineActiveChord = null;
      onlineActiveInlineCommit = null;
      pendingOnlineInlineTap = null;
      hideInlineTapUI();
      const mover = $('direct-chord-mover');
      if (mover) mover.classList.add('view-hidden');
      $('online-preview-modal').classList.remove('is-online-direct-editing');
      renderOnlinePreviewContent();
      if (wasEditing && skipHistory !== true && typeof popNav === 'function') {
        popNav('online-direct-edit');
      }
    }

    function performOnlineUndo() {
      const item = state.selectedOnlineSong;
      if (!item) return;
      if (onlineActiveInlineCommit) {
        onlineActiveInlineCommit(true);
        suppressBlurUntil = 0;
      }
      if (!onlineUndoStack.length) return;
      const cur = item.content || '';
      const prev = onlineUndoStack.pop();
      onlineRedoStack.push(cur);
      item.content = prev;
      onlineActiveChord = null;
      hideInlineTapUI();
      renderOnlinePreviewContent();
    }

    function performOnlineRedo() {
      const item = state.selectedOnlineSong;
      if (!item) return;
      if (onlineActiveInlineCommit) {
        onlineActiveInlineCommit(true);
        suppressBlurUntil = 0;
      }
      if (!onlineRedoStack.length) return;
      const cur = item.content || '';
      const next = onlineRedoStack.pop();
      onlineUndoStack.push(cur);
      item.content = next;
      onlineActiveChord = null;
      hideInlineTapUI();
      renderOnlinePreviewContent();
    }

    function restoreOnlineOriginal() {
      const item = state.selectedOnlineSong;
      if (!item) return;
      if (onlineActiveInlineCommit) {
        onlineActiveInlineCommit(true);
        suppressBlurUntil = 0;
      }
      pushOnlineUndoSnapshot(item.content || '');
      item.content = item.originalContent || item.content || '';
      item.key = item.originalKey || item.key || 'C';
      item.capo = Number(item.originalCapo || 0);
      item.hideTabs = false;
      item.hideIntro = false;
      item.showChordDiagrams = true;
      onlineActiveChord = null;
      hideInlineTapUI();
      renderOnlinePreviewContent();
      showToast('Cifra restaurada ao original!');
    }

    function addOnlineInlineChordAtClick(rawLineIdx, clientX, sliceOffset, chosenChord) {
      const item = state.selectedOnlineSong;
      if (!item) return;
      const rawChord = (typeof chosenChord === 'string' ? chosenChord : '').trim();
      if (!rawChord) return;
      const capo = Number(item.capo || 0);
      const cleanChord = capo > 0 ? transposeChordToken(rawChord, capo, FLAT_KEYS.has(item.key || 'C')) : rawChord;

      const baseLines = (item.content || '').replace(/\r\n/g, '\n').split('\n');
      while (baseLines.length <= rawLineIdx) baseLines.push('');
      const targetLineIdx = getTargetChordLineIndex(baseLines, rawLineIdx);
      const contEl = $('online-prev-content');
      const rect = contEl ? contEl.getBoundingClientRect() : { left: 42 };
      const charW = Math.max(6.5, getOnlineDirectFontSize() * 0.6);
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
        const padL = (before.length > 0 && !before.endsWith(' ')) ? ' ' : '';
        col = before.length + padL.length;
        const leadingSpaces = (after.match(/^ +/) || [''])[0].length;
        let consume = 0;
        if (leadingSpaces >= cleanChord.length + 1) consume = cleanChord.length;
        else if (leadingSpaces > 0) consume = Math.max(0, leadingSpaces - 1);
        const rest = after.slice(consume);
        const padR = (rest.length > 0 && !rest.startsWith(' ')) ? ' ' : '';
        line = before + padL + cleanChord + padR + rest;
      }

      pushOnlineUndoSnapshot(item.content || '');
      baseLines[targetLineIdx] = line;
      item.content = baseLines.join('\n');
      const tokens = findChordTokensInLine(line);
      const addedTok = tokens.find(t => t.start === col) || tokens[tokens.length - 1];
      onlineActiveChord = addedTok ? { lineIdx: targetLineIdx, occ: addedTok.occ } : null;
      renderOnlinePreviewContent();
    }

    function shiftOnlineDirectChord(delta) {
      const item = state.selectedOnlineSong;
      if (!item || !onlineActiveChord) return;
      const lines = (item.content || '').replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = onlineActiveChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;
      let line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      const { start, len, text: tok } = target;
      if (delta < 0) {
        if (start <= 0) return;
        if (line[start - 1] !== ' ') return;
        if (start >= 2 && line[start - 2] !== ' ') return;
        line = line.slice(0, start - 1) + tok + ' ' + line.slice(start + len);
      } else {
        const after = line.slice(start + len);
        if (after.startsWith('  ')) line = line.slice(0, start) + ' ' + tok + after.slice(1);
        else if (after === '' || after === ' ') line = line.slice(0, start) + ' ' + tok;
        else if (after.startsWith(' ')) line = line.slice(0, start) + ' ' + tok + after;
        else line = line.slice(0, start) + ' ' + tok + ' ' + after;
      }

      pushOnlineUndoSnapshot(item.content || '');
      lines[lineIdx] = line;
      item.content = lines.join('\n');
      renderOnlinePreviewContent();
    }

    function deleteOnlineDirectChord() {
      const item = state.selectedOnlineSong;
      if (!item || !onlineActiveChord) return;
      const lines = (item.content || '').replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = onlineActiveChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;
      let line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      pushOnlineUndoSnapshot(item.content || '');
      lines[lineIdx] = (line.slice(0, target.start) + ' '.repeat(target.len) + line.slice(target.start + target.len)).replace(/\s+$/, '');
      item.content = lines.join('\n');
      onlineActiveChord = null;
      const mover = $('direct-chord-mover');
      if (mover) mover.classList.add('view-hidden');
      renderOnlinePreviewContent();
    }

    function replaceOnlineDirectChord(newChord) {
      const rawChord = String(newChord || '').trim();
      const item = state.selectedOnlineSong;
      if (!rawChord || !item || !onlineActiveChord) return;
      const capo = Number(item.capo || 0);
      const cleanChord = capo > 0 ? transposeChordToken(rawChord, capo, FLAT_KEYS.has(item.key || 'C')) : rawChord;
      const lines = (item.content || '').replace(/\r\n/g, '\n').split('\n');
      const { lineIdx, occ } = onlineActiveChord;
      if (lineIdx < 0 || lineIdx >= lines.length) return;
      const line = normalizeLineChars(lines[lineIdx] || '');
      const tokens = findChordTokensInLine(line);
      const target = tokens.find(t => t.occ === occ);
      if (!target) return;

      pushOnlineUndoSnapshot(item.content || '');
      lines[lineIdx] = replaceLineChordToken(line, target, cleanChord);
      item.content = lines.join('\n');
      renderOnlinePreviewContent();
    }

    function openOnlineDirectLineEditor(rawLineIdx, blockEl, clientX, isChordArea, onCaretMove) {
      const item = state.selectedOnlineSong;
      if (!item || !blockEl) return;
      onlineActiveChord = null;
      const mover = $('direct-chord-mover');
      if (mover) mover.classList.add('view-hidden');

      const initialSnapshot = (item.content || '').replace(/\r\n/g, '\n');
      const lines = initialSnapshot.split('\n');
      const idx = Math.max(0, Math.min(lines.length - 1, rawLineIdx));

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
      const charW = Math.max(6.5, getOnlineDirectFontSize() * 0.6);
      const tappedCol = (typeof clientX === 'number')
        ? Math.max(0, Math.round((clientX - rect.left) / charW))
        : initialSegment.length;

      const fullWidthCols = Math.max(tappedCol, Math.ceil((Math.max(rect.width, window.innerWidth - 84)) / charW));
      let displaySegment = initialSegment;
      if (isChordArea && fullWidthCols > displaySegment.length) {
        displaySegment = displaySegment.padEnd(Math.min(fullWidthCols, 180), ' ');
      }
      editable.textContent = displaySegment;
      editable.focus();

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
        if (typeof onCaretMove === 'function' && typeof cx === 'number') onCaretMove(cx);
      };
      if (isChordArea) requestAnimationFrame(() => syncCaretPill(clientX));

      let committed = false;
      const commitLine = (skipRender) => {
        if (committed) return;
        committed = true;
        onlineActiveInlineCommit = null;
        let newSeg = (editable.textContent || '').replace(/\u00a0/g, ' ');
        if (isChordArea) newSeg = newSeg.replace(/\s+$/, '');
        lines[idx] = buildUpdatedLine(newSeg);
        const finalText = lines.join('\n');
        if (finalText !== initialSnapshot) {
          pushOnlineUndoSnapshot(initialSnapshot);
          item.content = finalText;
          updateOnlineDirectBarUI();
        }
        if (!skipRender) renderOnlinePreviewContent();
      };
      onlineActiveInlineCommit = commitLine;

      editable.addEventListener('input', () => {
        const newSeg = (editable.textContent || '').replace(/\u00a0/g, ' ');
        lines[idx] = buildUpdatedLine(newSeg);
        item.content = lines.join('\n');
        syncCaretPill();
      });

      const placeCaretAtClientX = (cx) => {
        if (!isChordArea || typeof cx !== 'number') return;
        const r = editable.getBoundingClientRect();
        const col = Math.max(0, Math.round((cx - r.left) / charW));
        let txt = (editable.textContent || '').replace(/\u00a0/g, ' ');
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
        onlineActiveChord = { lineIdx: idx, occ: hit.occ };
        renderOnlinePreviewContent();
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
      editable.addEventListener('keyup', () => syncCaretPill());
      editable.addEventListener('touchend', (ev) => {
        const touchX = ev.changedTouches && ev.changedTouches[0] ? ev.changedTouches[0].clientX : undefined;
        setTimeout(() => {
          if (!editable.isConnected) return;
          placeCaretAtClientX(touchX);
          syncCaretPill(touchX);
        }, 15);
      }, { passive: true });
      editable.addEventListener('blur', () => {
        if (!editable.isConnected) { onlineActiveInlineCommit = null; return; }
        if (performance.now() < suppressBlurUntil) return;
        commitLine(false);
      });
      editable.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); editable.blur(); }
        else if (ev.key === 'Escape') {
          ev.preventDefault();
          committed = true;
          onlineActiveInlineCommit = null;
          renderOnlinePreviewContent();
        }
      });
    }

    function handleOnlineDirectBlockTap(block, clientX, clientY) {
      if (!block || !onlineDirectEditing) return;
      const item = state.selectedOnlineSong;
      if (!item) return;
      let rawLineIdx = parseInt(block.dataset.rawLine, 10) || 0;
      let lineKind = block.dataset.lineKind || 'lyric';
      const sliceStart = block.dataset.sliceStart;
      const sliceEnd = block.dataset.sliceEnd;
      const sliceOffset = sliceStart !== undefined ? (parseInt(sliceStart, 10) || 0) : 0;

      let needsRerender = false;
      if (onlineActiveInlineCommit) {
        onlineActiveInlineCommit(true);
        suppressBlurUntil = 0;
        needsRerender = true;
      }
      if (onlineActiveChord) {
        onlineActiveChord = null;
        $('direct-chord-mover').classList.add('view-hidden');
        needsRerender = true;
      }

      if (lineKind === 'chord-slot') {
        const draftLines = (item.content || '').replace(/\r\n/g, '\n').split('\n');
        const lyricIdx = Math.max(0, Math.min(draftLines.length, rawLineIdx));
        if (lyricIdx > 0 && draftLines[lyricIdx - 1].trim() === '') {
          rawLineIdx = lyricIdx - 1;
        } else {
          pushOnlineUndoSnapshot(item.content || '');
          draftLines.splice(lyricIdx, 0, '');
          item.content = draftLines.join('\n');
          rawLineIdx = lyricIdx;
        }
        lineKind = 'chord';
        needsRerender = true;
      }

      if (needsRerender) renderOnlinePreviewContent();

      let selector = `.cifra-row-block[data-raw-line="${rawLineIdx}"]`;
      if (sliceStart !== undefined && sliceEnd !== undefined) {
        selector += `[data-slice-start="${sliceStart}"][data-slice-end="${sliceEnd}"]`;
      }
      const cont = $('online-prev-content');
      const freshBlock = (cont && cont.querySelector(selector)) ||
        (cont && cont.querySelector(`.cifra-row-block[data-raw-line="${rawLineIdx}"]`)) || block;
      const isChordArea = (lineKind === 'chord' || lineKind === 'empty' || lineKind === 'chord-slot');

      if (isChordArea) {
        pendingOnlineInlineTap = { rawLineIdx, clientX, clientY, block: freshBlock, lineKind, sliceOffset, isOnline: true };
      } else {
        pendingOnlineInlineTap = null;
        hideInlineTapUI();
      }

      openOnlineDirectLineEditor(rawLineIdx, freshBlock, clientX, isChordArea, (newX) => {
        if (pendingOnlineInlineTap) pendingOnlineInlineTap.clientX = newX;
      });
    }

    function openOnlinePreviewModal() {
      const modal = $('online-preview-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      onlineDirectEditing = false;
      onlineEditSnapshotBefore = null;
      onlineUndoStack = [];
      onlineRedoStack = [];
      onlineActiveChord = null;
      onlineActiveInlineCommit = null;
      pendingOnlineInlineTap = null;
      closeOnlinePlaylistPopover(true, true);
      modal.classList.remove('is-online-direct-editing');
      modal.classList.remove('view-hidden');
      const scrollEl = $('online-prev-scroll');
      if (scrollEl) scrollEl.scrollTop = 0;
      renderOnlinePreviewContent();
      requestAnimationFrame(() => {
        renderOnlinePreviewContent();
        if (typeof syncChordDiagramsFadeMask === 'function') syncChordDiagramsFadeMask($('online-prev-diagrams'));
      });
      if (!wasOpen && typeof pushNav === 'function') pushNav('online-preview-modal');
    }

    function closeOnlinePreviewModal(skipHistory) {
      closeOnlinePlaylistPopover(true, true);
      if (onlineDirectEditing) {
        exitOnlineDirectEdit(true, true);
      }
      const modal = $('online-preview-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) {
        if (typeof popNavTo === 'function') popNavTo('online-preview-modal');
        else if (typeof popNav === 'function') popNav('online-preview-modal');
      }
    }

    function closeOnlineModal(skipHistory) {
      hideOnlineSuggestions();
      const prevM = $('online-preview-modal');
      const onlM = $('online-modal');
      if (typeof hideWithAnim === 'function') {
        hideWithAnim(prevM, 160);
        hideWithAnim(onlM, 170);
      } else {
        if (prevM) prevM.classList.add('view-hidden');
        if (onlM) onlM.classList.add('view-hidden');
      }
      if (skipHistory !== true) popNav('online-modal');
    }

    function bindPlaylistTrackDrag(selEl, opts) {
      if (!selEl) return;
      const scrollBody = (opts && opts.scrollBody) ? opts.scrollBody : $('pl-editor-body');
      const handleSelector = (opts && opts.handleSelector) ? opts.handleSelector : '[data-pld-drag]';
      const idAttr = (opts && opts.idAttr) ? opts.idAttr : 'pldSongId';
      const onOrder = (opts && typeof opts.onOrder === 'function') ? opts.onOrder : null;
      const HOLD_MS = 280;
      const MOVE_CANCEL_PX = 8;

      const startDrag = (row, startClientY) => {
        if (!row) return;
        let active = true;
        let lastClientY = startClientY;
        let scrollRafId = null;

        const rect = row.getBoundingClientRect();
        const placeholder = document.createElement('div');
        placeholder.className = 'pl-edit-row-placeholder';
        placeholder.style.height = rect.height + 'px';
        row.parentNode.insertBefore(placeholder, row);

        row.classList.remove('is-holding');
        row.classList.add('is-dragging');
        row.style.position = 'fixed';
        row.style.left = rect.left + 'px';
        row.style.top = rect.top + 'px';
        row.style.width = rect.width + 'px';
        row.style.height = rect.height + 'px';
        row.style.margin = '0';
        row.style.zIndex = '100050';
        row.style.pointerEvents = 'none';
        row.style.transform = 'translate3d(0, 0, 0)';

        if (typeof cmHaptic === 'function') cmHaptic(14);
        else if (navigator.vibrate) { try { navigator.vibrate(14); } catch (err) {} }

        const prevTouchAction = scrollBody ? scrollBody.style.touchAction : '';
        if (scrollBody) scrollBody.style.touchAction = 'none';

        const updateVisualNumbers = () => {
          let num = 1;
          Array.from(selEl.children).forEach((child) => {
            if (child === row) return;
            if (child === placeholder) {
              const numEl = row.querySelector('.track-num');
              if (numEl) numEl.textContent = String(num);
              num++;
            } else if (child.classList.contains('pl-edit-row')) {
              const numEl = child.querySelector('.track-num');
              if (numEl) numEl.textContent = String(num);
              num++;
            }
          });
        };

        const updatePlaceholderPosition = (clientY) => {
          const rows = Array.from(selEl.querySelectorAll('.pl-edit-row')).filter(r => r !== row);
          for (const other of rows) {
            const r = other.getBoundingClientRect();
            const mid = r.top + r.height / 2;
            const otherIsBefore = !!(other.compareDocumentPosition(placeholder) & Node.DOCUMENT_POSITION_FOLLOWING);
            if (otherIsBefore && clientY < mid) {
              selEl.insertBefore(placeholder, other);
              updateVisualNumbers();
              if (typeof cmHaptic === 'function') cmHaptic(6);
              break;
            } else if (!otherIsBefore && clientY > mid) {
              selEl.insertBefore(placeholder, other.nextSibling);
              updateVisualNumbers();
              if (typeof cmHaptic === 'function') cmHaptic(6);
              break;
            }
          }
        };

        const autoScrollStep = () => {
          if (!active) { scrollRafId = null; return; }
          if (scrollBody) {
            const sr = scrollBody.getBoundingClientRect();
            const edge = 64;
            let delta = 0;
            if (lastClientY < sr.top + edge) {
              delta = -Math.ceil(((sr.top + edge - lastClientY) / edge) * 11);
            } else if (lastClientY > sr.bottom - edge) {
              delta = Math.ceil(((lastClientY - (sr.bottom - edge)) / edge) * 11);
            }
            if (delta !== 0) {
              scrollBody.scrollTop += delta;
              updatePlaceholderPosition(lastClientY);
            }
          }
          scrollRafId = requestAnimationFrame(autoScrollStep);
        };

        const onMove = (ev) => {
          if (!active) return;
          if (ev.cancelable) ev.preventDefault();
          const clientY = ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
          if (typeof clientY !== 'number') return;
          lastClientY = clientY;
          const dy = clientY - startClientY;
          row.style.transform = `translate3d(0, ${dy}px, 0)`;
          updatePlaceholderPosition(clientY);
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
          window.removeEventListener('touchmove', onMove);
          window.removeEventListener('touchend', finish);
          window.removeEventListener('touchcancel', finish);
          if (scrollBody) scrollBody.style.touchAction = prevTouchAction;

          if (placeholder.parentNode) {
            placeholder.parentNode.insertBefore(row, placeholder);
            placeholder.remove();
          }

          row.classList.remove('is-dragging');
          row.style.position = '';
          row.style.left = '';
          row.style.top = '';
          row.style.width = '';
          row.style.height = '';
          row.style.margin = '';
          row.style.zIndex = '';
          row.style.pointerEvents = '';
          row.style.transform = '';

          const newOrder = Array.from(selEl.querySelectorAll('.pl-edit-row'))
            .map(r => r.dataset[idAttr])
            .filter(Boolean);
          if (onOrder) {
            onOrder(newOrder);
            return;
          }
          if (newOrder.length === state.plDraftSongIds.length) {
            state.plDraftSongIds = newOrder;
          }
          renderPlaylistModalLists();
        };

        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', finish);
        window.addEventListener('pointercancel', finish);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', finish);
        window.addEventListener('touchcancel', finish);
        scrollRafId = requestAnimationFrame(autoScrollStep);
      };

      const attachHoldToDrag = (triggerEl, row, isDragButton) => {
        let holdTimer = null;
        let startX = 0, startY = 0;
        let movedTooMuch = false;
        let didStartDrag = false;

        const clearHold = () => {
          if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
          row.classList.remove('is-holding');
          window.removeEventListener('pointermove', checkCancel);
          window.removeEventListener('pointerup', onReleaseEarly);
          window.removeEventListener('pointercancel', clearHold);
          window.removeEventListener('scroll', clearHold, true);
        };

        const checkCancel = (ev) => {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > MOVE_CANCEL_PX) {
            movedTooMuch = true;
            clearHold();
          }
        };

        const onReleaseEarly = () => {
          const wasQuickTap = isDragButton && !movedTooMuch && !didStartDrag;
          clearHold();
          if (wasQuickTap) {
            showToast('Segure o botão para arrastar a música.', 'info');
          }
        };

        triggerEl.addEventListener('contextmenu', (e) => {
          if (holdTimer || row.classList.contains('is-dragging')) e.preventDefault();
        });

        triggerEl.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          if (isDragButton) {
            if (triggerEl.disabled) return;
            e.stopPropagation();
          } else {
            if (e.target.closest('button, [data-pld-drag], [data-queue-drag], .pl-edit-row-menu')) return;
          }
          clearHold();
          startX = e.clientX;
          startY = e.clientY;
          movedTooMuch = false;
          didStartDrag = false;
          row.classList.add('is-holding');

          window.addEventListener('pointermove', checkCancel, { passive: true });
          window.addEventListener('pointerup', onReleaseEarly);
          window.addEventListener('pointercancel', clearHold);
          window.addEventListener('scroll', clearHold, true);

          holdTimer = setTimeout(() => {
            didStartDrag = true;
            clearHold();
            startDrag(row, startY);
          }, HOLD_MS);
        });
      };

      selEl.querySelectorAll('.pl-edit-row').forEach(row => {
        const handle = row.querySelector(handleSelector);
        if (handle) attachHoldToDrag(handle, row, true);
        attachHoldToDrag(row, row, false);
      });
    }

    function closeAllPlaylistRowMenus(exceptIdx) {
      const selEl = $('pl-selected-list');
      if (!selEl) return;
      selEl.querySelectorAll('.pl-edit-row').forEach(row => {
        const idxStr = row.dataset.pldIdx;
        if (exceptIdx !== undefined && exceptIdx !== null && String(exceptIdx) === idxStr) return;
        row.classList.remove('has-menu-open');
        const btn = row.querySelector('[data-pld-menu]');
        const menu = row.querySelector('[data-pld-dropdown]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (menu) {
          menu.classList.add('view-hidden');
          menu.classList.remove('open-up');
        }
      });
    }

    function renderPlaylistModalLists() {
      const selEl = $('pl-selected-list');
      const validDraftIds = state.plDraftSongIds.filter(id => state.songs.some(x => x.id === id));
      state.plDraftSongIds = validDraftIds;

      const skippedSet = new Set(Array.isArray(state.plDraftSkippedIds) ? state.plDraftSkippedIds : []);
      const countBadge = $('pl-modal-count-badge');
      if (countBadge) {
        const activeDraftIds = state.stageMode
          ? validDraftIds.filter(id => !skippedSet.has(id))
          : validDraftIds;
        const draftSongs = activeDraftIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
        const durTxt = (draftSongs.length && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(draftSongs) : '';
        const countTxt = (state.stageMode && activeDraftIds.length !== validDraftIds.length)
          ? `${activeDraftIds.length}/${validDraftIds.length} músicas`
          : `${validDraftIds.length} ${validDraftIds.length === 1 ? 'música' : 'músicas'}`;
        countBadge.textContent = `${countTxt}${durTxt ? ' · ' + durTxt : ''}`;
      }

      const reorderSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7 4-4 4 4"/><line x1="6" y1="12" x2="18" y2="12"/><path d="m8 17 4 4 4-4"/></svg>';
      const moreDotsSvg = '<svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>';
      const playStandaloneSvg = '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
      const movePlSvg = '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h12"/><path d="M3 12h8"/><path d="M3 18h8"/><path d="M14 15h7"/><path d="m18 12 3 3-3 3"/></svg>';
      const trashSvg = '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';
      const playOnSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
      const playSkipSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 5 16 12 6 19 6 5" opacity="0.45"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';

      if (validDraftIds.length === 0) {
        selEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;padding:8px 2px;">Nenhuma música adicionada ainda. Adicione faixas abaixo.</div>`;
      } else {
        const canReorder = validDraftIds.length > 1;
        selEl.innerHTML = validDraftIds.map((id, idx) => {
          const s = state.songs.find(x => x.id === id);
          if (!s) return '';
          const isSkipped = !!state.stageMode && skippedSet.has(s.id);
          return `<div class="pl-edit-row${isSkipped ? ' is-pl-song-skipped' : ''}" data-pld-idx="${idx}" data-pld-song-id="${escapeHtml(s.id)}">
            <div class="pl-edit-info">
              <div class="pl-edit-text">
                <div class="pl-edit-title">${escapeHtml(s.title)}</div>
                <div class="pl-edit-sub">${escapeHtml(s.artist || 'Artista')}${s.key ? ` · ${escapeHtml(s.key)}` : ''}${isSkipped ? ' · Pulada' : ''}</div>
              </div>
            </div>
            <div class="pl-edit-actions">
              <button type="button" class="btn-sm pl-act-btn pl-drag-btn" data-pld-drag="${idx}" ${!canReorder ? 'disabled' : ''} title="Segure e arraste para mover" aria-label="Segure e arraste para mover">${reorderSvg}</button>
              ${state.stageMode
                ? `<button type="button" class="btn-sm pl-act-btn pl-play-toggle-btn ${isSkipped ? 'is-skipped' : 'is-active'}" data-pld-toggle-play="${escapeHtml(s.id)}" title="${isSkipped ? 'Música pulada — toque para tocar no setlist' : 'Será tocada — toque para pular no setlist'}" aria-label="${isSkipped ? 'Incluir na reprodução' : 'Pular na reprodução'}" aria-pressed="${isSkipped ? 'false' : 'true'}">${isSkipped ? playSkipSvg : playOnSvg}</button>`
                : ''
              }
              <button type="button" class="btn-sm pl-act-btn pl-row-more-btn" data-pld-menu="${idx}" title="Mais ações" aria-label="Mais ações para ${escapeHtml(s.title)}" aria-haspopup="menu" aria-expanded="false">${moreDotsSvg}</button>
            </div>
            <div class="song-card-menu pl-edit-row-menu view-hidden" data-pld-dropdown="${idx}" role="menu">
              <button type="button" class="song-card-menu-item" data-pld-play="${escapeHtml(s.id)}" role="menuitem">
                ${playStandaloneSvg}
                <span>Tocar cifra</span>
              </button>
              <button type="button" class="song-card-menu-item" data-pld-move="${idx}" role="menuitem">
                ${movePlSvg}
                <span>Mover para setlist</span>
              </button>
              <button type="button" class="song-card-menu-item danger" data-pld-rem="${idx}" role="menuitem">
                ${trashSvg}
                <span>Remover do setlist</span>
              </button>
            </div>
          </div>`;
        }).join('');
      }

      const inDraftSet = new Set(validDraftIds);
      const isScopedPl = Array.isArray(state.plDraftAllowedSongIds) && state.plDraftAllowedSongIds.length > 0;
      const poolSongs = isScopedPl
        ? state.plDraftAllowedSongIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean)
        : state.songs;
      const filterField = $('pl-filter-songs');
      const q = (filterField ? filterField.value : '').toLowerCase();
      const avail = poolSongs.filter(s =>
        !inDraftSet.has(s.id) &&
        (!q || (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q))
      );
      if (filterField) {
        filterField.classList.toggle('view-hidden', isScopedPl && poolSongs.length <= 8);
      }
      const availEl = $('pl-available-list');
      if (!avail.length) {
        const emptyAvailMsg = (!q && poolSongs.length > 0)
          ? (isScopedPl
              ? `Todas as cifras de "${escapeHtml(state.plDraftSourceLabel || 'esta pílula')}" já estão neste setlist.`
              : 'Todas as cifras do repertório já estão neste setlist.')
          : 'Nenhuma cifra encontrada.';
        availEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.82rem;padding:6px 2px;">${emptyAvailMsg}</div>`;
      } else {
        availEl.innerHTML = avail.map(s => `
            <div class="pl-avail-row">
              <div class="pl-edit-text">
                <div class="pl-edit-title">${escapeHtml(s.title)}</div>
                <div class="pl-edit-sub">${escapeHtml(s.artist || 'Artista')}${s.key ? ` · ${escapeHtml(s.key)}` : ''}</div>
              </div>
              <button type="button" class="btn-sm pl-avail-add-btn" data-pld-add="${escapeHtml(s.id)}" title="Adicionar ao setlist" aria-label="Adicionar ${escapeHtml(s.title)} ao setlist">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              </button>
            </div>
          `).join('');
      }

      if (!window._cmPlEditMenuBound) {
        window._cmPlEditMenuBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('.pl-edit-row-menu') && !ev.target.closest('[data-pld-menu]')) {
            closeAllPlaylistRowMenus();
          }
        });
      }

      selEl.querySelectorAll('[data-pld-menu]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = b.dataset.pldMenu;
        const row = b.closest('.pl-edit-row');
        const menu = row ? row.querySelector(`[data-pld-dropdown="${idx}"]`) : null;
        if (!row || !menu) return;
        const willOpen = menu.classList.contains('view-hidden');
        closeAllPlaylistRowMenus(willOpen ? idx : null);
        menu.classList.toggle('view-hidden', !willOpen);
        row.classList.toggle('has-menu-open', willOpen);
        b.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) {
          const bodyEl = $('pl-editor-body');
          const bodyRect = bodyEl ? bodyEl.getBoundingClientRect() : null;
          const rowRect = row.getBoundingClientRect();
          const maxBottom = bodyRect ? bodyRect.bottom : window.innerHeight;
          const openUp = (maxBottom - rowRect.bottom) < 155;
          menu.classList.toggle('open-up', openUp);
        } else {
          menu.classList.remove('open-up');
        }
      }));
      selEl.querySelectorAll('[data-pld-play]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = b.dataset.pldPlay;
        closeAllPlaylistRowMenus();
        if (!sid) return;
        if (typeof closePlaylistModal === 'function') closePlaylistModal();
        if (typeof openSongAsPlayer === 'function') openSongAsPlayer(sid, null, 0);
      }));
      selEl.querySelectorAll('[data-pld-move]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllPlaylistRowMenus();
        const i = parseInt(b.dataset.pldMove, 10);
        const sid = state.plDraftSongIds[i];
        if (sid) {
          openMoveToPlaylistModal(sid, {
            sourcePlaylistId: state.editingPlaylistId || null,
            sourceDraftIndex: i,
            onMoved: () => renderPlaylistModalLists()
          });
        }
      }));
      selEl.querySelectorAll('[data-pld-rem]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllPlaylistRowMenus();
        state.plDraftSongIds.splice(parseInt(b.dataset.pldRem, 10), 1);
        renderPlaylistModalLists();
      }));
      selEl.querySelectorAll('[data-pld-toggle-play]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = b.dataset.pldTogglePlay;
        if (!sid) return;
        const list = Array.isArray(state.plDraftSkippedIds) ? [...state.plDraftSkippedIds] : [];
        const idx = list.indexOf(sid);
        if (idx === -1) list.push(sid);
        else list.splice(idx, 1);
        state.plDraftSkippedIds = list;
        renderPlaylistModalLists();
      }));
      availEl.querySelectorAll('[data-pld-add]').forEach(b => b.addEventListener('click', () => {
        const sid = b.dataset.pldAdd;
        if (!state.plDraftSongIds.includes(sid)) {
          state.plDraftSongIds.push(sid);
          renderPlaylistModalLists();
        } else {
          showToast('Essa música já está no setlist.', 'info');
        }
      }));

      bindPlaylistTrackDrag(selEl);
    }

    // ONLINE SEARCH MODAL (REAL BACKEND API + OFFLINE FALLBACK)
    let onlineResultsCache = [];

    let onlineSelectedPlaylistId = '';

    function syncOnlinePlaylistTriggerUI() {
      const btn = $('btn-online-playlist-picker');
      const lbl = $('online-pl-trigger-label');
      if (!btn || !lbl) return;
      const pl = onlineSelectedPlaylistId
        ? state.playlists.find(p => p.id === onlineSelectedPlaylistId)
        : null;
      if (!pl && onlineSelectedPlaylistId) onlineSelectedPlaylistId = '';
      if (pl) {
        lbl.textContent = pl.name;
        btn.classList.add('has-playlist');
        btn.title = `Salvar no setlist: ${pl.name}`;
      } else {
        lbl.textContent = 'Sem setlist';
        btn.classList.remove('has-playlist');
        btn.title = 'Salvar apenas no repertório (toque para escolher setlist)';
      }
    }

    function renderOnlinePlaylistPopoverList() {
      const listEl = $('online-pl-pop-list');
      if (!listEl) return;
      const checkSvg = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
      const noneSelected = !onlineSelectedPlaylistId;
      let html = `
        <button type="button" class="online-pl-opt ${noneSelected ? 'is-selected' : ''}" data-online-pl-id="">
          <div class="online-pl-opt-info">
            <span class="online-pl-opt-name">Apenas no repertório</span>
            <span class="online-pl-opt-sub">Não adicionar a nenhum setlist</span>
          </div>
          <span class="online-pl-opt-right">
            <span class="online-pl-opt-check" aria-hidden="true">${checkSvg}</span>
          </span>
        </button>
      `;
      for (const pl of state.playlists) {
        const cnt = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
        const isSel = onlineSelectedPlaylistId === pl.id;
        html += `
          <button type="button" class="online-pl-opt ${isSel ? 'is-selected' : ''}" data-online-pl-id="${escapeHtml(pl.id)}">
            <div class="online-pl-opt-info">
              <span class="online-pl-opt-name">${escapeHtml(pl.name)}</span>
            </div>
            <span class="online-pl-opt-right">
              <span class="online-pl-opt-count">${cnt}</span>
              <span class="online-pl-opt-check" aria-hidden="true">${checkSvg}</span>
            </span>
          </button>
        `;
      }
      listEl.innerHTML = html;
      listEl.querySelectorAll('[data-online-pl-id]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const chosen = btn.dataset.onlinePlId || '';
          onlineSelectedPlaylistId = chosen;
          try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, onlineSelectedPlaylistId); } catch (err) {}
          syncOnlinePlaylistTriggerUI();
          closeOnlinePlaylistPopover();
        });
      });
    }

    function openOnlinePlaylistPopover() {
      const pop = $('online-playlist-popover');
      const bd = $('online-pl-backdrop');
      const trig = $('btn-online-playlist-picker');
      if (!pop) return;
      if (typeof cancelHideAnim === 'function') {
        cancelHideAnim(pop);
        cancelHideAnim(bd);
      }
      const wasOpen = !pop.classList.contains('view-hidden');
      renderOnlinePlaylistPopoverList();
      pop.classList.remove('view-hidden');
      if (bd) bd.classList.remove('view-hidden');
      if (trig) trig.setAttribute('aria-expanded', 'true');
      const newInp = $('online-new-playlist-name');
      if (newInp) newInp.value = '';
      if (!wasOpen && typeof pushNav === 'function') pushNav('online-pl-pop');
    }

    function closeOnlinePlaylistPopover(skipHistory, instant) {
      const pop = $('online-playlist-popover');
      const bd = $('online-pl-backdrop');
      const trig = $('btn-online-playlist-picker');
      const wasOpen = !!(pop && !pop.classList.contains('view-hidden'));
      if (trig) trig.setAttribute('aria-expanded', 'false');
      if (!wasOpen) return;
      if (instant || typeof hideWithAnim !== 'function') {
        if (typeof cancelHideAnim === 'function') { cancelHideAnim(pop); cancelHideAnim(bd); }
        if (pop) pop.classList.add('view-hidden');
        if (bd) bd.classList.add('view-hidden');
      } else {
        hideWithAnim(pop, 160);
        hideWithAnim(bd, 160);
      }
      if (skipHistory !== true && typeof popNav === 'function') {
        popNav('online-pl-pop');
      }
    }

    function createAndSelectOnlinePlaylist() {
      const inp = $('online-new-playlist-name');
      const name = inp ? inp.value.trim() : '';
      if (!name) {
        showToast('Digite o nome do novo setlist.');
        if (inp) inp.focus();
        return;
      }
      const existing = state.playlists.find(p => (p.name || '').trim().toLowerCase() === name.toLowerCase());
      if (existing) {
        onlineSelectedPlaylistId = existing.id;
      } else {
        const newPlId = uid('pl');
        state.playlists.push({ id: newPlId, name, songIds: [] });
        onlineSelectedPlaylistId = newPlId;
        saveData();
        renderHome();
      }
      try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, onlineSelectedPlaylistId); } catch (err) {}
      if (inp) inp.value = '';
      syncOnlinePlaylistTriggerUI();
      closeOnlinePlaylistPopover();
      showToast(`Setlist "${name}" selecionado!`, 'success');
    }

    function populateOnlinePlaylistSelect() {
      if (onlineSelectedPlaylistId && state.playlists.some(p => p.id === onlineSelectedPlaylistId)) {
        syncOnlinePlaylistTriggerUI();
        return;
      }
      let savedPl = '';
      try { savedPl = localStorage.getItem(LAST_ONLINE_PLAYLIST_KEY) || ''; } catch (e) {}
      const stillExists = savedPl && state.playlists.some(p => p.id === savedPl);
      onlineSelectedPlaylistId = stillExists ? savedPl : '';
      syncOnlinePlaylistTriggerUI();
    }

    function renderOnlineVersions(versions, meta) {
      const bar = $('online-versions-bar');
      if (!versions || versions.length <= 1) {
        bar.innerHTML = '';
        bar.classList.add('view-hidden');
        return;
      }
      bar.classList.remove('view-hidden');
      bar.innerHTML = `<span style="font-size:0.78rem;color:var(--text-muted);font-weight:600;">Versões:</span>` +
        versions.map((v, i) => `
          <button type="button" class="btn-sm ${v.active ? 'btn-primary' : ''}" data-ver-url="${escapeHtml(v.url)}">${escapeHtml(v.label)}</button>
        `).join('');
      bar.querySelectorAll('[data-ver-url]').forEach(btn => {
        btn.addEventListener('click', () => {
          loadOnlineCifraByUrl(btn.dataset.verUrl, {
            title: meta.title,
            artist: meta.artist,
            style: meta.style || ''
          });
        });
      });
    }

    function resolveSongStyle(rawStyle, artist, title) {
      const clean = (rawStyle || '').trim();
      if (clean && clean.toLowerCase() !== 'online' && clean.toLowerCase() !== 'outros') {
        return clean;
      }
      const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const artNorm = norm(artist);
      const titleNorm = norm(title);

      // 1) Reaproveita estilo de músicas salvas do mesmo artista
      if (artNorm) {
        const sameArtist = state.songs.find(s => norm(s.artist) === artNorm && s.style && norm(s.style) !== 'online' && norm(s.style) !== 'outros');
        if (sameArtist) return sameArtist.style.trim();
      }

      // 2) Inferência por palavras-chave/artistas conhecidos
      const hay = `${artNorm} ${titleNorm}`;
      const rules = [
        { style: 'Gospel', keys: ['worship', 'harpa', 'louvor', 'diante do trono', 'gabriela rocha', 'isaias saad', 'anderson freire', 'aline barros', 'fernandinho', 'morada', 'casa worship', 'preto no branco', 'thalles', 'bruna karla', 'cassiane', 'hillsong', 'elevation', 'jesus', 'deus', 'aleluia', 'santo espirito'] },
        { style: 'Sertanejo', keys: ['chitaozinho', 'xororo', 'bruno & marrone', 'bruno e marrone', 'zeze di camargo', 'jorge & mateus', 'jorge e mateus', 'henrique & juliano', 'henrique e juliano', 'marilia mendonca', 'gusttavo lima', 'luan santana', 'matheus & kauan', 'maiara', 'milionario', 'trio parada dura', 'joao mineiro', 'leandro & leonardo', 'leonardo', 'daniel', 'ana castela', 'ze neto', 'hugo & guilherme', 'modao', 'boate azul', 'evidencias'] },
        { style: 'Rock', keys: ['legiao urbana', 'capital inicial', 'charlie brown', 'los hermanos', 'raimundos', 'titas', 'paralamas', 'barao vermelho', 'engenheiros do hawaii', 'cazuza', 'cassia eller', 'skank', 'jota quest', 'pitty', 'cpm 22', 'detonautas', 'biquini', 'ira!', 'nirvana', 'queen', 'beatles', 'pink floyd', 'metallica', 'guns n roses', 'coldplay', 'oasis', 'red hot', 'linkin park', 'ac/dc'] },
        { style: 'MPB', keys: ['alceu valenca', 'caetano veloso', 'djavan', 'chicobuarque', 'chico buarque', 'marisa monte', 'tribalistas', 'ze ramalho', 'gilberto gil', 'milton nascimento', 'elis regina', 'tim maia', 'seu jorge', 'maria gadu', 'lenine', 'nando reis', 'vanessa da mata', 'fagner', 'belchior', 'raul seixas', 'toquinho', 'adriana calcanhotto'] },
        { style: 'Bossa Nova', keys: ['tom jobim', 'vinicius de moraes', 'joao gilberto', 'garota de ipanema', 'chega de saudade', 'corcovado'] },
        { style: 'Pagode', keys: ['revelacao', 'raca negra', 'sorriso maroto', 'turma do pagode', 'exaltasamba', 'pericles', 'thiaguinho', 'dilsinho', 'ferrugem', 'mumuzinho', 'pixote', 'belo', 'menos e mais', 'jeito moleque', 'fundo de quintal', 'os morenos', 'soweto', 'katinguele'] },
        { style: 'Samba', keys: ['zeca pagodinho', 'cartola', 'beth carvalho', 'alcione', 'jorge aragao', 'martinho da vila', 'bezerra da silva', 'paulinho da viola', 'adoniran'] },
        { style: 'Forró', keys: ['falamansa', 'luiz gonzaga', 'dominguinhos', 'wesley safadao', 'joao gomes', 'calcinha preta', 'limao com mel', 'mastruz', 'xote', 'baiao'] },
        { style: 'Reggae', keys: ['natiruts', 'armandinho', 'cidade negra', 'maneva', 'planta e raiz', 'bob marley', 'o rappa', 'chimarruts'] },
        { style: 'Pop', keys: ['anavitoria', 'melim', 'vitor kley', 'tiago iorc', 'ana vilela', 'kell smith', 'sandy', 'jao', 'luisa sonza', 'anitta', 'lulu santos', 'roberto carlos', 'ed sheeran', 'bruno mars', 'taylor swift', 'adele'] }
      ];
      for (const r of rules) {
        if (r.keys.some(k => hay.includes(k))) return r.style;
      }
      return 'Outros';
    }

    const onlineCifraCache = {};
    let onlineCifraLoadReqId = 0;

    function classifyOnlineVersionType(label, url) {
      const hay = `${String(label || '')} ${String(url || '')}`.toLowerCase();
      if (/simplificad/.test(hay)) return 'simplified';
      return 'main';
    }

    async function prefetchCompanionOnlineVersion(item) {
      if (!item || !Array.isArray(item.versions) || item.versions.length < 2) return null;
      const wantType = item.activeVersionType === 'simplified' ? 'main' : 'simplified';
      const target = item.versions.find(v => {
        if (!v || !v.url || v.active) return false;
        const vt = classifyOnlineVersionType(v.label, v.url);
        return vt === wantType;
      });
      if (!target || !target.url) return null;

      try {
        let data = onlineCifraCache[target.url];
        if (!data) {
          const titleParam = item.title ? `&title=${encodeURIComponent(item.title)}` : '';
          const artistParam = item.artist ? `&artist=${encodeURIComponent(item.artist)}` : '';
          const resp = await fetch(`/api/cifra?url=${encodeURIComponent(target.url)}${titleParam}${artistParam}`);
          if (!resp.ok) return null;
          data = await resp.json();
          if (data && data.content) onlineCifraCache[target.url] = data;
        }
        if (!data || !data.content) return null;
        const compKey = (data.key && ALL_KEYS.includes(data.key)) ? data.key : detectKeyFromContent(data.content);
        const compBpm = (Number.isFinite(Number(data.bpm)) && Number(data.bpm) >= 30 && Number(data.bpm) <= 240)
          ? Math.round(Number(data.bpm))
          : 0;
        const entry = {
          label: target.label || (wantType === 'simplified' ? 'Simplificada' : 'Principal'),
          url: target.url,
          key: compKey,
          bpm: compBpm,
          content: data.content
        };
        if (!item.altVersions) item.altVersions = {};
        item.altVersions[wantType] = entry;
        // Se a versão principal não trouxe BPM mas a companheira trouxe, aproveita
        if (!item.bpm && compBpm) {
          item.bpm = compBpm;
          if (state.selectedOnlineSong === item && $('online-prev-artist')) {
            $('online-prev-artist').textContent = `${item.artist || ''} · ${item.key} · ${item.bpm} BPM`;
          }
        }
        return { type: wantType, entry };
      } catch (e) {
        return null;
      }
    }

    async function loadOnlineCifraByUrl(url, fallbackMeta) {
      const reqId = ++onlineCifraLoadReqId;
      const statusEl = $('online-status-msg');
      const saveBtn = $('btn-save-online-song');
      const previewEl = $('online-prev-content');
      const previewTitle = (fallbackMeta && fallbackMeta.title) || 'Carregando cifra...';
      const previewArtist = (fallbackMeta && fallbackMeta.artist) || '';

      // Open preview modal immediately so the user gets instant feedback
      if ($('online-prev-title')) $('online-prev-title').textContent = previewTitle;
      if ($('online-prev-artist')) $('online-prev-artist').textContent = previewArtist || '';
      populateOnlinePlaylistSelect();

      const cacheKey = String(url || '').trim();
      const applyLoadedData = (data) => {
        const detectedKey = data.key || detectKeyFromContent(data.content);
        const rawFinalTitle = data.title || (fallbackMeta && fallbackMeta.title) || 'Cifra Online';
        const finalTitle = (typeof cleanSongTitleText === 'function' ? cleanSongTitleText(rawFinalTitle) : rawFinalTitle) || rawFinalTitle;
        const finalArtist = data.artist || (fallbackMeta && fallbackMeta.artist) || data.source;
        const resolvedStyle = resolveSongStyle(
          data.style || (fallbackMeta && fallbackMeta.style) || '',
          finalArtist,
          finalTitle
        );
        const rawBpm = Number(data.bpm || 0);
        let resolvedBpm = (Number.isFinite(rawBpm) && rawBpm >= 30 && rawBpm <= 240) ? Math.round(rawBpm) : 0;
        if (!resolvedBpm && typeof extractBpmFromText === 'function') {
          resolvedBpm = extractBpmFromText(data.content);
        }
        if (!resolvedBpm && typeof estimateFallbackBpmByStyle === 'function') {
          resolvedBpm = estimateFallbackBpmByStyle(data.style || '');
        }
        const rawDurSec = Number(data.duration_sec || 0);
        const resolvedDurStr = (Number.isFinite(rawDurSec) && rawDurSec >= 30 && rawDurSec <= 1800)
          ? `${Math.floor(rawDurSec / 60)}:${String(Math.round(rawDurSec) % 60).padStart(2, '0')}`
          : '';
        const versionsList = Array.isArray(data.versions) ? data.versions : [];
        const activeVerObj = versionsList.find(v => v && v.active) || null;
        const activeVersionType = classifyOnlineVersionType(activeVerObj ? activeVerObj.label : '', data.url || url);
        const resolvedKey = ALL_KEYS.includes(detectedKey) ? detectedKey : detectKeyFromContent(data.content);
        const item = {
          title: finalTitle,
          artist: finalArtist,
          style: resolvedStyle,
          key: resolvedKey,
          originalKey: resolvedKey,
          bpm: resolvedBpm || 0,
          duration: resolvedDurStr || '',
          capo: 0,
          originalCapo: 0,
          hideTabs: false,
          hideIntro: false,
          showChordDiagrams: true,
          source: data.source || 'Online',
          url: data.url || url || '',
          versions: versionsList,
          activeVersionType,
          altVersions: {
            [activeVersionType]: {
              label: (activeVerObj && activeVerObj.label) || (activeVersionType === 'simplified' ? 'Simplificada' : 'Principal'),
              url: data.url || url || '',
              key: resolvedKey,
              bpm: resolvedBpm || 0,
              content: data.content
            }
          },
          content: data.content,
          originalContent: data.content
        };
        item._companionPromise = prefetchCompanionOnlineVersion(item);
        state.selectedOnlineSong = item;
        if ($('online-prev-title')) $('online-prev-title').textContent = item.title;
        if ($('online-prev-artist')) $('online-prev-artist').textContent = `${item.artist || ''} · ${item.key}${item.bpm ? ` · ${item.bpm} BPM` : ''}`;
        populateOnlinePlaylistSelect();
        renderOnlineVersions(Array.isArray(data.versions) ? data.versions : [], item);
        renderOnlinePreviewContent();
        if (saveBtn) saveBtn.disabled = false;
        if (statusEl) statusEl.textContent = `Cifra carregada de ${item.source}. Escolha a versão, pasta/setlist e clique em Salvar.`;
      };

      if (cacheKey && onlineCifraCache[cacheKey]) {
        applyLoadedData(onlineCifraCache[cacheKey]);
        openOnlinePreviewModal();
        return;
      }

      if ($('online-prev-diagrams')) {
        $('online-prev-diagrams').innerHTML = '';
        $('online-prev-diagrams').classList.add('view-hidden');
      }
      if (previewEl) {
        previewEl.innerHTML = '<div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:0.86rem;">Baixando cifra completa...</div>';
      }
      if (saveBtn) saveBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Carregando cifra completa...';
      openOnlinePreviewModal();

      try {
        const alt = (fallbackMeta && fallbackMeta.alt_url) ? `&alt_url=${encodeURIComponent(fallbackMeta.alt_url)}` : '';
        const titleParam = (fallbackMeta && fallbackMeta.title) ? `&title=${encodeURIComponent(fallbackMeta.title)}` : '';
        const artistParam = (fallbackMeta && fallbackMeta.artist) ? `&artist=${encodeURIComponent(fallbackMeta.artist)}` : '';
        const resp = await fetch(`/api/cifra?url=${encodeURIComponent(url)}${alt}${titleParam}${artistParam}`);
        const data = await resp.json();
        if (reqId !== onlineCifraLoadReqId) return;
        if (!resp.ok) throw new Error(data.detail || 'Não foi possível carregar a cifra.');
        if (cacheKey) onlineCifraCache[cacheKey] = data;
        applyLoadedData(data);
      } catch (err) {
        if (reqId !== onlineCifraLoadReqId) return;
        if (saveBtn) saveBtn.disabled = false;
        if (previewEl) {
          previewEl.innerHTML = `<div style="padding:28px 16px;text-align:center;color:var(--danger);font-size:0.86rem;">${escapeHtml(err.message || 'Erro ao baixar cifra.')}</div>`;
        }
        if (statusEl) statusEl.textContent = 'Erro: ' + (err.message || 'Não foi possível baixar a cifra.');
        showToast(err.message || 'Erro ao baixar cifra.', 'error');
      }
    }

    function renderOnlineList(items, isRemote) {
      onlineResultsCache = items;
      const el = $('online-results-list');
      if (!items.length) {
        el.innerHTML = `<div class="empty-state" style="padding:20px;">Nenhum resultado encontrado. Tente outro termo ou cole o link direto da cifra.</div>`;
        return;
      }
      el.innerHTML = items.map((item, idx) => `
        <div class="online-item" data-online-idx="${idx}">
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <div style="font-size:0.82rem;color:var(--text-muted);">${escapeHtml(item.artist)}${item.key ? ' • Tom ' + escapeHtml(item.key) : ''}</div>
          </div>
          <span class="source-tag">${escapeHtml(item.source)}</span>
        </div>
      `).join('');

      el.querySelectorAll('[data-online-idx]').forEach(row => {
        row.addEventListener('click', () => {
          const item = onlineResultsCache[parseInt(row.dataset.onlineIdx, 10)];
          if (!item) return;
          if (isRemote && item.url) {
            loadOnlineCifraByUrl(item.url, item);
          } else {
            if (typeof item.showChordDiagrams !== 'boolean') item.showChordDiagrams = true;
            state.selectedOnlineSong = item;
            $('online-prev-title').textContent = item.title;
            $('online-prev-artist').textContent = '— ' + item.artist;
            populateOnlinePlaylistSelect();
            renderOnlineVersions([], item);
            renderOnlinePreviewContent();
            openOnlinePreviewModal();
          }
        });
      });
    }

    let onlineTopCache = null;
    let onlineSuggestItems = [];
    let onlineSuggestActiveIdx = -1;
    let onlineSuggestTimer = null;
    let onlineSuggestAbort = null;

    function hideOnlineSuggestions() {
      const box = $('online-suggest-box');
      if (box) {
        box.classList.add('view-hidden');
        box.innerHTML = '';
      }
      onlineSuggestItems = [];
      onlineSuggestActiveIdx = -1;
    }

    function highlightMatchHtml(text, query) {
      const safe = escapeHtml(text || '');
      const q = (query || '').trim();
      if (!q) return safe;
      const escQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        return safe.replace(new RegExp(`(${escQ})`, 'ig'), '<mark>$1</mark>');
      } catch (e) {
        return safe;
      }
    }

    function renderOnlineSuggestions(items, query) {
      const box = $('online-suggest-box');
      if (!box) return;
      onlineSuggestItems = Array.isArray(items) ? items : [];
      onlineSuggestActiveIdx = -1;
      if (!onlineSuggestItems.length) {
        box.classList.add('view-hidden');
        box.innerHTML = '';
        return;
      }
      box.innerHTML = onlineSuggestItems.map((it, idx) => {
        const isArtist = it.type === 'artist';
        const ico = isArtist
          ? '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>'
          : '<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
        const badge = isArtist ? 'Cantor' : 'Música';
        return `
          <button type="button" class="online-suggest-item" role="option" data-sug-idx="${idx}">
            <div class="online-suggest-left">
              <span class="online-suggest-ico" aria-hidden="true">${ico}</span>
              <div class="online-suggest-text">
                <div class="online-suggest-main">${highlightMatchHtml(it.label, query)}</div>
                ${it.sub && !isArtist ? `<div class="online-suggest-sub">${escapeHtml(it.sub)}</div>` : ''}
              </div>
            </div>
            <span class="online-suggest-badge">${badge}</span>
          </button>
        `;
      }).join('');
      box.classList.remove('view-hidden');

      box.querySelectorAll('[data-sug-idx]').forEach(btn => {
        btn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          const i = parseInt(btn.dataset.sugIdx, 10);
          selectOnlineSuggestion(i);
        });
      });
    }

    function selectOnlineSuggestion(idx) {
      const it = onlineSuggestItems[idx];
      if (!it) return;
      $('online-search-input').value = it.query || it.label || '';
      hideOnlineSuggestions();
      performOnlineSearch();
    }

    function updateActiveSuggestionVisual() {
      const box = $('online-suggest-box');
      if (!box) return;
      box.querySelectorAll('.online-suggest-item').forEach((el, idx) => {
        el.classList.toggle('active', idx === onlineSuggestActiveIdx);
        if (idx === onlineSuggestActiveIdx) el.scrollIntoView({ block: 'nearest' });
      });
    }

    async function fetchOnlineSuggestions(q) {
      const trimmed = (q || '').trim();
      if (trimmed.length < 2 || /^https?:\/\//i.test(trimmed)) {
        hideOnlineSuggestions();
        return;
      }
      if (onlineSuggestAbort) {
        try { onlineSuggestAbort.abort(); } catch (e) {}
      }
      onlineSuggestAbort = new AbortController();
      try {
        const resp = await fetch(`/api/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: onlineSuggestAbort.signal
        });
        if (!resp.ok) {
          hideOnlineSuggestions();
          return;
        }
        const data = await resp.json();
        if (($('online-search-input').value || '').trim() !== trimmed) return;
        renderOnlineSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [], trimmed);
      } catch (err) {
        if (err && err.name !== 'AbortError') hideOnlineSuggestions();
      }
    }

    async function loadOnlineTopSongs() {
      const statusEl = $('online-status-msg');
      const listEl = $('online-results-list');
      if (Array.isArray(onlineTopCache) && onlineTopCache.length > 0) {
        statusEl.textContent = 'Mais tocadas no Cifra Club — clique em uma música para carregar a cifra completa:';
        renderOnlineList(onlineTopCache, true);
        return;
      }
      statusEl.textContent = 'Carregando mais tocadas no Cifra Club...';
      listEl.innerHTML = '';
      try {
        const resp = await fetch('/api/top');
        if (!resp.ok) throw new Error('Falha ao carregar mais tocadas');
        const data = await resp.json();
        const results = Array.isArray(data.results) ? data.results : [];
        if (results.length > 0) {
          onlineTopCache = results;
          statusEl.textContent = 'Mais tocadas no Cifra Club — clique em uma música para carregar a cifra completa:';
          renderOnlineList(results, true);
        } else {
          statusEl.textContent = 'Digite o nome da música ou cantor acima para pesquisar cifras online.';
          listEl.innerHTML = '';
        }
      } catch (err) {
        statusEl.textContent = 'Digite o nome da música ou cantor acima para pesquisar cifras online.';
        listEl.innerHTML = '';
      }
    }

    async function performOnlineSearch() {
      const q = ($('online-search-input').value || '').trim();
      const src = $('online-source-filter').value;
      const statusEl = $('online-status-msg');
      hideOnlineSuggestions();
      $('online-preview-modal').classList.add('view-hidden');

      if (!q) {
        await loadOnlineTopSongs();
        return;
      }

      if (/^https?:\/\//i.test(q)) {
        await loadOnlineCifraByUrl(q, null);
        return;
      }

      const btn = $('btn-run-online-search');
      btn.disabled = true;
      btn.textContent = 'Buscando...';
      statusEl.textContent = `Pesquisando "${q}" online...`;

      try {
        const resp = await fetch(`/api/search?q=${encodeURIComponent(q)}&source=${encodeURIComponent(src)}`);
        if (!resp.ok) throw new Error('Servidor de busca indisponível');
        const data = await resp.json();
        const results = Array.isArray(data.results) ? data.results : [];
        statusEl.textContent = `${results.length} resultado(s) encontrado(s) online. Clique em uma música para carregar a cifra.`;
        renderOnlineList(results, true);
      } catch (err) {
        statusEl.textContent = 'Não foi possível pesquisar online no momento. Verifique sua conexão e tente novamente.';
        $('online-results-list').innerHTML = '';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Buscar';
      }
    }

    function renderOnlineResults() {
      performOnlineSearch();
    }

    // PWA INSTALL & SERVICE WORKER
    function setupPWA() {
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        state.deferredInstallPrompt = e;
      });
    }


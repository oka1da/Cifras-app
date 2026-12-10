    // SONG EDITOR & VISUAL CHORD ADJUSTER
    function openSongModal(songId) {
      state.editingSongId = songId || null;
      state.selectedChordRef = null;
      state.selectedCursor = null;
      const song = songId ? state.songs.find(s => s.id === songId) : null;

      $('song-modal-title').textContent = song ? 'Editar Cifra' : 'Nova Cifra';
      if ($('se-modal-sub')) {
        $('se-modal-sub').textContent = song ? (song.artist || 'Edite dados, tom e acordes') : 'Preencha os dados e a cifra';
      }
      $('ed-title').value = song ? song.title : '';
      $('ed-artist').value = song ? song.artist : '';
      $('ed-style').value = song ? song.style : '';
      const k = song ? (song.key || 'C') : 'C';
      $('ed-key').value = ALL_KEYS.includes(k) ? k : 'C';
      $('ed-trans-select').value = ALL_KEYS.includes(k) ? k : 'C';
      if ($('ed-tuning')) $('ed-tuning').value = (song && song.tuning) ? song.tuning : '';
      if ($('ed-bpm')) $('ed-bpm').value = (song && Number(song.bpm) >= 30) ? String(song.bpm) : '';
      if ($('ed-notes')) $('ed-notes').value = (song && song.notes) ? song.notes : '';
      if ($('ed-duration')) $('ed-duration').value = (song && song.duration) ? song.duration : '';
      if ($('ed-ref-url')) $('ed-ref-url').value = (song && song.refUrl) ? song.refUrl : '';
      $('ed-content').value = song ? song.content : '';

      $('btn-delete-song').classList.toggle('view-hidden', !song);
      switchEditorTab('raw');
      const modal = $('song-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (modal) modal.classList.remove('view-hidden');
      if (!wasOpen) pushNav('song-modal');
    }

    function closeSongModal(skipHistory) {
      const modal = $('song-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) popNav('song-modal');
    }

    function switchEditorTab(mode) {
      const isVis = mode === 'visual';
      $('ed-visual-pane').classList.toggle('view-hidden', !isVis);
      $('ed-raw-pane').classList.toggle('view-hidden', isVis);
      $('tab-ed-visual').classList.toggle('btn-primary', isVis);
      $('tab-ed-raw').classList.toggle('btn-primary', !isVis);
      if (isVis) renderVisualAdjuster();
    }

    function measureAdjCharWidth(canvas) {
      const probe = document.createElement('span');
      probe.textContent = '0000000000';
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:var(--mono);font-size:14px;';
      canvas.appendChild(probe);
      const w = probe.getBoundingClientRect().width / 10;
      probe.remove();
      return w > 0 ? w : 8.4;
    }

    function insertChordAtPosition(targetLine, col, chordText) {
      const chord = (chordText || '').trim();
      if (!chord) return;
      const lines = ($('ed-content').value || '').replace(/\r\n/g, '\n').split('\n');
      let lineIdx = Math.max(0, Math.min(lines.length - 1, targetLine));
      const safeCol = Math.max(0, col || 0);

      // Se clicou em uma linha de letra, coloca o acorde na linha de acordes acima (ou cria uma)
      const curLine = lines[lineIdx] || '';
      if (curLine.trim() !== '' && !isChordLine(curLine)) {
        if (lineIdx > 0 && (lines[lineIdx - 1].trim() === '' || isChordLine(lines[lineIdx - 1]))) {
          lineIdx = lineIdx - 1;
        } else {
          lines.splice(lineIdx, 0, '');
        }
      }

      let line = lines[lineIdx] || '';
      let insertCol = safeCol;

      if (insertCol >= line.length) {
        if (line.length > 0 && insertCol === line.length && !line.endsWith(' ')) {
          line += ' ';
          insertCol = line.length;
        }
        line = line.padEnd(insertCol, ' ') + chord;
      } else {
        // Evita colar no meio de um acorde existente
        if (insertCol > 0 && line[insertCol - 1] !== ' ' && line[insertCol] !== ' ') {
          while (insertCol < line.length && line[insertCol] !== ' ') insertCol++;
        }
        const before = line.slice(0, insertCol);
        const after = line.slice(insertCol);
        const needLeftSpace = before.length > 0 && !before.endsWith(' ');
        const padLeft = needLeftSpace ? ' ' : '';
        insertCol = before.length + padLeft.length;

        // Consome espaços à direita equivalentes ao tamanho do acorde para não deslocar os próximos acordes
        const leadingSpaces = (after.match(/^ +/) || [''])[0].length;
        let consume = 0;
        if (leadingSpaces >= chord.length + 1) {
          consume = chord.length;
        } else if (leadingSpaces > 0) {
          consume = Math.max(0, leadingSpaces - 1);
        }
        const rest = after.slice(consume);
        const needRightSpace = rest.length > 0 && !rest.startsWith(' ');
        line = before + padLeft + chord + (needRightSpace ? ' ' : '') + rest;
      }

      lines[lineIdx] = line;
      $('ed-content').value = lines.join('\n');
      state.selectedCursor = null;
      state.selectedChordRef = { line: lineIdx, start: insertCol, len: chord.length };
      renderVisualAdjuster();
    }

    function renderVisualAdjuster() {
      const rawText = $('ed-content').value || '';
      const normalizedLines = rawText.replace(/\r\n/g, '\n').split('\n').map(l => normalizeLineChars(l));
      const normalizedText = normalizedLines.join('\n');
      if (normalizedText !== rawText) {
        $('ed-content').value = normalizedText;
      }
      const lines = normalizedLines;
      const canvas = $('adj-canvas');
      let html = '';

      function renderChordSpan(lIdx, start, tokText) {
        const isSel = state.selectedChordRef && state.selectedChordRef.line === lIdx && state.selectedChordRef.start === start;
        return `<span class="adj-chord-token ${isSel ? 'selected' : ''}" data-line="${lIdx}" data-start="${start}" data-len="${tokText.length}">${escapeHtml(tokText)}</span>`;
      }

      function renderPlainWithCaret(text, caretCol) {
        if (caretCol === null || caretCol === undefined) {
          return text === '' ? '&nbsp;' : escapeHtml(text);
        }
        const padded = caretCol > text.length ? text.padEnd(caretCol, ' ') : text;
        return escapeHtml(padded.slice(0, caretCol)) + '<span class="adj-cursor-caret"></span>' + escapeHtml(padded.slice(caretCol));
      }

      lines.forEach((line, lIdx) => {
        const isCursorRow = state.selectedCursor && state.selectedCursor.line === lIdx;
        const caretCol = isCursorRow ? state.selectedCursor.col : null;

        if (isChordLine(line)) {
          const regex = /[^\s|]+/g;
          let m, last = 0, rowHtml = '';
          let caretPlaced = false;
          const placeCaretInGap = (segStart, segText) => {
            if (caretCol !== null && !caretPlaced && caretCol >= segStart && caretCol <= segStart + segText.length) {
              const rel = caretCol - segStart;
              caretPlaced = true;
              return escapeHtml(segText.slice(0, rel)) + '<span class="adj-cursor-caret"></span>' + escapeHtml(segText.slice(rel));
            }
            return escapeHtml(segText);
          };

          while ((m = regex.exec(line)) !== null) {
            if (m.index > last) rowHtml += placeCaretInGap(last, line.slice(last, m.index));
            const tok = m[0];
            if (isChordToken(tok)) {
              const { pre, core, post } = stripChordWrap(tok);
              if (pre) rowHtml += escapeHtml(pre);
              rowHtml += renderChordSpan(lIdx, m.index + pre.length, core);
              if (post) rowHtml += escapeHtml(post);
            } else if (tok.includes('-')) {
              const parts = tok.split('-');
              const nonEmpty = parts.filter(Boolean);
              if (nonEmpty.length >= 2 && nonEmpty.every(p => isChordToken(p))) {
                let offset = m.index;
                parts.forEach((part, idx) => {
                  if (idx > 0) { rowHtml += '-'; offset += 1; }
                  if (part) {
                    const { pre, core, post } = stripChordWrap(part);
                    if (pre) rowHtml += escapeHtml(pre);
                    rowHtml += renderChordSpan(lIdx, offset + pre.length, core);
                    if (post) rowHtml += escapeHtml(post);
                    offset += part.length;
                  }
                });
              } else {
                rowHtml += escapeHtml(tok);
              }
            } else {
              rowHtml += escapeHtml(tok);
            }
            last = m.index + tok.length;
          }
          if (last < line.length) rowHtml += placeCaretInGap(last, line.slice(last));
          if (caretCol !== null && !caretPlaced) {
            const extra = Math.max(0, caretCol - line.length);
            rowHtml += ' '.repeat(extra) + '<span class="adj-cursor-caret"></span>';
          }
          html += `<div class="adj-line-row ${isCursorRow ? 'cursor-line' : ''}" data-line="${lIdx}">${rowHtml || '&nbsp;'}</div>`;
        } else {
          html += `<div class="adj-line-row ${isCursorRow ? 'cursor-line' : ''}" data-line="${lIdx}">${renderPlainWithCaret(line, caretCol)}</div>`;
        }
      });

      canvas.innerHTML = html;
      canvas.querySelectorAll('.adj-chord-token').forEach(el => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          state.selectedCursor = null;
          state.selectedChordRef = {
            line: parseInt(el.dataset.line, 10),
            start: parseInt(el.dataset.start, 10),
            len: parseInt(el.dataset.len, 10)
          };
          updateAdjusterButtons();
          renderVisualAdjuster();
        });
      });

      canvas.querySelectorAll('.adj-line-row').forEach(rowEl => {
        rowEl.addEventListener('click', (e) => {
          if (e.target.closest('.adj-chord-token')) return;
          const lIdx = parseInt(rowEl.dataset.line, 10);
          const rect = rowEl.getBoundingClientRect();
          const charW = measureAdjCharWidth(canvas);
          const relX = Math.max(0, e.clientX - rect.left);
          const col = Math.max(0, Math.round(relX / charW));
          state.selectedChordRef = null;
          state.selectedCursor = { line: lIdx, col };
          updateAdjusterButtons();
          renderVisualAdjuster();
        });
        rowEl.addEventListener('dblclick', async (e) => {
          if (e.target.closest('.adj-chord-token')) return;
          const lIdx = parseInt(rowEl.dataset.line, 10);
          const rect = rowEl.getBoundingClientRect();
          const charW = measureAdjCharWidth(canvas);
          const relX = Math.max(0, e.clientX - rect.left);
          const col = Math.max(0, Math.round(relX / charW));
          const chord = await cmPrompt(`Linha ${lIdx + 1}, Coluna ${col + 1}`, 'G', { title: 'Adicionar acorde', placeholder: 'Ex: G, Am7, D/F#', confirmLabel: 'Adicionar' });
          if (chord && chord.trim()) insertChordAtPosition(lIdx, col, chord.trim());
        });
      });
      updateAdjusterButtons();
    }

    function updateAdjusterButtons() {
      const ref = state.selectedChordRef;
      const cur = state.selectedCursor;
      const has = !!ref;
      $('adj-left').disabled = !has;
      $('adj-right').disabled = !has;
      $('adj-rename').disabled = !has;
      $('adj-remove').disabled = !has;
      if (has) {
        const lines = $('ed-content').value.split('\n');
        const tok = (lines[ref.line] || '').slice(ref.start, ref.start + ref.len);
        $('adj-selected-label').textContent = `Selecionado: ${tok} (Linha ${ref.line + 1}, Col ${ref.start + 1})`;
      } else if (cur) {
        $('adj-selected-label').textContent = `Posição: Linha ${cur.line + 1}, Col ${cur.col + 1} — clique em ＋ Add Acorde`;
      } else {
        $('adj-selected-label').textContent = 'Clique em um acorde para mover ou em qualquer lugar para adicionar';
      }
    }

    function shiftSelectedChord(delta) {
      const ref = state.selectedChordRef;
      if (!ref) return;
      const lines = $('ed-content').value.split('\n');
      let line = lines[ref.line] || '';
      const tok = line.slice(ref.start, ref.start + ref.len);
      if (delta < 0) {
        if (ref.start <= 0) return;
        if (line[ref.start - 1] !== ' ') return;
        line = line.slice(0, ref.start - 1) + tok + ' ' + line.slice(ref.start + ref.len);
        ref.start -= 1;
      } else {
        const after = line.slice(ref.start + ref.len);
        if (after.startsWith(' ')) {
          line = line.slice(0, ref.start) + ' ' + tok + after.slice(1);
        } else {
          line = line.slice(0, ref.start) + ' ' + tok + after;
        }
        ref.start += 1;
      }
      lines[ref.line] = line;
      $('ed-content').value = lines.join('\n');
      renderVisualAdjuster();
    }

    function editorTransposeTo(newKey) {
      const oldKey = $('ed-key').value || 'C';
      const semitones = ((parseKeyRoot(newKey).idx - parseKeyRoot(oldKey).idx) % 12 + 12) % 12;
      if (semitones === 0) {
        $('ed-key').value = newKey;
        $('ed-trans-select').value = newKey;
        return;
      }
      $('ed-content').value = transposeContent($('ed-content').value, semitones, newKey);
      $('ed-key').value = newKey;
      $('ed-trans-select').value = newKey;
      state.selectedChordRef = null;
      if (!$('ed-visual-pane').classList.contains('view-hidden')) renderVisualAdjuster();
      showToast(`Cifra transposta para ${newKey}`);
    }

    // PDF / TXT LOSSLESS IMPORT
    let pdfJsLoaded = false;
    function loadPdfJs() {
      return new Promise((resolve, reject) => {
        if (pdfJsLoaded && window.pdfjsLib) return resolve(window.pdfjsLib);
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        s.onload = () => {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          pdfJsLoaded = true;
          resolve(window.pdfjsLib);
        };
        s.onerror = () => reject(new Error('Falha ao carregar leitor de PDF.'));
        document.head.appendChild(s);
      });
    }

    async function extractPdfTextExact(arrayBuffer) {
      const pdfjsLib = await loadPdfJs();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pagesOut = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const tc = await page.getTextContent();
        const rows = [];
        for (const item of tc.items) {
          if (!item.str) continue;
          const x = item.transform[4];
          const y = item.transform[5];
          const charW = item.width && item.str.length ? item.width / item.str.length : 6;
          let row = rows.find(r => Math.abs(r.y - y) < 4);
          if (!row) { row = { y, items: [] }; rows.push(row); }
          row.items.push({ x, str: item.str, charW });
        }
        rows.sort((a, b) => b.y - a.y);
        const lines = rows.map(r => {
          r.items.sort((a, b) => a.x - b.x);
          let line = '';
          const minX = r.items.length ? r.items[0].x : 0;
          const avgW = 6.2;
          for (const it of r.items) {
            const col = Math.max(0, Math.round((it.x - minX) / avgW));
            if (col > line.length) line += ' '.repeat(col - line.length);
            line += it.str;
          }
          return line;
        });
        pagesOut.push(lines.join('\n'));
      }
      return pagesOut.join('\n\n');
    }

    async function handleFileImport(file, intoOpenEditor) {
      if (!file) return;
      const baseName = file.name.replace(/\.(txt|pdf)$/i, '');
      try {
        let text = '';
        if (/\.pdf$/i.test(file.name)) {
          showToast('Lendo PDF preservando posições...');
          const buf = await file.arrayBuffer();
          text = await extractPdfTextExact(buf);
        } else {
          text = await file.text();
        }
        const detectedKey = detectKeyFromContent(text);
        if (!intoOpenEditor) openSongModal(null);
        if (!$('ed-title').value) $('ed-title').value = baseName;
        if (!$('ed-artist').value) $('ed-artist').value = 'Importado';
        if (!$('ed-style').value) $('ed-style').value = 'Importadas';
        $('ed-key').value = ALL_KEYS.includes(detectedKey) ? detectedKey : 'C';
        $('ed-trans-select').value = $('ed-key').value;
        $('ed-content').value = text;
        switchEditorTab('raw');
        showToast('Arquivo importado sem alterar a formatação!');
      } catch (err) {
        showToast('Erro ao importar arquivo: ' + err.message);
      }
    }

    // PLAYLIST MODAL
    let viewingPlaylistId = null;
    let viewingPlaylistIsQueue = false;
    let viewingQueueRef = null;
    let viewingPlaylistFromRecent = false;
    let viewingPlaylistResumeSnap = null;
    let viewingPlaylistRecentMode = '';
    let viewingPlaylistEditMode = false;
    let viewingPlaylistAddQuery = '';

    function _normPvStr(s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    function _findSongCoverInPlaylist(song, pl) {
      if (!song) return '';
      const cleanT = (typeof _cleanSongTitleForArt === 'function') ? _cleanSongTitleForArt(song.title) : String(song.title || '');
      const tNorm = _normPvStr(cleanT);
      const aNorm = _normPvStr(song.artist || '');
      const pools = [];
      if (pl && Array.isArray(pl.coverArts) && pl.coverArts.length) pools.push(pl.coverArts);
      else if (Array.isArray(state.playlists)) {
        for (const p of state.playlists) {
          if (p && Array.isArray(p.coverArts) && p.coverArts.length) pools.push(p.coverArts);
        }
      }
      for (const arts of pools) {
        for (const art of arts) {
          if (!art || !art.url) continue;
          const an = _normPvStr(art.name || '');
          if (tNorm && an && (an === tNorm || an.includes(tNorm) || tNorm.includes(an))) {
            return art.url;
          }
        }
      }
      if (aNorm) {
        for (const arts of pools) {
          for (const art of arts) {
            if (!art || !art.url) continue;
            const aa = _normPvStr(art.artist || art.name || '');
            if (aa && (aa === aNorm || aa.includes(aNorm) || aNorm.includes(aa))) {
              return art.url;
            }
          }
        }
      }
      return '';
    }

    function _persistViewingQueueChanges(qObj) {
      if (!qObj) return;
      const validIds = (qObj.songIds || []).filter(id => state.songs.some(s => s.id === id));
      qObj.songIds = validIds;
      const normPayload = {
        queueId: qObj.id || qObj.queueId,
        name: qObj.name || 'Fila de reprodução',
        nameEdited: !!qObj.nameEdited,
        sourcePlaylistId: qObj.sourcePlaylistId || null,
        sourcePlaylistName: qObj.sourcePlaylistName || '',
        songIds: [...validIds],
        createdAt: Number(qObj.createdAt) || Date.now()
      };
      if (typeof saveActiveQueue === 'function') {
        if (validIds.length) saveActiveQueue(normPayload);
        else {
          if (normPayload.queueId && typeof removeRecentEntryByKey === 'function') {
            removeRecentEntryByKey(`queue:${normPayload.queueId}`, false);
          }
          if (typeof clearActiveQueue === 'function') clearActiveQueue();
        }
      }
      if (typeof updateRecentQueueEntry === 'function') updateRecentQueueEntry(normPayload);
      if (typeof updateFavoriteQueueEntry === 'function') updateFavoriteQueueEntry(normPayload);
    }

    function closeAllPlViewRowMenus(exceptIdx) {
      const listBox = $('pl-view-tracks-list');
      if (!listBox) return;
      listBox.querySelectorAll('.pl-view-song-row').forEach(row => {
        const idxStr = row.dataset.popPlIdx;
        if (exceptIdx !== undefined && exceptIdx !== null && String(exceptIdx) === idxStr) return;
        row.classList.remove('has-menu-open');
        const btn = row.querySelector('[data-pv-song-menu]');
        const menu = row.querySelector('[data-pv-song-dropdown]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (menu) {
          menu.classList.add('view-hidden');
          menu.classList.remove('open-up');
        }
      });
    }

    function bindPlViewTrackDrag(listBox, targetObj, isQueueView) {
      if (!listBox || !targetObj) return;
      const scrollBody = $('pl-view-modal-scroll');
      const HOLD_MS = 260;
      const MOVE_CANCEL_PX = 8;

      const startDrag = (row, startClientY) => {
        if (!row) return;
        closeAllPlViewRowMenus();
        let active = true;
        let lastClientY = startClientY;
        let scrollRafId = null;

        const rect = row.getBoundingClientRect();
        const placeholder = document.createElement('div');
        placeholder.className = 'pl-view-row-placeholder';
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

        const updatePlaceholderPosition = (clientY) => {
          const rows = Array.from(listBox.querySelectorAll('.pl-view-song-row')).filter(r => r !== row);
          for (const other of rows) {
            const r = other.getBoundingClientRect();
            const mid = r.top + r.height / 2;
            const otherIsBefore = !!(other.compareDocumentPosition(placeholder) & Node.DOCUMENT_POSITION_FOLLOWING);
            if (otherIsBefore && clientY < mid) {
              listBox.insertBefore(placeholder, other);
              if (typeof cmHaptic === 'function') cmHaptic(6);
              break;
            } else if (!otherIsBefore && clientY > mid) {
              listBox.insertBefore(placeholder, other.nextSibling);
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
          row.style.transform = `translate3d(0, ${clientY - startClientY}px, 0)`;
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

          const newOrder = Array.from(listBox.querySelectorAll('.pl-view-song-row'))
            .map(r => r.dataset.pvSongId)
            .filter(Boolean);
          const validCount = (targetObj.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
          if (newOrder.length === validCount) {
            targetObj.songIds = newOrder;
            if (isQueueView) {
              _persistViewingQueueChanges(targetObj);
              if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
              openPlaylistViewModal(QUEUE_PLAYLIST_ID, {
                queueItem: targetObj,
                editMode: viewingPlaylistEditMode,
                fromRecent: viewingPlaylistFromRecent,
                resumeState: viewingPlaylistResumeSnap,
                recentMode: viewingPlaylistRecentMode,
                preserveScroll: true
              });
            } else {
              if (typeof touchPlaylist === 'function') touchPlaylist(targetObj);
              saveData();
              if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
              openPlaylistViewModal(targetObj.id, {
                editMode: viewingPlaylistEditMode,
                fromRecent: viewingPlaylistFromRecent,
                resumeState: viewingPlaylistResumeSnap,
                recentMode: viewingPlaylistRecentMode,
                preserveScroll: true
              });
            }
          }
        };

        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', finish);
        window.addEventListener('pointercancel', finish);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', finish);
        window.addEventListener('touchcancel', finish);
        scrollRafId = requestAnimationFrame(autoScrollStep);
      };

      listBox.querySelectorAll('.pl-view-song-row').forEach(row => {
        let holdTimer = null;
        let startX = 0, startY = 0;

        const clearHold = () => {
          if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
          row.classList.remove('is-holding');
          window.removeEventListener('pointermove', checkCancel);
          window.removeEventListener('pointerup', clearHold);
          window.removeEventListener('pointercancel', clearHold);
          window.removeEventListener('scroll', clearHold, true);
        };

        const checkCancel = (ev) => {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > MOVE_CANCEL_PX) {
            clearHold();
          }
        };

        row.addEventListener('contextmenu', (e) => {
          if (holdTimer || row.classList.contains('is-dragging')) e.preventDefault();
        });

        row.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          if (e.target.closest('button, .pl-view-row-menu')) return;
          const filterInp = $('pl-view-filter-input');
          if (filterInp && (filterInp.value || '').trim()) return;
          clearHold();
          startX = e.clientX;
          startY = e.clientY;
          row.classList.add('is-holding');

          window.addEventListener('pointermove', checkCancel, { passive: true });
          window.addEventListener('pointerup', clearHold);
          window.addEventListener('pointercancel', clearHold);
          window.addEventListener('scroll', clearHold, true);

          holdTimer = setTimeout(() => {
            row.dataset.pvJustDragged = String(Date.now());
            clearHold();
            startDrag(row, startY);
          }, HOLD_MS);
        });
      });
    }

    function syncPlViewHeaderFavBtn() {
      const btn = $('btn-pl-view-fav');
      if (!btn) return;
      const isFav = viewingPlaylistIsQueue
        ? (viewingQueueRef && typeof isFavoriteQueue === 'function' ? isFavoriteQueue(viewingQueueRef.id) : false)
        : (viewingPlaylistId && typeof isFavoritePlaylist === 'function' ? isFavoritePlaylist(viewingPlaylistId) : false);
      btn.classList.toggle('is-fav', !!isFav);
      btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      btn.title = isFav ? 'Remover das favoritas' : 'Adicionar às favoritas';
      btn.setAttribute('aria-label', isFav ? 'Remover das favoritas' : 'Adicionar às favoritas');
    }

    function toggleCurrentPlaylistViewFavorite() {
      if (viewingPlaylistIsQueue) {
        if (!viewingQueueRef || typeof toggleFavoriteQueue !== 'function') return;
        const added = toggleFavoriteQueue(viewingQueueRef);
        syncPlViewHeaderFavBtn();
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        showToast(added ? 'Fila adicionada às favoritas!' : 'Fila removida das favoritas.', 'success');
      } else if (viewingPlaylistId && typeof toggleFavoritePlaylist === 'function') {
        const added = toggleFavoritePlaylist(viewingPlaylistId);
        syncPlViewHeaderFavBtn();
        if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
        showToast(added ? 'Setlist adicionado às favoritas!' : 'Setlist removido das favoritas.', 'success');
      }
    }

    function togglePlaylistViewEditMode() {
      if (!viewingPlaylistId && !viewingQueueRef) return;
      viewingPlaylistEditMode = !viewingPlaylistEditMode;
      if (viewingPlaylistIsQueue && viewingQueueRef) {
        openPlaylistViewModal(QUEUE_PLAYLIST_ID, {
          queueItem: viewingQueueRef,
          editMode: viewingPlaylistEditMode,
          fromRecent: viewingPlaylistFromRecent,
          resumeState: viewingPlaylistResumeSnap,
          recentMode: viewingPlaylistRecentMode,
          preserveScroll: true
        });
      } else if (viewingPlaylistId) {
        openPlaylistViewModal(viewingPlaylistId, {
          editMode: viewingPlaylistEditMode,
          fromRecent: viewingPlaylistFromRecent,
          resumeState: viewingPlaylistResumeSnap,
          recentMode: viewingPlaylistRecentMode,
          preserveScroll: true
        });
      }
    }

    function syncPlViewHeaderEditBtn() {
      const btn = $('btn-pl-view-edit');
      const kicker = $('pl-view-top-kicker');
      if (kicker) kicker.textContent = viewingPlaylistIsQueue ? 'Fila' : 'Setlist';
      if (!btn) return;
      btn.classList.toggle('is-editing', !!viewingPlaylistEditMode);
      if (viewingPlaylistEditMode) {
        btn.innerHTML = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>Concluir</span>`;
        btn.title = 'Concluir edição';
      } else {
        btn.innerHTML = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M18.5 11.5a2.12 2.12 0 1 1 3 3L16 20l-4 1 1-4 5.5-5.5Z"/></svg><span>Editar</span>`;
        btn.title = viewingPlaylistIsQueue ? 'Editar fila' : 'Editar setlist';
      }
    }

    function openPlaylistViewModal(plId, opts) {
      const isQueueView = !!(
        (opts && opts.queueItem) ||
        (typeof QUEUE_PLAYLIST_ID !== 'undefined' && plId === QUEUE_PLAYLIST_ID)
      );

      let targetObj = null;
      if (isQueueView) {
        if (opts && opts.queueItem) {
          targetObj = { ...opts.queueItem, songIds: [...(opts.queueItem.songIds || [])] };
        } else {
          const curQ = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
          if (!curQ) return;
          targetObj = {
            id: curQ.queueId || ('q-' + (Number(curQ.createdAt) || Date.now()).toString(36)),
            name: curQ.name || 'Fila de reprodução',
            nameEdited: !!curQ.nameEdited,
            sourcePlaylistId: curQ.sourcePlaylistId || null,
            sourcePlaylistName: curQ.sourcePlaylistName || '',
            songIds: [...(curQ.songIds || [])],
            createdAt: Number(curQ.createdAt) || Date.now()
          };
        }
      } else {
        targetObj = state.playlists.find(p => p.id === plId);
      }
      if (!targetObj) return;

      const prevKey = viewingPlaylistIsQueue ? ('q:' + (viewingQueueRef && viewingQueueRef.id)) : ('p:' + viewingPlaylistId);
      const nextKey = isQueueView ? ('q:' + targetObj.id) : ('p:' + targetObj.id);

      viewingPlaylistIsQueue = isQueueView;
      viewingQueueRef = isQueueView ? targetObj : null;
      viewingPlaylistId = isQueueView ? QUEUE_PLAYLIST_ID : targetObj.id;

      if (opts && typeof opts.fromRecent === 'boolean') {
        viewingPlaylistFromRecent = opts.fromRecent;
      } else if (prevKey !== nextKey) {
        viewingPlaylistFromRecent = false;
      }
      if (opts && opts.resumeState !== undefined) {
        viewingPlaylistResumeSnap = opts.resumeState || null;
      } else if (prevKey !== nextKey) {
        viewingPlaylistResumeSnap = null;
      }
      if (opts && typeof opts.recentMode === 'string') {
        viewingPlaylistRecentMode = opts.recentMode;
      } else if (prevKey !== nextKey) {
        viewingPlaylistRecentMode = '';
      }

      if (opts && typeof opts.editMode === 'boolean') {
        viewingPlaylistEditMode = opts.editMode;
      } else if (prevKey !== nextKey) {
        viewingPlaylistEditMode = false;
        viewingPlaylistAddQuery = '';
      }

      syncPlViewHeaderEditBtn();
      syncPlViewHeaderFavBtn();
      if (!isQueueView) recordRecentPlaylist(targetObj.id);

      const scroller = $('pl-view-modal-scroll');
      const savedScrollTop = (opts && opts.preserveScroll && scroller) ? scroller.scrollTop : 0;

      const validSongs = (targetObj.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const cnt = validSongs.length;
      const songsWord = cnt === 1 ? 'música' : 'músicas';
      const pvDur = (cnt > 0 && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(validSongs) : '';
      const durClean = pvDur ? pvDur.replace(/^~\s*/, '') : '';
      const srcLabel = isQueueView && targetObj.sourcePlaylistName && targetObj.sourcePlaylistName.toLowerCase() !== (targetObj.name || '').toLowerCase() && targetObj.sourcePlaylistName.toLowerCase() !== 'setlist'
        ? `de ${targetObj.sourcePlaylistName}`
        : '';
      const metaSummary = cnt > 0
        ? [`${cnt} ${songsWord}`, durClean, srcLabel].filter(Boolean).join(' • ')
        : 'Nenhuma música ainda';

      const activeSes = (typeof getActivePlaylistSession === 'function') ? getActivePlaylistSession() : null;
      const isLiveActiveSes = isQueueView
        ? !!(activeSes && activeSes.playlistId === QUEUE_PLAYLIST_ID && state.activeQueue && state.activeQueue.queueId === targetObj.id)
        : !!(activeSes && activeSes.playlistId === targetObj.id);

      const effectiveResumeSnap = isLiveActiveSes ? activeSes : viewingPlaylistResumeSnap;
      const showContinueBtn = !!(cnt > 0 && (isLiveActiveSes || viewingPlaylistFromRecent || effectiveResumeSnap));

      const noteFallbackSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`;
      const moreDotsSvg = `<svg class="ico-svg song-menu-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="2.1" fill="currentColor" stroke="none"/></svg>`;
      const starSvg = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      const renameSongSvg = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1"/><path d="M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5"/><path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1"/><path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7"/><path d="M9 7v10"/></svg>`;
      const editCifraSvg = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/><path d="m15 5 3 3"/></svg>`;
      const movePlSvg = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h12"/><path d="M3 12h8"/><path d="M3 18h8"/><path d="M14 15h7"/><path d="m18 12 3 3-3 3"/></svg>`;
      const trashSvg = `<svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`;

      const renderTrackRows = (songsList) => {
        if (!songsList.length) {
          return `<div class="pl-view-empty-filter">Nenhuma música encontrada com esse filtro.</div>`;
        }
        return songsList.map(({ song: s, origIdx }) => {
          const songCover = _findSongCoverInPlaylist(s, isQueueView ? null : targetObj);
          const bpm = (typeof getSongBpm === 'function') ? getSongBpm(s) : (Number(s.bpm) >= 30 && Number(s.bpm) <= 240 ? Math.round(Number(s.bpm)) : 0);
          const tunMeta = (s.tuning && typeof getSongTuningMeta === 'function') ? getSongTuningMeta(s.tuning) : null;
          const extras = [];
          if (s.capo) extras.push(`Capo ${s.capo}ª`);
          if (bpm) extras.push(`${bpm} BPM`);
          if (tunMeta && s.tuning) extras.push(tunMeta.shortLabel);
          const extrasHtml = extras.length ? `<span class="pl-view-song-extras">• ${escapeHtml(extras.join(' • '))}</span>` : '';
          const isSongFav = typeof isFavoriteSong === 'function' ? isFavoriteSong(s.id) : false;
          return `
            <article class="pl-view-song-row" data-pop-pl-idx="${origIdx}" data-pv-song-id="${escapeHtml(s.id)}" role="button" tabindex="0">
              <div class="pl-view-song-cover" aria-hidden="true">
                ${songCover
                  ? `<img src="${escapeHtml(songCover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()" />`
                  : noteFallbackSvg
                }
              </div>
              <div class="pl-view-song-info">
                <div class="pl-view-song-title" data-pl-name-marquee="${escapeHtml(s.title)}">${escapeHtml(s.title)}</div>
                <div class="pl-view-song-sub">
                  <span class="pl-view-song-artist">${escapeHtml(s.artist || 'Artista')}</span>
                  <span class="pl-view-song-key-inline">${escapeHtml(s.key || 'C')}</span>
                  ${extrasHtml}
                </div>
              </div>
              <button type="button" class="pl-view-row-more-btn" data-pv-song-menu="${origIdx}" title="Opções da música" aria-label="Opções de ${escapeHtml(s.title)}" aria-haspopup="menu" aria-expanded="false">
                ${moreDotsSvg}
              </button>
              <div class="song-card-menu pl-view-row-menu view-hidden" data-pv-song-dropdown="${origIdx}" role="menu">
                <button type="button" class="song-card-menu-item ${isSongFav ? 'is-fav-active' : ''}" data-pv-song-fav="${origIdx}" role="menuitem">
                  ${starSvg}
                  <span>${isSongFav ? 'Remover das favoritas' : 'Adicionar às favoritas'}</span>
                </button>
                <button type="button" class="song-card-menu-item" data-pv-song-rename="${origIdx}" role="menuitem">
                  ${renameSongSvg}
                  <span>Renomear</span>
                </button>
                <button type="button" class="song-card-menu-item" data-pv-song-edit="${origIdx}" role="menuitem">
                  ${editCifraSvg}
                  <span>Editar cifra</span>
                </button>
                <button type="button" class="song-card-menu-item" data-pv-song-move="${origIdx}" role="menuitem">
                  ${movePlSvg}
                  <span>Mover</span>
                </button>
                <button type="button" class="song-card-menu-item danger" data-pv-song-rem="${origIdx}" role="menuitem">
                  ${trashSvg}
                  <span>${isQueueView ? 'Remover da fila' : 'Deletar do setlist'}</span>
                </button>
              </div>
            </article>
          `;
        }).join('');
      };

      const renderEditAddList = () => {
        const inSet = new Set(targetObj.songIds || []);
        const q = (viewingPlaylistAddQuery || '').toLowerCase().trim();
        const avail = state.songs.filter(s =>
          !inSet.has(s.id) &&
          (!q || (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q))
        );
        if (!avail.length) {
          const msg = (!q && state.songs.length > 0)
            ? `Todas as cifras do repertório já estão ${isQueueView ? 'nesta fila' : 'neste setlist'}.`
            : 'Nenhuma cifra encontrada.';
          return `<div class="pl-view-empty-filter">${msg}</div>`;
        }
        return avail.map(s => `
          <div class="pl-avail-row">
            <div class="pl-edit-text">
              <div class="pl-edit-title">${escapeHtml(s.title)}</div>
              <div class="pl-edit-sub">${escapeHtml(s.artist || 'Artista')}${s.key ? ` · ${escapeHtml(s.key)}` : ''}</div>
            </div>
            <button type="button" class="btn-sm pl-avail-add-btn pl-view-add-song-btn" data-pv-add-song="${escapeHtml(s.id)}" title="Adicionar" aria-label="Adicionar ${escapeHtml(s.title)}">
              <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            </button>
          </div>
        `).join('');
      };

      const bodyEl = $('pl-view-modal-body');
      bodyEl.innerHTML = `
        <section class="pl-view-hero pl-view-hero-clean ${viewingPlaylistEditMode ? 'is-editing' : ''}">
          <div class="pl-view-hero-info">
            ${viewingPlaylistEditMode ? `
              <input type="text" id="pl-view-name-input" class="pl-view-name-input" value="${escapeHtml(targetObj.name)}" placeholder="${isQueueView ? 'Nome da fila...' : 'Nome do setlist...'}" maxlength="80" autocomplete="off" aria-label="${isQueueView ? 'Nome da fila' : 'Nome do setlist'}" />
            ` : `
              <h2 class="pl-view-title" id="pl-view-modal-title">${escapeHtml(targetObj.name)}</h2>
            `}
            <div class="pl-view-meta" id="pl-view-modal-sub">${escapeHtml(metaSummary)}</div>
            ${!viewingPlaylistEditMode && isLiveActiveSes ? `<span class="pl-view-live-badge">Em andamento</span>` : ''}
          </div>
        </section>

        ${!viewingPlaylistEditMode ? `
          <div class="pl-view-actions" role="group" aria-label="Ações">
            <button type="button" class="pl-view-act-btn is-primary" id="pl-pop-play-seq" ${cnt === 0 ? 'disabled' : ''}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>
              <span>${showContinueBtn ? 'Continuar' : 'Tocar'}</span>
            </button>
            <button type="button" class="pl-view-act-btn" id="pl-pop-play-shuf" ${cnt === 0 ? 'disabled' : ''}>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>
              <span>Aleatório</span>
            </button>
            ${isQueueView ? `
              <button type="button" class="pl-view-act-btn" id="pl-pop-save-as-setlist" ${cnt === 0 ? 'disabled' : ''}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                <span>Setlist</span>
              </button>
            ` : `
              <button type="button" class="pl-view-act-btn" id="pl-pop-open-queue" ${cnt === 0 ? 'disabled' : ''}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M16 15v6"/><path d="M13 18h6"/></svg>
                <span>Fila</span>
              </button>
            `}
          </div>
        ` : `
          <div class="pl-view-edit-tools">
            ${isQueueView ? `
              <button type="button" class="pl-view-act-btn" id="pl-pop-save-as-setlist" ${cnt === 0 ? 'disabled' : ''}>
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                <span>Salvar setlist</span>
              </button>
              <button type="button" class="pl-view-act-btn is-danger" id="btn-pv-delete-pl">
                ${trashSvg}
                <span>Excluir fila</span>
              </button>
            ` : `
              <button type="button" class="pl-view-act-btn" id="btn-pv-export-json">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                <span>Exportar</span>
              </button>
              <button type="button" class="pl-view-act-btn is-danger" id="btn-pv-delete-pl">
                ${trashSvg}
                <span>Excluir setlist</span>
              </button>
            `}
          </div>
        `}

        ${!viewingPlaylistEditMode && cnt >= 6 ? `
          <div class="pl-view-search-wrap">
            <svg class="pl-view-search-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>
            <input type="search" id="pl-view-filter-input" class="pl-view-search-input" placeholder="Filtrar músicas..." autocomplete="off" />
          </div>
        ` : ''}

        ${cnt === 0 ? `
          <div class="pl-view-empty-card">
            <div class="pl-view-empty-title">${isQueueView ? 'Fila vazia' : 'Setlist vazio'}</div>
            <p class="pl-view-empty-desc">Adicione cifras do seu repertório para montar ${isQueueView ? 'esta fila' : 'este setlist'}.</p>
            ${!viewingPlaylistEditMode ? `
              <button type="button" class="btn-primary pl-view-empty-btn" id="btn-pl-view-empty-edit">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                <span>Adicionar músicas</span>
              </button>
            ` : ''}
          </div>
        ` : `
          <div class="pl-view-list-head">
            <span>Músicas</span>
            <span class="pl-view-drag-tip">Segure para reordenar</span>
          </div>
          <div class="pl-view-list-card" id="pl-view-tracks-list">
            ${renderTrackRows(validSongs.map((song, origIdx) => ({ song, origIdx })))}
          </div>
        `}

        ${viewingPlaylistEditMode ? `
          <section class="pl-editor-section pl-view-edit-add-section">
            <div class="pl-section-head">
              <span class="pl-section-label">Adicionar do repertório</span>
            </div>
            <input type="search" id="pl-view-add-filter" class="pl-filter-field" value="${escapeHtml(viewingPlaylistAddQuery)}" placeholder="Filtrar músicas por nome ou artista..." autocomplete="off" />
            <div id="pl-view-avail-list" class="pl-available-list">
              ${renderEditAddList()}
            </div>
          </section>
        ` : ''}
      `;

      const reopenSelf = (extraOpts) => {
        if (isQueueView) {
          openPlaylistViewModal(QUEUE_PLAYLIST_ID, Object.assign({
            queueItem: targetObj,
            editMode: viewingPlaylistEditMode,
            fromRecent: viewingPlaylistFromRecent,
            resumeState: viewingPlaylistResumeSnap,
            recentMode: viewingPlaylistRecentMode,
            preserveScroll: true
          }, extraOpts || {}));
        } else {
          openPlaylistViewModal(targetObj.id, Object.assign({
            editMode: viewingPlaylistEditMode,
            fromRecent: viewingPlaylistFromRecent,
            resumeState: viewingPlaylistResumeSnap,
            recentMode: viewingPlaylistRecentMode,
            preserveScroll: true
          }, extraOpts || {}));
        }
      };

      const activateQueueBeforePlay = () => {
        if (!isQueueView) return targetObj.id;
        _persistViewingQueueChanges(targetObj);
        return QUEUE_PLAYLIST_ID;
      };

      if (!window._cmPlViewMenuBound) {
        window._cmPlViewMenuBound = true;
        document.addEventListener('click', (ev) => {
          if (!ev.target.closest('.pl-view-row-menu') && !ev.target.closest('[data-pv-song-menu]')) {
            closeAllPlViewRowMenus();
          }
        });
      }

      const bindSongRowEvents = () => {
        const listBox = $('pl-view-tracks-list');
        if (!listBox) return;
        listBox.querySelectorAll('[data-pop-pl-idx]').forEach(el => {
          const openRow = (e) => {
            if (e && e.target && e.target.closest('button, .pl-view-row-menu')) return;
            const justDragged = Number(el.dataset.pvJustDragged || 0);
            if (justDragged && (Date.now() - justDragged) < 420) return;
            const idx = parseInt(el.dataset.popPlIdx, 10) || 0;
            if (validSongs[idx]) {
              closeAllPlViewRowMenus();
              const playPlId = activateQueueBeforePlay();
              closePlaylistViewModal(true);
              state.sequenceEnabled = false;
              state.shuffleEnabled = false;
              openSongAsPlayer(validSongs[idx].id, playPlId, idx);
            }
          };
          el.addEventListener('click', openRow);
          el.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              openRow(ev);
            }
          });
        });

        listBox.querySelectorAll('[data-pv-song-menu]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = btn.dataset.pvSongMenu;
            const row = btn.closest('.pl-view-song-row');
            const menu = row ? row.querySelector(`[data-pv-song-dropdown="${idx}"]`) : null;
            if (!row || !menu) return;
            const willOpen = menu.classList.contains('view-hidden');
            closeAllPlViewRowMenus(willOpen ? idx : null);
            menu.classList.toggle('view-hidden', !willOpen);
            row.classList.toggle('has-menu-open', willOpen);
            btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            if (willOpen) {
              const bodyRect = scroller ? scroller.getBoundingClientRect() : null;
              const rowRect = row.getBoundingClientRect();
              const maxBottom = bodyRect ? bodyRect.bottom : window.innerHeight;
              menu.classList.toggle('open-up', (maxBottom - rowRect.bottom) < 235);
            } else {
              menu.classList.remove('open-up');
            }
          });
        });

        listBox.querySelectorAll('[data-pv-song-fav]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllPlViewRowMenus();
            const idx = parseInt(btn.dataset.pvSongFav, 10);
            const song = validSongs[idx];
            if (!song || typeof toggleFavoriteSong !== 'function') return;
            const added = toggleFavoriteSong(song.id);
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
            reopenSelf();
            showToast(added ? `"${song.title}" adicionada às favoritas!` : `"${song.title}" removida das favoritas.`, 'success');
          });
        });

        listBox.querySelectorAll('[data-pv-song-rename]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllPlViewRowMenus();
            const idx = parseInt(btn.dataset.pvSongRename, 10);
            const song = validSongs[idx];
            if (!song) return;
            if (typeof openPlaylistRenamePopup === 'function') {
              openPlaylistRenamePopup(song.title, 'Nome da música...', (clean) => {
                song.title = clean;
                if (typeof touchSong === 'function') touchSong(song);
                if (!isQueueView) delete targetObj.coverArtsSig;
                saveData();
                if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
                reopenSelf();
                showToast(`Música renomeada para "${clean}"!`, 'success');
              });
            }
          });
        });

        listBox.querySelectorAll('[data-pv-song-edit]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllPlViewRowMenus();
            const idx = parseInt(btn.dataset.pvSongEdit, 10);
            const song = validSongs[idx];
            if (!song) return;
            if (typeof openSongModal === 'function') {
              openSongModal(song.id);
            }
          });
        });

        listBox.querySelectorAll('[data-pv-song-move]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllPlViewRowMenus();
            const idx = parseInt(btn.dataset.pvSongMove, 10);
            const song = validSongs[idx];
            if (!song) return;
            openMoveToPlaylistModal(song.id, {
              sourcePlaylistId: isQueueView ? null : targetObj.id,
              onMoved: () => reopenSelf()
            });
          });
        });

        listBox.querySelectorAll('[data-pv-song-rem]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllPlViewRowMenus();
            const idx = parseInt(btn.dataset.pvSongRem, 10);
            const song = validSongs[idx];
            if (!song) return;
            targetObj.songIds = (targetObj.songIds || []).filter(id => id !== song.id);
            if (isQueueView) {
              _persistViewingQueueChanges(targetObj);
              if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
              reopenSelf();
              showToast(`"${song.title}" removida da fila.`);
            } else {
              delete targetObj.coverArtsSig;
              if (typeof touchPlaylist === 'function') touchPlaylist(targetObj);
              saveData();
              if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
              reopenSelf();
              showToast(`"${song.title}" removida do setlist.`);
            }
          });
        });

        bindPlViewTrackDrag(listBox, targetObj, isQueueView);
      };
      bindSongRowEvents();

      const filterInp = $('pl-view-filter-input');
      if (filterInp) {
        filterInp.addEventListener('input', () => {
          const q = (filterInp.value || '').trim().toLowerCase();
          const filtered = validSongs
            .map((song, origIdx) => ({ song, origIdx }))
            .filter(({ song }) => !q || (song.title || '').toLowerCase().includes(q) || (song.artist || '').toLowerCase().includes(q));
          const listBox = $('pl-view-tracks-list');
          if (listBox) {
            listBox.innerHTML = renderTrackRows(filtered);
            bindSongRowEvents();
            if (typeof syncPlaylistNameMarquees === 'function') {
              requestAnimationFrame(() => syncPlaylistNameMarquees(listBox));
            }
          }
        });
      }

      const nameInp = $('pl-view-name-input');
      if (nameInp) {
        const commitName = () => {
          const clean = String(nameInp.value || '').trim();
          if (!clean || clean === targetObj.name) return;
          targetObj.name = clean;
          if (isQueueView) {
            targetObj.nameEdited = true;
            _persistViewingQueueChanges(targetObj);
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          } else {
            delete targetObj.coverArtsSig;
            if (typeof touchPlaylist === 'function') touchPlaylist(targetObj);
            saveData();
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
            if (typeof fetchSetlistCoverArt === 'function') fetchSetlistCoverArt(targetObj, true);
          }
        };
        nameInp.addEventListener('blur', commitName);
        nameInp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            nameInp.blur();
          }
        });
      }

      const bindAvailAddButtons = () => {
        const availBox = $('pl-view-avail-list');
        if (!availBox) return;
        availBox.querySelectorAll('[data-pv-add-song]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const sid = btn.dataset.pvAddSong;
            if (!sid) return;
            if (!Array.isArray(targetObj.songIds)) targetObj.songIds = [];
            if (!targetObj.songIds.includes(sid)) {
              targetObj.songIds.push(sid);
              if (isQueueView) {
                _persistViewingQueueChanges(targetObj);
                if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
                reopenSelf({ editMode: true });
              } else {
                delete targetObj.coverArtsSig;
                if (typeof touchPlaylist === 'function') touchPlaylist(targetObj);
                saveData();
                if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
                if (typeof fetchSetlistCoverArt === 'function') fetchSetlistCoverArt(targetObj, true);
                reopenSelf({ editMode: true });
              }
            }
          });
        });
      };
      bindAvailAddButtons();

      const addFilterInp = $('pl-view-add-filter');
      if (addFilterInp) {
        addFilterInp.addEventListener('input', () => {
          viewingPlaylistAddQuery = addFilterInp.value || '';
          const availBox = $('pl-view-avail-list');
          if (availBox) {
            availBox.innerHTML = renderEditAddList();
            bindAvailAddButtons();
          }
        });
      }

      if ($('btn-pv-export-json') && !isQueueView) {
        $('btn-pv-export-json').addEventListener('click', () => {
          state.editingPlaylistId = targetObj.id;
          state.plDraftSongIds = [...(targetObj.songIds || [])];
          if ($('pl-name-input')) $('pl-name-input').value = targetObj.name || 'setlist';
          if (typeof exportCurrentPlaylist === 'function') exportCurrentPlaylist('json');
        });
      }

      if ($('pl-pop-save-as-setlist') && isQueueView) {
        $('pl-pop-save-as-setlist').addEventListener('click', async () => {
          if (!validSongs.length) return;
          const nextName = await cmPrompt('Nome do novo setlist:', targetObj.name || 'Nova Fila', {
            title: 'Salvar fila como setlist',
            confirmLabel: 'Salvar'
          });
          if (!nextName) return;
          const clean = String(nextName).trim();
          if (!clean) return;
          const newPl = { id: uid('pl'), name: clean, songIds: validSongs.map(s => s.id), updatedAt: Date.now() };
          state.playlists.push(newPl);
          saveData();
          if (typeof fetchSetlistCoverArt === 'function') fetchSetlistCoverArt(newPl, true);
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          showToast(`Setlist "${clean}" criado!`, 'success');
        });
      }

      if ($('btn-pv-delete-pl')) {
        $('btn-pv-delete-pl').addEventListener('click', async () => {
          if (isQueueView) {
            const ok = await cmConfirm(`Deseja excluir a fila "${targetObj.name}"?`, { title: 'Excluir fila', confirmLabel: 'Excluir', danger: true });
            if (!ok) return;
            if (typeof removeRecentEntryByKey === 'function') removeRecentEntryByKey(`queue:${targetObj.id}`, false);
            if (typeof isFavoriteQueue === 'function' && isFavoriteQueue(targetObj.id) && typeof toggleFavoriteQueue === 'function') {
              toggleFavoriteQueue(targetObj);
            }
            if (state.activeQueue && state.activeQueue.queueId === targetObj.id && typeof clearActiveQueue === 'function') {
              clearActiveQueue();
            }
            closePlaylistViewModal();
            if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
            showToast('Fila excluída.', 'success');
            return;
          }
          const ok = await cmConfirm(`Deseja excluir o setlist "${targetObj.name}"?`, { title: 'Excluir setlist', confirmLabel: 'Excluir', danger: true });
          if (!ok) return;
          if (typeof markPlaylistDeleted === 'function') markPlaylistDeleted(targetObj.id);
          if (typeof pruneDeletedFromRecent === 'function') pruneDeletedFromRecent({ playlistId: targetObj.id });
          state.playlists = state.playlists.filter(p => p.id !== targetObj.id);
          state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== targetObj.id);
          state.pinnedPlaylistIds = (state.pinnedPlaylistIds || []).filter(pid => pid !== targetObj.id);
          try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
          if (typeof savePinnedPlaylistIds === 'function') savePinnedPlaylistIds();
          saveData();
          closePlaylistViewModal();
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          showToast(`Setlist "${targetObj.name}" excluído.`, 'success');
        });
      }

      const seqBtn = $('pl-pop-play-seq');
      if (seqBtn) {
        seqBtn.addEventListener('click', () => {
          if (!validSongs.length) return;
          const playPlId = activateQueueBeforePlay();
          const snapToResume = effectiveResumeSnap;
          const useRecentShuf = viewingPlaylistRecentMode === 'shuf';
          closePlaylistViewModal(true);
          if (snapToResume && typeof resumePlaylistFromSnapshot === 'function') {
            if (resumePlaylistFromSnapshot(playPlId, snapToResume)) return;
          }
          const startIdx = useRecentShuf ? Math.floor(Math.random() * validSongs.length) : 0;
          state.sequenceEnabled = !useRecentShuf;
          state.shuffleEnabled = useRecentShuf;
          openPlaylistAsPlayer(validSongs[startIdx].id, playPlId, startIdx);
        });
      }
      const shufBtn = $('pl-pop-play-shuf');
      if (shufBtn) {
        shufBtn.addEventListener('click', () => {
          if (!validSongs.length) return;
          const playPlId = activateQueueBeforePlay();
          closePlaylistViewModal(true);
          state.sequenceEnabled = false;
          state.shuffleEnabled = true;
          const startIdx = Math.floor(Math.random() * validSongs.length);
          openPlaylistAsPlayer(validSongs[startIdx].id, playPlId, startIdx);
        });
      }
      const queueBtn = $('pl-pop-open-queue');
      if (queueBtn && !isQueueView) {
        queueBtn.addEventListener('click', () => {
          if (typeof markNavReplace === 'function') markNavReplace('playlist-view-modal');
          closePlaylistViewModal(true);
          if (typeof openQueueBuilderModal === 'function') openQueueBuilderModal(targetObj.id, false);
        });
      }
      const emptyEditBtn = $('btn-pl-view-empty-edit');
      if (emptyEditBtn) {
        emptyEditBtn.addEventListener('click', () => {
          viewingPlaylistEditMode = true;
          reopenSelf({ editMode: true });
        });
      }

      if (scroller) scroller.scrollTop = savedScrollTop;

      const pvModal = $('playlist-view-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(pvModal);
      const pvWasOpen = !!(pvModal && !pvModal.classList.contains('view-hidden'));
      if (pvModal) pvModal.classList.remove('view-hidden');
      if (typeof syncPlaylistNameMarquees === 'function') {
        requestAnimationFrame(() => syncPlaylistNameMarquees($('pl-view-tracks-list')));
      }
      if (!pvWasOpen) pushNav('playlist-view-modal');
    }

    function closePlaylistViewModal(skipHistory) {
      closeAllPlViewRowMenus();
      const modal = $('playlist-view-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      viewingPlaylistId = null;
      viewingPlaylistIsQueue = false;
      viewingQueueRef = null;
      viewingPlaylistFromRecent = false;
      viewingPlaylistResumeSnap = null;
      viewingPlaylistRecentMode = '';
      viewingPlaylistEditMode = false;
      viewingPlaylistAddQuery = '';
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) popNav('playlist-view-modal');
    }

    function syncPlaylistNameMarquees(rootEl) {
      const scope = rootEl && rootEl.querySelectorAll ? rootEl : document;
      scope.querySelectorAll('[data-pl-name-marquee]').forEach(el => {
        if (el.offsetParent === null) return;
        const raw = el.dataset.plNameMarquee || '';
        el.classList.remove('is-overflowing');
        el.style.removeProperty('--pl-marquee-dist');
        el.style.removeProperty('--pl-marquee-dur');
        el.innerHTML = `<span class="hub-pl-mini-name-track"><span>${escapeHtml(raw)}</span></span>`;

        requestAnimationFrame(() => {
          const track = el.querySelector('.hub-pl-mini-name-track');
          const firstCopy = track && track.firstElementChild;
          if (!track || !firstCopy) return;
          const singleW = Math.ceil(firstCopy.getBoundingClientRect().width);
          const availW = el.clientWidth;
          if (availW > 20 && singleW > availW + 2) {
            const gap = 32;
            const dist = singleW + gap;
            const dur = Math.max(8, Math.min(28, dist / 22)).toFixed(1) + 's';
            track.innerHTML = `<span>${escapeHtml(raw)}</span><span>${escapeHtml(raw)}</span>`;
            el.style.setProperty('--pl-marquee-dist', dist + 'px');
            el.style.setProperty('--pl-marquee-dur', dur);
            el.classList.add('is-overflowing');
          }
        });
      });
    }

    function syncRecentCardTitleMarquees() {
      document.querySelectorAll('[data-recent-marquee]').forEach(el => {
        const raw = el.dataset.recentMarquee || '';
        const wrap = el.parentElement;
        if (!wrap) return;
        el.classList.remove('is-scrolling');
        el.style.removeProperty('--recent-dist');
        el.style.removeProperty('--recent-dur');
        el.innerHTML = escapeHtml(raw);

        requestAnimationFrame(() => {
          const fullW = el.scrollWidth;
          const availW = wrap.clientWidth - 10;
          if (fullW > availW + 2 && availW > 20) {
            const gap = 20;
            const dist = fullW + gap;
            const dur = Math.max(3.6, Math.min(9, dist / 24)).toFixed(1) + 's';
            el.innerHTML = `<span>${escapeHtml(raw)}</span><span>${escapeHtml(raw)}</span>`;
            el.style.setProperty('--recent-dist', dist + 'px');
            el.style.setProperty('--recent-dur', dur);
            el.classList.add('is-scrolling');
          }
        });
      });
    }

    function closePlaylistExportPopover() {
      const pop = $('pl-export-popover');
      const btn = $('btn-pl-export-toggle');
      if (pop) pop.classList.add('view-hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }

    function openPlaylistModal(plId, opts) {
      state.editingPlaylistId = plId || null;
      const pl = plId ? state.playlists.find(p => p.id === plId) : null;
      if (pl) recordRecentPlaylist(pl.id);
      const allowedIds = (!pl && opts && Array.isArray(opts.allowedSongIds))
        ? Array.from(new Set(opts.allowedSongIds.filter(id => state.songs.some(s => s.id === id))))
        : null;
      const prefillIds = (!pl && opts && Array.isArray(opts.prefillSongIds))
        ? Array.from(new Set(opts.prefillSongIds.filter(id => state.songs.some(s => s.id === id))))
        : null;
      state.plDraftAllowedSongIds = (allowedIds && allowedIds.length > 0) ? allowedIds : null;
      state.plDraftSourceLabel = (!pl && opts && opts.sourceLabel) ? String(opts.sourceLabel).trim() : '';
      $('playlist-modal-title').textContent = pl ? 'Editar Setlist' : 'Novo Setlist';
      $('pl-name-input').value = pl ? pl.name : ((opts && opts.suggestedName) ? String(opts.suggestedName).trim() : '');
      state.plDraftSongIds = pl
        ? pl.songIds.filter(id => state.songs.some(s => s.id === id))
        : (prefillIds ? [...prefillIds] : []);
      state.plDraftSkippedIds = (pl && Array.isArray(pl.skippedSongIds))
        ? pl.skippedSongIds.filter(id => state.plDraftSongIds.includes(id))
        : [];
      $('pl-filter-songs').value = '';
      const delBtn = $('btn-delete-pl');
      if (delBtn) delBtn.classList.toggle('view-hidden', !pl);
      closePlaylistExportPopover();
      renderPlaylistModalLists();
      const bodyEl = $('pl-editor-body');
      if (bodyEl) bodyEl.scrollTop = 0;
      const modal = $('playlist-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (modal) modal.classList.remove('view-hidden');
      if (!wasOpen) pushNav('playlist-modal');
    }

    function closePlaylistModal(skipHistory) {
      closePlaylistExportPopover();
      if (typeof closeAllPlaylistRowMenus === 'function') closeAllPlaylistRowMenus();
      state.plDraftAllowedSongIds = null;
      state.plDraftSourceLabel = '';
      const modal = $('playlist-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) popNav('playlist-modal');
    }

    async function deleteEditingPlaylist() {
      if (!state.editingPlaylistId) return;
      const pl = state.playlists.find(p => p.id === state.editingPlaylistId);
      if (!pl) return;
      const ok = await cmConfirm(`Deseja excluir o setlist "${pl.name}"?`, { title: 'Excluir setlist', confirmLabel: 'Excluir', danger: true });
      if (!ok) return;
      if (typeof markPlaylistDeleted === 'function') markPlaylistDeleted(pl.id);
      state.playlists = state.playlists.filter(p => p.id !== pl.id);
      state.recentPlaylistIds = state.recentPlaylistIds.filter(pid => pid !== pl.id);
      try { localStorage.setItem(RECENT_PLAYLISTS_KEY, JSON.stringify(state.recentPlaylistIds)); } catch (err) {}
      state.editingPlaylistId = null;
      saveData();
      closePlaylistModal();
      renderHome();
      showToast(`Setlist "${pl.name}" excluído.`, 'success');
    }

    function exportCurrentPlaylist(format) {
      closePlaylistExportPopover();
      const name = ($('pl-name-input') && $('pl-name-input').value.trim()) || 'setlist';
      const validIds = (state.plDraftSongIds || []).filter(id => state.songs.some(s => s.id === id));
      const songs = validIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      if (!songs.length) {
        showToast('Adicione pelo menos uma música antes de exportar.', 'error');
        return;
      }
      const slug = name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'setlist';

      if (format === 'pdf') {
        if (typeof printCifraSheet === 'function') {
          const entries = songs.map(s => {
            const tunMeta = s.tuning && typeof getSongTuningMeta === 'function' ? getSongTuningMeta(s.tuning) : null;
            return {
              title: s.title,
              artist: s.artist,
              key: s.key || 'C',
              capo: Number(s.capo || 0),
              bpm: s.bpm,
              tuningLabel: (tunMeta && s.tuning) ? tunMeta.shortLabel : '',
              notes: s.notes || '',
              content: s.content || ''
            };
          });
          printCifraSheet(entries, { twoColumns: false, docTitle: `Setlist - ${name}` });
        }
        return;
      }

      if (format === 'txt') {
        const blocks = [
          `SETLIST: ${name}`,
          `TOTAL: ${songs.length} ${songs.length === 1 ? 'música' : 'músicas'}`,
          '='.repeat(48),
          ''
        ];
        songs.forEach((s, i) => {
          const capoTxt = Number(s.capo || 0) > 0 ? ` | Capo ${s.capo}ª` : '';
          blocks.push(`${i + 1}. ${s.title} — ${s.artist} (Tom: ${s.key || 'C'}${capoTxt})`);
          blocks.push('-'.repeat(48));
          blocks.push(String(s.content || '').trim());
          blocks.push('');
          blocks.push('');
        });
        const blob = new Blob([blocks.join('\n')], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Setlist "${name}" exportado em TXT!`, 'success');
      } else {
        const uniqueSongs = [];
        const seen = new Set();
        songs.forEach(s => {
          if (!seen.has(s.id)) { seen.add(s.id); uniqueSongs.push(s); }
        });
        const exportObj = {
          songs: uniqueSongs,
          playlists: [{
            id: state.editingPlaylistId || uid('pl'),
            name,
            songIds: validIds
          }]
        };
        const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Setlist "${name}" exportado em JSON!`, 'success');
      }
    }

    let movingSongId = null;
    let movingSongIds = null;
    let movingSongCtx = null;

    function applyMoveSongToPlaylist(targetPl) {
      if (!targetPl) return;
      if (Array.isArray(movingSongIds) && movingSongIds.length > 0) {
        let added = 0;
        for (const sid of movingSongIds) {
          if (!targetPl.songIds.includes(sid)) {
            targetPl.songIds.push(sid);
            added++;
          }
        }
        if (typeof touchPlaylist === 'function') touchPlaylist(targetPl);
        const onMovedCb = movingSongCtx && typeof movingSongCtx.onMoved === 'function' ? movingSongCtx.onMoved : null;
        saveData();
        closeMoveToPlaylistModal();
        if (onMovedCb) onMovedCb();
        renderHome();
        if (added > 0) {
          showToast(`${added} ${added === 1 ? 'cifra adicionada' : 'cifras adicionadas'} em "${targetPl.name}"!`, 'success');
        } else {
          showToast(`Todas essas cifras já estão em "${targetPl.name}".`, 'info');
        }
        return;
      }
      if (!movingSongId) return;
      if (!targetPl.songIds.includes(movingSongId)) {
        targetPl.songIds.push(movingSongId);
      }
      if (typeof touchPlaylist === 'function') touchPlaylist(targetPl);
      const ctx = movingSongCtx;
      if (ctx) {
        if (typeof ctx.sourceDraftIndex === 'number' && ctx.sourceDraftIndex >= 0 && ctx.sourceDraftIndex < state.plDraftSongIds.length) {
          if (state.plDraftSongIds[ctx.sourceDraftIndex] === movingSongId) {
            state.plDraftSongIds.splice(ctx.sourceDraftIndex, 1);
          } else {
            const altIdx = state.plDraftSongIds.indexOf(movingSongId);
            if (altIdx !== -1) state.plDraftSongIds.splice(altIdx, 1);
          }
        }
        if (ctx.sourcePlaylistId && ctx.sourcePlaylistId !== targetPl.id) {
          const srcPl = state.playlists.find(p => p.id === ctx.sourcePlaylistId);
          if (srcPl) {
            srcPl.songIds = (srcPl.songIds || []).filter(id => id !== movingSongId);
            if (typeof touchPlaylist === 'function') touchPlaylist(srcPl);
          }
        }
      }
      const onMovedCb = ctx && typeof ctx.onMoved === 'function' ? ctx.onMoved : null;
      saveData();
      closeMoveToPlaylistModal();
      if (onMovedCb) onMovedCb();
      renderHome();
      showToast(`Movida para "${targetPl.name}"!`, 'success');
    }

    function completeMoveToNewPlaylist(name) {
      const clean = (name || '').trim();
      if (!clean) {
        showToast('Digite o nome do novo setlist.');
        if ($('move-pl-new-name')) $('move-pl-new-name').focus();
        return;
      }
      if (!movingSongId && (!Array.isArray(movingSongIds) || !movingSongIds.length)) return;
      const newPl = { id: uid('pl'), name: clean, songIds: [], updatedAt: Date.now() };
      state.playlists.push(newPl);
      applyMoveSongToPlaylist(newPl);
    }

    function openMoveToPlaylistModal(songId, opts) {
      const song = state.songs.find(s => s.id === songId);
      if (!song) return;
      movingSongId = songId;
      movingSongIds = null;
      movingSongCtx = opts ? { ...opts } : null;
      const excludePlId = opts && opts.sourcePlaylistId ? opts.sourcePlaylistId : null;
      $('move-pl-modal-title').textContent = excludePlId ? 'Mover para outro Setlist' : 'Mover para Setlist';
      $('move-pl-song-label').textContent = `Cifra: ${song.title} — ${song.artist}`;
      $('move-pl-new-name').value = '';
      $('move-pl-new-name').placeholder = 'Ou criar novo setlist...';
      const listEl = $('move-pl-list');
      const targetPls = state.playlists.filter(pl => !excludePlId || pl.id !== excludePlId);
      if (targetPls.length === 0) {
        listEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;padding:8px 0;">${excludePlId ? 'Nenhum outro setlist disponível. Crie um novo abaixo.' : 'Nenhum setlist criado ainda. Crie um abaixo.'}</div>`;
      } else {
        listEl.innerHTML = targetPls.map(pl => `
          <button type="button" class="playlist-track-row move-pl-pick-row" data-pick-move-pl="${escapeHtml(pl.id)}">
            <span class="track-title move-pl-pick-title" data-pl-name-marquee="${escapeHtml(pl.name)}">${escapeHtml(pl.name)}</span>
            <span class="move-pl-plus-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg></span>
          </button>
        `).join('');
        listEl.querySelectorAll('[data-pick-move-pl]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pl = state.playlists.find(p => p.id === btn.dataset.pickMovePl);
            if (pl) applyMoveSongToPlaylist(pl);
          });
        });
      }
      const mvModal = $('move-pl-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(mvModal);
      const mvWasOpen = !!(mvModal && !mvModal.classList.contains('view-hidden'));
      if (mvModal) mvModal.classList.remove('view-hidden');
      if (typeof syncPlaylistNameMarquees === 'function') requestAnimationFrame(() => syncPlaylistNameMarquees($('move-pl-list')));
      if (!mvWasOpen) pushNav('move-pl-modal');
    }

    function openBulkAddToPlaylistModal(songIds, groupLabel, suggestedName) {
      const validIds = (Array.isArray(songIds) ? songIds : []).filter(id => state.songs.some(s => s.id === id));
      if (!validIds.length) {
        showToast('Nenhuma cifra disponível neste grupo.', 'info');
        return;
      }
      movingSongId = null;
      movingSongIds = validIds;
      movingSongCtx = null;
      const cleanLabel = String(groupLabel || 'Grupo').trim();
      const defaultPlName = String(suggestedName || cleanLabel).trim();
      $('move-pl-modal-title').textContent = 'Adicionar ao Setlist';
      $('move-pl-song-label').textContent = `${cleanLabel} · ${validIds.length} ${validIds.length === 1 ? 'cifra' : 'cifras'}`;
      $('move-pl-new-name').value = defaultPlName;
      $('move-pl-new-name').placeholder = 'Nome do novo setlist...';
      const listEl = $('move-pl-list');
      if (state.playlists.length === 0) {
        listEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;padding:8px 0;">Nenhum setlist criado ainda. Toque em "Criar" abaixo para criar com estas cifras.</div>`;
      } else {
        listEl.innerHTML = state.playlists.map(pl => {
          const cnt = (pl.songIds || []).filter(id => state.songs.some(s => s.id === id)).length;
          return `
            <button type="button" class="playlist-track-row move-pl-pick-row" data-pick-move-pl="${escapeHtml(pl.id)}">
              <span class="track-title move-pl-pick-title" data-pl-name-marquee="${escapeHtml(pl.name)} (${cnt})">${escapeHtml(pl.name)} <span style="font-size:0.75rem;color:var(--text-muted);font-weight:600;">(${cnt})</span></span>
              <span class="move-pl-plus-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg></span>
            </button>
          `;
        }).join('');
        listEl.querySelectorAll('[data-pick-move-pl]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pl = state.playlists.find(p => p.id === btn.dataset.pickMovePl);
            if (pl) applyMoveSongToPlaylist(pl);
          });
        });
      }
      const mvModal = $('move-pl-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(mvModal);
      const mvWasOpen = !!(mvModal && !mvModal.classList.contains('view-hidden'));
      if (mvModal) mvModal.classList.remove('view-hidden');
      if (typeof syncPlaylistNameMarquees === 'function') requestAnimationFrame(() => syncPlaylistNameMarquees($('move-pl-list')));
      if (!mvWasOpen) pushNav('move-pl-modal');
    }

    function closeMoveToPlaylistModal(skipHistory) {
      const modal = $('move-pl-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      movingSongId = null;
      movingSongIds = null;
      movingSongCtx = null;
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true) popNav('move-pl-modal');
    }

    let queueDraftState = null;

    function formatSongMinutesCompact(song) {
      const sec = (typeof estimateSongDurationSec === 'function') ? estimateSongDurationSec(song) : 210;
      return Math.max(1, Math.round(sec / 60)) + 'm';
    }

    function computeAutoQueueName(songIds) {
      const songs = (Array.isArray(songIds) ? songIds : [])
        .map(id => state.songs.find(s => s.id === id))
        .filter(Boolean);
      if (!songs.length) return '';
      const styles = [];
      const seen = new Set();
      for (const s of songs) {
        const st = String(s.style || 'Outros').trim() || 'Outros';
        const key = st.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          styles.push(st);
        }
      }
      return styles.length === 1 ? styles[0] : 'Variadas';
    }

    function getResolvedDraftQueueName() {
      if (!queueDraftState) return 'Fila de reprodução';
      const custom = String(queueDraftState.customName || '').trim();
      if (queueDraftState.nameEdited && custom) return custom;
      return computeAutoQueueName(queueDraftState.songIds) || 'Fila de reprodução';
    }

    function syncQueueNameInputUI() {
      const inp = $('queue-name-input');
      const badge = $('queue-name-auto-badge');
      if (!queueDraftState) return;
      const autoName = computeAutoQueueName(queueDraftState.songIds);
      const isCustom = !!(queueDraftState.nameEdited && String(queueDraftState.customName || '').trim());
      if (inp && document.activeElement !== inp) {
        inp.value = isCustom ? String(queueDraftState.customName).trim() : autoName;
      }
      if (badge) {
        badge.textContent = isCustom ? 'Personalizado' : 'Automático';
      }
    }

    function openQueueBuilderModal(sourcePlId, useExistingQueue, opts) {
      const existingQ = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
      const allowedIds = (opts && Array.isArray(opts.allowedSongIds))
        ? Array.from(new Set(opts.allowedSongIds.filter(id => state.songs.some(s => s.id === id))))
        : null;
      const hasScopedPool = !!(allowedIds && allowedIds.length > 0);
      const prefillIds = (opts && Array.isArray(opts.prefillSongIds))
        ? Array.from(new Set(opts.prefillSongIds.filter(id => state.songs.some(s => s.id === id))))
        : null;
      const hasPrefill = !!(prefillIds && prefillIds.length > 0);
      const targetPlId = (hasPrefill || hasScopedPool) ? null : (sourcePlId || (existingQ && existingQ.sourcePlaylistId) || null);
      const srcPl = targetPlId ? state.playlists.find(p => p.id === targetPlId) : null;
      const srcName = (opts && opts.sourceLabel)
        ? String(opts.sourceLabel).trim()
        : ((srcPl && srcPl.name) || (existingQ && existingQ.sourcePlaylistName) || 'Setlist');
      const isEditingExisting = !hasPrefill && !hasScopedPool && !!(useExistingQueue && existingQ);
      const initialSongs = hasPrefill
        ? prefillIds
        : (isEditingExisting && Array.isArray(existingQ.songIds)
            ? existingQ.songIds.filter(id => state.songs.some(s => s.id === id))
            : []);
      const prefillName = (opts && opts.suggestedName) ? String(opts.suggestedName).trim() : '';
      const hasCustomExisting = hasPrefill
        ? !!prefillName
        : (isEditingExisting && !!existingQ.nameEdited && !!String(existingQ.name || '').trim());
      queueDraftState = {
        queueId: (isEditingExisting && existingQ && existingQ.queueId) ? existingQ.queueId : uid('q'),
        sourcePlaylistId: srcPl ? srcPl.id : targetPlId,
        sourcePlaylistName: srcName,
        allowedSongIds: hasScopedPool ? allowedIds : null,
        songIds: initialSongs,
        expanded: false,
        editingActiveQueue: isEditingExisting,
        nameEdited: hasCustomExisting,
        customName: hasPrefill ? prefillName : (hasCustomExisting ? String(existingQ.name).trim() : ''),
        sourceMode: hasScopedPool ? 'scoped' : (srcPl ? 'current' : 'all'),
        otherPlaylistId: '',
        searchQuery: '',
        linkedPlaylistId: null,
        linkedPlaylistName: ''
      };
      if ($('queue-modal-title')) $('queue-modal-title').textContent = isEditingExisting ? 'Editar Fila' : 'Montar Fila';
      if ($('queue-source-pl-name')) $('queue-source-pl-name').textContent = srcName;
      if ($('queue-filter-songs')) $('queue-filter-songs').value = '';
      renderQueueBuilderLists();
      const bodyEl = $('queue-editor-body');
      if (bodyEl) bodyEl.scrollTop = 0;
      const modal = $('queue-builder-modal');
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (modal) modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('queue-modal');
    }

    function syncLiveQueueIfActive() {
      if (!queueDraftState || !queueDraftState.editingActiveQueue) return;
      if (!queueDraftState.songIds.length) {
        if (queueDraftState.queueId && typeof removeRecentEntryByKey === 'function') {
          removeRecentEntryByKey(`queue:${queueDraftState.queueId}`, false);
        }
        if (typeof clearActiveQueue === 'function') clearActiveQueue();
      } else if (typeof saveActiveQueue === 'function') {
        const isCustom = !!(queueDraftState.nameEdited && String(queueDraftState.customName || '').trim());
        saveActiveQueue({
          queueId: queueDraftState.queueId,
          name: getResolvedDraftQueueName(),
          nameEdited: isCustom,
          sourcePlaylistId: queueDraftState.sourcePlaylistId || null,
          sourcePlaylistName: queueDraftState.sourcePlaylistName || '',
          songIds: [...queueDraftState.songIds]
        });
      }
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
    }

    function addSongIdToDraftQueue(sid) {
      if (!queueDraftState || !sid || !state.songs.some(s => s.id === sid)) return false;
      if (queueDraftState.songIds.includes(sid)) return false;
      queueDraftState.songIds.push(sid);
      if (queueDraftState.linkedPlaylistId) {
        const targetPl = state.playlists.find(p => p.id === queueDraftState.linkedPlaylistId);
        if (targetPl && !targetPl.songIds.includes(sid)) {
          targetPl.songIds.push(sid);
          if (typeof touchPlaylist === 'function') touchPlaylist(targetPl);
          saveData();
          if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
          const addedSong = state.songs.find(x => x.id === sid);
          showToast(`"${addedSong ? addedSong.title : 'Música'}" adicionada à fila e em "${targetPl.name}"!`, 'success');
        }
      }
      syncLiveQueueIfActive();
      renderQueueBuilderLists();
      return true;
    }

    function closeQueuePlayModeModal(skipHistory) {
      const modal = $('queue-play-mode-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 150);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('queue-mode-modal');
    }

    function openQueuePlayModeModal() {
      if (!queueDraftState || !Array.isArray(queueDraftState.songIds) || !queueDraftState.songIds.length) {
        showToast('Adicione pelo menos uma música na fila.', 'info');
        return;
      }
      const subEl = $('queue-play-mode-sub');
      if (subEl) {
        const n = queueDraftState.songIds.length;
        subEl.textContent = `${n} ${n === 1 ? 'música selecionada' : 'músicas selecionadas'} na fila. Escolha como reproduzir:`;
      }
      const modal = $('queue-play-mode-modal');
      if (!modal) {
        launchCustomQueue(false);
        return;
      }
      if (typeof cancelHideAnim === 'function') cancelHideAnim(modal);
      const wasOpen = !modal.classList.contains('view-hidden');
      modal.classList.remove('view-hidden');
      if (!wasOpen && typeof pushNav === 'function') pushNav('queue-mode-modal');
    }

    function closeQueueBuilderModal(skipHistory) {
      closeQueuePlayModeModal(true);
      const modal = $('queue-builder-modal');
      const wasOpen = !!(modal && !modal.classList.contains('view-hidden'));
      if (!wasOpen) return;
      if (typeof hideWithAnim === 'function') hideWithAnim(modal, 170);
      else modal.classList.add('view-hidden');
      if (skipHistory !== true && typeof popNav === 'function') popNav('queue-modal');
    }

    function renderQueueBuilderLists() {
      if (!queueDraftState) return;
      const selEl = $('queue-selected-list');
      const availEl = $('queue-available-list');
      const moreWrap = $('queue-selected-more-wrap');
      const moreBtn = $('btn-queue-toggle-more');
      const countBadge = $('queue-modal-count-badge');
      const playSeqBtn = $('btn-queue-play-seq');
      const createPlBtn = $('btn-queue-create-pl');
      const clearBtn = $('btn-queue-clear');
      if (!selEl || !availEl) return;

      const validQueueIds = (queueDraftState.songIds || []).filter(id => state.songs.some(s => s.id === id));
      queueDraftState.songIds = validQueueIds;
      syncQueueNameInputUI();
      const queueSongs = validQueueIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean);
      const durTxt = (queueSongs.length && typeof formatPlaylistTotalDuration === 'function')
        ? formatPlaylistTotalDuration(queueSongs)
        : '';

      if (countBadge) {
        const cntLabel = `${queueSongs.length} ${queueSongs.length === 1 ? 'música na fila' : 'músicas na fila'}`;
        countBadge.textContent = durTxt ? `${cntLabel} · ${durTxt}` : cntLabel;
      }
      if (playSeqBtn) playSeqBtn.disabled = queueSongs.length === 0;
      if (clearBtn) clearBtn.disabled = queueSongs.length === 0;

      const linkedPl = queueDraftState.linkedPlaylistId
        ? state.playlists.find(p => p.id === queueDraftState.linkedPlaylistId)
        : null;
      if (!linkedPl) {
        queueDraftState.linkedPlaylistId = null;
        queueDraftState.linkedPlaylistName = '';
      }
      if (createPlBtn) {
        createPlBtn.disabled = queueSongs.length === 0 && !linkedPl;
        createPlBtn.classList.toggle('is-linked', !!linkedPl);
        createPlBtn.textContent = linkedPl ? `Setlist: ${linkedPl.name}` : 'Criar setlist';
      }

      const reorderSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7 4-4 4 4"/><line x1="6" y1="12" x2="18" y2="12"/><path d="m8 17 4 4 4-4"/></svg>';
      const QUEUE_COLLAPSE_LIMIT = 3;
      if (queueSongs.length <= QUEUE_COLLAPSE_LIMIT) {
        queueDraftState.expanded = false;
      }
      const isExpanded = !!queueDraftState.expanded && queueSongs.length > QUEUE_COLLAPSE_LIMIT;
      const visibleQueueSongs = isExpanded ? queueSongs : queueSongs.slice(0, QUEUE_COLLAPSE_LIMIT);
      const hiddenQueueCount = Math.max(0, queueSongs.length - visibleQueueSongs.length);

      if (moreWrap && moreBtn) {
        moreWrap.classList.toggle('view-hidden', queueSongs.length <= QUEUE_COLLAPSE_LIMIT);
        moreWrap.classList.toggle('is-expanded', isExpanded);
        moreBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
        const lbl = moreBtn.querySelector('span');
        if (lbl) lbl.textContent = isExpanded ? 'Ver menos' : `Ver mais (${hiddenQueueCount})`;
      }

      const selWrap = $('queue-selected-wrap');
      if (selWrap) selWrap.classList.toggle('view-hidden', queueSongs.length === 0);
      if (queueSongs.length === 0) {
        selEl.innerHTML = '';
      } else {
        const canReorder = visibleQueueSongs.length > 1;
        selEl.innerHTML = visibleQueueSongs.map((s, idx) => {
          const minsTxt = formatSongMinutesCompact(s);
          const keyTxt = s.key || (typeof detectKeyFromContent === 'function' ? detectKeyFromContent(s.content) : 'C') || 'C';
          return `
            <div class="pl-edit-row queue-row-item" data-queue-song-id="${escapeHtml(s.id)}">
              <div class="pl-edit-info">
                <div class="pl-edit-text">
                  <div class="pl-edit-title">${escapeHtml(s.title)}</div>
                  <div class="pl-edit-sub queue-row-sub">
                    <span class="queue-row-sub-artist">${escapeHtml(s.artist || 'Artista')}</span>
                    <span aria-hidden="true">·</span>
                    <span class="queue-row-sub-meta">${escapeHtml(keyTxt)}</span>
                    <span aria-hidden="true">·</span>
                    <span class="queue-row-sub-meta">${escapeHtml(minsTxt)}</span>
                  </div>
                </div>
              </div>
              <div class="pl-edit-actions">
                <button type="button" class="btn-sm pl-act-btn pl-drag-btn" data-queue-drag="${idx}" ${!canReorder ? 'disabled' : ''} title="Segure e arraste para mover" aria-label="Segure e arraste para mover">${reorderSvg}</button>
                <button type="button" class="btn-sm btn-danger pl-act-btn" data-queue-rem-idx="${idx}" title="Remover da fila" aria-label="Remover ${escapeHtml(s.title)} da fila">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }

      const srcPl = queueDraftState.sourcePlaylistId
        ? state.playlists.find(p => p.id === queueDraftState.sourcePlaylistId)
        : null;
      const isScopedPool = Array.isArray(queueDraftState.allowedSongIds) && queueDraftState.allowedSongIds.length > 0;
      const mode = isScopedPool ? 'scoped' : (queueDraftState.sourceMode || (srcPl ? 'current' : 'all'));
      const otherBar = $('queue-other-pls-bar');
      const filterInp = $('queue-filter-songs');
      const sourceTabsEl = document.querySelector('#queue-builder-modal .queue-source-tabs');
      if (sourceTabsEl) sourceTabsEl.classList.toggle('view-hidden', isScopedPool);
      document.querySelectorAll('.queue-source-tab').forEach(tab => {
        const isAct = tab.dataset.queueSrc === mode;
        tab.classList.toggle('active', isAct);
        tab.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });

      const inQueueSet = new Set(validQueueIds);
      let availSongs = [];
      let emptyAvailMsg = 'Nenhuma música disponível.';

      let showingOtherPlList = false;
      if (isScopedPool) {
        if (otherBar) otherBar.classList.add('view-hidden');
        const scopedSongs = queueDraftState.allowedSongIds
          .filter(id => !inQueueSet.has(id))
          .map(id => state.songs.find(s => s.id === id))
          .filter(Boolean);
        const showFilter = queueDraftState.allowedSongIds.length > 8 && scopedSongs.length > 0;
        if (filterInp) filterInp.classList.toggle('view-hidden', !showFilter);
        const qTxt = showFilter ? (queueDraftState.searchQuery || (filterInp ? filterInp.value : '') || '').toLowerCase().trim() : '';
        availSongs = scopedSongs.filter(s =>
          !qTxt || (s.title || '').toLowerCase().includes(qTxt) || (s.artist || '').toLowerCase().includes(qTxt)
        );
        const srcLbl = queueDraftState.sourcePlaylistName || 'esta pílula';
        emptyAvailMsg = qTxt
          ? `Nenhuma música encontrada em "${escapeHtml(srcLbl)}".`
          : `Todas as músicas de "${escapeHtml(srcLbl)}" já estão na fila.`;
      } else if (mode === 'others') {
        if (filterInp) filterInp.classList.add('view-hidden');
        const otherPls = state.playlists.filter(p => !srcPl || p.id !== srcPl.id);
        const chosenOther = queueDraftState.otherPlaylistId
          ? otherPls.find(p => p.id === queueDraftState.otherPlaylistId)
          : null;
        if (!chosenOther) {
          queueDraftState.otherPlaylistId = '';
          if (otherBar) {
            otherBar.classList.add('view-hidden');
            otherBar.innerHTML = '';
          }
          showingOtherPlList = true;
          if (otherPls.length === 0) {
            availEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;padding:8px 2px;">Você ainda não tem outros setlists.</div>`;
          } else {
            availEl.innerHTML = otherPls.map(p => {
              const pSongs = (p.songIds || []).map(id => state.songs.find(s => s.id === id)).filter(Boolean);
              const pDur = (pSongs.length && typeof formatPlaylistTotalDuration === 'function') ? formatPlaylistTotalDuration(pSongs) : '';
              const pCntTxt = `${pSongs.length} ${pSongs.length === 1 ? 'música' : 'músicas'}`;
              return `
                <button type="button" class="queue-other-pl-card" data-queue-pick-other="${escapeHtml(p.id)}">
                  <div class="pl-edit-text">
                    <div class="pl-edit-title">${escapeHtml(p.name)}</div>
                    <div class="pl-edit-sub">${pCntTxt}${pDur ? ' · ' + escapeHtml(pDur) : ''}</div>
                  </div>
                  <svg class="ico-svg ico-svg-sm queue-other-pl-card-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>
              `;
            }).join('');
            availEl.querySelectorAll('[data-queue-pick-other]').forEach(cardBtn => {
              cardBtn.addEventListener('click', () => {
                queueDraftState.otherPlaylistId = cardBtn.dataset.queuePickOther || '';
                renderQueueBuilderLists();
              });
            });
          }
        } else {
          if (otherBar) {
            otherBar.classList.remove('view-hidden');
            otherBar.innerHTML = `
              <button type="button" class="queue-other-back-btn" id="btn-queue-other-back">
                <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                <span>Outros setlists</span>
              </button>
              <strong class="queue-other-picked-name">${escapeHtml(chosenOther.name)}</strong>
            `;
            const backBtn = $('btn-queue-other-back');
            if (backBtn) {
              backBtn.addEventListener('click', () => {
                queueDraftState.otherPlaylistId = '';
                renderQueueBuilderLists();
              });
            }
          }
          const otherIds = Array.isArray(chosenOther.songIds)
            ? chosenOther.songIds.filter(id => state.songs.some(s => s.id === id))
            : [];
          availSongs = otherIds
            .filter(id => !inQueueSet.has(id))
            .map(id => state.songs.find(s => s.id === id))
            .filter(Boolean);
          emptyAvailMsg = otherIds.length
            ? 'Todas as músicas deste setlist já estão na fila.'
            : 'Este setlist não possui músicas.';
        }
      } else if (mode === 'all') {
        if (otherBar) otherBar.classList.add('view-hidden');
        if (filterInp) filterInp.classList.remove('view-hidden');
        const qTxt = (queueDraftState.searchQuery || (filterInp ? filterInp.value : '') || '').toLowerCase().trim();
        availSongs = state.songs.filter(s =>
          !inQueueSet.has(s.id) &&
          (!qTxt || (s.title || '').toLowerCase().includes(qTxt) || (s.artist || '').toLowerCase().includes(qTxt))
        );
        emptyAvailMsg = qTxt ? 'Nenhuma cifra encontrada no repertório.' : 'Todas as cifras do repertório já estão na fila.';
      } else {
        if (otherBar) otherBar.classList.add('view-hidden');
        if (filterInp) filterInp.classList.add('view-hidden');
        const sourceIds = srcPl && Array.isArray(srcPl.songIds)
          ? srcPl.songIds.filter(id => state.songs.some(s => s.id === id))
          : [];
        availSongs = sourceIds
          .filter(id => !inQueueSet.has(id))
          .map(id => state.songs.find(s => s.id === id))
          .filter(Boolean);
        emptyAvailMsg = sourceIds.length
          ? 'Todas as músicas deste setlist já foram adicionadas à fila.'
          : 'Este setlist não possui músicas.';
      }

      if (!showingOtherPlList) {
        if (availSongs.length === 0) {
          availEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;padding:8px 2px;">${emptyAvailMsg}</div>`;
        } else {
          availEl.innerHTML = availSongs.map(s => {
            const minsTxt = formatSongMinutesCompact(s);
            const keyTxt = s.key || (typeof detectKeyFromContent === 'function' ? detectKeyFromContent(s.content) : 'C') || 'C';
            return `
              <div class="pl-avail-row queue-avail-row">
                <div class="pl-edit-text">
                  <div class="pl-edit-title">${escapeHtml(s.title)}</div>
                  <div class="pl-edit-sub queue-row-sub">
                    <span class="queue-row-sub-artist">${escapeHtml(s.artist || 'Artista')}</span>
                    <span aria-hidden="true">·</span>
                    <span class="queue-row-sub-meta">${escapeHtml(keyTxt)}</span>
                    <span aria-hidden="true">·</span>
                    <span class="queue-row-sub-meta">${escapeHtml(minsTxt)}</span>
                  </div>
                </div>
                <button type="button" class="btn-sm queue-add-btn" data-queue-add="${escapeHtml(s.id)}" title="Adicionar à fila" aria-label="Adicionar ${escapeHtml(s.title)} à fila">
                  <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                </button>
              </div>
            `;
          }).join('');
        }
      }

      selEl.querySelectorAll('[data-queue-rem-idx]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.queueRemIdx, 10);
          if (!Number.isNaN(idx)) {
            queueDraftState.songIds.splice(idx, 1);
            syncLiveQueueIfActive();
            renderQueueBuilderLists();
          }
        });
      });

      availEl.querySelectorAll('[data-queue-add]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = btn.dataset.queueAdd;
          if (sid) addSongIdToDraftQueue(sid);
        });
      });

      if (typeof bindPlaylistTrackDrag === 'function') {
        bindPlaylistTrackDrag(selEl, {
          scrollBody: $('queue-editor-body'),
          handleSelector: '[data-queue-drag]',
          idAttr: 'queueSongId',
          onOrder: (newOrder) => {
            if (!queueDraftState) return;
            if (newOrder.length > 0 && newOrder.length <= queueDraftState.songIds.length) {
              const tail = queueDraftState.songIds.slice(visibleQueueSongs.length);
              const merged = [...newOrder, ...tail];
              if (merged.length === queueDraftState.songIds.length) {
                queueDraftState.songIds = merged;
                syncLiveQueueIfActive();
              }
            }
            renderQueueBuilderLists();
          }
        });
      }
    }

    async function createSetlistFromDraftQueue() {
      if (!queueDraftState || !Array.isArray(queueDraftState.songIds) || !queueDraftState.songIds.length) {
        showToast('Adicione pelo menos uma música antes de criar o setlist.', 'info');
        return;
      }
      if (queueDraftState.linkedPlaylistId) {
        const existingPl = state.playlists.find(p => p.id === queueDraftState.linkedPlaylistId);
        if (existingPl) {
          showToast(`As próximas músicas adicionadas também vão para "${existingPl.name}".`, 'info');
          return;
        }
      }
      const validIds = queueDraftState.songIds.filter(id => state.songs.some(s => s.id === id));
      if (!validIds.length) return;
      const defaultName = getResolvedDraftQueueName() !== 'Fila de reprodução'
        ? getResolvedDraftQueueName()
        : (queueDraftState.sourcePlaylistName ? `Fila - ${queueDraftState.sourcePlaylistName}` : 'Novo Setlist');
      const chosenName = await cmPrompt('Nome do novo setlist:', defaultName, {
        title: 'Criar setlist da fila',
        confirmLabel: 'Criar setlist'
      });
      if (!chosenName) return;
      const cleanName = String(chosenName).trim();
      if (!cleanName) return;
      const newPl = {
        id: uid('pl'),
        name: cleanName,
        songIds: [...validIds],
        skippedSongIds: [],
        updatedAt: Date.now()
      };
      state.playlists.push(newPl);
      if (typeof touchPlaylist === 'function') touchPlaylist(newPl);
      saveData();
      queueDraftState.linkedPlaylistId = newPl.id;
      queueDraftState.linkedPlaylistName = cleanName;
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
      renderQueueBuilderLists();
      showToast(`Setlist "${cleanName}" criado! Novas músicas adicionadas aqui irão para ele.`, 'success');
    }

    function launchCustomQueue(shuffle) {
      if (!queueDraftState || !Array.isArray(queueDraftState.songIds) || !queueDraftState.songIds.length) {
        showToast('Adicione pelo menos uma música na fila.', 'info');
        return;
      }
      const isCustom = !!(queueDraftState.nameEdited && String(queueDraftState.customName || '').trim());
      const saved = (typeof saveActiveQueue === 'function')
        ? saveActiveQueue({
            queueId: queueDraftState.queueId,
            name: getResolvedDraftQueueName(),
            nameEdited: isCustom,
            sourcePlaylistId: queueDraftState.sourcePlaylistId || null,
            sourcePlaylistName: queueDraftState.sourcePlaylistName || '',
            songIds: [...queueDraftState.songIds]
          })
        : null;
      if (!saved || !saved.songIds.length) return;
      closeQueueBuilderModal(true);
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
      const validIds = saved.songIds;
      const startIdx = shuffle ? Math.floor(Math.random() * validIds.length) : 0;
      state.sequenceEnabled = !shuffle;
      state.shuffleEnabled = !!shuffle;
      if (typeof openPlaylistAsPlayer === 'function') {
        openPlaylistAsPlayer(validIds[startIdx], QUEUE_PLAYLIST_ID, startIdx);
      }
    }

    async function createPlaylistFromQueue() {
      const q = state.activeQueue || (typeof loadActiveQueue === 'function' ? loadActiveQueue() : null);
      if (!q || !Array.isArray(q.songIds) || !q.songIds.length) return;
      const validIds = q.songIds.filter(id => state.songs.some(s => s.id === id));
      if (!validIds.length) return;
      const defaultName = (q.name && q.name !== 'Fila de reprodução')
        ? q.name
        : (computeAutoQueueName(validIds) || (q.sourcePlaylistName ? `Fila - ${q.sourcePlaylistName}` : 'Nova Fila'));
      const chosenName = await cmPrompt('Nome do novo setlist:', defaultName, {
        title: 'Criar setlist da fila',
        confirmLabel: 'Criar setlist'
      });
      if (!chosenName) return;
      const cleanName = String(chosenName).trim();
      if (!cleanName) return;
      const newPl = {
        id: uid('pl'),
        name: cleanName,
        songIds: [...validIds],
        skippedSongIds: [],
        updatedAt: Date.now()
      };
      state.playlists.push(newPl);
      if (typeof touchPlaylist === 'function') touchPlaylist(newPl);
      saveData();
      if (typeof renderHome === 'function') renderHome({ skipEntryAnim: true });
      showToast(`Setlist "${cleanName}" criado com ${validIds.length} ${validIds.length === 1 ? 'música' : 'músicas'}!`, 'success');
    }

    let onlineDirectEditing = false;
    let onlineEditSnapshotBefore = null;
    let onlineUndoStack = [];
    let onlineRedoStack = [];
    let onlineActiveChord = null;
    let onlineActiveInlineCommit = null;
    let pendingOnlineInlineTap = null;


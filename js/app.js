    // INIT & EVENT LISTENERS
    document.addEventListener('DOMContentLoaded', async () => {
      initTheme();
      populateKeyAndCapoSelects();
      await loadData();
      renderHome();
      setupReaderGestures();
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
        if (gdriveState.userEmail && !hasValidGoogleToken()) {
          await trySilentGoogleRefresh();
        }
        if ((!state.syncPrefs || state.syncPrefs.syncOnResume !== false) && hasValidGoogleToken()) {
          syncFromGoogleDrive(false);
        }
      });

      // Drawer & Home Dock
      $('btn-open-drawer').addEventListener('click', openSideDrawer);
      // ---------- AFINADOR (ESTILO GUITARTUNA) ----------
      const TUNER_PRESETS = [
        {
          id: 'guitar_std',
          instrument: 'Guitarra 6 cordas',
          name: 'Padrão',
          strings: [
            { label: 'E', note: 'E2', freq: 82.41, side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: 110.00, side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: 146.83, side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: 196.00, side: 'right', order: 0, svgIdx: 3 },
            { label: 'B', note: 'B3', freq: 246.94, side: 'right', order: 1, svgIdx: 4 },
            { label: 'E', note: 'E4', freq: 329.63, side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_eb',
          instrument: 'Guitarra 6 cordas',
          name: 'Meio tom abaixo',
          strings: [
            { label: 'Eb', note: 'Eb2', freq: 77.78, side: 'left', order: 2, svgIdx: 0 },
            { label: 'Ab', note: 'Ab2', freq: 103.83, side: 'left', order: 1, svgIdx: 1 },
            { label: 'Db', note: 'Db3', freq: 138.59, side: 'left', order: 0, svgIdx: 2 },
            { label: 'Gb', note: 'Gb3', freq: 185.00, side: 'right', order: 0, svgIdx: 3 },
            { label: 'Bb', note: 'Bb3', freq: 233.08, side: 'right', order: 1, svgIdx: 4 },
            { label: 'Eb', note: 'Eb4', freq: 311.13, side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_drop_d',
          instrument: 'Guitarra 6 cordas',
          name: 'Drop D',
          strings: [
            { label: 'D', note: 'D2', freq: 73.42, side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: 110.00, side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: 146.83, side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: 196.00, side: 'right', order: 0, svgIdx: 3 },
            { label: 'B', note: 'B3', freq: 246.94, side: 'right', order: 1, svgIdx: 4 },
            { label: 'E', note: 'E4', freq: 329.63, side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'ukulele_std',
          instrument: 'Ukulele 4 cordas',
          name: 'Padrão',
          strings: [
            { label: 'G', note: 'G4', freq: 392.00, side: 'left', order: 1, svgIdx: 1 },
            { label: 'C', note: 'C4', freq: 261.63, side: 'left', order: 0, svgIdx: 2 },
            { label: 'E', note: 'E4', freq: 329.63, side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A4', freq: 440.00, side: 'right', order: 1, svgIdx: 4 }
          ]
        },
        {
          id: 'bass_std',
          instrument: 'Baixo 4 cordas',
          name: 'Padrão',
          strings: [
            { label: 'E', note: 'E1', freq: 41.20, side: 'left', order: 1, svgIdx: 1 },
            { label: 'A', note: 'A1', freq: 55.00, side: 'left', order: 0, svgIdx: 2 },
            { label: 'D', note: 'D2', freq: 73.42, side: 'right', order: 0, svgIdx: 3 },
            { label: 'G', note: 'G2', freq: 98.00, side: 'right', order: 1, svgIdx: 4 }
          ]
        }
      ];

      const tunerState = {
        open: false,
        presetId: 'guitar_std',
        autoMode: true,
        selectedIdx: -1,
        tunedSet: new Set(),
        audioCtx: null,
        toneCtx: null,
        analyser: null,
        stream: null,
        buf: null,
        rafId: null,
        smoothCents: 0,
        hasSignal: false,
        lastSignalTs: 0,
        inTuneSince: 0,
        chimePlayedForIdx: -1,
        trail: []
      };

      function getTunerPreset() {
        return TUNER_PRESETS.find(p => p.id === tunerState.presetId) || TUNER_PRESETS[0];
      }

      function playTunerReferenceTone(freq) {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          if (!tunerState.toneCtx || tunerState.toneCtx.state === 'closed') {
            tunerState.toneCtx = new Ctx();
          }
          const ctx = tunerState.toneCtx;
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          const now = ctx.currentTime;
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc1.type = 'triangle';
          osc1.frequency.setValueAtTime(freq, now);
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(freq * 2, now);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(Math.min(2800, freq * 6), now);
          filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 2), now + 1.1);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

          const gain2 = ctx.createGain();
          gain2.gain.setValueAtTime(0.08, now);

          osc1.connect(filter);
          osc2.connect(gain2);
          gain2.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          osc1.start(now);
          osc2.start(now);
          osc1.stop(now + 1.5);
          osc2.stop(now + 1.5);
        } catch (e) {}
      }

      function playTunerConfirmChime() {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          if (!tunerState.toneCtx || tunerState.toneCtx.state === 'closed') {
            tunerState.toneCtx = new Ctx();
          }
          const ctx = tunerState.toneCtx;
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          const now = ctx.currentTime;
          [880, 1318.5].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + i * 0.07);
            g.gain.setValueAtTime(0.0001, now + i * 0.07);
            g.gain.linearRampToValueAtTime(0.12, now + i * 0.07 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.07 + 0.28);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.3);
          });
        } catch (e) {}
      }

      function detectPitchYIN(buf, sampleRate) {
        let rms = 0;
        for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
        rms = Math.sqrt(rms / buf.length);
        if (rms < getTunerRmsThreshold()) return -1;

        const half = Math.floor(buf.length / 2);
        const minLag = Math.floor(sampleRate / 1100);
        const maxLag = Math.min(half - 1, Math.floor(sampleRate / 36));
        const diff = new Float32Array(maxLag + 1);
        const cmnd = new Float32Array(maxLag + 1);

        let runningSum = 0;
        cmnd[0] = 1;
        for (let tau = 1; tau <= maxLag; tau++) {
          let sum = 0;
          for (let i = 0; i < half; i++) {
            const d = buf[i] - buf[i + tau];
            sum += d * d;
          }
          diff[tau] = sum;
          runningSum += sum;
          cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
        }

        let bestTau = -1;
        const threshold = 0.16;
        for (let tau = minLag; tau < maxLag; tau++) {
          if (cmnd[tau] < threshold) {
            while (tau + 1 < maxLag && cmnd[tau + 1] < cmnd[tau]) tau++;
            bestTau = tau;
            break;
          }
        }
        if (bestTau === -1) return -1;

        // Parabolic interpolation for sub-cent accuracy
        const x0 = bestTau > 1 ? cmnd[bestTau - 1] : cmnd[bestTau];
        const x1 = cmnd[bestTau];
        const x2 = bestTau + 1 < maxLag ? cmnd[bestTau + 1] : cmnd[bestTau];
        const denom = 2 * (2 * x1 - x2 - x0);
        const shift = denom !== 0 ? (x2 - x0) / denom : 0;
        const refinedTau = bestTau + (Math.abs(shift) < 1 ? shift : 0);
        if (refinedTau <= 0) return -1;
        return sampleRate / refinedTau;
      }

      function renderTunerControls() {
        const preset = getTunerPreset();
        const instEl = $('tuner-instrument-label');
        const subEl = $('tuner-tuning-sub');
        const leftCol = $('tuner-pegs-left');
        const rightCol = $('tuner-pegs-right');
        const menuEl = $('tuner-tuning-menu');

        if (instEl) instEl.textContent = preset.instrument;
        if (subEl) subEl.textContent = `${preset.name} · ${preset.strings.map(s => s.label).join(' ')}`;

        const leftStrings = preset.strings
          .map((s, idx) => ({ ...s, idx }))
          .filter(s => s.side === 'left')
          .sort((a, b) => a.order - b.order);
        const rightStrings = preset.strings
          .map((s, idx) => ({ ...s, idx }))
          .filter(s => s.side === 'right')
          .sort((a, b) => a.order - b.order);

        const mkBtn = (s) => {
          const isActive = tunerState.selectedIdx === s.idx;
          const isTuned = tunerState.tunedSet.has(s.idx);
          return `<button type="button" class="tuner-string-btn ${isActive ? 'active' : ''} ${isTuned ? 'is-tuned' : ''}" data-tuner-str="${s.idx}" aria-label="Corda ${escapeHtml(s.note)}">${escapeHtml(s.label)}</button>`;
        };
        if (leftCol) leftCol.innerHTML = leftStrings.map(mkBtn).join('');
        if (rightCol) rightCol.innerHTML = rightStrings.map(mkBtn).join('');

        // Update SVG string highlights
        for (let i = 0; i < 6; i++) {
          const line = $(`tuner-svg-str-${i}`);
          if (!line) continue;
          const matchIdx = preset.strings.findIndex(s => s.svgIdx === i);
          line.style.opacity = matchIdx >= 0 ? '1' : '0.18';
          line.classList.toggle('active', matchIdx >= 0 && tunerState.selectedIdx === matchIdx);
          line.classList.toggle('is-tuned', matchIdx >= 0 && tunerState.tunedSet.has(matchIdx));
        }

        if (menuEl) {
          menuEl.innerHTML = TUNER_PRESETS.map(p => `
            <button type="button" class="tuner-tuning-opt ${p.id === preset.id ? 'active' : ''}" data-tuner-preset="${escapeHtml(p.id)}" role="option" aria-selected="${p.id === preset.id ? 'true' : 'false'}">
              <span>${escapeHtml(p.instrument)} — ${escapeHtml(p.name)}</span>
              <span class="tuner-tuning-opt-sub">${escapeHtml(p.strings.map(s => s.label).join(' '))}</span>
            </button>
          `).join('');
        }
      }

      function updateTunerPinUI(cents, targetStr, detectedFreq, activeSignal) {
        const anchor = $('tuner-pin-anchor');
        const pin = $('tuner-pin');
        const pinVal = $('tuner-pin-val');
        const hint = $('tuner-hint-pill');
        const noteCircle = $('tuner-note-circle');
        const freqLabel = $('tuner-freq-label');
        const centerLine = $('tuner-center-line');
        if (!anchor || !pin) return;

        if (!activeSignal || !targetStr) {
          anchor.style.left = '50%';
          pin.classList.remove('state-tuned', 'state-close', 'state-far');
          if (pinVal) pinVal.textContent = '';
          if (hint) hint.classList.remove('visible', 'is-tuned');
          if (centerLine) centerLine.classList.remove('is-tuned');
          if (noteCircle) {
            noteCircle.textContent = targetStr ? targetStr.label : '—';
            noteCircle.classList.remove('is-tuned');
          }
          if (freqLabel) {
            const targetHz = targetStr ? targetStr.freq * getTunerA4Ratio() : 0;
            freqLabel.textContent = targetStr ? `${targetStr.note} · ${targetHz.toFixed(1)} Hz` : 'Toque uma corda';
          }
          return;
        }

        const clampedPct = Math.max(4, Math.min(96, 50 + (cents / 120) * 46));
        anchor.style.left = clampedPct.toFixed(2) + '%';

        const absC = Math.abs(cents);
        const rounded = Math.round(cents);
        const isTuned = absC <= 5;
        const isClose = !isTuned && absC <= 35;

        pin.classList.toggle('state-tuned', isTuned);
        pin.classList.toggle('state-close', isClose);
        pin.classList.toggle('state-far', !isTuned && !isClose);
        if (centerLine) centerLine.classList.toggle('is-tuned', isTuned);

        if (pinVal) {
          pinVal.textContent = isTuned ? '✓' : (rounded > 0 ? `+${rounded}` : `${rounded}`);
        }
        if (hint) {
          hint.classList.add('visible');
          hint.classList.toggle('is-tuned', isTuned);
          if (isTuned) {
            hint.textContent = 'Afinado!';
            hint.classList.remove('side-left');
            hint.classList.add('side-right');
          } else if (cents < 0) {
            hint.textContent = 'Subir afinação';
            hint.classList.remove('side-left');
            hint.classList.add('side-right');
          } else {
            hint.textContent = 'Descer afinação';
            hint.classList.remove('side-right');
            hint.classList.add('side-left');
          }
        }
        if (noteCircle) {
          noteCircle.textContent = targetStr.label;
          noteCircle.classList.toggle('is-tuned', isTuned);
        }
        if (freqLabel) {
          const targetHz = targetStr.freq * getTunerA4Ratio();
          freqLabel.textContent = `${detectedFreq.toFixed(1)} Hz · alvo ${targetHz.toFixed(1)} Hz`;
        }
      }

      function drawTunerTrail() {
        const canvas = $('tuner-graph-canvas');
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(rect.width * dpr);
        const h = Math.round(rect.height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);

        const startY = 66 * dpr;
        const stepY = 2.6 * dpr;
        const trackPad = 28 * dpr;
        const trackW = w - trackPad * 2;

        if (tunerState.trail.length < 2) return;
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.2 * dpr;

        for (let i = 1; i < tunerState.trail.length; i++) {
          const prev = tunerState.trail[i - 1];
          const curr = tunerState.trail[i];
          if (!prev.active || !curr.active) continue;
          const y1 = startY + (i - 1) * stepY;
          const y2 = startY + i * stepY;
          if (y1 > h) break;
          const alpha = Math.max(0, 1 - (y1 - startY) / (h - startY));
          const x1 = trackPad + (prev.pct / 100) * trackW;
          const x2 = trackPad + (curr.pct / 100) * trackW;
          const absC = Math.abs(curr.cents);
          const color = absC <= 5
            ? `rgba(34, 197, 94, ${(alpha * 0.9).toFixed(2)})`
            : (absC <= 35
              ? `rgba(245, 158, 11, ${(alpha * 0.85).toFixed(2)})`
              : `rgba(239, 68, 68, ${(alpha * 0.85).toFixed(2)})`);
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      function tunerTick() {
        if (!tunerState.open) return;
        const preset = getTunerPreset();
        const now = performance.now();

        if (tunerState.analyser && tunerState.buf && tunerState.audioCtx) {
          tunerState.analyser.getFloatTimeDomainData(tunerState.buf);
          const freq = detectPitchYIN(tunerState.buf, tunerState.audioCtx.sampleRate);

          if (freq > 35 && freq < 1150) {
            const a4Ratio = getTunerA4Ratio();
            let targetIdx = tunerState.selectedIdx;
            if (tunerState.autoMode || targetIdx < 0 || targetIdx >= preset.strings.length) {
              let bestIdx = 0;
              let bestDist = Infinity;
              preset.strings.forEach((s, idx) => {
                const dist = Math.abs(1200 * Math.log2(freq / (s.freq * a4Ratio)));
                if (dist < bestDist) {
                  bestDist = dist;
                  bestIdx = idx;
                }
              });
              if (bestIdx !== tunerState.selectedIdx) {
                tunerState.selectedIdx = bestIdx;
                tunerState.inTuneSince = 0;
                tunerState.chimePlayedForIdx = -1;
                renderTunerControls();
              }
              targetIdx = bestIdx;
            }

            const targetStr = preset.strings[targetIdx];
            const targetFreq = targetStr.freq * a4Ratio;
            const rawCents = 1200 * Math.log2(freq / targetFreq);
            const clampedCents = Math.max(-250, Math.min(250, rawCents));
            const smoothFactor = (!state.micPrefs || state.micPrefs.smoothTuner !== false) ? 0.74 : 0.38;
            tunerState.smoothCents = tunerState.hasSignal
              ? tunerState.smoothCents * smoothFactor + clampedCents * (1 - smoothFactor)
              : clampedCents;
            tunerState.hasSignal = true;
            tunerState.lastSignalTs = now;

            const pct = Math.max(4, Math.min(96, 50 + (tunerState.smoothCents / 120) * 46));
            tunerState.trail.unshift({ active: true, pct, cents: tunerState.smoothCents });
            if (tunerState.trail.length > 70) tunerState.trail.pop();

            if (Math.abs(tunerState.smoothCents) <= 5) {
              if (!tunerState.inTuneSince) tunerState.inTuneSince = now;
              if (now - tunerState.inTuneSince > 450 && !tunerState.tunedSet.has(targetIdx)) {
                tunerState.tunedSet.add(targetIdx);
                if (tunerState.chimePlayedForIdx !== targetIdx) {
                  tunerState.chimePlayedForIdx = targetIdx;
                  playTunerConfirmChime();
                }
                renderTunerControls();
              }
            } else {
              tunerState.inTuneSince = 0;
            }

            updateTunerPinUI(tunerState.smoothCents, targetStr, freq, true);
          } else {
            tunerState.trail.unshift({ active: false, pct: 50, cents: 0 });
            if (tunerState.trail.length > 70) tunerState.trail.pop();
            if (now - tunerState.lastSignalTs > 1100) {
              tunerState.hasSignal = false;
              tunerState.inTuneSince = 0;
              const targetStr = tunerState.selectedIdx >= 0 ? preset.strings[tunerState.selectedIdx] : null;
              updateTunerPinUI(0, targetStr, 0, false);
            }
          }
        }

        drawTunerTrail();
        tunerState.rafId = requestAnimationFrame(tunerTick);
      }

      async function startTunerMic() {
        const retryBtn = $('btn-tuner-mic-retry');
        if (retryBtn) retryBtn.classList.add('view-hidden');
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Microfone indisponível');
          }
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: getMicAudioConstraints()
          });
          if (!tunerState.open) {
            stream.getTracks().forEach(t => t.stop());
            return;
          }
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 4096;
          source.connect(analyser);

          tunerState.stream = stream;
          tunerState.audioCtx = ctx;
          tunerState.analyser = analyser;
          tunerState.buf = new Float32Array(analyser.fftSize);
        } catch (err) {
          if (retryBtn) retryBtn.classList.remove('view-hidden');
          const freqLabel = $('tuner-freq-label');
          if (freqLabel) freqLabel.textContent = 'Permita o microfone ou toque nas cordas';
        }
      }

      function stopTunerMic() {
        if (tunerState.rafId) {
          cancelAnimationFrame(tunerState.rafId);
          tunerState.rafId = null;
        }
        if (tunerState.stream) {
          tunerState.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
          tunerState.stream = null;
        }
        if (tunerState.audioCtx) {
          try { tunerState.audioCtx.close(); } catch (e) {}
          tunerState.audioCtx = null;
        }
        tunerState.analyser = null;
        tunerState.buf = null;
      }

      function openTunerView() {
        if (tunerState.open) {
          closeTunerView();
          return;
        }
        tunerState.open = true;
        tunerState.hasSignal = false;
        tunerState.trail = [];
        tunerState.inTuneSince = 0;
        if ($('tuner-auto-toggle')) $('tuner-auto-toggle').checked = !!tunerState.autoMode;
        if ($('btn-home-tuner')) $('btn-home-tuner').classList.add('active');
        $('tuner-view').classList.remove('view-hidden');
        renderTunerControls();
        const preset = getTunerPreset();
        const curStr = tunerState.selectedIdx >= 0 ? preset.strings[tunerState.selectedIdx] : null;
        updateTunerPinUI(0, curStr, 0, false);
        startTunerMic();
        tunerState.rafId = requestAnimationFrame(tunerTick);
      }

      function closeTunerView() {
        if (!tunerState.open) return;
        tunerState.open = false;
        stopTunerMic();
        if ($('btn-home-tuner')) $('btn-home-tuner').classList.remove('active');
        if ($('tuner-tuning-menu')) $('tuner-tuning-menu').classList.add('view-hidden');
        $('tuner-view').classList.add('view-hidden');
      }

      if ($('btn-home-tuner')) {
        $('btn-home-tuner').addEventListener('click', openTunerView);
      }
      if ($('btn-tuner-back')) {
        $('btn-tuner-back').addEventListener('click', closeTunerView);
      }
      if ($('btn-tuner-mic-retry')) {
        $('btn-tuner-mic-retry').addEventListener('click', startTunerMic);
      }
      if ($('tuner-auto-toggle')) {
        $('tuner-auto-toggle').addEventListener('change', (e) => {
          tunerState.autoMode = !!e.target.checked;
          if (!tunerState.autoMode && tunerState.selectedIdx < 0) {
            tunerState.selectedIdx = 0;
            renderTunerControls();
          }
          showToast(tunerState.autoMode ? 'Modo automático ativado' : 'Modo manual: toque na corda que deseja afinar');
        });
      }
      if ($('btn-tuner-tuning-select')) {
        $('btn-tuner-tuning-select').addEventListener('click', (e) => {
          e.stopPropagation();
          const menu = $('tuner-tuning-menu');
          if (!menu) return;
          const willOpen = menu.classList.contains('view-hidden');
          menu.classList.toggle('view-hidden', !willOpen);
          $('btn-tuner-tuning-select').setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      }
      if ($('tuner-tuning-menu')) {
        $('tuner-tuning-menu').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-tuner-preset]');
          if (!btn) return;
          tunerState.presetId = btn.dataset.tunerPreset;
          tunerState.selectedIdx = -1;
          tunerState.tunedSet.clear();
          tunerState.trail = [];
          $('tuner-tuning-menu').classList.add('view-hidden');
          if ($('btn-tuner-tuning-select')) $('btn-tuner-tuning-select').setAttribute('aria-expanded', 'false');
          renderTunerControls();
          updateTunerPinUI(0, null, 0, false);
        });
      }
      if ($('tuner-view')) {
        $('tuner-view').addEventListener('click', (e) => {
          if (e.target === $('tuner-view')) {
            closeTunerView();
            return;
          }
          const strBtn = e.target.closest('[data-tuner-str]');
          if (strBtn) {
            const idx = parseInt(strBtn.dataset.tunerStr, 10);
            const preset = getTunerPreset();
            if (!Number.isFinite(idx) || !preset.strings[idx]) return;
            tunerState.selectedIdx = idx;
            const s = preset.strings[idx];
            playTunerReferenceTone(s.freq * getTunerA4Ratio());
            renderTunerControls();
            updateTunerPinUI(0, s, s.freq, false);
            return;
          }
          if (!e.target.closest('#tuner-tuning-menu') && !e.target.closest('#btn-tuner-tuning-select')) {
            if ($('tuner-tuning-menu')) $('tuner-tuning-menu').classList.add('view-hidden');
          }
        });
      }
      if ($('btn-home-metronome')) {
        $('btn-home-metronome').addEventListener('click', () => {
          showToast('Metrônomo em breve!');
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
          showToast('Sincronizando com o Google Drive...');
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
          closeAccountModal();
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
          closeSideDrawer();
          closeAccountModal();
          if (tunerState.open) closeTunerView();
          const cfgModal = $('settings-modal');
          const cfgBd = $('settings-backdrop');
          if (cfgModal) cfgModal.classList.remove('open');
          if (cfgBd) cfgBd.classList.remove('open');
        }
        if (!$('song-modal').classList.contains('view-hidden') && !$('ed-visual-pane').classList.contains('view-hidden') && state.selectedChordRef) {
          if (e.key === 'ArrowLeft') { e.preventDefault(); shiftSelectedChord(-1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); shiftSelectedChord(1); }
        }
      });

      $('drawer-new-song').addEventListener('click', () => { closeSideDrawer(true); openSongModal(null); });
      if ($('btn-header-new-song')) {
        $('btn-header-new-song').addEventListener('click', () => openSongModal(null));
      }
      $('drawer-new-playlist').addEventListener('click', () => { closeSideDrawer(true); openPlaylistModal(null); });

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
          if (Array.isArray(data.songs)) state.songs = data.songs;
          if (Array.isArray(data.playlists)) state.playlists = data.playlists;
          saveData();
          renderHome();
          showToast('Backup JSON importado com sucesso!');
        } catch {
          showToast('Arquivo JSON inválido.');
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
          showToast('Sincronizando com o Google Drive...');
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

      let currentSettingsSection = 'main';

      let cfgMicTestState = { active: false, stream: null, ctx: null, analyser: null, buf: null, rafId: null };
      function stopCfgMicTest() {
        cfgMicTestState.active = false;
        if (cfgMicTestState.rafId) { cancelAnimationFrame(cfgMicTestState.rafId); cfgMicTestState.rafId = null; }
        if (cfgMicTestState.stream) {
          cfgMicTestState.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
          cfgMicTestState.stream = null;
        }
        if (cfgMicTestState.ctx) {
          try { cfgMicTestState.ctx.close(); } catch (e) {}
          cfgMicTestState.ctx = null;
        }
        cfgMicTestState.analyser = null;
        cfgMicTestState.buf = null;
        const fill = $('cfg-mic-meter-fill');
        const btn = $('btn-cfg-mic-test');
        const st = $('cfg-mic-test-status');
        if (fill) fill.style.width = '0%';
        if (btn) btn.textContent = 'Testar';
        if (st) st.textContent = 'Verifique o sinal do microfone ao vivo';
      }
      async function startCfgMicTest() {
        if (cfgMicTestState.active) { stopCfgMicTest(); return; }
        const btn = $('btn-cfg-mic-test');
        const st = $('cfg-mic-test-status');
        const fill = $('cfg-mic-meter-fill');
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Microfone indisponível');
          }
          const stream = await navigator.mediaDevices.getUserMedia({ audio: getMicAudioConstraints() });
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          if (ctx.state === 'suspended') await ctx.resume();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          src.connect(analyser);
          cfgMicTestState = { active: true, stream, ctx, analyser, buf: new Float32Array(analyser.fftSize), rafId: null };
          if (btn) btn.textContent = 'Parar';
          if (st) st.textContent = 'Captando áudio ao vivo...';
          const tick = () => {
            if (!cfgMicTestState.active || !cfgMicTestState.analyser) return;
            cfgMicTestState.analyser.getFloatTimeDomainData(cfgMicTestState.buf);
            let sum = 0;
            for (let i = 0; i < cfgMicTestState.buf.length; i++) sum += cfgMicTestState.buf[i] * cfgMicTestState.buf[i];
            const rms = Math.sqrt(sum / cfgMicTestState.buf.length);
            const sens = (state.micPrefs && Number(state.micPrefs.sensitivity)) || 6;
            const gain = 0.5 + (sens / 10) * 1.5;
            const pct = Math.min(100, Math.round(rms * gain * 520));
            if (fill) fill.style.width = pct + '%';
            cfgMicTestState.rafId = requestAnimationFrame(tick);
          };
          cfgMicTestState.rafId = requestAnimationFrame(tick);
        } catch (err) {
          stopCfgMicTest();
          if (st) st.textContent = 'Permissão de microfone negada ou indisponível';
          showToast('Não foi possível acessar o microfone.', 'error');
        }
      }

      function setSettingsSection(section) {
        currentSettingsSection = section || 'main';
        if (currentSettingsSection !== 'mic') stopCfgMicTest();
        const mainView = $('cfg-view-main');
        const homeView = $('cfg-view-home');
        const appView = $('cfg-view-appearance');
        const autoView = $('cfg-view-autoscroll');
        const micView = $('cfg-view-mic');
        const syncView = $('cfg-view-sync');
        const backBtn = $('btn-cfg-back');
        const titleEl = $('settings-modal-title');
        const isMain = currentSettingsSection === 'main';
        if (mainView) mainView.classList.toggle('view-hidden', !isMain);
        if (homeView) homeView.classList.toggle('view-hidden', currentSettingsSection !== 'home');
        if (appView) appView.classList.toggle('view-hidden', currentSettingsSection !== 'appearance');
        if (autoView) autoView.classList.toggle('view-hidden', currentSettingsSection !== 'autoscroll');
        if (micView) micView.classList.toggle('view-hidden', currentSettingsSection !== 'mic');
        if (syncView) syncView.classList.toggle('view-hidden', currentSettingsSection !== 'sync');
        if (backBtn) backBtn.classList.toggle('view-hidden', isMain);
        if (titleEl) {
          titleEl.textContent =
            currentSettingsSection === 'home'
              ? 'Tela inicial'
              : currentSettingsSection === 'appearance'
                ? 'Aparência da cifra'
                : currentSettingsSection === 'autoscroll'
                  ? 'Rolagem automática'
                  : currentSettingsSection === 'mic'
                    ? 'Microfone'
                    : currentSettingsSection === 'sync'
                      ? 'Contas e sincronização'
                      : 'Configurações';
        }
      }

      function syncSettingsModalUI() {
        const chk = $('cfg-auto-scroll-open');
        const delayRow = $('cfg-auto-scroll-delay-row');
        const delayVal = $('cfg-delay-val');
        const btnDec = $('btn-cfg-delay-dec');
        const btnInc = $('btn-cfg-delay-inc');
        const catSub = $('cfg-cat-autoscroll-sub');
        const enabled = !!state.autoScrollOnOpen;
        const sec = Number.isFinite(Number(state.autoScrollDelaySec))
          ? Math.max(0, Math.min(30, Math.round(Number(state.autoScrollDelaySec))))
          : 5;
        if (chk) chk.checked = enabled;
        if (delayRow) delayRow.classList.toggle('is-disabled', !enabled);
        if (delayVal) delayVal.textContent = sec + 's';
        if (btnDec) btnDec.disabled = !enabled || sec <= 0;
        if (btnInc) btnInc.disabled = !enabled || sec >= 30;
        if (catSub) {
          catSub.textContent = enabled
            ? (sec === 0 ? 'Ativada · imediato' : `Ativada · ${sec}s de espera`)
            : 'Desativada';
        }

        // Tela inicial preferences
        const hp = state.homePrefs || {
          showRecent: true,
          expandRecentByDefault: false,
          showStyleTabs: true,
          showStageBtn: true,
          playlistsLimit: 3,
          sortMode: 'freq',
        };
        const chkRecent = $('cfg-home-show-recent');
        const chkExpandRecent = $('cfg-home-expand-recent');
        const expandRecentRow = $('cfg-home-expand-recent-row');
        const chkTabs = $('cfg-home-show-tabs');
        const chkStage = $('cfg-home-show-stage');
        const plLimitVal = $('cfg-pl-limit-val');
        const btnPlDec = $('btn-cfg-pl-limit-dec');
        const btnPlInc = $('btn-cfg-pl-limit-inc');
        const btnSortFreq = $('btn-cfg-sort-freq');
        const btnSortAlpha = $('btn-cfg-sort-alpha');
        const showRecent = hp.showRecent !== false;
        const plLimit = Math.max(1, Math.min(10, Math.round(Number(hp.playlistsLimit) || 3)));
        const sortMode = hp.sortMode === 'alpha' ? 'alpha' : 'freq';

        if (chkRecent) chkRecent.checked = showRecent;
        if (chkExpandRecent) {
          chkExpandRecent.checked = !!hp.expandRecentByDefault;
          chkExpandRecent.disabled = !showRecent;
        }
        if (expandRecentRow) expandRecentRow.classList.toggle('is-disabled', !showRecent);
        if (chkTabs) chkTabs.checked = hp.showStyleTabs !== false;
        if (chkStage) chkStage.checked = hp.showStageBtn !== false;
        if (plLimitVal) plLimitVal.textContent = String(plLimit);
        if (btnPlDec) btnPlDec.disabled = plLimit <= 1;
        if (btnPlInc) btnPlInc.disabled = plLimit >= 10;
        if (btnSortFreq) btnSortFreq.classList.toggle('active', sortMode === 'freq');
        if (btnSortAlpha) btnSortAlpha.classList.toggle('active', sortMode === 'alpha');

        // Contas e sincronização
        const sp = state.syncPrefs || {
          autoSyncOnEdit: true,
          syncOnOpen: true,
          syncOnResume: true,
          includePrefsInBackup: true,
          showSyncToast: true
        };
        const syncAccName = $('cfg-sync-account-name');
        const syncLastEl = $('cfg-sync-last-sync');
        const syncPill = $('cfg-sync-status-pill');
        const btnSyncNow = $('btn-cfg-sync-now');
        const btnSyncOpenAcc = $('btn-cfg-sync-open-account');
        const hasToken = !!(gdriveState.accessToken && Date.now() < gdriveState.expiresAt - 15000);
        const hasAccount = !!(hasToken || gdriveState.userEmail);

        if (syncAccName) {
          syncAccName.textContent = hasAccount
            ? (gdriveState.userName || gdriveState.userEmail || 'Conta Google')
            : 'Nenhuma conta conectada';
        }
        if (syncLastEl) {
          syncLastEl.textContent = `Última sincronização: ${formatLastSyncDateTime(gdriveState.lastSyncAt)}`;
        }
        if (syncPill) {
          syncPill.textContent = hasToken ? 'Ativado' : (hasAccount ? 'Expirada' : 'Desativado');
          syncPill.classList.toggle('is-on', hasToken);
        }
        if (btnSyncNow) btnSyncNow.classList.toggle('view-hidden', !hasToken);
        if (btnSyncOpenAcc) btnSyncOpenAcc.textContent = hasAccount ? 'Gerenciar' : 'Conectar conta';

        const chkAutoEdit = $('cfg-sync-auto-edit');
        const chkOnOpen = $('cfg-sync-on-open');
        const chkOnResume = $('cfg-sync-on-resume');
        const chkIncludePrefs = $('cfg-sync-include-prefs');
        const chkShowToast = $('cfg-sync-show-toast');
        if (chkAutoEdit) chkAutoEdit.checked = sp.autoSyncOnEdit !== false;
        if (chkOnOpen) chkOnOpen.checked = sp.syncOnOpen !== false;
        if (chkOnResume) chkOnResume.checked = sp.syncOnResume !== false;
        if (chkIncludePrefs) chkIncludePrefs.checked = sp.includePrefsInBackup !== false;
        if (chkShowToast) chkShowToast.checked = sp.showSyncToast !== false;

        // Microfone
        const mp = state.micPrefs || loadMicPrefs();
        const sens = Math.max(1, Math.min(10, Math.round(Number(mp.sensitivity) || 6)));
        const a4 = Math.max(430, Math.min(450, Math.round(Number(mp.a4Freq) || 440)));
        const sensRange = $('cfg-mic-sens');
        const sensVal = $('cfg-mic-sens-val');
        const chkRaw = $('cfg-mic-raw-audio');
        const chkGate = $('cfg-mic-ambient-gate');
        const chkSmooth = $('cfg-mic-smooth-tuner');
        const a4Val = $('cfg-mic-a4-val');
        const btnA4Dec = $('btn-cfg-mic-a4-dec');
        const btnA4Inc = $('btn-cfg-mic-a4-inc');
        if (sensRange) sensRange.value = String(sens);
        if (sensVal) sensVal.textContent = `${sens}/10`;
        if (chkRaw) chkRaw.checked = mp.disableNoiseSuppression !== false;
        if (chkGate) chkGate.checked = mp.ambientGate !== false;
        if (chkSmooth) chkSmooth.checked = mp.smoothTuner !== false;
        if (a4Val) a4Val.textContent = `${a4}Hz`;
        if (btnA4Dec) btnA4Dec.disabled = a4 <= 430;
        if (btnA4Inc) btnA4Inc.disabled = a4 >= 450;

        // Aparência da cifra
        const curSize = state.fontSize || DEFAULT_FONT_SIZE;
        const curWeight = state.fontWeight || DEFAULT_FONT_WEIGHT;
        const curFamily = state.fontFamily || 'roboto';
        const cfgPrev = $('cfg-cifra-preview');
        if (cfgPrev) {
          cfgPrev.style.fontSize = Math.min(20, Math.max(11, curSize * 0.85)) + 'px';
          cfgPrev.style.fontWeight = String(curWeight);
        }
        const cfgSizeSlider = $('cfg-font-size-slider');
        const cfgSizeVal = $('cfg-font-size-val');
        const cfgWeightSlider = $('cfg-font-weight-slider');
        const cfgWeightVal = $('cfg-font-weight-val');
        if (cfgSizeSlider) cfgSizeSlider.value = String(curSize);
        if (cfgSizeVal) cfgSizeVal.textContent = formatPxLabel(curSize);
        if (cfgWeightSlider) cfgWeightSlider.value = String(curWeight);
        if (cfgWeightVal) cfgWeightVal.textContent = String(curWeight);

        document.querySelectorAll('#cfg-font-grid [data-cifra-font]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.cifraFont === curFamily);
        });
        ['lyrics', 'chords', 'sections'].forEach(t => {
          const dot = $('cfg-dot-color-' + t);
          if (dot) dot.style.background = getEffectiveColorForTarget(t);
        });
        document.querySelectorAll('[data-cfg-color-target]').forEach(btn => {
          const isAct = btn.dataset.cfgColorTarget === state.activeColorTarget;
          btn.classList.toggle('active', isAct);
          btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        const cfgSwRow = $('cfg-font-swatches-row');
        if (cfgSwRow) {
          const curHex = getEffectiveColorForTarget(state.activeColorTarget).toLowerCase();
          cfgSwRow.innerHTML = FONT_COLOR_PALETTE.map(hex => `
            <button type="button" class="font-swatch-btn ${curHex === hex.toLowerCase() ? 'active' : ''}" data-cfg-swatch="${hex}" style="background:${hex};" aria-label="Cor ${hex}" title="${hex}"></button>
          `).join('') + `
            <label class="font-swatch-custom" title="Escolher cor personalizada" aria-label="Cor personalizada">
              <input type="color" id="cfg-font-color-custom" value="${curHex.length === 7 ? curHex : '#ffffff'}" />
            </label>
          `;
          cfgSwRow.querySelectorAll('[data-cfg-swatch]').forEach(btn => {
            btn.addEventListener('click', () => {
              setReaderTargetColor(state.activeColorTarget, btn.dataset.cfgSwatch);
              syncSettingsModalUI();
            });
          });
          const customInp = $('cfg-font-color-custom');
          if (customInp) {
            customInp.addEventListener('input', (e) => {
              setReaderTargetColor(state.activeColorTarget, e.target.value);
              syncSettingsModalUI();
            });
          }
        }
      }

      function openSettingsModal(initialSection) {
        setSettingsSection(initialSection || 'main');
        syncSettingsModalUI();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        if (modal) modal.classList.add('open');
        if (bd) bd.classList.add('open');
      }

      function closeSettingsModal() {
        stopCfgMicTest();
        const modal = $('settings-modal');
        const bd = $('settings-backdrop');
        if (modal) modal.classList.remove('open');
        if (bd) bd.classList.remove('open');
      }

      if ($('btn-cfg-cat-home')) {
        $('btn-cfg-cat-home').addEventListener('click', () => {
          setSettingsSection('home');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-appearance')) {
        $('btn-cfg-cat-appearance').addEventListener('click', () => {
          setSettingsSection('appearance');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-autoscroll')) {
        $('btn-cfg-cat-autoscroll').addEventListener('click', () => {
          setSettingsSection('autoscroll');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-mic')) {
        $('btn-cfg-cat-mic').addEventListener('click', () => {
          setSettingsSection('mic');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-cat-sync')) {
        $('btn-cfg-cat-sync').addEventListener('click', () => {
          setSettingsSection('sync');
          syncSettingsModalUI();
        });
      }
      if ($('btn-cfg-back')) {
        $('btn-cfg-back').addEventListener('click', () => {
          setSettingsSection('main');
          syncSettingsModalUI();
        });
      }

      // Listeners da categoria Microfone
      const applyMicPrefChange = (patch, toastMsg) => {
        state.micPrefs = Object.assign({}, state.micPrefs || loadMicPrefs(), patch);
        saveMicPrefs();
        syncSettingsModalUI();
        if (toastMsg) showToast(toastMsg, 'info');
      };
      if ($('btn-cfg-mic-test')) {
        $('btn-cfg-mic-test').addEventListener('click', () => startCfgMicTest());
      }
      if ($('cfg-mic-sens')) {
        $('cfg-mic-sens').addEventListener('input', (e) => {
          const val = Math.max(1, Math.min(10, Math.round(Number(e.target.value) || 6)));
          applyMicPrefChange({ sensitivity: val });
        });
      }
      if ($('cfg-mic-raw-audio')) {
        $('cfg-mic-raw-audio').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange(
            { disableNoiseSuppression: on },
            on ? 'Cancelamento de ruído desativado (áudio puro para instrumentos).' : 'Filtros padrão do sistema ativados.'
          );
        });
      }
      if ($('cfg-mic-ambient-gate')) {
        $('cfg-mic-ambient-gate').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange({ ambientGate: on }, on ? 'Filtro de ruído ambiente ativado.' : 'Filtro de ruído ambiente desativado.');
        });
      }
      if ($('cfg-mic-smooth-tuner')) {
        $('cfg-mic-smooth-tuner').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyMicPrefChange({ smoothTuner: on }, on ? 'Estabilização do ponteiro ativada.' : 'Modo de resposta rápida ativado.');
        });
      }
      const updateMicA4 = (delta) => {
        const cur = Math.round(Number((state.micPrefs && state.micPrefs.a4Freq) || 440));
        const next = Math.max(430, Math.min(450, cur + delta));
        applyMicPrefChange({ a4Freq: next });
      };
      if ($('btn-cfg-mic-a4-dec')) {
        $('btn-cfg-mic-a4-dec').addEventListener('click', () => updateMicA4(-1));
      }
      if ($('btn-cfg-mic-a4-inc')) {
        $('btn-cfg-mic-a4-inc').addEventListener('click', () => updateMicA4(1));
      }

      // Listeners da categoria Aparência da cifra
      if ($('cfg-font-grid')) {
        $('cfg-font-grid').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-cifra-font]');
          if (!btn) return;
          applyFontFamily(btn.dataset.cifraFont);
          saveFontPrefs();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
        });
      }
      if ($('cfg-font-size-slider')) {
        $('cfg-font-size-slider').addEventListener('input', (e) => {
          applyFontSize(parseFloat(e.target.value), false);
        });
        $('cfg-font-size-slider').addEventListener('change', (e) => {
          applyFontSize(parseFloat(e.target.value), true);
        });
      }
      if ($('cfg-font-weight-slider')) {
        $('cfg-font-weight-slider').addEventListener('input', (e) => {
          applyFontWeight(parseInt(e.target.value, 10));
          syncSettingsModalUI();
        });
      }
      document.querySelectorAll('[data-cfg-color-target]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.activeColorTarget = btn.dataset.cfgColorTarget;
          syncSettingsModalUI();
        });
      });
      if ($('btn-cfg-appearance-reset')) {
        $('btn-cfg-appearance-reset').addEventListener('click', () => {
          state.fontSize = DEFAULT_FONT_SIZE;
          state.fontWeight = DEFAULT_FONT_WEIGHT;
          state.fontColors = { lyrics: '', chords: '', sections: '' };
          applyFontFamily('roboto');
          applyReaderColors();
          saveFontPrefs();
          syncFontPop();
          syncSettingsModalUI();
          if (!$('reader-view').classList.contains('view-hidden')) renderReader();
          showToast('Aparência da cifra restaurada!', 'success');
        });
      }

      // Listeners da categoria Contas e sincronização
      const applySyncPrefChange = (patch, toastMsg) => {
        state.syncPrefs = Object.assign({}, state.syncPrefs || loadSyncPrefs(), patch);
        saveSyncPrefs();
        syncSettingsModalUI();
        if (toastMsg) showToast(toastMsg, 'info');
      };
      if ($('btn-cfg-sync-open-account')) {
        $('btn-cfg-sync-open-account').addEventListener('click', () => {
          closeSettingsModal();
          openAccountModal();
        });
      }
      if ($('btn-cfg-sync-now')) {
        $('btn-cfg-sync-now').addEventListener('click', async () => {
          showToast('Sincronizando com o Google Drive...', 'info');
          const ok = await pushToGoogleDriveNow(true);
          if (!ok && hasValidGoogleToken()) {
            await syncFromGoogleDrive(true);
          }
          syncSettingsModalUI();
        });
      }
      if ($('cfg-sync-auto-edit')) {
        $('cfg-sync-auto-edit').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ autoSyncOnEdit: on }, on ? 'Sincronização automática a cada ajuste ativada.' : 'Sincronização automática pausada (use Sincronizar agora).');
        });
      }
      if ($('cfg-sync-on-open')) {
        $('cfg-sync-on-open').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ syncOnOpen: on }, on ? 'Sincronização ao abrir ativada.' : 'Sincronização ao abrir desativada.');
        });
      }
      if ($('cfg-sync-on-resume')) {
        $('cfg-sync-on-resume').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ syncOnResume: on }, on ? 'Atualização ao voltar para o app ativada.' : 'Atualização ao voltar para o app desativada.');
        });
      }
      if ($('cfg-sync-include-prefs')) {
        $('cfg-sync-include-prefs').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ includePrefsInBackup: on }, on ? 'Configurações incluídas no backup do Drive.' : 'Backup salvará apenas cifras e playlists.');
        });
      }
      if ($('cfg-sync-show-toast')) {
        $('cfg-sync-show-toast').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applySyncPrefChange({ showSyncToast: on }, on ? 'Notificações de sincronização ativadas.' : 'Sincronização silenciosa ativada.');
        });
      }

      // Listeners da categoria Tela inicial
      const applyHomePrefChange = (patch, toastMsg) => {
        state.homePrefs = Object.assign({}, state.homePrefs || loadHomePrefs(), patch);
        saveHomePrefs();
        syncSettingsModalUI();
        renderHome();
        if (toastMsg) showToast(toastMsg, 'info');
      };
      if ($('cfg-home-show-recent')) {
        $('cfg-home-show-recent').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyHomePrefChange({ showRecent: on }, on ? '"Últimas tocadas" visível na tela inicial.' : '"Últimas tocadas" oculto na tela inicial.');
        });
      }
      if ($('cfg-home-expand-recent')) {
        $('cfg-home-expand-recent').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          state.recentSongsExpanded = on;
          applyHomePrefChange({ expandRecentByDefault: on }, on ? '"Últimas tocadas" expandido em 2 colunas.' : '"Últimas tocadas" em modo compacto.');
        });
      }
      if ($('cfg-home-show-tabs')) {
        $('cfg-home-show-tabs').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          if (!on) state.homeTab = 'all';
          applyHomePrefChange({ showStyleTabs: on }, on ? 'Barra de estilos visível.' : 'Barra de estilos oculta.');
        });
      }
      if ($('cfg-home-show-stage')) {
        $('cfg-home-show-stage').addEventListener('change', (e) => {
          const on = !!e.target.checked;
          applyHomePrefChange({ showStageBtn: on }, on ? 'Botão "Modo Palco" visível.' : 'Botão "Modo Palco" oculto.');
        });
      }
      const updatePlaylistsLimit = (delta) => {
        const cur = Math.round(Number((state.homePrefs && state.homePrefs.playlistsLimit) || 3));
        const next = Math.max(1, Math.min(10, cur + delta));
        state.playlistsExpanded = false;
        applyHomePrefChange({ playlistsLimit: next });
      };
      if ($('btn-cfg-pl-limit-dec')) {
        $('btn-cfg-pl-limit-dec').addEventListener('click', () => updatePlaylistsLimit(-1));
      }
      if ($('btn-cfg-pl-limit-inc')) {
        $('btn-cfg-pl-limit-inc').addEventListener('click', () => updatePlaylistsLimit(1));
      }
      if ($('btn-cfg-sort-freq')) {
        $('btn-cfg-sort-freq').addEventListener('click', () => {
          applyHomePrefChange({ sortMode: 'freq' }, 'Ordenação por mais usadas.');
        });
      }
      if ($('btn-cfg-sort-alpha')) {
        $('btn-cfg-sort-alpha').addEventListener('click', () => {
          applyHomePrefChange({ sortMode: 'alpha' }, 'Ordenação alfabética (A–Z).');
        });
      }

      if ($('drawer-settings')) {
        $('drawer-settings').addEventListener('click', () => {
          closeSideDrawer();
          openSettingsModal();
        });
      }
      if ($('btn-close-settings-modal')) {
        $('btn-close-settings-modal').addEventListener('click', closeSettingsModal);
      }
      if ($('settings-backdrop')) {
        $('settings-backdrop').addEventListener('click', closeSettingsModal);
      }
      if ($('cfg-auto-scroll-open')) {
        syncSettingsModalUI();
        $('cfg-auto-scroll-open').addEventListener('change', (e) => {
          state.autoScrollOnOpen = !!e.target.checked;
          try {
            localStorage.setItem('ciframaster_auto_scroll_on_open', state.autoScrollOnOpen ? '1' : '0');
          } catch (err) {}
          syncSettingsModalUI();
          showToast(state.autoScrollOnOpen ? 'Rolagem automática ao abrir ativada.' : 'Rolagem automática ao abrir desativada.');
        });
      }
      const updateAutoScrollDelay = (delta) => {
        const cur = Number.isFinite(Number(state.autoScrollDelaySec)) ? Math.round(Number(state.autoScrollDelaySec)) : 5;
        const next = Math.max(0, Math.min(30, cur + delta));
        state.autoScrollDelaySec = next;
        try {
          localStorage.setItem('ciframaster_auto_scroll_delay', String(next));
        } catch (err) {}
        syncSettingsModalUI();
      };
      if ($('btn-cfg-delay-dec')) {
        $('btn-cfg-delay-dec').addEventListener('click', () => updateAutoScrollDelay(-1));
      }
      if ($('btn-cfg-delay-inc')) {
        $('btn-cfg-delay-inc').addEventListener('click', () => updateAutoScrollDelay(1));
      }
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

      // Busca unificada da home (tela cheia, sem contornos).
      // Estados: 'top' = campo vazio (mais acessadas do dia) · 'typing' = autopreenchimento · 'results' = resultados.
      let homeSearchOnlineItems = [];
      let homeSearchOnlineMessage = '';
      let homeTopExpanded = false;
      let homeSelectedStyle = '';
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

      function enterRepertoireSearchMode() {
        $('home-view').classList.add('is-repertoire-searching');
        $('home-search-backdrop').classList.remove('view-hidden');
        $('home-cancel-search').classList.remove('view-hidden');
        $('home-search').setAttribute('aria-expanded', 'true');
      }

      function exitRepertoireSearchMode(clearInput) {
        beginHomeSearchRequest();
        cancelHomeSuggest();
        $('home-view').classList.remove('is-repertoire-searching');
        $('home-search-backdrop').classList.add('view-hidden');
        $('home-cancel-search').classList.add('view-hidden');
        $('home-search').setAttribute('aria-expanded', 'false');
        const popup = $('home-search-popup');
        popup.classList.add('view-hidden');
        popup.innerHTML = '';
        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = '';
        homeTopExpanded = false;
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

      function homeOnlineRowsHtml(items, withRank, showSource) {
        return items.slice(0, 20).map((item, idx) => {
          const sourceLabel = showSource ? getHomeSourceLabel(item) : '';
          return `
            <button type="button" class="rep-popup-item" role="option" data-nav data-act="online" data-idx="${idx}">
              ${withRank ? `<span class="rep-popup-rank">${idx + 1}</span>` : ''}
              <div class="rep-popup-text">
                <div class="rep-popup-main">${escapeHtml(item.title)}</div>
                <div class="rep-popup-sub">${escapeHtml(item.artist || 'Artista não informado')}</div>
              </div>
              <div class="rep-popup-meta">
                ${sourceLabel ? `<span class="rep-popup-source">${escapeHtml(sourceLabel)}</span>` : ''}
                ${item.key ? `<span class="key-badge">${escapeHtml(item.key)}</span>` : ''}
              </div>
            </button>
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
        const header = document.querySelector('#home-view .home-header');
        if (header) popup.style.setProperty('--search-top', Math.round(header.getBoundingClientRect().bottom) + 'px');
        const prevScroll = popup.scrollTop;
        let html = '';

        if (homeSearchMode === 'style' && homeSelectedStyle) {
          const body = homeSearchOnlineItems.length
            ? homeOnlineRowsHtml(homeSearchOnlineItems, true, false)
            : `<div class="rep-popup-empty">${escapeHtml(homeSearchOnlineMessage || 'Nenhuma cifra encontrada neste estilo.')}</div>`;
          html = `
            <section aria-label="${escapeHtml(homeSelectedStyle)}">
              <div class="rep-style-view-head">
                <div class="rep-style-view-left">
                  <button type="button" class="rep-style-back-btn" data-act="style-back" aria-label="Voltar">
                    <svg class="ico-svg ico-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    Voltar
                  </button>
                  <span class="rep-style-view-title">${escapeHtml(homeSelectedStyle)}</span>
                </div>
                <span class="rep-style-view-sub">Mais acessadas</span>
              </div>
              ${body}
            </section>
          `;
        } else if (!q || homeSearchMode === 'top') {
          const totalTop = homeSearchOnlineItems.length;
          const canToggleTop = totalTop > 5;
          const isExpandedTop = canToggleTop && homeTopExpanded;
          const visibleTop = isExpandedTop ? homeSearchOnlineItems : homeSearchOnlineItems.slice(0, 5);
          const body = visibleTop.length
            ? homeOnlineRowsHtml(visibleTop, true)
            : `<div class="rep-popup-empty">${escapeHtml(homeSearchOnlineMessage || 'Nenhuma música encontrada.')}</div>`;

          const styleCardsHtml = !isExpandedTop ? `
            <section class="rep-popup-styles-section" aria-label="Estilos musicais">
              <div class="rep-popup-section-title">Estilos musicais</div>
              <div class="rep-style-grid">
                ${HOME_STYLE_CARDS.map(st => `
                  <button type="button" class="rep-style-card" data-act="style-card" data-style="${escapeHtml(st.name)}">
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
            </section>
          ` : '';

          html = `
            <section aria-label="Mais acessadas hoje">
              ${isExpandedTop ? `
                <div class="rep-popup-section-head">
                  <div class="rep-popup-section-title">Mais acessadas hoje</div>
                  <button type="button" class="rep-popup-toggle-btn rep-popup-toggle-btn-top is-expanded" data-act="toggle-top-more" aria-expanded="true">Ver menos</button>
                </div>
              ` : `
                <div class="rep-popup-section-title">Mais acessadas hoje</div>
              `}
              ${body}
              ${canToggleTop ? `
                <div class="rep-popup-more-wrap">
                  <button type="button" class="rep-popup-toggle-btn ${isExpandedTop ? 'is-expanded' : ''}" data-act="toggle-top-more" aria-expanded="${isExpandedTop ? 'true' : 'false'}">
                    ${isExpandedTop ? 'Ver menos' : 'Ver mais'}
                  </button>
                </div>
              ` : ''}
            </section>
            ${styleCardsHtml}`;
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
        homeSearchAbort = new AbortController();
        try {
          const resp = await fetch(`/api/search?q=${encodeURIComponent(query)}&source=Todos`, {
            signal: homeSearchAbort.signal
          });
          if (!resp.ok) throw new Error('Servidor de busca indisponível');
          const data = await resp.json();
          if (requestId !== homeSearchRequestId) return;
          homeSearchOnlineItems = prioritizeCifraClubResults(Array.isArray(data.results) ? data.results : []);
          homeSearchOnlineMessage = homeSearchOnlineItems.length ? '' : 'Nenhum resultado encontrado.';
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          if (requestId !== homeSearchRequestId) return;
          const qn = homeNorm(query);
          const fallbackMatches = HOME_TOP_FALLBACK.filter(item =>
            homeNorm(item.title).includes(qn) ||
            homeNorm(item.artist).includes(qn) ||
            homeNorm(item.style).includes(qn)
          );
          homeSearchOnlineItems = prioritizeCifraClubResults(fallbackMatches);
          homeSearchOnlineMessage = homeSearchOnlineItems.length ? '' : 'Nenhum resultado encontrado.';
        } finally {
          if (requestId === homeSearchRequestId) {
            homeSearchAbort = null;
            renderRepertoireSearchPopup();
          }
        }
      }

      function runHomeSearch(query) {
        const q = (query || '').trim();
        if (!q) return;
        cancelHomeSuggest();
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

      async function loadHomeStyleSongs(styleName) {
        const st = (styleName || '').trim();
        if (!st) return;
        cancelHomeSuggest();
        enterRepertoireSearchMode();
        $('home-search').value = '';
        state.searchQuery = '';
        homeSelectedStyle = st;
        homeSearchMode = 'style';
        const requestId = beginHomeSearchRequest();

        if (Array.isArray(homeStyleCache[st]) && homeStyleCache[st].length > 0) {
          homeSearchOnlineItems = homeStyleCache[st];
          homeSearchOnlineMessage = '';
          renderRepertoireSearchPopup();
          $('home-search-popup').scrollTop = 0;
          return;
        }

        homeSearchOnlineItems = [];
        homeSearchOnlineMessage = `Carregando cifras de ${st}...`;
        renderRepertoireSearchPopup();
        $('home-search-popup').scrollTop = 0;
        homeSearchAbort = new AbortController();
        try {
          const resp = await fetch(`/api/style?name=${encodeURIComponent(st)}`, { signal: homeSearchAbort.signal });
          if (!resp.ok) throw new Error('Falha ao carregar estilo');
          const data = await resp.json();
          if (requestId !== homeSearchRequestId) return;
          const results = Array.isArray(data.results) ? data.results : [];
          if (results.length) {
            homeStyleCache[st] = results;
            homeSearchOnlineItems = results;
            homeSearchOnlineMessage = '';
          } else {
            const fb = HOME_STYLE_TOP_FALLBACK[st] || [];
            homeSearchOnlineItems = fb;
            homeSearchOnlineMessage = fb.length ? '' : 'Nenhuma cifra encontrada neste estilo.';
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          if (requestId !== homeSearchRequestId) return;
          const fb = HOME_STYLE_TOP_FALLBACK[st] || [];
          homeSearchOnlineItems = fb;
          homeSearchOnlineMessage = fb.length ? '' : 'Nenhuma cifra encontrada neste estilo.';
        } finally {
          if (requestId === homeSearchRequestId) {
            homeSearchAbort = null;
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
          const results = Array.isArray(data.results) ? data.results : [];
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
          exitRepertoireSearchMode(true);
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
          renderRepertoireSearchPopup();
        } else if (act === 'style-card') {
          const styleName = el.dataset.style || '';
          if (!styleName) return;
          $('home-search').blur();
          loadHomeStyleSongs(styleName);
        } else if (act === 'style-back') {
          homeSelectedStyle = '';
          loadHomeTopSongs();
        } else if (act === 'online') {
          const item = homeSearchOnlineItems[parseInt(el.dataset.idx, 10)];
          if (item && item.url) {
            const metaWithStyle = (homeSearchMode === 'style' && homeSelectedStyle && !item.style)
              ? { ...item, style: homeSelectedStyle }
              : item;
            loadOnlineCifraByUrl(item.url, metaWithStyle);
          } else if (item) {
            const localSong = state.songs.find(s => homeNorm(s.title) === homeNorm(item.title));
            if (localSong) {
              exitRepertoireSearchMode(true);
              openSongAsPlayer(localSong.id, null, 0);
            } else {
              showToast(`Exemplo: ${item.title} — ${item.artist}`);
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

      $('home-cancel-search').addEventListener('click', () => {
        $('home-search').blur();
        exitRepertoireSearchMode(true);
      });
      $('home-search-backdrop').addEventListener('click', () => {
        $('home-search').blur();
        exitRepertoireSearchMode(true);
      });
      document.addEventListener('click', (e) => {
        if (e.target.closest('#online-preview-modal')) return;
        if (!e.target.closest('#home-search-wrap') && $('home-view').classList.contains('is-repertoire-searching')) {
          exitRepertoireSearchMode(true);
        }
      });

      // Reader controls
      $('btn-back-home').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeReader(true);
      });
      if ($('btn-dock-home')) {
        $('btn-dock-home').addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          closeReader(true);
        });
      }
      $('cifra-content').addEventListener('click', (e) => {
        const el = e.target.closest('.chord-clickable');
        if (!el) return;
        if (state.micScrollEnabled) { micResyncToChord(el); return; }
        const lineIdx = parseInt(el.dataset.line, 10);
        const occIdx = parseInt(el.dataset.occ, 10);
        const chord = el.dataset.chord || el.textContent.trim();
        openChordModal(lineIdx, occIdx, chord);
      });
      $('btn-close-chord-modal').addEventListener('click', () => closeChordModal());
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
      let pendingInlineTap = null;

      {
        $('btn-open-capo-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('capo'); });
        $('btn-open-key-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('key'); });
        $('btn-open-scroll-pop').addEventListener('click', (e) => { e.stopPropagation(); toggleCtrlPop('scroll'); });
        $('btn-close-capo-pop').addEventListener('click', closeCtrlPops);
        $('btn-close-key-pop').addEventListener('click', closeCtrlPops);
        $('ctrl-pop-backdrop').addEventListener('click', closeCtrlPops);
        $('btn-key-cancel').addEventListener('click', cancelCtrlPopChanges);
        $('btn-key-reset-icon').addEventListener('click', restoreLiveKey);
        $('btn-capo-cancel').addEventListener('click', cancelCtrlPopChanges);
        $('btn-capo-reset-icon').addEventListener('click', restoreLiveCapo);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCtrlPops(); });
      }

      $('btn-edit-current').addEventListener('click', (e) => {
        e.stopPropagation();
        stopAutoScroll();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        hideInlineTapUI();
        closeCtrlPops();
        if (state.directEditMode) {
          setDirectEditMode(null, true);
        } else {
          setDirectEditMode('lyrics');
        }
      });

      if ($('btn-reader-zoom-down')) {
        $('btn-reader-zoom-down').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) - 1, true);
          showFontLivePill(formatPxLabel(state.fontSize));
        });
      }
      if ($('btn-reader-zoom-up')) {
        $('btn-reader-zoom-up').addEventListener('click', (e) => {
          e.stopPropagation();
          applyFontSize((state.fontSize || DEFAULT_FONT_SIZE) + 1, true);
          showFontLivePill(formatPxLabel(state.fontSize));
        });
      }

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

      $('btn-pencil-font').addEventListener('click', (e) => {
        e.stopPropagation();
        openCtrlPop('font');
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
        showToast('Fonte e cores restauradas');
      });
      $('btn-close-font-pop').addEventListener('click', closeCtrlPops);

      $('btn-pencil-lyrics').addEventListener('click', (e) => {
        e.stopPropagation();
        hidePencilPopups();
        setDirectEditMode('lyrics');
      });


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
        if (!e.target.closest('#inline-tap-pills') && !e.target.closest('#inline-chord-picker') && !e.target.closest('.cifra-row-block') && !((state.directEditMode && e.target.closest('#reader-scroll-area')) || (onlineDirectEditing && e.target.closest('#online-prev-content')))) {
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
          goToPlaylistTrack(state.shuffleOrder[state.shufflePos], true);
        } else {
          goToPlaylistTrack(state.currentPlaylistIndex - 1);
        }
      }
      function triggerPlaylistNext() {
        if (state.shuffleEnabled && state.currentPlaylistId) {
          const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
          const validSongs = pl ? pl.songIds.map(id => state.songs.find(s => s.id === id)).filter(Boolean) : [];
          const nextIdx = getNextShuffleIndex(validSongs.length);
          if (nextIdx !== -1 && validSongs[nextIdx]) {
            showToast(`Aleatório → ${validSongs[nextIdx].title}`);
            goToPlaylistTrack(nextIdx, true);
          }
        } else {
          goToPlaylistTrack(state.currentPlaylistIndex + 1);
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
        state.liveKey = origKey;
        state.liveCapo = origCapo;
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
        showToast(`Salvo: "${song.title}" em ${song.key}${song.capo > 0 ? ' (Capo ' + song.capo + 'ª)' : ''}`);
      }
      $('btn-save-live-key').addEventListener('click', handleBottomSave);
      $('btn-key-save').addEventListener('click', handleBottomSave);
      $('btn-capo-save').addEventListener('click', handleBottomSave);

      $('btn-toggle-scroll').addEventListener('click', () => {
        const isAutoMode = $('btn-mode-auto') && $('btn-mode-auto').classList.contains('active');
        if (isAutoMode) {
          if (state.micScrollEnabled) stopMicAutoScroll(false);
          else toggleMicAutoScroll();
          return;
        }
        if (state.isScrolling) stopAutoScroll();
        else startAutoScroll(true);
      });
            $('btn-mode-padrao').addEventListener('click', () => {
        if (state.micScrollEnabled) stopMicAutoScroll(false);
        setScrollModeUI(false);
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
          showToast(state.micSkipIntroSolos ? 'Intro e solos serão ignorados.' : 'Intro e solos incluídos na rolagem.');
        });
      }
      if ($('btn-auto-strict-seq')) {
        $('btn-auto-strict-seq').addEventListener('click', (e) => {
          e.stopPropagation();
          state.micStrictSeq = !state.micStrictSeq;
          try { localStorage.setItem('ciframaster_mic_strict_seq', state.micStrictSeq ? '1' : '0'); } catch (err) {}
          syncAutoScrollOptsUI();
          showToast(state.micStrictSeq ? 'Sequência estrita ativada (não pula acordes).' : 'Recuperação de 1 acorde ativada.');
        });
      }
      syncStageModeUI();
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
          if (!state.stageMode) stopStageNextCountdown();
          syncStageWakeLock();
          syncStageModeUI();
          showToast(state.stageMode ? `Modo Palco ativado (${state.stageDelaySec}s).` : 'Modo Palco desativado.');
        });
      }
      if ($('btn-stage-delay-down')) {
        $('btn-stage-delay-down').addEventListener('click', (e) => {
          e.stopPropagation();
          setStageDelaySec(state.stageDelaySec - 1);
        });
      }
      if ($('btn-stage-delay-up')) {
        $('btn-stage-delay-up').addEventListener('click', (e) => {
          e.stopPropagation();
          setStageDelaySec(state.stageDelaySec + 1);
        });
      }
      if ($('btn-stage-wait-scroll')) {
        $('btn-stage-wait-scroll').addEventListener('click', () => {
          state.stageWaitBeforeScroll = !state.stageWaitBeforeScroll;
          try { localStorage.setItem('ciframaster_stage_wait_scroll', state.stageWaitBeforeScroll ? '1' : '0'); } catch (err) {}
          syncStageModeUI();
        });
      }
      if ($('btn-stage-start-min')) {
        $('btn-stage-start-min').addEventListener('click', () => {
          state.stageStartMinimized = !state.stageStartMinimized;
          try { localStorage.setItem('ciframaster_stage_start_min', state.stageStartMinimized ? '1' : '0'); } catch (err) {}
          syncStageModeUI();
        });
      }
      if ($('btn-stage-keep-awake')) {
        $('btn-stage-keep-awake').addEventListener('click', () => {
          state.stageKeepAwake = !state.stageKeepAwake;
          try { localStorage.setItem('ciframaster_stage_keep_awake', state.stageKeepAwake ? '1' : '0'); } catch (err) {}
          syncStageWakeLock();
          syncStageModeUI();
        });
      }
      if ($('btn-stage-loop-pl')) {
        $('btn-stage-loop-pl').addEventListener('click', () => {
          state.stageLoopPlaylist = !state.stageLoopPlaylist;
          try { localStorage.setItem('ciframaster_stage_loop', state.stageLoopPlaylist ? '1' : '0'); } catch (err) {}
          syncStageModeUI();
        });
      }
      if ($('btn-stage-show-zoom')) {
        $('btn-stage-show-zoom').addEventListener('click', () => {
          state.stageShowZoomBtns = state.stageShowZoomBtns === false ? true : false;
          try { localStorage.setItem('ciframaster_stage_show_zoom', state.stageShowZoomBtns ? '1' : '0'); } catch (err) {}
          syncStageModeUI();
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
      $('scroll-speed').addEventListener('input', (e) => setScrollSpeed(e.target.value));
      $('btn-mini-speed-down').addEventListener('click', () => setScrollSpeed(state.scrollSpeed - 1));
      $('btn-mini-speed-up').addEventListener('click', () => setScrollSpeed(state.scrollSpeed + 1));

      if ($('btn-minimize-scroll')) {
        $('btn-minimize-scroll').addEventListener('click', () => {
          closeCtrlPops();
          syncCountdownBadgePosition();
          $('reader-controls').classList.add('collapsed');
          $('floating-controls-dock').classList.add('visible');
          syncFloatingScrollControls();
          syncMiniExpandScrollButton();
        });
      }
      $('btn-collapse-controls').addEventListener('click', () => {
        state.scrollPausedInDock = false;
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
          stopMicAutoScroll(false);
          setScrollModeUI(true);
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
      $('adj-rename').addEventListener('click', () => {
        const ref = state.selectedChordRef;
        if (!ref) return;
        const lines = $('ed-content').value.split('\n');
        const oldTok = lines[ref.line].slice(ref.start, ref.start + ref.len);
        const nextTok = prompt('Novo acorde:', oldTok);
        if (!nextTok) return;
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
      $('adj-add').addEventListener('click', () => {
        const cur = state.selectedCursor;
        const ref = state.selectedChordRef;
        const targetLine = cur ? cur.line : (ref ? ref.line : 0);
        const targetCol = cur ? cur.col : (ref ? ref.start + ref.len + 2 : 0);
        const chord = prompt(`Qual acorde deseja adicionar (Linha ${targetLine + 1}, Col ${targetCol + 1})?`, 'G');
        if (!chord) return;
        insertChordAtPosition(targetLine, targetCol, chord);
      });

      $('btn-save-song').addEventListener('click', () => {
        const title = $('ed-title').value.trim();
        const artist = $('ed-artist').value.trim();
        const style = $('ed-style').value.trim() || 'Outros';
        const key = $('ed-key').value || 'C';
        const content = $('ed-content').value;
        if (!title || !artist) { showToast('Preencha o título e o artista.'); return; }

        if (state.editingSongId) {
          const song = state.songs.find(s => s.id === state.editingSongId);
          if (song) {
            song.title = title;
            song.artist = artist;
            song.style = style;
            song.key = key;
            song.content = content;
          }
          if (state.currentSongId === state.editingSongId) {
            state.liveKey = key;
            state.liveModified = false;
            renderReader();
          }
        } else {
          state.songs.push({ id: uid('song'), title, artist, style, key, originalKey: key, capo: 0, originalCapo: 0, content, originalContent: content });
        }
        saveData();
        renderHome();
        closeSongModal();
        showToast('Cifra salva com sucesso!');
      });

      $('btn-delete-song').addEventListener('click', () => {
        if (!state.editingSongId) return;
        if (!confirm('Deseja realmente excluir esta cifra?')) return;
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
      $('btn-move-pl-create').addEventListener('click', () => {
        const name = ($('move-pl-new-name').value || '').trim();
        if (!name) { showToast('Digite o nome da nova playlist.'); $('move-pl-new-name').focus(); return; }
        if (!movingSongId) return;
        state.playlists.push({ id: uid('pl'), name, songIds: [movingSongId] });
        saveData();
        closeMoveToPlaylistModal();
        renderHome();
        showToast(`Movida para nova playlist "${name}"!`);
      });

      // Centered playlist popup modal
      $('btn-close-pl-view-modal').addEventListener('click', () => closePlaylistViewModal());
      $('btn-close-pl-view-footer').addEventListener('click', () => closePlaylistViewModal());
      $('playlist-view-modal').addEventListener('click', (e) => {
        if (e.target === $('playlist-view-modal')) closePlaylistViewModal();
      });
      $('btn-pl-view-edit').addEventListener('click', () => {
        const pid = viewingPlaylistId;
        closePlaylistViewModal(true);
        if (pid) openPlaylistModal(pid);
      });

      // Playlist modal
      $('btn-close-pl-modal').addEventListener('click', () => closePlaylistModal());
      $('btn-cancel-pl').addEventListener('click', () => closePlaylistModal());
      $('pl-filter-songs').addEventListener('input', renderPlaylistModalLists);
      $('btn-save-pl').addEventListener('click', () => {
        const name = $('pl-name-input').value.trim();
        if (!name) { showToast('Digite o nome da playlist.'); return; }
        if (state.editingPlaylistId) {
          const pl = state.playlists.find(p => p.id === state.editingPlaylistId);
          if (pl) { pl.name = name; pl.songIds = [...state.plDraftSongIds]; }
        } else {
          state.playlists.push({ id: uid('pl'), name, songIds: [...state.plDraftSongIds] });
        }
        saveData();
        renderHome();
        closePlaylistModal();
        showToast('Playlist salva!');
      });

      // Online search modal & preview pop-up
      $('btn-close-online-modal').addEventListener('click', () => closeOnlineModal());
      $('btn-close-online-preview').addEventListener('click', () => closeOnlinePreviewModal());
      $('btn-back-online-preview').addEventListener('click', () => closeOnlinePreviewModal());
      $('btn-cancel-online-preview').addEventListener('click', () => closeOnlinePreviewModal());
      $('online-preview-modal').addEventListener('click', (e) => {
        if (e.target === $('online-preview-modal')) closeOnlinePreviewModal();
      });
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
      $('online-save-playlist').addEventListener('change', (e) => {
        const val = e.target.value;
        const isNew = val === '__new__';
        $('online-new-playlist-name').classList.toggle('view-hidden', !isNew);
        if (isNew) {
          $('online-new-playlist-name').focus();
        } else {
          try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, val); } catch (err) {}
        }
      });

      $('btn-online-strip-tabs').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        const res = stripTablature(item.content);
        if (res.removed === 0) {
          showToast('Nenhuma tablatura encontrada nesta cifra.');
          return;
        }
        if (onlineDirectEditing) pushOnlineUndoSnapshot(item.content || '');
        item.content = res.text;
        renderOnlinePreviewContent();
        showToast(`${res.removed} linha(s) de tablatura removida(s)!`);
      });

      $('btn-online-strip-intro').addEventListener('click', () => {
        const item = state.selectedOnlineSong;
        if (!item) return;
        const res = stripIntroAndSolos(item.content);
        if (res.removed === 0) {
          showToast('Nenhuma seção de Intro ou Solo encontrada nesta cifra.');
          return;
        }
        if (onlineDirectEditing) pushOnlineUndoSnapshot(item.content || '');
        item.content = res.text;
        renderOnlinePreviewContent();
        showToast(`${res.removed} linha(s) de Intro/Solo removida(s)!`);
      });

      $('btn-online-mode-edit').addEventListener('click', () => {
        enterOnlineDirectEdit();
      });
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
      let onlineTouchMoved = false;
      $('online-prev-content').addEventListener('touchmove', () => {
        onlineTouchMoved = true;
      }, { capture: true, passive: true });
      $('online-prev-content').addEventListener('touchend', (e) => {
        const moved = onlineTouchMoved;
        onlineTouchMoved = false;
        if (moved || !onlineDirectEditing) return;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const hitEl = document.elementFromPoint(t.clientX, t.clientY);
        if (!hitEl || !hitEl.closest('#online-prev-content')) return;
        if (hitEl.closest('#inline-tap-pills') || hitEl.closest('#inline-chord-picker') || hitEl.closest('#direct-chord-mover')) return;
        const chordEl = hitEl.closest('.chord-clickable');
        if (chordEl) {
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
        if (hitEl.closest('.inline-direct-editable')) return;
        const block = hitEl.closest('.cifra-row-block');
        if (block) {
          handleOnlineDirectBlockTap(block, t.clientX, t.clientY);
        }
      }, { capture: true, passive: true });
      $('online-prev-content').addEventListener('click', (e) => {
        if (!onlineDirectEditing) return;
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
        if (e.target.closest('.inline-direct-editable')) return;
        const block = e.target.closest('.cifra-row-block');
        if (block) {
          e.stopPropagation();
          handleOnlineDirectBlockTap(block, e.clientX, e.clientY);
          return;
        }
        // Forward clicks in side margins to nearest block
        const blocks = Array.from($('online-prev-content').querySelectorAll('.cifra-row-block'));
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
      }, true);
      $('online-prev-content').addEventListener('scroll', () => {
        if (onlineDirectEditing && onlineActiveChord) positionOnlineDirectChordMover();
        hideInlineTapUI();
      }, { passive: true });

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
        const plChoice = $('online-save-playlist').value;
        let newPlName = '';
        if (plChoice === '__new__') {
          newPlName = $('online-new-playlist-name').value.trim();
          if (!newPlName) {
            showToast('Digite o nome da nova playlist.');
            $('online-new-playlist-name').focus();
            return;
          }
        }

        const newSongId = uid('song');
        const chosenCapo = Number(item.capo || 0);
        state.songs.push({
          id: newSongId,
          title: item.title,
          artist: item.artist,
          style: folder,
          key: item.key,
          originalKey: item.originalKey || item.key || detectKeyFromContent(item.content),
          capo: chosenCapo,
          originalCapo: chosenCapo,
          content: item.content,
          originalContent: item.content
        });

        let msg = `"${item.title}" salva em ${folder}!`;
        if (plChoice === '__new__') {
          const newPlId = uid('pl');
          state.playlists.push({
            id: newPlId,
            name: newPlName,
            songIds: [newSongId]
          });
          try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, newPlId); } catch (err) {}
          msg = `"${item.title}" salva na nova playlist "${newPlName}"!`;
        } else if (plChoice) {
          const pl = state.playlists.find(p => p.id === plChoice);
          if (pl) {
            pl.songIds.push(newSongId);
            try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, pl.id); } catch (err) {}
            msg = `"${item.title}" adicionada à playlist "${pl.name}"!`;
          }
        } else {
          try { localStorage.setItem(LAST_ONLINE_PLAYLIST_KEY, ''); } catch (err) {}
        }

        saveData();
        renderHome();
        closeOnlinePreviewModal();
        showToast(msg);
      });
    });

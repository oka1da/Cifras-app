'use strict';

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
          id: 'guitar_d',
          instrument: 'Guitarra 6 cordas',
          name: '1 tom abaixo',
          strings: [
            { label: 'D', note: 'D2', freq: 73.42, side: 'left', order: 2, svgIdx: 0 },
            { label: 'G', note: 'G2', freq: 98.00, side: 'left', order: 1, svgIdx: 1 },
            { label: 'C', note: 'C3', freq: 130.81, side: 'left', order: 0, svgIdx: 2 },
            { label: 'F', note: 'F3', freq: 174.61, side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A3', freq: 220.00, side: 'right', order: 1, svgIdx: 4 },
            { label: 'D', note: 'D4', freq: 293.66, side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_dadgad',
          instrument: 'Guitarra 6 cordas',
          name: 'DADGAD',
          strings: [
            { label: 'D', note: 'D2', freq: 73.42, side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: 110.00, side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: 146.83, side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: 196.00, side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A3', freq: 220.00, side: 'right', order: 1, svgIdx: 4 },
            { label: 'D', note: 'D4', freq: 293.66, side: 'right', order: 2, svgIdx: 5 }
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
                  if (typeof cmHaptic === 'function') cmHaptic(12);
                }
                renderTunerControls();
                if (!tunerState.donePopupShown && tunerState.tunedSet.size >= preset.strings.length) {
                  tunerState.donePopupShown = true;
                  showTunerDonePopup();
                }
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

      function showTunerDonePopup() {
        const ov = $('tuner-done-overlay');
        if (ov) ov.classList.remove('view-hidden');
      }

      function hideTunerDonePopup() {
        const ov = $('tuner-done-overlay');
        if (ov) ov.classList.add('view-hidden');
      }

      function openTunerView(presetIdOrEvent) {
        const requestedPreset = (typeof presetIdOrEvent === 'string' && TUNER_PRESETS.some(p => p.id === presetIdOrEvent))
          ? presetIdOrEvent
          : null;
        if (tunerState.open && !requestedPreset) {
          closeTunerView();
          return;
        }
        const tv = $('tuner-view');
        if (typeof cancelHideAnim === 'function') cancelHideAnim(tv);
        if (requestedPreset) {
          tunerState.presetId = requestedPreset;
          tunerState.tunedSet = new Set();
          tunerState.selectedIdx = -1;
        }
        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        if (tv) tv.classList.toggle('is-above-reader', readerOpen);
        const alreadyOpen = !!tunerState.open;
        tunerState.open = true;
        tunerState.hasSignal = false;
        tunerState.donePopupShown = false;
        hideTunerDonePopup();
        tunerState.trail = [];
        tunerState.inTuneSince = 0;
        if ($('tuner-auto-toggle')) $('tuner-auto-toggle').checked = !!tunerState.autoMode;
        if ($('btn-home-tuner')) $('btn-home-tuner').classList.add('active');
        if (tv) tv.classList.remove('view-hidden');
        renderTunerControls();
        const preset = getTunerPreset();
        const curStr = tunerState.selectedIdx >= 0 ? preset.strings[tunerState.selectedIdx] : null;
        updateTunerPinUI(0, curStr, 0, false);
        if (!alreadyOpen) {
          if (typeof pushNav === 'function') pushNav('tuner');
          startTunerMic();
          tunerState.rafId = requestAnimationFrame(tunerTick);
        }
      }

      function closeTunerView(skipHistory) {
        if (!tunerState.open) return;
        tunerState.open = false;
        stopTunerMic();
        if ($('btn-home-tuner')) $('btn-home-tuner').classList.remove('active');
        if ($('tuner-tuning-menu')) $('tuner-tuning-menu').classList.add('view-hidden');
        const tv = $('tuner-view');
        if (typeof hideWithAnim === 'function') {
          hideWithAnim(tv, 170, () => {
            if (tv) tv.classList.remove('is-above-reader');
          });
        } else if (tv) {
          tv.classList.add('view-hidden');
          tv.classList.remove('is-above-reader');
        }
        if (skipHistory !== true && typeof popNav === 'function') popNav('tuner');
      }


function initTunerListeners() {
      if ($('btn-home-tuner')) {
        $('btn-home-tuner').addEventListener('click', openTunerView);
      }
      if ($('btn-tuner-back')) {
        $('btn-tuner-back').addEventListener('click', closeTunerView);
      }
      if ($('btn-tuner-mic-settings')) {
        $('btn-tuner-mic-settings').addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openSettingsModal === 'function') openSettingsModal('mic');
        });
      }
      if ($('btn-tuner-done-play')) {
        $('btn-tuner-done-play').addEventListener('click', (e) => {
          e.stopPropagation();
          hideTunerDonePopup();
          closeTunerView();
        });
      }
      if ($('btn-tuner-done-stay')) {
        $('btn-tuner-done-stay').addEventListener('click', (e) => {
          e.stopPropagation();
          hideTunerDonePopup();
        });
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
}


      // ---------- METRÔNOMO PROFISSIONAL (WEB AUDIO LOOKAHEAD + TAP TEMPO + VISUAL) ----------
      const METRO_PREFS_KEY = 'ciframaster_metronome_prefs';
      const metronomeState = {
        open: false,
        running: false,
        showInReader: false,
        pillVisible: false,
        bpm: 100,
        beatsPerBar: 4,
        subdiv: 1,
        accentFirst: true,
        silentVisual: false,
        vibrateFirst: false,
        audioCtx: null,
        timerId: null,
        nextNoteTime: 0,
        currentStep: 0,
        tapTimes: [],
        pulseTimers: []
      };

      function loadMetronomePrefs() {
        try {
          const raw = localStorage.getItem(METRO_PREFS_KEY);
          if (!raw) return;
          const p = JSON.parse(raw);
          if (!p || typeof p !== 'object') return;
          if (Number.isFinite(Number(p.bpm))) metronomeState.bpm = Math.max(30, Math.min(240, Math.round(Number(p.bpm))));
          if ([2, 3, 4, 6].includes(Number(p.beatsPerBar))) metronomeState.beatsPerBar = Number(p.beatsPerBar);
          if ([1, 2].includes(Number(p.subdiv))) metronomeState.subdiv = Number(p.subdiv);
          if (typeof p.accentFirst === 'boolean') metronomeState.accentFirst = p.accentFirst;
          if (typeof p.silentVisual === 'boolean') metronomeState.silentVisual = p.silentVisual;
          if (typeof p.vibrateFirst === 'boolean') metronomeState.vibrateFirst = p.vibrateFirst;
          if (typeof p.showInReader === 'boolean') metronomeState.showInReader = p.showInReader;
        } catch (e) {}
      }

      function saveMetronomePrefs() {
        try {
          localStorage.setItem(METRO_PREFS_KEY, JSON.stringify({
            bpm: metronomeState.bpm,
            beatsPerBar: metronomeState.beatsPerBar,
            subdiv: metronomeState.subdiv,
            accentFirst: metronomeState.accentFirst,
            silentVisual: metronomeState.silentVisual,
            vibrateFirst: metronomeState.vibrateFirst,
            showInReader: !!metronomeState.showInReader
          }));
        } catch (e) {}
      }

      function getMetronomeTempoLabel(bpm) {
        if (bpm < 56) return 'Largo';
        if (bpm < 72) return 'Adagio';
        if (bpm < 96) return 'Andante';
        if (bpm < 116) return 'Moderato';
        if (bpm < 144) return 'Allegro';
        if (bpm < 176) return 'Vivace';
        return 'Presto';
      }

      function bpmToSuggestedScrollSpeed(bpm) {
        const b = Math.max(30, Math.min(240, Number(bpm) || 100));
        // 60 BPM -> vel 2, 100 BPM -> vel 3-4, 140 BPM -> vel 5-6, 180+ BPM -> vel 7-8
        return Math.max(1, Math.min(10, Math.round(1 + ((b - 45) / 165) * 7)));
      }

      function renderMetronomeBeatsDots() {
        const row = $('metro-beats-row');
        if (!row) return;
        const n = metronomeState.beatsPerBar;
        let html = '';
        for (let i = 0; i < n; i++) {
          html += `<span class="metro-beat-dot ${i === 0 ? 'is-first' : ''}" data-metro-dot="${i}"></span>`;
        }
        row.innerHTML = html;
      }

      function isMetronomePillActive() {
        return !!(metronomeState.running || (metronomeState.showInReader && metronomeState.pillVisible));
      }

      function setMetronomeShowInReader(enabled) {
        const on = !!enabled;
        metronomeState.showInReader = on;
        if (!on) {
          metronomeState.pillVisible = false;
          if (metronomeState.running) stopMetronome();
        }
        saveMetronomePrefs();
        syncMetronomeReaderBars();
        if (typeof syncAdjustPop === 'function') syncAdjustPop();
      }

      function foldMetronomePillToIcon() {
        if (metronomeState.running) stopMetronome();
        metronomeState.pillVisible = false;
        syncMetronomeReaderBars();
      }

      function syncMetronomeReaderBars() {
        const running = !!metronomeState.running;
        const showPill = isMetronomePillActive();
        const readerView = $('reader-view');
        const readerOpen = !!(readerView && !readerView.classList.contains('view-hidden'));
        const inDirectEdit = !!(typeof state !== 'undefined' && state.directEditMode);
        const showFab = readerOpen && !inDirectEdit && !!metronomeState.showInReader && !showPill && !metronomeState.open;

        const fab = $('btn-reader-metro-fab');
        if (fab) {
          fab.classList.toggle('view-hidden', !showFab);
          const dockCollapsed = !!($('reader-controls') && $('reader-controls').classList.contains('collapsed'));
          const scrollPopOpen = !!($('scroll-pop') && !$('scroll-pop').classList.contains('view-hidden'));
          fab.classList.toggle('is-low', dockCollapsed && !scrollPopOpen);
          fab.classList.toggle('is-above-scroll', scrollPopOpen);
        }
        if (readerView) {
          readerView.classList.toggle('has-metro-fab', showFab);
        }

        const bpm = metronomeState.bpm || 100;
        const sigLabel = metronomeState.beatsPerBar === 6 ? '6/8' : `${metronomeState.beatsPerBar}/4`;
        const playSvg = running
          ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
          : '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
        const modeIco = metronomeState.silentVisual
          ? (metronomeState.vibrateFirst
              ? '<svg class="ico-svg ico-svg-sm" style="width:12px;height:12px;" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M2 8v8"/><path d="M22 8v8"/></svg>'
              : '<svg class="ico-svg ico-svg-sm" style="width:12px;height:12px;" viewBox="0 0 24 24"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>')
          : '<svg class="ico-svg ico-svg-sm" style="width:12px;height:12px;" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';

        const miniRow = $('reader-metro-mini-row');
        if (miniRow) miniRow.classList.toggle('view-hidden', !showPill);
        const scrollMetroRow = $('scroll-pop-metro-row');
        if (scrollMetroRow) scrollMetroRow.classList.toggle('view-hidden', !showPill);
        ['reader-metro-open-pill', 'reader-metro-mini-pill', 'scroll-pop-metro-row'].forEach(id => {
          const el = $(id);
          if (!el) return;
          el.classList.toggle('is-running', running);
          if (!running) el.classList.remove('is-beat-accent');
        });
        if (typeof updateFloatingActionRowVisibility === 'function') {
          updateFloatingActionRowVisibility();
        } else {
          const openRow = $('reader-metro-open-row');
          if (openRow) openRow.classList.toggle('view-hidden', !showPill);
        }
        document.querySelectorAll('[data-metro-bpm-text]').forEach(el => {
          const compact = !!el.closest('.is-compact');
          el.textContent = compact ? `${bpm}` : `${bpm} BPM`;
        });
        document.querySelectorAll('[data-metro-sig-text]').forEach(el => {
          el.textContent = sigLabel;
        });
        document.querySelectorAll('[data-metro-mode-ico]').forEach(el => {
          el.innerHTML = running ? modeIco : '';
        });
        ['btn-reader-metro-open-toggle', 'btn-reader-metro-mini-toggle', 'btn-scroll-metro-toggle'].forEach(id => {
          const b = $(id);
          if (!b) return;
          b.innerHTML = playSvg;
          b.setAttribute('aria-label', running ? 'Parar metrônomo' : 'Iniciar metrônomo');
          b.title = running ? 'Parar metrônomo' : 'Iniciar metrônomo';
        });
        const homeDot = $('home-metro-live-dot');
        if (homeDot) homeDot.classList.toggle('view-hidden', !running);
        if (!running) {
          document.querySelectorAll('[data-metro-led]').forEach(led => {
            led.classList.remove('is-accent', 'is-tick');
          });
        }
      }

      function syncMetronomeWithCurrentSong(song) {
        if (!song) {
          syncMetronomeReaderBars();
          return;
        }
        const sb = Number(song.bpm || 0);
        if (sb >= 30 && sb <= 240) {
          metronomeState.bpm = Math.round(sb);
        }
        syncMetronomeUI();
      }

      function syncMetronomeUI() {
        const bpmEl = $('metro-bpm-val');
        const nameEl = $('metro-tempo-name');
        const sliderEl = $('metro-bpm-slider');
        const cardEl = $('metro-card');
        const playLbl = $('metro-play-label');
        const playIco = $('metro-play-ico');
        const silentBtn = $('btn-metro-silent');
        const accChk = $('metro-accent-toggle');
        const vibChk = $('metro-vibrate-toggle');
        const songBar = $('metro-song-bar');
        const subEl = $('metro-song-subtitle');

        if (bpmEl) bpmEl.textContent = String(metronomeState.bpm);
        if (nameEl) nameEl.textContent = getMetronomeTempoLabel(metronomeState.bpm);
        if (sliderEl) sliderEl.value = String(metronomeState.bpm);
        if (cardEl) cardEl.classList.toggle('is-silent', !!metronomeState.silentVisual);

        if (playLbl) playLbl.textContent = metronomeState.running ? 'Parar' : 'Iniciar';
        if (playIco) {
          playIco.innerHTML = metronomeState.running
            ? '<rect x="6" y="6" width="12" height="12" rx="2"/>'
            : '<polygon points="6 4 20 12 6 20 6 4"/>';
        }
        if (silentBtn) {
          silentBtn.classList.toggle('is-active', !!metronomeState.silentVisual);
          silentBtn.setAttribute('aria-pressed', metronomeState.silentVisual ? 'true' : 'false');
        }
        if (accChk) accChk.checked = !!metronomeState.accentFirst;
        if (vibChk) vibChk.checked = !!metronomeState.vibrateFirst;

        document.querySelectorAll('[data-metro-sig]').forEach(btn => {
          btn.classList.toggle('active', Number(btn.dataset.metroSig) === metronomeState.beatsPerBar);
        });
        document.querySelectorAll('[data-metro-subdiv]').forEach(btn => {
          btn.classList.toggle('active', Number(btn.dataset.metroSubdiv) === metronomeState.subdiv);
        });

        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        if (readerOpen && !metronomeState.showInReader) {
          metronomeState.showInReader = true;
          saveMetronomePrefs();
        }
        const curSong = readerOpen && state.currentSongId ? state.songs.find(s => s.id === state.currentSongId) : null;
        if (songBar) songBar.classList.toggle('view-hidden', !curSong);
        if (subEl) {
          subEl.textContent = curSong
            ? `${curSong.title}${curSong.bpm ? ` · salvo ${curSong.bpm} BPM` : ''} · continua tocando ao fechar`
            : 'Pulso preciso com Tap Tempo';
        }
        syncMetronomeReaderBars();
      }

      function setMetronomeBpm(nextBpm) {
        const clamped = Math.max(30, Math.min(240, Math.round(Number(nextBpm) || 100)));
        metronomeState.bpm = clamped;
        saveMetronomePrefs();
        syncMetronomeUI();
      }

      function scheduleMetronomeSound(time, isFirstBeat, isSubdiv) {
        if (metronomeState.silentVisual || !metronomeState.audioCtx) return;
        const ctx = metronomeState.audioCtx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const freq = isSubdiv ? 660 : (isFirstBeat && metronomeState.accentFirst ? 1280 : 880);
        const vol = isSubdiv ? 0.12 : (isFirstBeat && metronomeState.accentFirst ? 0.36 : 0.24);
        osc.type = isSubdiv ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(vol, time + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + 0.05);
      }

      function triggerMetronomeVisualBeat(beatIdx, isFirstBeat, isSubdiv) {
        if (!metronomeState.running) return;
        if (!isSubdiv) {
          // 1. Modal do metrônomo (se estiver aberto)
          const card = $('metro-card');
          if (metronomeState.open) {
            document.querySelectorAll('#metro-beats-row [data-metro-dot]').forEach(dot => {
              dot.classList.toggle('is-active', Number(dot.dataset.metroDot) === beatIdx);
            });
            if (card) {
              card.classList.remove('is-pulse-accent', 'is-pulse-beat');
              void card.offsetWidth;
              card.classList.add(isFirstBeat ? 'is-pulse-accent' : 'is-pulse-beat');
              const tid = setTimeout(() => {
                if (card) card.classList.remove('is-pulse-accent', 'is-pulse-beat');
              }, 105);
              metronomeState.pulseTimers.push(tid);
            }
          }

          // 2. Pílulas vivas nos controles abertos, card de rolagem e controles compactos
          const leds = document.querySelectorAll('[data-metro-led]');
          const pills = ['reader-metro-open-pill', 'reader-metro-mini-pill', 'scroll-pop-metro-row']
            .map(id => $(id))
            .filter(Boolean);
          leds.forEach(led => {
            led.classList.remove('is-accent', 'is-tick');
            void led.offsetWidth;
            led.classList.add(isFirstBeat ? 'is-accent' : 'is-tick');
          });
          if (isFirstBeat) {
            pills.forEach(p => p.classList.add('is-beat-accent'));
          }
          const ledTid = setTimeout(() => {
            leds.forEach(led => led.classList.remove('is-accent', 'is-tick'));
            pills.forEach(p => p.classList.remove('is-beat-accent'));
          }, 115);
          metronomeState.pulseTimers.push(ledTid);

          // 3. Vibração no pulso (forte no tempo 1, suave nos demais tempos)
          if (metronomeState.vibrateFirst && typeof cmHaptic === 'function') {
            cmHaptic(isFirstBeat ? 28 : 11);
          }
        }
      }

      function metronomeScheduler() {
        if (!metronomeState.running || !metronomeState.audioCtx) return;
        const ctx = metronomeState.audioCtx;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        // Proteção contra rajada de cliques se a aba ficou em segundo plano
        if (metronomeState.nextNoteTime < ctx.currentTime - 0.15) {
          metronomeState.nextNoteTime = ctx.currentTime + 0.03;
        }
        const lookahead = 0.12;
        while (metronomeState.nextNoteTime < ctx.currentTime + lookahead) {
          const step = metronomeState.currentStep;
          const subdiv = metronomeState.subdiv;
          const totalSteps = metronomeState.beatsPerBar * subdiv;
          const isSubdiv = (step % subdiv) !== 0;
          const beatIdx = Math.floor(step / subdiv);
          const isFirst = !isSubdiv && beatIdx === 0;
          const noteTime = metronomeState.nextNoteTime;

          scheduleMetronomeSound(noteTime, isFirst, isSubdiv);
          const delayMs = Math.max(0, Math.round((noteTime - ctx.currentTime) * 1000));
          const tid = setTimeout(() => triggerMetronomeVisualBeat(beatIdx, isFirst, isSubdiv), delayMs);
          metronomeState.pulseTimers.push(tid);

          const secPerBeat = 60.0 / metronomeState.bpm;
          metronomeState.nextNoteTime += secPerBeat / subdiv;
          metronomeState.currentStep = (step + 1) % totalSteps;
        }
      }

      function startMetronome() {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          if (!metronomeState.audioCtx || metronomeState.audioCtx.state === 'closed') {
            metronomeState.audioCtx = new Ctx();
          }
          if (metronomeState.audioCtx.state === 'suspended') {
            metronomeState.audioCtx.resume().catch(() => {});
          }
        } catch (e) {
          return;
        }
        metronomeState.running = true;
        metronomeState.currentStep = 0;
        metronomeState.nextNoteTime = metronomeState.audioCtx.currentTime + 0.035;
        if (metronomeState.timerId) clearInterval(metronomeState.timerId);
        metronomeState.timerId = setInterval(metronomeScheduler, 25);
        metronomeScheduler();
        if (typeof syncStageWakeLock === 'function') syncStageWakeLock();
        syncMetronomeUI();
      }

      function stopMetronome() {
        metronomeState.running = false;
        if (metronomeState.timerId) {
          clearInterval(metronomeState.timerId);
          metronomeState.timerId = null;
        }
        while (metronomeState.pulseTimers.length) {
          clearTimeout(metronomeState.pulseTimers.pop());
        }
        document.querySelectorAll('#metro-beats-row [data-metro-dot]').forEach(d => d.classList.remove('is-active'));
        if ($('metro-card')) $('metro-card').classList.remove('is-pulse-accent', 'is-pulse-beat');
        if (typeof syncStageWakeLock === 'function') syncStageWakeLock();
        syncMetronomeUI();
      }

      function toggleMetronomeRunning() {
        if (metronomeState.running) stopMetronome();
        else startMetronome();
      }

      function handleMetronomeTap() {
        const now = performance.now();
        if (typeof cmHaptic === 'function') cmHaptic(6);
        if (metronomeState.tapTimes.length && now - metronomeState.tapTimes[metronomeState.tapTimes.length - 1] > 2200) {
          metronomeState.tapTimes = [];
        }
        metronomeState.tapTimes.push(now);
        if (metronomeState.tapTimes.length > 6) metronomeState.tapTimes.shift();
        if (metronomeState.tapTimes.length >= 2) {
          let sum = 0;
          for (let i = 1; i < metronomeState.tapTimes.length; i++) {
            sum += metronomeState.tapTimes[i] - metronomeState.tapTimes[i - 1];
          }
          const avgMs = sum / (metronomeState.tapTimes.length - 1);
          if (avgMs > 180) {
            setMetronomeBpm(Math.round(60000 / avgMs));
          }
        }
      }

      function openMetronomeView(initialBpm) {
        if (metronomeState.open && !Number.isFinite(Number(initialBpm))) {
          closeMetronomeView();
          return;
        }
        if (tunerState.open) closeTunerView(true);
        if (!metronomeState.running) loadMetronomePrefs();
        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        const curSong = readerOpen && state.currentSongId ? state.songs.find(s => s.id === state.currentSongId) : null;
        if (Number.isFinite(Number(initialBpm)) && Number(initialBpm) >= 30) {
          metronomeState.bpm = Math.max(30, Math.min(240, Math.round(Number(initialBpm))));
        } else if (!metronomeState.running && curSong && Number.isFinite(Number(curSong.bpm)) && Number(curSong.bpm) >= 30) {
          metronomeState.bpm = Math.max(30, Math.min(240, Math.round(Number(curSong.bpm))));
        }
        const mv = $('metronome-view');
        if (typeof cancelHideAnim === 'function') cancelHideAnim(mv);
        if (mv) {
          mv.classList.toggle('is-above-reader', readerOpen);
          mv.classList.remove('view-hidden');
        }
        const wasOpen = !!metronomeState.open;
        metronomeState.open = true;
        metronomeState.tapTimes = [];
        if ($('btn-home-metronome')) $('btn-home-metronome').classList.add('active');
        renderMetronomeBeatsDots();
        syncMetronomeUI();
        if (!wasOpen && typeof pushNav === 'function') pushNav('metronome');
      }

      function closeMetronomeView(skipHistory, shouldStop) {
        if (shouldStop === true) {
          metronomeState.pillVisible = false;
          if (metronomeState.running) stopMetronome();
        }
        if (!metronomeState.open) {
          syncMetronomeReaderBars();
          return;
        }
        metronomeState.open = false;
        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        if (shouldStop !== true && readerOpen && (metronomeState.showInReader || metronomeState.running)) {
          metronomeState.pillVisible = true;
        }
        if ($('btn-home-metronome')) $('btn-home-metronome').classList.remove('active');
        const mv = $('metronome-view');
        if (typeof hideWithAnim === 'function') {
          hideWithAnim(mv, 170, () => {
            if (mv) mv.classList.remove('is-above-reader');
          });
        } else if (mv) {
          mv.classList.add('view-hidden');
          mv.classList.remove('is-above-reader');
        }
        syncMetronomeReaderBars();
        if (skipHistory !== true && typeof popNav === 'function') popNav('metronome');
      }

      function initMetronomeListeners() {
        loadMetronomePrefs();
        syncMetronomeReaderBars();
        if ($('btn-metro-minimize')) $('btn-metro-minimize').addEventListener('click', () => closeMetronomeView());
        if ($('btn-metro-close')) $('btn-metro-close').addEventListener('click', () => closeMetronomeView());
        if ($('btn-reader-metro-fab')) {
          $('btn-reader-metro-fab').addEventListener('click', (e) => {
            e.stopPropagation();
            openMetronomeView();
          });
        }
        ['btn-reader-metro-open-fold', 'btn-reader-metro-mini-fold', 'btn-scroll-metro-fold'].forEach(id => {
          const btn = $(id);
          if (!btn) return;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            foldMetronomePillToIcon();
          });
        });
        if ($('metronome-view')) {
          $('metronome-view').addEventListener('click', (e) => {
            if (e.target === $('metronome-view')) closeMetronomeView();
          });
        }
        // Controles vivos do metrônomo no leitor (controles abertos, card de rolagem e controles compactos)
        ['btn-reader-metro-open-cfg', 'btn-reader-metro-mini-cfg', 'btn-scroll-metro-cfg'].forEach(id => {
          const el = $(id);
          if (!el) return;
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            openMetronomeView();
          });
        });
        ['btn-reader-metro-open-toggle', 'btn-reader-metro-mini-toggle', 'btn-scroll-metro-toggle'].forEach(id => {
          const el = $(id);
          if (!el) return;
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleMetronomeRunning();
          });
        });
        if ($('metro-bpm-slider')) {
          $('metro-bpm-slider').addEventListener('input', (e) => setMetronomeBpm(e.target.value));
        }
        if ($('btn-metro-dec5')) $('btn-metro-dec5').addEventListener('click', () => setMetronomeBpm(metronomeState.bpm - 5));
        if ($('btn-metro-dec1')) $('btn-metro-dec1').addEventListener('click', () => setMetronomeBpm(metronomeState.bpm - 1));
        if ($('btn-metro-inc1')) $('btn-metro-inc1').addEventListener('click', () => setMetronomeBpm(metronomeState.bpm + 1));
        if ($('btn-metro-inc5')) $('btn-metro-inc5').addEventListener('click', () => setMetronomeBpm(metronomeState.bpm + 5));
        if ($('btn-metro-tap')) $('btn-metro-tap').addEventListener('click', handleMetronomeTap);
        if ($('btn-metro-toggle')) {
          $('btn-metro-toggle').addEventListener('click', () => toggleMetronomeRunning());
        }
        if ($('btn-metro-silent')) {
          $('btn-metro-silent').addEventListener('click', () => {
            metronomeState.silentVisual = !metronomeState.silentVisual;
            saveMetronomePrefs();
            syncMetronomeUI();
          });
        }
        if ($('metro-accent-toggle')) {
          $('metro-accent-toggle').addEventListener('change', (e) => {
            metronomeState.accentFirst = !!e.target.checked;
            saveMetronomePrefs();
          });
        }
        if ($('metro-vibrate-toggle')) {
          $('metro-vibrate-toggle').addEventListener('change', (e) => {
            metronomeState.vibrateFirst = !!e.target.checked;
            saveMetronomePrefs();
            syncMetronomeUI();
          });
        }
        document.querySelectorAll('[data-metro-sig]').forEach(btn => {
          btn.addEventListener('click', () => {
            const nextSig = Number(btn.dataset.metroSig) || 4;
            metronomeState.beatsPerBar = nextSig;
            metronomeState.currentStep = 0;
            saveMetronomePrefs();
            renderMetronomeBeatsDots();
            syncMetronomeUI();
          });
        });
        document.querySelectorAll('[data-metro-subdiv]').forEach(btn => {
          btn.addEventListener('click', () => {
            metronomeState.subdiv = Number(btn.dataset.metroSubdiv) === 2 ? 2 : 1;
            metronomeState.currentStep = 0;
            saveMetronomePrefs();
            syncMetronomeUI();
          });
        });
        if ($('btn-metro-save-bpm')) {
          $('btn-metro-save-bpm').addEventListener('click', () => {
            const song = state.currentSongId ? state.songs.find(s => s.id === state.currentSongId) : null;
            if (!song) return;
            song.bpm = metronomeState.bpm;
            if (typeof touchSong === 'function') touchSong(song);
            saveData();
            if (typeof renderReaderSongMetaBar === 'function') renderReaderSongMetaBar(song);
            syncMetronomeUI();
            showToast(`${song.bpm} BPM salvo na cifra`, 'success');
          });
        }
        if ($('btn-metro-sync-scroll')) {
          $('btn-metro-sync-scroll').addEventListener('click', () => {
            const suggested = bpmToSuggestedScrollSpeed(metronomeState.bpm);
            if (typeof setScrollSpeed === 'function') setScrollSpeed(suggested);
            showToast(`Velocidade da rolagem ajustada para ${suggested}`, 'success');
          });
        }
      }

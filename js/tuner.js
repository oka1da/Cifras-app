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
}

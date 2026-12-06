'use strict';

      // ---------- AFINADOR PROFISSIONAL (FFT-NSDF McLEOD + GOERTZEL SUB-CENT) ----------
      const TUNER_MIDI_HZ = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

      const TUNER_PRESETS = [
        {
          id: 'guitar_std',
          instrument: 'Guitarra 6 cordas',
          name: 'Padrão',
          minHz: 65,
          strings: [
            { label: 'E', note: 'E2', freq: TUNER_MIDI_HZ(40), side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: TUNER_MIDI_HZ(45), side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: TUNER_MIDI_HZ(50), side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: TUNER_MIDI_HZ(55), side: 'right', order: 0, svgIdx: 3 },
            { label: 'B', note: 'B3', freq: TUNER_MIDI_HZ(59), side: 'right', order: 1, svgIdx: 4 },
            { label: 'E', note: 'E4', freq: TUNER_MIDI_HZ(64), side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_eb',
          instrument: 'Guitarra 6 cordas',
          name: 'Meio tom abaixo',
          minHz: 62,
          strings: [
            { label: 'Eb', note: 'Eb2', freq: TUNER_MIDI_HZ(39), side: 'left', order: 2, svgIdx: 0 },
            { label: 'Ab', note: 'Ab2', freq: TUNER_MIDI_HZ(44), side: 'left', order: 1, svgIdx: 1 },
            { label: 'Db', note: 'Db3', freq: TUNER_MIDI_HZ(49), side: 'left', order: 0, svgIdx: 2 },
            { label: 'Gb', note: 'Gb3', freq: TUNER_MIDI_HZ(54), side: 'right', order: 0, svgIdx: 3 },
            { label: 'Bb', note: 'Bb3', freq: TUNER_MIDI_HZ(58), side: 'right', order: 1, svgIdx: 4 },
            { label: 'Eb', note: 'Eb4', freq: TUNER_MIDI_HZ(63), side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_drop_d',
          instrument: 'Guitarra 6 cordas',
          name: 'Drop D',
          minHz: 58,
          strings: [
            { label: 'D', note: 'D2', freq: TUNER_MIDI_HZ(38), side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: TUNER_MIDI_HZ(45), side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: TUNER_MIDI_HZ(50), side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: TUNER_MIDI_HZ(55), side: 'right', order: 0, svgIdx: 3 },
            { label: 'B', note: 'B3', freq: TUNER_MIDI_HZ(59), side: 'right', order: 1, svgIdx: 4 },
            { label: 'E', note: 'E4', freq: TUNER_MIDI_HZ(64), side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_d',
          instrument: 'Guitarra 6 cordas',
          name: '1 tom abaixo',
          minHz: 58,
          strings: [
            { label: 'D', note: 'D2', freq: TUNER_MIDI_HZ(38), side: 'left', order: 2, svgIdx: 0 },
            { label: 'G', note: 'G2', freq: TUNER_MIDI_HZ(43), side: 'left', order: 1, svgIdx: 1 },
            { label: 'C', note: 'C3', freq: TUNER_MIDI_HZ(48), side: 'left', order: 0, svgIdx: 2 },
            { label: 'F', note: 'F3', freq: TUNER_MIDI_HZ(53), side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A3', freq: TUNER_MIDI_HZ(57), side: 'right', order: 1, svgIdx: 4 },
            { label: 'D', note: 'D4', freq: TUNER_MIDI_HZ(62), side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'guitar_dadgad',
          instrument: 'Guitarra 6 cordas',
          name: 'DADGAD',
          minHz: 58,
          strings: [
            { label: 'D', note: 'D2', freq: TUNER_MIDI_HZ(38), side: 'left', order: 2, svgIdx: 0 },
            { label: 'A', note: 'A2', freq: TUNER_MIDI_HZ(45), side: 'left', order: 1, svgIdx: 1 },
            { label: 'D', note: 'D3', freq: TUNER_MIDI_HZ(50), side: 'left', order: 0, svgIdx: 2 },
            { label: 'G', note: 'G3', freq: TUNER_MIDI_HZ(55), side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A3', freq: TUNER_MIDI_HZ(57), side: 'right', order: 1, svgIdx: 4 },
            { label: 'D', note: 'D4', freq: TUNER_MIDI_HZ(62), side: 'right', order: 2, svgIdx: 5 }
          ]
        },
        {
          id: 'ukulele_std',
          instrument: 'Ukulele 4 cordas',
          name: 'Padrão',
          minHz: 205,
          strings: [
            { label: 'G', note: 'G4', freq: TUNER_MIDI_HZ(67), side: 'left', order: 1, svgIdx: 1 },
            { label: 'C', note: 'C4', freq: TUNER_MIDI_HZ(60), side: 'left', order: 0, svgIdx: 2 },
            { label: 'E', note: 'E4', freq: TUNER_MIDI_HZ(64), side: 'right', order: 0, svgIdx: 3 },
            { label: 'A', note: 'A4', freq: TUNER_MIDI_HZ(69), side: 'right', order: 1, svgIdx: 4 }
          ]
        },
        {
          id: 'bass_std',
          instrument: 'Baixo 4 cordas',
          name: 'Padrão',
          minHz: 34,
          strings: [
            { label: 'E', note: 'E1', freq: TUNER_MIDI_HZ(28), side: 'left', order: 1, svgIdx: 1 },
            { label: 'A', note: 'A1', freq: TUNER_MIDI_HZ(33), side: 'left', order: 0, svgIdx: 2 },
            { label: 'D', note: 'D2', freq: TUNER_MIDI_HZ(38), side: 'right', order: 0, svgIdx: 3 },
            { label: 'G', note: 'G2', freq: TUNER_MIDI_HZ(43), side: 'right', order: 1, svgIdx: 4 }
          ]
        }
      ];

      const TUNER_GRID_CELL = 22;
      const TUNER_SCROLL_SPEED = 20; // px/seg — rolagem suave e lenta estilo GuitarTuna
      const TUNER_ENTER_TUNED_CENTS = 2.0; // Precisão profissional de entrada (±2.0c)
      const TUNER_EXIT_TUNED_CENTS = 2.8;  // Histerese anti-oscilação na borda verde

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
        dspWs: null,
        micRawMode: null,
        micStarting: false,
        rafId: null,
        lastTickTs: 0,
        lastDspTs: 0,
        lastTrailSampleTs: 0,
        lastReadoutTs: 0,
        gridOffsetY: 0,
        smoothCents: 0,
        displayCents: 0,
        displayFreq: 0,
        lastClarity: 0,
        prevRms: 0,
        noiseFloorRms: 0.0012,
        pluckGuardUntil: 0,
        refToneMuteUntil: 0,
        refToneNoConfirmUntil: 0,
        isLockedTuned: false,
        hasSignal: false,
        lastSignalTs: 0,
        inTuneSince: 0,
        chimePlayedForIdx: -1,
        candStrIdx: -1,
        candStrSince: 0,
        freqWindow: [],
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
          const nowPerf = performance.now();
          // Evita que o próprio som sintético do alto-falante marque a corda como afinada sozinho
          tunerState.refToneMuteUntil = nowPerf + 420;
          tunerState.refToneNoConfirmUntil = nowPerf + 1500;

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

      function centsToTunerPct(cents) {
        // Escala não-linear micro-calibrada: alta resolução perto de 0c (±2c visíveis com precisão)
        const norm = Math.tanh((Number(cents) || 0) / 34);
        return Math.max(5, Math.min(95, 50 + norm * 44));
      }

      function getTunerGateThresholds() {
        const mp = (typeof state !== 'undefined' && state.micPrefs) ? state.micPrefs : { sensitivity: 6, ambientGate: true };
        const sens = Math.max(1, Math.min(10, Number(mp.sensitivity) || 6));
        // Curva exponencial calibrada para microfones sem AGC (sens=1 -> 0.016, sens=6 -> 0.0034, sens=10 -> 0.0010)
        const baseOnset = 0.016 * Math.pow(0.0010 / 0.016, (sens - 1) / 9);
        const ambientOn = mp.ambientGate !== false;
        const dynamicFloor = ambientOn ? Math.min(0.025, tunerState.noiseFloorRms * 1.7) : 0;
        const onsetRms = Math.max(baseOnset, dynamicFloor);
        const sustainRms = Math.max(0.00085, baseOnset * 0.38, ambientOn ? tunerState.noiseFloorRms * 1.18 : 0);
        return { onsetRms, sustainRms, ambientOn };
      }

      function getTunerDspWorkspace(n) {
        if (tunerState.dspWs && tunerState.dspWs.n === n) return tunerState.dspWs;
        const m = n << 1;
        const bitRev = new Uint32Array(m);
        const bits = Math.round(Math.log2(m));
        for (let i = 0; i < m; i++) {
          let x = i, r = 0;
          for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>>= 1; }
          bitRev[i] = r;
        }
        const cosTbl = new Float32Array(m >> 1);
        const sinTbl = new Float32Array(m >> 1);
        for (let i = 0; i < (m >> 1); i++) {
          const ang = (-2 * Math.PI * i) / m;
          cosTbl[i] = Math.cos(ang);
          sinTbl[i] = Math.sin(ang);
        }
        const hann = new Float64Array(n);
        for (let i = 0; i < n; i++) {
          hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
        }
        tunerState.dspWs = {
          n,
          m,
          bitRev,
          cosTbl,
          sinTbl,
          hann,
          clean: new Float64Array(n),
          winBuf: new Float64Array(n),
          re: new Float32Array(m),
          im: new Float32Array(m),
          cumSq: new Float64Array(n + 1),
          nsdf: new Float64Array(n)
        };
        return tunerState.dspWs;
      }

      function tunerFftInPlace(re, im, bitRev, cosTbl, sinTbl, invert) {
        const n = re.length;
        for (let i = 0; i < n; i++) {
          const j = bitRev[i];
          if (i < j) {
            let tr = re[i]; re[i] = re[j]; re[j] = tr;
            let ti = im[i]; im[i] = im[j]; im[j] = ti;
          }
        }
        const sign = invert ? -1 : 1;
        for (let len = 2; len <= n; len <<= 1) {
          const half = len >> 1;
          const step = n / len;
          for (let i = 0; i < n; i += len) {
            let tblIdx = 0;
            for (let j = 0; j < half; j++) {
              const c = cosTbl[tblIdx];
              const s = sinTbl[tblIdx] * sign;
              tblIdx += step;
              const uRe = re[i + j], uIm = im[i + j];
              const vRe = re[i + j + half] * c - im[i + j + half] * s;
              const vIm = re[i + j + half] * s + im[i + j + half] * c;
              re[i + j] = uRe + vRe;
              im[i + j] = uIm + vIm;
              re[i + j + half] = uRe - vRe;
              im[i + j + half] = uIm - vIm;
            }
          }
        }
        if (invert) {
          const invN = 1 / n;
          for (let i = 0; i < n; i++) {
            re[i] *= invN;
            im[i] *= invN;
          }
        }
      }

      // Magnitude contínua exata da DTFT com janela de Hann via recorrência de Goertzel O(N)
      function tunerDtftMag(winBuf, n, sampleRate, freqHz) {
        if (freqHz <= 18 || freqHz >= sampleRate * 0.46) return 0;
        const w = (2 * Math.PI * freqHz) / sampleRate;
        const coeff = 2 * Math.cos(w);
        let s0 = 0, s1 = 0, s2 = 0;
        for (let i = 0; i < n; i++) {
          s0 = winBuf[i] + coeff * s1 - s2;
          s2 = s1;
          s1 = s0;
        }
        const re = s1 - s2 * Math.cos(w);
        const im = s2 * Math.sin(w);
        return Math.sqrt(re * re + im * im);
      }

      function tunerDtftLogMag(winBuf, n, sampleRate, freqHz) {
        const m = tunerDtftMag(winBuf, n, sampleRate, freqHz);
        return m > 1e-15 ? Math.log(m) : -35;
      }

      // Refinamento espectral de pico em 2 estágios parabólicos (< 0.05 cents de erro!)
      function tunerRefineHarmonicHz(winBuf, n, sampleRate, centerHz) {
        let f = centerHz;
        let step = Math.min(sampleRate / (5.2 * n), centerHz * 0.018);
        for (let iter = 0; iter < 2; iter++) {
          const y0 = tunerDtftLogMag(winBuf, n, sampleRate, f - step);
          const y1 = tunerDtftLogMag(winBuf, n, sampleRate, f);
          const y2 = tunerDtftLogMag(winBuf, n, sampleRate, f + step);
          const denom = 2 * (2 * y1 - y2 - y0);
          if (denom > 1e-12 && y1 >= y0 && y1 >= y2) {
            const delta = (y2 - y0) / denom;
            if (Math.abs(delta) <= 1.0) {
              f += delta * step;
            }
          }
          step *= 0.14;
        }
        return f;
      }

      function detectPitchPro(rawBuf, sampleRate, minRms, lockHintHz, minInstrumentHz) {
        const n = rawBuf.length;
        if (n < 2048 || (n & (n - 1)) !== 0) return null;
        const ws = getTunerDspWorkspace(n);

        // 1. Remoção de DC offset e cálculo de RMS
        let mean = 0;
        for (let i = 0; i < n; i++) mean += rawBuf[i];
        mean /= n;

        let rmsSum = 0;
        const clean = ws.clean;
        for (let i = 0; i < n; i++) {
          const v = rawBuf[i] - mean;
          clean[i] = v;
          rmsSum += v * v;
        }
        const rms = Math.sqrt(rmsSum / n);

        // Atualiza estimador adaptativo do piso de ruído ambiente quando em repouso/ruído baixo
        if (rms < tunerState.noiseFloorRms) {
          tunerState.noiseFloorRms = tunerState.noiseFloorRms * 0.88 + rms * 0.12;
        } else if (!tunerState.hasSignal && rms < minRms * 0.95) {
          tunerState.noiseFloorRms = Math.min(0.018, tunerState.noiseFloorRms * 0.985 + rms * 0.015);
        }

        if (rms < minRms) return { freq: 0, clarity: 0, rms, belowGate: true };

        // Normaliza amplitude para precisão numérica uniforme e aplica janela de Hann
        const invRms = 1 / rms;
        const re = ws.re, im = ws.im, cumSq = ws.cumSq, winBuf = ws.winBuf, hann = ws.hann, m = ws.m;
        cumSq[0] = 0;
        for (let i = 0; i < n; i++) {
          const v = clean[i] * invRms;
          clean[i] = v;
          winBuf[i] = v * hann[i];
          re[i] = v;
          im[i] = 0;
          cumSq[i + 1] = cumSq[i] + v * v;
        }
        for (let i = n; i < m; i++) {
          re[i] = 0;
          im[i] = 0;
        }

        // 2. Autocorrelação linear exata via FFT Radix-2 (Wiener-Khinchin sem aliasing circular)
        tunerFftInPlace(re, im, ws.bitRev, ws.cosTbl, ws.sinTbl, false);
        const halfM = m >> 1;
        for (let i = 0; i <= halfM; i++) {
          const p = re[i] * re[i] + im[i] * im[i];
          re[i] = p;
          im[i] = 0;
          if (i > 0 && i < halfM) {
            re[m - i] = p;
            im[m - i] = 0;
          }
        }
        tunerFftInPlace(re, im, ws.bitRev, ws.cosTbl, ws.sinTbl, true);

        // 3. Função de Diferença Quadrática Normalizada de McLeod: NSDF(tau) = 2 * r(tau) / m(tau)
        const minFreq = Math.max(33, (minInstrumentHz || 35) * 0.72);
        const maxFreq = 1200;
        const minLag = Math.max(12, Math.floor(sampleRate / maxFreq));
        const maxLag = Math.min(n - 32, Math.floor(sampleRate / minFreq));
        if (maxLag <= minLag) return null;

        const nsdf = ws.nsdf;
        const totalSq = cumSq[n];
        for (let tau = 0; tau <= maxLag + 2; tau++) {
          const mTau = cumSq[n - tau] + (totalSq - cumSq[tau]);
          nsdf[tau] = mTau > 1e-12 ? (2 * re[tau]) / mTau : 0;
        }

        const interpLag = (t) => {
          const y0 = nsdf[t - 1], y1 = nsdf[t], y2 = nsdf[t + 1];
          const denom = 2 * (2 * y1 - y2 - y0);
          if (Math.abs(denom) < 1e-12) return { lag: t, val: y1 };
          const shift = Math.max(-1, Math.min(1, (y2 - y0) / denom));
          const peakVal = y1 - 0.25 * (y0 - y2) * shift;
          return { lag: t + shift, val: Math.min(1, peakVal) };
        };

        // 4. Coleta dos Key Maxima de McLeod entre cruzamentos por zero
        let searchMinLag = minLag;
        let searchMaxLag = maxLag;
        if (lockHintHz > 0) {
          // Modo manual travado na corda escolhida: janela focada de ±650 cents (~1.46x)
          searchMinLag = Math.max(minLag, Math.floor(sampleRate / (lockHintHz * 1.46)));
          searchMaxLag = Math.min(maxLag, Math.ceil(sampleRate / (lockHintHz / 1.46)));
        }

        const peaks = [];
        let inPos = false;
        let curBestTau = -1;
        let curBestVal = -Infinity;

        let startTau = searchMinLag;
        if (lockHintHz <= 0) {
          let z = 1;
          while (z < searchMaxLag && nsdf[z] > 0) z++;
          if (z > startTau) startTau = z;
        }

        for (let tau = startTau; tau <= searchMaxLag; tau++) {
          const v = nsdf[tau];
          if (v > 0) {
            if (!inPos) {
              inPos = true;
              curBestTau = tau;
              curBestVal = v;
            } else if (v > curBestVal) {
              curBestTau = tau;
              curBestVal = v;
            }
          } else if (inPos) {
            if (curBestTau > startTau && curBestTau < searchMaxLag) {
              peaks.push(interpLag(curBestTau));
            }
            inPos = false;
            curBestVal = -Infinity;
          }
        }
        if (inPos && curBestTau > startTau && curBestTau < searchMaxLag) {
          peaks.push(interpLag(curBestTau));
        }
        if (!peaks.length) return { freq: 0, clarity: 0, rms, belowGate: false };

        let maxPeakVal = 0;
        for (let i = 0; i < peaks.length; i++) {
          if (peaks[i].val > maxPeakVal) maxPeakVal = peaks[i].val;
        }
        if (maxPeakVal < 0.56) {
          // Ruído aperiódico (fala/ambiente): realimenta piso de ruído lentamente
          tunerState.noiseFloorRms = Math.min(0.020, tunerState.noiseFloorRms * 0.96 + rms * 0.04);
          return { freq: 0, clarity: maxPeakVal, rms, belowGate: false };
        }

        const mcleodK = lockHintHz > 0 ? 0.85 : 0.91;
        let chosen = peaks[0];
        for (let i = 0; i < peaks.length; i++) {
          if (peaks[i].val >= mcleodK * maxPeakVal) {
            chosen = peaks[i];
            break;
          }
        }

        // 5. Desambiguação rigorosa de fundamental ausente (2ª, 3ª e 4ª harmônicas em mics de celular)
        if (lockHintHz <= 0) {
          const baseLag = chosen.lag;
          const candFreq = sampleRate / baseLag;
          const magCand = tunerDtftMag(winBuf, n, sampleRate, candFreq);

          for (const mult of [4, 3, 2]) {
            const targetSubLag = baseLag * mult;
            if (targetSubLag > maxLag - 2) continue;
            const subFreqApprox = candFreq / mult;
            if (subFreqApprox < minFreq) continue;

            const radius = Math.max(3, Math.round(targetSubLag * 0.03));
            const lo = Math.max(minLag + 1, Math.round(targetSubLag) - radius);
            const hi = Math.min(maxLag - 1, Math.round(targetSubLag) + radius);
            let bestSubT = -1, bestSubV = -1;
            for (let t = lo; t <= hi; t++) {
              if (nsdf[t] > bestSubV && nsdf[t] >= nsdf[t - 1] && nsdf[t] >= nsdf[t + 1]) {
                bestSubV = nsdf[t];
                bestSubT = t;
              }
            }
            if (bestSubT === -1) continue;
            const subPeak = interpLag(bestSubT);
            if (subPeak.val < chosen.val + 0.008) continue;

            const subFreq = sampleRate / subPeak.lag;
            let validPeaks = 0;
            for (let h = 1; h <= mult + 3; h++) {
              if (h % mult === 0) continue;
              const hf = subFreq * h;
              if (hf >= sampleRate * 0.44) break;
              const mPeak = tunerDtftMag(winBuf, n, sampleRate, hf);
              const mValLo = tunerDtftMag(winBuf, n, sampleRate, hf - subFreq * 0.45);
              const mValHi = tunerDtftMag(winBuf, n, sampleRate, hf + subFreq * 0.45);
              const valley = Math.max(mValLo, mValHi, 1e-9);
              if (mPeak > valley * 3.2 && mPeak > magCand * 0.035) {
                validPeaks++;
              }
            }
            if (validPeaks >= 2) {
              chosen = subPeak;
              break;
            }
          }
        }

        let f0 = sampleRate / chosen.lag;
        if (f0 < minFreq || f0 > maxFreq) return null;

        const m1 = tunerDtftMag(winBuf, n, sampleRate, f0);
        const m2 = tunerDtftMag(winBuf, n, sampleRate, f0 * 2);
        const m3 = tunerDtftMag(winBuf, n, sampleRate, f0 * 3);

        // Rejeita zumbido puro de rede elétrica (50/60 Hz sem harmônicos musicais)
        if (f0 >= 47 && f0 <= 63 && lockHintHz <= 0) {
          if (Math.max(m2, m3) < m1 * 0.08 && chosen.val < 0.96) {
            return null;
          }
        }

        // Verifica SNR espectral local para rejeitar batidas/ruídos de banda larga
        const bestHarmIdx = (m1 >= m2 && m1 >= m3) ? 1 : (m2 >= m3 ? 2 : 3);
        const bestHarmMag = bestHarmIdx === 1 ? m1 : (bestHarmIdx === 2 ? m2 : m3);
        const sideNoise = 0.5 * (
          tunerDtftMag(winBuf, n, sampleRate, f0 * (bestHarmIdx - 0.45)) +
          tunerDtftMag(winBuf, n, sampleRate, f0 * (bestHarmIdx + 0.45))
        );
        if (bestHarmMag < sideNoise * 2.6) {
          return { freq: 0, clarity: chosen.val * 0.5, rms, belowGate: false };
        }

        // 6. Refinamento sub-cent via Goertzel DTFT com janela de Hann
        if (m1 >= Math.max(m2, m3) * 0.22 && f0 >= 62) {
          const f1Ref = tunerRefineHarmonicHz(winBuf, n, sampleRate, f0);
          if (Math.abs(1200 * Math.log2(f1Ref / f0)) < 16) {
            f0 = f1Ref;
          }
        } else if (f0 < 62 && m2 >= m1 * 0.35) {
          const f2Ref = tunerRefineHarmonicHz(winBuf, n, sampleRate, f0 * 2) * 0.5;
          if (Math.abs(1200 * Math.log2(f2Ref / f0)) < 16) {
            f0 = f2Ref;
          }
        } else if (m2 >= m3 * 0.35 && f0 * 2 < 950) {
          const f2Ref = tunerRefineHarmonicHz(winBuf, n, sampleRate, f0 * 2) * 0.5;
          if (Math.abs(1200 * Math.log2(f2Ref / f0)) < 15) {
            f0 = f2Ref;
          }
        } else if (m3 > 0 && f0 * 3 < 1100) {
          const f3Ref = tunerRefineHarmonicHz(winBuf, n, sampleRate, f0 * 3) / 3;
          if (Math.abs(1200 * Math.log2(f3Ref / f0)) < 15) {
            f0 = f3Ref;
          }
        }

        return {
          freq: f0,
          clarity: Math.max(0, Math.min(1, chosen.val)),
          rms,
          belowGate: false
        };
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

      function updateTunerPinUI(cents, targetStr, detectedFreq, activeSignal, forceText) {
        const anchor = $('tuner-pin-anchor');
        const pin = $('tuner-pin');
        const pinVal = $('tuner-pin-val');
        const hint = $('tuner-hint-pill');
        const noteCircle = $('tuner-note-circle');
        const freqLabel = $('tuner-freq-label');
        const centerLine = $('tuner-center-line');
        if (!anchor || !pin) return;

        const pct = centsToTunerPct(cents);
        anchor.style.left = pct.toFixed(3) + '%';

        if (!activeSignal || !targetStr) {
          tunerState.isLockedTuned = false;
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

        const absC = Math.abs(cents);
        // Histerese profissional: entra em verde em ±2.0c e mantém até ±2.8c sem piscar
        const isTuned = tunerState.isLockedTuned
          ? absC <= TUNER_EXIT_TUNED_CENTS
          : absC <= TUNER_ENTER_TUNED_CENTS;
        tunerState.isLockedTuned = isTuned;

        const rounded = isTuned
          ? 0
          : (cents >= 0 ? Math.max(1, Math.round(cents)) : Math.min(-1, Math.round(cents)));
        const isClose = !isTuned && absC <= 18;

        pin.classList.toggle('state-tuned', isTuned);
        pin.classList.toggle('state-close', isClose);
        pin.classList.toggle('state-far', !isTuned && !isClose);
        if (centerLine) centerLine.classList.toggle('is-tuned', isTuned);

        const now = performance.now();
        const shouldRefreshText = forceText || (now - tunerState.lastReadoutTs >= 70);
        if (shouldRefreshText) {
          tunerState.lastReadoutTs = now;
          if (pinVal) {
            pinVal.textContent = isTuned ? '✓' : (rounded > 0 ? `+${rounded}` : `${rounded}`);
          }
          if (freqLabel) {
            const targetHz = targetStr.freq * getTunerA4Ratio();
            const showHz = detectedFreq > 0 ? detectedFreq : targetHz;
            freqLabel.textContent = `${showHz.toFixed(1)} Hz · alvo ${targetHz.toFixed(1)} Hz`;
          }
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
      }

      function getTunerTrailRgb(absC) {
        if (absC <= TUNER_EXIT_TUNED_CENTS) return [34, 197, 94];
        if (absC <= 18) return [245, 158, 11];
        return [239, 68, 68];
      }

      function drawTunerCanvas(isTunedNow, activeSignal) {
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

        const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';
        const cell = TUNER_GRID_CELL * dpr;
        const cx = w * 0.5;

        // 1. Fundo quadriculado com rolagem contínua para baixo (estilo GuitarTuna)
        ctx.save();
        ctx.strokeStyle = isLight ? 'rgba(9, 9, 11, 0.068)' : 'rgba(255, 255, 255, 0.055)';
        ctx.lineWidth = Math.max(1, Math.round(dpr * 0.85));

        ctx.beginPath();
        // Linhas verticais simétricas a partir do centro
        for (let x = cx; x <= w + 1; x += cell) {
          const px = Math.round(x) + 0.5;
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
        }
        for (let x = cx - cell; x >= -1; x -= cell) {
          const px = Math.round(x) + 0.5;
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
        }
        // Linhas horizontais rolando suavemente para baixo (sub-pixel)
        const offsetPx = (tunerState.gridOffsetY % TUNER_GRID_CELL) * dpr;
        for (let y = offsetPx; y <= h + cell; y += cell) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();

        // Faixa central sutil de alvo (acende em verde suave quando afinado)
        const bandHalf = 10 * dpr;
        const bandGrad = ctx.createLinearGradient(cx - bandHalf, 0, cx + bandHalf, 0);
        if (isTunedNow && activeSignal) {
          bandGrad.addColorStop(0, 'rgba(34, 197, 94, 0)');
          bandGrad.addColorStop(0.5, 'rgba(34, 197, 94, 0.16)');
          bandGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
        } else {
          const neutralA = isLight ? 0.045 : 0.035;
          bandGrad.addColorStop(0, 'rgba(148, 163, 184, 0)');
          bandGrad.addColorStop(0.5, `rgba(148, 163, 184, ${neutralA})`);
          bandGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        }
        ctx.fillStyle = bandGrad;
        ctx.fillRect(cx - bandHalf, 0, bandHalf * 2, h);
        ctx.restore();

        // 2. Desenho suave e lento da linha de afinação (curvas Bézier em sincronia com o grid)
        const startY = 56 * dpr;
        const trackPad = 24 * dpr;
        const trackW = w - trackPad * 2;
        const trail = tunerState.trail;
        if (!trail.length) return;

        // Monta lista de segmentos contínuos ativos (conectando à ponta atual do pino)
        const segments = [];
        let curSeg = [];
        if (activeSignal) {
          const livePct = centsToTunerPct(tunerState.displayCents);
          curSeg.push({
            x: trackPad + (livePct / 100) * trackW,
            y: startY,
            cents: tunerState.displayCents
          });
        }
        for (let i = 0; i < trail.length; i++) {
          const pt = trail[i];
          const py = pt.y * dpr;
          if (py > h + 10 * dpr) break;
          if (!pt.active) {
            if (curSeg.length >= 2) segments.push(curSeg);
            curSeg = [];
            continue;
          }
          const px = trackPad + (pt.pct / 100) * trackW;
          if (!curSeg.length || py > curSeg[curSeg.length - 1].y + 0.4 * dpr) {
            curSeg.push({ x: px, y: py, cents: pt.cents });
          }
        }
        if (curSeg.length >= 2) segments.push(curSeg);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const drawBezierSeg = (pts, widthPx, alphaScale) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[Math.max(0, i - 1)];
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const p3 = pts[Math.min(pts.length - 1, i + 2)];

            const m1x = i === 0 ? p1.x : (p0.x + p1.x) * 0.5;
            const m1y = i === 0 ? p1.y : (p0.y + p1.y) * 0.5;
            const m2x = i === pts.length - 2 ? p2.x : (p1.x + p2.x) * 0.5;
            const m2y = i === pts.length - 2 ? p2.y : (p1.y + p2.y) * 0.5;

            const span = Math.max(1, h - startY);
            const progress = Math.max(0, Math.min(1, (p1.y - startY) / span));
            const alpha = Math.pow(1 - progress, 1.35) * alphaScale;
            if (alpha <= 0.01) continue;

            const [r, g, b] = getTunerTrailRgb(Math.abs(p1.cents));
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = widthPx;
            ctx.beginPath();
            ctx.moveTo(m1x, m1y);
            ctx.quadraticCurveTo(p1.x, p1.y, m2x, m2y);
            ctx.stroke();
          }
        };

        for (const seg of segments) {
          drawBezierSeg(seg, 5.4 * dpr, 0.24);
          drawBezierSeg(seg, 2.35 * dpr, 0.94);
        }
        ctx.restore();
      }

      function tunerTick(ts) {
        if (!tunerState.open) return;
        const preset = getTunerPreset();
        const now = typeof ts === 'number' ? ts : performance.now();
        const dt = tunerState.lastTickTs
          ? Math.min(0.05, Math.max(0.001, (now - tunerState.lastTickTs) / 1000))
          : 0.016;
        tunerState.lastTickTs = now;

        // Se o usuário alterou o modo "Áudio puro" nas configurações com o afinador aberto, reinicia a captura
        const wantRaw = !state.micPrefs || state.micPrefs.disableNoiseSuppression !== false;
        if (tunerState.stream && !tunerState.micStarting && tunerState.micRawMode !== null && tunerState.micRawMode !== wantRaw) {
          startTunerMic();
        }

        // Avança o quadriculado e os pontos do traço na mesma velocidade suave para baixo
        const dy = TUNER_SCROLL_SPEED * dt;
        tunerState.gridOffsetY = (tunerState.gridOffsetY + dy) % TUNER_GRID_CELL;
        const trail = tunerState.trail;
        for (let i = 0; i < trail.length; i++) {
          trail[i].y += dy;
        }
        while (trail.length && trail[trail.length - 1].y > 190) {
          trail.pop();
        }

        const smoothOn = !state.micPrefs || state.micPrefs.smoothTuner !== false;
        const a4Ratio = getTunerA4Ratio();
        const canRunDsp = !!(
          tunerState.analyser &&
          tunerState.buf &&
          tunerState.audioCtx &&
          now >= tunerState.refToneMuteUntil &&
          (now - tunerState.lastDspTs >= 18)
        );

        let ranDsp = false;
        let detectedThisDsp = false;

        if (canRunDsp) {
          ranDsp = true;
          const dspDt = tunerState.lastDspTs
            ? Math.min(0.06, Math.max(0.012, (now - tunerState.lastDspTs) / 1000))
            : 0.02;
          tunerState.lastDspTs = now;

          tunerState.analyser.getFloatTimeDomainData(tunerState.buf);
          const gates = getTunerGateThresholds();
          const minRms = tunerState.hasSignal ? gates.sustainRms : gates.onsetRms;

          // IMPORTANTE: No modo Auto, lockHintHz DEVE ser 0 para detectar qualquer corda sem viés!
          // Só restringimos a janela quando o usuário fixou manualmente uma corda específica.
          const manualLockHz = (!tunerState.autoMode && tunerState.selectedIdx >= 0 && preset.strings[tunerState.selectedIdx])
            ? preset.strings[tunerState.selectedIdx].freq * a4Ratio
            : 0;

          const res = detectPitchPro(
            tunerState.buf,
            tunerState.audioCtx.sampleRate,
            minRms,
            manualLockHz,
            preset.minHz || 35
          );

          const curRms = res ? res.rms : 0;
          // Detecta transiente de ataque da palheta/dedo (primeiros ~58ms sobem o pitch temporariamente)
          const isSharpAttack = curRms > gates.onsetRms * 1.35 && (
            !tunerState.hasSignal || (tunerState.prevRms > 0 && curRms > tunerState.prevRms * 2.15)
          );
          if (isSharpAttack) {
            tunerState.pluckGuardUntil = now + 58;
          }
          tunerState.prevRms = curRms;

          const minClarity = tunerState.hasSignal ? 0.68 : 0.74;
          if (res && !res.belowGate && res.freq > 32 && res.freq < 1200 && res.clarity >= minClarity) {
            detectedThisDsp = true;
            tunerState.lastClarity = res.clarity;

            const isAttackFrame = now < tunerState.pluckGuardUntil;
            // Assim que passa o transiente inicial (~58ms), descarta amostras contaminadas pelo pico de ataque da palhetada
            if (!isAttackFrame && tunerState.freqWindow.some(x => x.attack)) {
              tunerState.freqWindow = tunerState.freqWindow.filter(x => !x.attack);
            }

            // Janela curta de 5 amostras (máx 135ms) com média aparada/mediana: zero atraso e imune a cliques isolados
            tunerState.freqWindow.push({ freq: res.freq, ts: now, attack: isAttackFrame });
            while (tunerState.freqWindow.length > 5 || (tunerState.freqWindow.length > 1 && now - tunerState.freqWindow[0].ts > 135)) {
              tunerState.freqWindow.shift();
            }
            const sortedFreqs = tunerState.freqWindow.map(x => x.freq).sort((a, b) => a - b);
            let cleanFreq = sortedFreqs[sortedFreqs.length >> 1];
            if (sortedFreqs.length >= 4) {
              // Média aparada central (descarta o menor e o maior extremo) para resolução sub-cent contínua
              let sumMid = 0;
              for (let i = 1; i < sortedFreqs.length - 1; i++) sumMid += sortedFreqs[i];
              cleanFreq = sumMid / (sortedFreqs.length - 2);
            }

            let targetIdx = tunerState.selectedIdx;
            if (tunerState.autoMode || targetIdx < 0 || targetIdx >= preset.strings.length) {
              let bestIdx = 0;
              let bestDist = Infinity;
              preset.strings.forEach((s, idx) => {
                const dist = Math.abs(1200 * Math.log2(cleanFreq / (s.freq * a4Ratio)));
                if (dist < bestDist) {
                  bestDist = dist;
                  bestIdx = idx;
                }
              });

              if (bestIdx !== tunerState.selectedIdx) {
                const hadActive = tunerState.hasSignal && tunerState.selectedIdx >= 0 && preset.strings[tunerState.selectedIdx];
                if (!hadActive) {
                  tunerState.selectedIdx = bestIdx;
                  tunerState.candStrIdx = bestIdx;
                  tunerState.candStrSince = now;
                  tunerState.inTuneSince = 0;
                  tunerState.isLockedTuned = false;
                  tunerState.chimePlayedForIdx = -1;
                  renderTunerControls();
                } else {
                  const curDist = Math.abs(1200 * Math.log2(cleanFreq / (preset.strings[tunerState.selectedIdx].freq * a4Ratio)));
                  // Exige vantagem clara de ao menos 35 cents para evitar alternância em corda muito desafinada
                  if (curDist - bestDist >= 35) {
                    if (tunerState.candStrIdx !== bestIdx) {
                      tunerState.candStrIdx = bestIdx;
                      tunerState.candStrSince = now;
                    }
                    const switchWait = curDist > 180 ? 55 : 105;
                    if (now - tunerState.candStrSince >= switchWait) {
                      tunerState.selectedIdx = bestIdx;
                      tunerState.inTuneSince = 0;
                      tunerState.isLockedTuned = false;
                      tunerState.chimePlayedForIdx = -1;
                      tunerState.freqWindow = [{ freq: res.freq, ts: now }];
                      cleanFreq = res.freq;
                      const newTargetFreq = preset.strings[bestIdx].freq * a4Ratio;
                      const initC = Math.max(-220, Math.min(220, 1200 * Math.log2(cleanFreq / newTargetFreq)));
                      tunerState.smoothCents = initC;
                      tunerState.displayCents = initC;
                      tunerState.displayFreq = cleanFreq;
                      if (trail.length && trail[0].active) {
                        trail.unshift({ active: false, y: 56, pct: 50, cents: 0 });
                      }
                      renderTunerControls();
                    }
                  } else {
                    tunerState.candStrIdx = tunerState.selectedIdx;
                    tunerState.candStrSince = now;
                  }
                }
              } else {
                tunerState.candStrIdx = bestIdx;
                tunerState.candStrSince = now;
              }
              targetIdx = tunerState.selectedIdx >= 0 ? tunerState.selectedIdx : bestIdx;
            }

            const targetStr = preset.strings[targetIdx];
            const targetFreq = targetStr.freq * a4Ratio;
            let rawCents = 1200 * Math.log2(cleanFreq / targetFreq);
            let clampedCents = Math.max(-220, Math.min(220, rawCents));

            const wasSilent = !tunerState.hasSignal;
            if (wasSilent) {
              // Se começou no pico de ataque da palhetada, amortece o salto inicial agudo
              const initDamp = (now < tunerState.pluckGuardUntil && Math.abs(clampedCents) < 28) ? 0.55 : 1.0;
              tunerState.smoothCents = clampedCents * initDamp;
              tunerState.displayCents = clampedCents * initDamp;
              tunerState.displayFreq = cleanFreq;
            } else {
              // Proteção contra o chirp agudo inicial da palhetada nos primeiros 58ms e convergência rápida logo após
              const inPluckGuard = now < tunerState.pluckGuardUntil && clampedCents > tunerState.smoothCents + 2.5;
              const justLeftPluckGuard = now >= tunerState.pluckGuardUntil && now <= tunerState.pluckGuardUntil + 75;
              const diffCents = Math.abs(clampedCents - tunerState.smoothCents);
              // Rastreamento dinâmico: rápido ao girar a tarraxa, ultraestável ao sustentar perto do centro
              let tauTrack;
              if (inPluckGuard) {
                tauTrack = 0.28;
              } else if (justLeftPluckGuard || diffCents > 7) {
                tauTrack = smoothOn ? 0.045 : 0.025;
              } else if (diffCents > 2.5) {
                tauTrack = smoothOn ? 0.090 : 0.042;
              } else {
                tauTrack = smoothOn ? 0.175 : 0.075;
              }
              const clarityWeight = Math.max(0.45, res.clarity * res.clarity);
              const alphaTrack = Math.min(1, (1 - Math.exp(-dspDt / tauTrack)) * clarityWeight);
              tunerState.smoothCents += (clampedCents - tunerState.smoothCents) * alphaTrack;
              tunerState.displayFreq += (cleanFreq - tunerState.displayFreq) * alphaTrack;
            }

            tunerState.hasSignal = true;
            tunerState.lastSignalTs = now;
          }
        }

        // Atualização visual contínua em 60/120fps (mesmo nos quadros intermediários entre análises DSP)
        if (tunerState.hasSignal && (!ranDsp || detectedThisDsp)) {
          const targetIdx = tunerState.selectedIdx;
          const targetStr = (targetIdx >= 0 && preset.strings[targetIdx]) ? preset.strings[targetIdx] : null;
          if (targetStr) {
            const tauVis = smoothOn ? 0.055 : 0.026;
            const alphaVis = 1 - Math.exp(-dt / tauVis);
            const forceSnap = (now - tunerState.lastSignalTs < 22) && Math.abs(tunerState.displayCents - tunerState.smoothCents) > 35;
            if (forceSnap) {
              tunerState.displayCents = tunerState.smoothCents;
            } else {
              tunerState.displayCents += (tunerState.smoothCents - tunerState.displayCents) * alphaVis;
            }

            if (now - tunerState.lastTrailSampleTs >= 26) {
              tunerState.lastTrailSampleTs = now;
              trail.unshift({
                active: true,
                y: 56,
                pct: centsToTunerPct(tunerState.displayCents),
                cents: tunerState.displayCents
              });
            }

            const holdTol = tunerState.isLockedTuned ? TUNER_EXIT_TUNED_CENTS : TUNER_ENTER_TUNED_CENTS;
            if (
              now >= tunerState.refToneNoConfirmUntil &&
              Math.abs(tunerState.displayCents) <= holdTol &&
              Math.abs(tunerState.smoothCents) <= TUNER_EXIT_TUNED_CENTS
            ) {
              if (!tunerState.inTuneSince) tunerState.inTuneSince = now;
              if (now - tunerState.inTuneSince > 420 && !tunerState.tunedSet.has(targetIdx)) {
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

            updateTunerPinUI(tunerState.displayCents, targetStr, tunerState.displayFreq, true, false);
          }
        } else {
          const sinceLast = now - tunerState.lastSignalTs;
          const targetStr = tunerState.selectedIdx >= 0 ? preset.strings[tunerState.selectedIdx] : null;
          if (tunerState.hasSignal && sinceLast <= 920 && targetStr) {
            // Mantém o pino estável na sustentação final da nota antes de repousar
            const tauTail = smoothOn ? 0.16 : 0.08;
            const alphaTail = 1 - Math.exp(-dt / tauTail);
            tunerState.displayCents += (tunerState.smoothCents - tunerState.displayCents) * alphaTail;
            if (now - tunerState.lastTrailSampleTs >= 32) {
              tunerState.lastTrailSampleTs = now;
              trail.unshift({
                active: true,
                y: 56,
                pct: centsToTunerPct(tunerState.displayCents),
                cents: tunerState.displayCents
              });
            }
            updateTunerPinUI(tunerState.displayCents, targetStr, tunerState.displayFreq, true, false);
          } else {
            if (tunerState.hasSignal) {
              tunerState.hasSignal = false;
              tunerState.isLockedTuned = false;
              tunerState.inTuneSince = 0;
              tunerState.freqWindow = [];
              if (trail.length && trail[0].active) {
                trail.unshift({ active: false, y: 56, pct: 50, cents: 0 });
              }
            }
            // Retorno lento e suave do pino para o centro em repouso
            const alphaIdle = 1 - Math.exp(-dt / 0.26);
            tunerState.displayCents += (0 - tunerState.displayCents) * alphaIdle;
            if (Math.abs(tunerState.displayCents) < 0.08) tunerState.displayCents = 0;
            updateTunerPinUI(tunerState.displayCents, targetStr, 0, false, false);
          }
        }

        const isTunedNow = tunerState.hasSignal && tunerState.isLockedTuned;
        drawTunerCanvas(isTunedNow, tunerState.hasSignal);
        tunerState.rafId = requestAnimationFrame(tunerTick);
      }

      async function startTunerMic() {
        if (tunerState.micStarting) return;
        tunerState.micStarting = true;
        const retryBtn = $('btn-tuner-mic-retry');
        if (retryBtn) retryBtn.classList.add('view-hidden');
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Microfone indisponível');
          }
          // Fecha stream anterior caso esteja reiniciando após mudança nas configurações de microfone
          if (tunerState.stream) {
            tunerState.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
            tunerState.stream = null;
          }
          if (tunerState.audioCtx) {
            try { tunerState.audioCtx.close(); } catch (e) {}
            tunerState.audioCtx = null;
          }

          const rawMode = !state.micPrefs || state.micPrefs.disableNoiseSuppression !== false;
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: getMicAudioConstraints()
          });
          if (!tunerState.open) {
            stream.getTracks().forEach(t => t.stop());
            tunerState.micStarting = false;
            return;
          }
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx({ latencyHint: 'interactive' });
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(stream);
          // Filtro passa-banda de fase limpa (26 Hz – 2400 Hz): preserva fundamental do Baixo E1 e harmônicos do Violão/Ukulele
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 26;
          hp.Q.value = 0.707;

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 2400;
          lp.Q.value = 0.707;

          const analyser = ctx.createAnalyser();
          try {
            analyser.fftSize = 8192;
          } catch (e) {
            analyser.fftSize = 4096;
          }
          analyser.smoothingTimeConstant = 0;

          source.connect(hp);
          hp.connect(lp);
          lp.connect(analyser);

          tunerState.micRawMode = rawMode;
          tunerState.stream = stream;
          tunerState.audioCtx = ctx;
          tunerState.analyser = analyser;
          tunerState.buf = new Float32Array(analyser.fftSize);
          getTunerDspWorkspace(analyser.fftSize);
        } catch (err) {
          if (retryBtn) retryBtn.classList.remove('view-hidden');
          const freqLabel = $('tuner-freq-label');
          if (freqLabel) freqLabel.textContent = 'Permita o microfone ou toque nas cordas';
        } finally {
          tunerState.micStarting = false;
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
        tunerState.micRawMode = null;
        tunerState.micStarting = false;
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
          tunerState.autoMode = true;
        }
        const readerOpen = !!($('reader-view') && !$('reader-view').classList.contains('view-hidden'));
        if (tv) tv.classList.toggle('is-above-reader', readerOpen);
        const alreadyOpen = !!tunerState.open;
        tunerState.open = true;
        tunerState.hasSignal = false;
        tunerState.isLockedTuned = false;
        tunerState.donePopupShown = false;
        hideTunerDonePopup();
        tunerState.trail = [];
        tunerState.freqWindow = [];
        tunerState.smoothCents = 0;
        tunerState.displayCents = 0;
        tunerState.displayFreq = 0;
        tunerState.prevRms = 0;
        tunerState.noiseFloorRms = 0.0012;
        tunerState.pluckGuardUntil = 0;
        tunerState.lastTickTs = 0;
        tunerState.lastDspTs = 0;
        tunerState.lastTrailSampleTs = 0;
        tunerState.lastReadoutTs = 0;
        tunerState.candStrIdx = -1;
        tunerState.candStrSince = 0;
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
          tunerState.candStrIdx = -1;
          tunerState.candStrSince = 0;
          tunerState.inTuneSince = 0;
          tunerState.isLockedTuned = false;
          tunerState.freqWindow = [];
          if (!tunerState.autoMode && tunerState.selectedIdx < 0) {
            tunerState.selectedIdx = 0;
          }
          renderTunerControls();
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
          tunerState.autoMode = true;
          if ($('tuner-auto-toggle')) $('tuner-auto-toggle').checked = true;
          tunerState.tunedSet.clear();
          tunerState.trail = [];
          tunerState.freqWindow = [];
          tunerState.smoothCents = 0;
          tunerState.displayCents = 0;
          tunerState.isLockedTuned = false;
          tunerState.hasSignal = false;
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
            // Trava na corda escolhida manualmente para não ser sobrescrita por ruído ou cordas vizinhas
            tunerState.autoMode = false;
            if ($('tuner-auto-toggle')) $('tuner-auto-toggle').checked = false;
            tunerState.freqWindow = [];
            tunerState.inTuneSince = 0;
            tunerState.isLockedTuned = false;
            tunerState.hasSignal = false;
            const s = preset.strings[idx];
            playTunerReferenceTone(s.freq * getTunerA4Ratio());
            renderTunerControls();
            updateTunerPinUI(0, s, s.freq * getTunerA4Ratio(), false, true);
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
        return !!metronomeState.running;
      }

      function setMetronomeShowInReader(enabled) {
        const on = !!enabled;
        metronomeState.showInReader = on;
        if (!on && metronomeState.running) {
          stopMetronome();
        }
        saveMetronomePrefs();
        syncMetronomeReaderBars();
        if (typeof syncAdjustPop === 'function') syncAdjustPop();
      }

      function foldMetronomePillToIcon() {
        if (metronomeState.running) stopMetronome();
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
          const scrollPop = $('scroll-pop');
          const scrollPopOpen = !!(scrollPop && !scrollPop.classList.contains('view-hidden'));
          fab.classList.toggle('is-low', dockCollapsed && !scrollPopOpen);
          fab.classList.toggle('is-above-scroll', scrollPopOpen);
          if (showFab && scrollPopOpen && scrollPop) {
            const top = scrollPop.getBoundingClientRect().top;
            if (top > 0) {
              fab.style.bottom = Math.max(120, Math.round(window.innerHeight - top + 10)) + 'px';
            }
          } else {
            fab.style.bottom = '';
          }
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
        if (shouldStop === true && metronomeState.running) {
          stopMetronome();
        }
        if (!metronomeState.open) {
          syncMetronomeReaderBars();
          return;
        }
        metronomeState.open = false;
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

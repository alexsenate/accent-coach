// dsp.js — signal analysis. Pure functions over Float32Array PCM, no DOM, no audio graph.
// Everything here is plain arithmetic so it can also run inside a Worker or in Node for tests.

// ---------------------------------------------------------------- FFT

/** In-place iterative radix-2 Cooley–Tukey. re/im are Float32Array of length n (power of 2). */
export function fft(re, im) {
  const n = re.length;
  // bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k],         ai = im[i + k];
        const br = re[i + k + len / 2], bi = im[i + k + len / 2];
        const tr = br * cr - bi * ci;
        const ti = br * ci + bi * cr;
        re[i + k] = ar + tr;  im[i + k] = ai + ti;
        re[i + k + len / 2] = ar - tr;  im[i + k + len / 2] = ai - ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

const nextPow2 = (x) => { let p = 1; while (p < x) p <<= 1; return p; };

/** Hamming window of length n, cached. */
const winCache = new Map();
function hamming(n) {
  let w = winCache.get(n);
  if (!w) {
    w = new Float32Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));
    winCache.set(n, w);
  }
  return w;
}

/** Magnitude spectrum of one windowed frame. Returns Float32Array of fftSize/2 bins. */
export function magSpectrum(pcm, start, len, fftSize) {
  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  const w = hamming(len);
  for (let i = 0; i < len; i++) {
    const s = start + i;
    re[i] = (s >= 0 && s < pcm.length ? pcm[s] : 0) * w[i];
  }
  fft(re, im);
  const half = fftSize >> 1;
  const mag = new Float32Array(half);
  for (let i = 0; i < half; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}

// ---------------------------------------------------------------- frame features

export const DEFAULTS = { winSec: 0.025, hopSec: 0.010 };

/**
 * Frame-wise acoustic features.
 * Returns parallel arrays; index i covers the window centred at t[i] seconds.
 *   rms      dBFS (−100 floor)
 *   zcr      zero crossings per second
 *   hf       share of spectral energy above 3.5 kHz
 *   mid      share between 1 and 3.5 kHz
 *   lf       share below 1 kHz
 *   centroid spectral centroid, Hz
 *   flat     spectral flatness 0..1 (1 = noise-like)
 *   f0       estimated pitch, Hz, or 0
 *   voiced   0/1 from autocorrelation strength
 */
export function computeFrames(pcm, sr, opt = {}) {
  const winSec = opt.winSec ?? DEFAULTS.winSec;
  const hopSec = opt.hopSec ?? DEFAULTS.hopSec;
  const win = Math.max(64, Math.round(winSec * sr));
  const hop = Math.max(1, Math.round(hopSec * sr));
  const fftSize = nextPow2(win);
  const n = Math.max(0, Math.floor((pcm.length - win) / hop) + 1);

  const t = new Float32Array(n), rms = new Float32Array(n), zcr = new Float32Array(n);
  const hf = new Float32Array(n), mid = new Float32Array(n), lf = new Float32Array(n);
  const centroid = new Float32Array(n), flat = new Float32Array(n);
  const f0 = new Float32Array(n), voiced = new Uint8Array(n);

  const binHz = sr / fftSize;
  const frame = new Float32Array(win);

  for (let i = 0; i < n; i++) {
    const start = i * hop;
    t[i] = (start + win / 2) / sr;

    let sum = 0, cross = 0, prev = 0;
    for (let k = 0; k < win; k++) {
      const v = pcm[start + k];
      frame[k] = v;
      sum += v * v;
      if (k > 0 && ((v >= 0) !== (prev >= 0))) cross++;
      prev = v;
    }
    const r = Math.sqrt(sum / win);
    rms[i] = r > 1e-10 ? 20 * Math.log10(r) : -100;
    zcr[i] = (cross * sr) / win;

    const mag = magSpectrum(pcm, start, win, fftSize);
    let tot = 0, wsum = 0, hfE = 0, midE = 0, lfE = 0;
    let logSum = 0, lin = 0, cnt = 0;
    for (let b = 1; b < mag.length; b++) {
      const f = b * binHz;
      if (f > sr / 2) break;
      const e = mag[b] * mag[b];
      tot += e; wsum += e * f;
      if (f < 1000) lfE += e; else if (f < 3500) midE += e; else hfE += e;
      logSum += Math.log(mag[b] + 1e-12);
      lin += mag[b] + 1e-12;
      cnt++;
    }
    if (tot > 0) {
      centroid[i] = wsum / tot;
      hf[i] = hfE / tot; mid[i] = midE / tot; lf[i] = lfE / tot;
    }
    if (cnt > 0) {
      const geo = Math.exp(logSum / cnt), ari = lin / cnt;
      flat[i] = ari > 0 ? Math.min(1, geo / ari) : 0;
    }

    const p = pitch(frame, sr);
    f0[i] = p.f0;
    voiced[i] = p.strength > 0.33 && p.f0 > 0 ? 1 : 0;
  }

  return { sr, hop, hopSec: hop / sr, win, n, t, rms, zcr, hf, mid, lf, centroid, flat, f0, voiced };
}

// ---------------------------------------------------------------- pitch

/** Normalised autocorrelation pitch estimate over 70–400 Hz. */
export function pitch(frame, sr) {
  const minLag = Math.floor(sr / 400);
  const maxLag = Math.min(Math.floor(sr / 70), frame.length - 1);
  if (maxLag <= minLag) return { f0: 0, strength: 0 };

  let mean = 0;
  for (let i = 0; i < frame.length; i++) mean += frame[i];
  mean /= frame.length;

  let e0 = 0;
  for (let i = 0; i < frame.length; i++) { const v = frame[i] - mean; e0 += v * v; }
  if (e0 < 1e-9) return { f0: 0, strength: 0 };

  let bestLag = 0, best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let num = 0, den = 0;
    for (let i = 0; i + lag < frame.length; i++) {
      const a = frame[i] - mean, b = frame[i + lag] - mean;
      num += a * b; den += b * b;
    }
    const r = den > 1e-12 ? num / Math.sqrt(e0 * den) : 0;
    if (r > best) { best = r; bestLag = lag; }
  }
  return bestLag ? { f0: sr / bestLag, strength: best } : { f0: 0, strength: 0 };
}

// ---------------------------------------------------------------- formants

/** Decimate to ~targetSr with a short FIR low-pass first (anti-alias). */
export function decimate(pcm, sr, targetSr = 12000) {
  const factor = Math.max(1, Math.floor(sr / targetSr));
  if (factor === 1) return { pcm, sr };
  // windowed-sinc low-pass at 0.45 * new Nyquist
  const cutoff = 0.45 / factor;
  const M = 24 * factor;
  const h = new Float32Array(2 * M + 1);
  let sum = 0;
  for (let i = -M; i <= M; i++) {
    const x = 2 * Math.PI * cutoff * i;
    const sinc = i === 0 ? 2 * cutoff : Math.sin(x) / (Math.PI * i);
    const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * (i + M)) / (2 * M));
    h[i + M] = sinc * w;
    sum += h[i + M];
  }
  for (let i = 0; i < h.length; i++) h[i] /= sum;

  const outLen = Math.floor(pcm.length / factor);
  const out = new Float32Array(outLen);
  for (let o = 0; o < outLen; o++) {
    const c = o * factor;
    let acc = 0;
    for (let k = -M; k <= M; k++) {
      const s = c + k;
      if (s >= 0 && s < pcm.length) acc += pcm[s] * h[k + M];
    }
    out[o] = acc;
  }
  return { pcm: out, sr: sr / factor };
}

/** Levinson–Durbin: autocorrelation r[0..p] -> LPC coefficients a[1..p]. */
export function levinson(r, p) {
  const a = new Float64Array(p + 1);
  if (!(r[0] > 0)) return { a, err: 0 };
  let err = r[0];
  a[0] = 1;
  const tmp = new Float64Array(p + 1);
  for (let i = 1; i <= p; i++) {
    let acc = r[i];
    for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
    const k = -acc / err;
    for (let j = 0; j <= i; j++) tmp[j] = a[j];
    for (let j = 1; j < i; j++) a[j] = tmp[j] + k * tmp[i - j];
    a[i] = k;
    err *= 1 - k * k;
    if (err <= 0) { err = 1e-9; break; }
  }
  return { a, err };
}

/**
 * F1/F2 by LPC spectral-envelope peak picking.
 *
 * The signal is decimated to ~12 kHz, pre-emphasised, Hamming-windowed, and fitted
 * with an order-12 all-pole model; the envelope 1/|A(e^jw)| is then evaluated on a
 * 5 Hz grid and its first two peaks are taken as F1 and F2. This is an estimate:
 * it is reliable enough to separate /i/ from /ɪ/ from /æ/ on a chart, but it is not
 * a phonetician's measurement, and it degrades on noisy or very breathy recordings.
 *
 * Returns {f1, f2, ok}.
 */
export function formants(pcm, sr, centerSample, winSec = 0.030) {
  const winOrig = Math.round(winSec * sr);
  const a0 = Math.max(0, Math.round(centerSample - winOrig / 2));
  const b0 = Math.min(pcm.length, a0 + winOrig);
  if (b0 - a0 < 64) return { f1: 0, f2: 0, ok: false };

  const seg = pcm.subarray(a0, b0);
  const { pcm: ds, sr: dsr } = decimate(seg, sr, 12000);
  const n = ds.length;
  if (n < 64) return { f1: 0, f2: 0, ok: false };

  // pre-emphasis + window
  const x = new Float64Array(n);
  const w = 0.54, w2 = 0.46;
  for (let i = 0; i < n; i++) {
    const pe = ds[i] - 0.97 * (i > 0 ? ds[i - 1] : 0);
    x[i] = pe * (w - w2 * Math.cos((2 * Math.PI * i) / (n - 1)));
  }

  const p = 12;
  const r = new Float64Array(p + 1);
  for (let lag = 0; lag <= p; lag++) {
    let acc = 0;
    for (let i = lag; i < n; i++) acc += x[i] * x[i - lag];
    r[lag] = acc;
  }
  if (!(r[0] > 1e-12)) return { f1: 0, f2: 0, ok: false };
  const { a } = levinson(r, p);

  // evaluate 1/|A| on a 5 Hz grid up to 4 kHz
  const step = 5, maxF = 4000;
  const m = Math.floor(maxF / step) + 1;
  const env = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const om = (2 * Math.PI * i * step) / dsr;
    let re = 0, im = 0;
    for (let k = 0; k <= p; k++) { re += a[k] * Math.cos(om * k); im -= a[k] * Math.sin(om * k); }
    const mag = Math.hypot(re, im);
    env[i] = mag > 1e-12 ? -20 * Math.log10(mag) : -240;
  }

  const raw = [];
  for (let i = 1; i < m - 1; i++) {
    if (env[i] > env[i - 1] && env[i] >= env[i + 1]) {
      const den = env[i - 1] - 2 * env[i] + env[i + 1];
      const d = den !== 0 ? (0.5 * (env[i - 1] - env[i + 1])) / den : 0;
      raw.push({ i, f: (i + d) * step, a: env[i] });
    }
  }
  // Topographic prominence: how far the envelope falls on each side before it
  // rises again. A shoulder on the skirt of a strong formant scores near zero and
  // is discarded; a real resonance stands clear of both its valleys.
  const peaks = [];
  for (let k = 0; k < raw.length; k++) {
    const { i, f, a } = raw[k];
    let lv = a;
    for (let j = i; j >= 0; j--) { lv = Math.min(lv, env[j]); if (env[j] > a) break; }
    let rv = a;
    for (let j = i; j < m; j++) { rv = Math.min(rv, env[j]); if (env[j] > a) break; }
    const prom = Math.min(a - lv, a - rv);
    if (prom >= 2.5) peaks.push({ f, a, prom });
  }

  const f1c = peaks.filter((q) => q.f >= 200 && q.f <= 1200);
  if (!f1c.length) return { f1: 0, f2: 0, ok: false };
  const f1 = f1c[0];
  const f2c = peaks.filter((q) => q.f > f1.f + 150 && q.f <= 3600);
  if (!f2c.length) return { f1: f1.f, f2: 0, ok: false };
  const f2 = f2c[0];
  return { f1: f1.f, f2: f2.f, ok: true };
}

// ---------------------------------------------------------------- envelope helpers

/** Moving-average smoothing over a frame series. k = half-width in frames. */
export function smooth(arr, k = 2) {
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(arr.length - 1, i + k); j++) { s += arr[j]; c++; }
    out[i] = s / c;
  }
  return out;
}

export function percentile(arr, p) {
  const a = Array.from(arr).filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return 0;
  const i = Math.min(a.length - 1, Math.max(0, Math.round((p / 100) * (a.length - 1))));
  return a[i];
}

/**
 * Speech region by adaptive threshold with hysteresis.
 * Returns {start, end} frame indices (end exclusive), or null when nothing is above the floor.
 */
export function speechRegion(frames, opt = {}) {
  const rms = smooth(frames.rms, 1);
  const floor = percentile(rms, 15);
  const peak = percentile(rms, 99);
  if (peak - floor < (opt.minSnr ?? 8)) return null;

  const onThr = floor + Math.max(10, (peak - floor) * 0.30);
  const offThr = floor + Math.max(6, (peak - floor) * 0.16);

  let start = -1, end = -1;
  for (let i = 0; i < rms.length; i++) if (rms[i] >= onThr) { start = i; break; }
  if (start < 0) return null;
  for (let i = rms.length - 1; i >= 0; i--) if (rms[i] >= onThr) { end = i + 1; break; }

  // widen out to the off-threshold so we keep quiet final consonants
  while (start > 0 && rms[start - 1] >= offThr) start--;
  while (end < rms.length && rms[end] >= offThr) end++;

  // keep a short trailing tail: final stop bursts and fricatives live there.
  // Deliberately small — padding silence here makes a dropped ending look like a
  // stop closure, and the level gates in analyze.js depend on it staying tight.
  const tail = Math.round(0.03 / frames.hopSec);
  end = Math.min(rms.length, end + tail);

  return { start, end, floor, peak, onThr, offThr };
}

/**
 * Sonorant nuclei: peaks in the smoothed energy envelope restricted to voiced,
 * low-ZCR frames. These stand in for syllable centres.
 */
export function findNuclei(frames, region) {
  const { start, end, floor, peak } = region;
  const e = smooth(frames.rms, 2);
  const minLevel = floor + (peak - floor) * 0.42;
  const minGap = Math.max(2, Math.round(0.075 / frames.hopSec));

  const cand = [];
  for (let i = start + 1; i < end - 1; i++) {
    if (e[i] < minLevel) continue;
    if (frames.zcr[i] > 4200) continue;          // exclude frication
    if (!frames.voiced[i] && frames.lf[i] < 0.5) continue;
    if (e[i] >= e[i - 1] && e[i] >= e[i + 1]) cand.push(i);
  }
  // merge candidates closer than minGap, keep the loudest
  const peaks = [];
  for (const c of cand) {
    const last = peaks[peaks.length - 1];
    if (last != null && c - last < minGap) {
      if (e[c] > e[last]) peaks[peaks.length - 1] = c;
    } else peaks.push(c);
  }
  // prominence filter: a peak must rise 4 dB above the valley separating it from its neighbour
  const kept = [];
  for (let i = 0; i < peaks.length; i++) {
    if (i === 0) { kept.push(peaks[i]); continue; }
    const a = peaks[i - 1], b = peaks[i];
    let valley = Infinity;
    for (let j = a; j <= b; j++) valley = Math.min(valley, e[j]);
    if (Math.min(e[a], e[b]) - valley >= 4) kept.push(b);
    else if (e[b] > e[a]) kept[kept.length - 1] = b;
  }
  return kept;
}

/** Extent of the nucleus around a peak: walk out while energy stays within `drop` dB. */
export function nucleusSpan(frames, peakIdx, region, drop = 7) {
  const e = smooth(frames.rms, 2);
  const lvl = e[peakIdx] - drop;
  let a = peakIdx, b = peakIdx;
  while (a > region.start && e[a - 1] >= lvl) a--;
  while (b < region.end - 1 && e[b + 1] >= lvl) b++;
  return { a, b };
}

export const frameToSec = (frames, i) => i * frames.hopSec;

// ui.js — DOM builders and canvas drawing. No app logic, no audio.

import { PHONES, isVowel } from './phones.js';

/** Minimal element builder. Text always goes in as text, never as markup. */
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;             // only for strings we author
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return n;
}

export const clear = (node) => { while (node.firstChild) node.removeChild(node.firstChild); return node; };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Size a canvas to its CSS box at device resolution. Returns a scaled 2D context. */
function fit(canvas) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 300;
  const h = canvas.clientHeight || 90;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

// ---------------------------------------------------------------- phoneme strip

/**
 * The phoneme strip. Vowels are tinted, the final consonant cluster is drawn
 * apart with a dashed border, and after an attempt that block is filled green or
 * red — it is the single thing this app is about, so it gets the loud treatment.
 */
export function phonemeStrip(phones, { codaStatus = null } = {}) {
  let codaFrom = phones.length;
  while (codaFrom > 0 && !isVowel(phones[codaFrom - 1])) codaFrom--;

  const strip = el('div', { class: 'strip' });
  phones.forEach((p, i) => {
    const d = PHONES[p];
    const isCoda = i >= codaFrom && codaFrom < phones.length;
    const cls = ['seg'];
    if (isVowel(p)) cls.push('vowel');
    if (isCoda) {
      cls.push('coda');
      if (codaStatus === 'good') cls.push('lit');
      else if (codaStatus === 'off') cls.push('dark');
    }
    strip.append(el('span', { class: cls.join(' '), text: d ? d.ipa : p }));
  });
  return strip;
}

// ---------------------------------------------------------------- expected envelope

/**
 * A schematic energy envelope built from the phone sequence and typical segment
 * durations. This is NOT a recording of a native speaker — the app has no way to
 * capture the synthesiser's samples — so it is drawn as a line and labelled as a
 * target shape. It is still the useful comparison: it shows where energy should
 * be, and above all that the word does not end at the vowel.
 */
export function expectedEnvelope(phones, stressOrdinal = 1) {
  const pts = [];
  const add = (ms, level) => {
    const n = Math.max(1, Math.round(ms / 10));
    for (let i = 0; i < n; i++) pts.push(level);
  };
  let vowelSeen = 0;
  for (const p of phones) {
    const d = PHONES[p];
    if (!d) continue;
    switch (d.type) {
      case 'vowel': {
        vowelSeen++;
        const stressed = vowelSeen === stressOrdinal;
        const base = d.schwa ? 70 : d.long ? 180 : 115;
        const lvl = d.schwa ? 0.5 : 0.95;
        const ms = stressed ? base * 1.25 : base * (d.schwa ? 1 : 0.85);
        add(ms * 0.3, lvl * 0.75); add(ms * 0.4, lvl); add(ms * 0.3, lvl * 0.8);
        break;
      }
      case 'stop':
        add(55, 0.015); add(18, d.voiced ? 0.3 : 0.45); break;
      case 'affricate':
        add(50, 0.015); add(16, 0.42); add(70, 0.34); break;
      case 'fricative':
        if (d.sib) add(d.voiced ? 85 : 110, d.voiced ? 0.3 : 0.4);
        else add(d.ipa === 'h' ? 55 : 90, 0.16);
        break;
      case 'nasal':      add(70, 0.45); break;
      case 'approximant':add(70, 0.62); break;
      case 'glide':      add(55, 0.58); break;
      default:           add(60, 0.4);
    }
  }
  return pts;
}

// ---------------------------------------------------------------- waveform

/**
 * Energy envelope of the attempt, with the expected shape overlaid and the final
 * consonant region shaded. Both series are time-normalised to the full width so
 * the shapes can be compared even though the durations differ.
 */
export function drawWave(canvas, mine, expected, { codaFrom = null, status = null } = {}) {
  const { ctx, w, h } = fit(canvas);
  const pad = 6;
  const plotH = h - pad * 2;
  const line = css('--line'), ink = css('--ink-faint');
  const accent = css('--accent');
  const tone = status === 'off' ? css('--off') : status === 'close' ? css('--close') : css('--good');

  // baseline grid
  ctx.strokeStyle = line; ctx.lineWidth = 1;
  for (const f of [0, 0.5, 1]) {
    const y = pad + plotH * f;
    ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); ctx.stroke();
  }

  const at = (arr, x) => {
    if (!arr || !arr.length) return 0;
    const i = Math.min(arr.length - 1, Math.max(0, Math.round(x * (arr.length - 1))));
    return arr[i];
  };

  // shade the coda region of the attempt
  if (codaFrom != null && mine && mine.length) {
    const x0 = (codaFrom / mine.length) * w;
    ctx.fillStyle = tone;
    ctx.globalAlpha = 0.11;
    ctx.fillRect(x0, 0, w - x0, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = tone;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(x0 + .5, 0); ctx.lineTo(x0 + .5, h); ctx.stroke();
    ctx.setLineDash([]);
  }

  // expected: a thin line, explicitly a target rather than a recording
  if (expected && expected.length) {
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const y = pad + plotH * (1 - at(expected, px / w));
      px === 0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // the attempt: filled area
  if (mine && mine.length) {
    ctx.beginPath();
    ctx.moveTo(0, pad + plotH);
    for (let px = 0; px <= w; px += 1) {
      ctx.lineTo(px, pad + plotH * (1 - at(mine, px / w)));
    }
    ctx.lineTo(w, pad + plotH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad, 0, pad + plotH);
    grad.addColorStop(0, accent + '66');
    grad.addColorStop(1, accent + '14');
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 1) {
      const y = pad + plotH * (1 - at(mine, px / w));
      px === 0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- score ring

export function scoreRing(score) {
  const r = 30, c = 2 * Math.PI * r;
  const tone = score >= 80 ? '--good' : score >= 60 ? '--close' : '--off';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ring');
  svg.setAttribute('viewBox', '0 0 72 72');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Score ${score} out of 100`);
  svg.innerHTML =
    `<circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="6"></circle>` +
    `<circle cx="36" cy="36" r="${r}" fill="none" stroke="var(${tone})" stroke-width="6"` +
    ` stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - score / 100)}"` +
    ` transform="rotate(-90 36 36)"></circle>` +
    `<text x="36" y="43" text-anchor="middle">${score}</text>`;
  return svg;
}

// ---------------------------------------------------------------- vowel chart

const CHART_VOWELS = ['IY', 'IH', 'EY', 'EH', 'AE', 'AA', 'AH', 'AO', 'OW', 'UH', 'UW', 'ER'];

/**
 * F1/F2 vowel space, drawn the way phoneticians draw it: F2 descending left to
 * right, F1 descending bottom to top, so the plot matches tongue position in the
 * mouth. Reference targets are rings; the learner's measured vowels are dots.
 */
export function drawVowelChart(canvas, points) {
  const { ctx, w, h } = fit(canvas);
  const pad = { l: 26, r: 14, t: 14, b: 24 };
  const F2 = [2600, 700], F1 = [900, 230];   // axes run high-to-low
  const X = (f2) => pad.l + ((F2[0] - f2) / (F2[0] - F2[1])) * (w - pad.l - pad.r);
  const Y = (f1) => pad.t + ((F1[0] - f1) / (F1[0] - F1[1])) * (h - pad.t - pad.b);

  ctx.strokeStyle = css('--line'); ctx.lineWidth = 1;
  ctx.fillStyle = css('--ink-faint');
  ctx.font = `10px ${css('--font-mono') || 'monospace'}`;
  for (const f2 of [2400, 1800, 1200, 800]) {
    const x = X(f2);
    ctx.beginPath(); ctx.moveTo(x + .5, pad.t); ctx.lineTo(x + .5, h - pad.b); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(String(f2), x, h - pad.b + 13);
  }
  for (const f1 of [800, 600, 400, 300]) {
    const y = Y(f1);
    ctx.beginPath(); ctx.moveTo(pad.l, y + .5); ctx.lineTo(w - pad.r, y + .5); ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(String(f1), pad.l - 4, y + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillText('F2 (Hz) — tongue front ← → back', (w + pad.l) / 2, h - 3);

  // reference targets
  ctx.font = `13px ${css('--font-ipa') || 'serif'}`;
  for (const v of CHART_VOWELS) {
    const d = PHONES[v];
    const x = X(d.f2), y = Y(d.f1);
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); 
    ctx.strokeStyle = css('--ink-faint'); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = css('--ink-soft');
    ctx.fillText(d.ipa, x, y + 4.5);
  }

  // the learner's measurements, newest brightest
  const recent = points.slice(-70);
  recent.forEach((p, i) => {
    if (!p.f1 || !p.f2) return;
    const x = X(Math.max(F2[1], Math.min(F2[0], p.f2)));
    const y = Y(Math.max(F1[1], Math.min(F1[0], p.f1)));
    const tone = p.status === 'good' ? '--good' : p.status === 'close' ? '--close' : '--off';
    ctx.globalAlpha = 0.25 + 0.75 * ((i + 1) / recent.length);
    ctx.fillStyle = css(tone);
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------- check rows

const CHIP_TEXT = { good: 'good', close: 'close', off: 'off', unknown: 'n/a' };

export function checkRow(c, i) {
  const ev = c.evidence && Object.keys(c.evidence).length
    ? Object.entries(c.evidence)
        .filter(([, v]) => v !== '' && v != null && v !== false)
        .map(([k, v]) => `${k}: ${v}`).join('  ·  ')
    : null;
  return el('div', { class: 'check', style: `animation-delay:${i * 45}ms` },
    el('span', { class: `chip ${c.status}`, text: CHIP_TEXT[c.status] || c.status }),
    el('div', { class: 'check-body' },
      el('div', { class: 'label', text: c.label }),
      el('div', { class: 'detail', text: c.detail }),
      ev ? el('div', { class: 'ev', text: ev }) : null
    )
  );
}

export const ICONS = {
  practice: '<path d="M12 3v10m0 0a3 3 0 0 1-3-3V6a3 3 0 0 1 6 0v4a3 3 0 0 1-3 3Zm-7-3a7 7 0 0 0 14 0M12 18v3"/>',
  modules: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  progress:'<path d="M4 19V5m0 14h16M8 15l3.5-4 3 2.5L20 8"/>'
};

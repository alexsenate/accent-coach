// analyze.js — turns frame features into per-target diagnoses.
//
// Honest scope note: this is acoustic-cue detection against an expected phone
// sequence, not forced alignment and not a trained pronunciation scorer. It is
// good at things that leave an unmistakable acoustic trace — a missing final
// fricative, a missing stop closure, an inserted vowel, a wrong syllable count,
// the /ɪ/–/iː/ distance. It is weaker on place of articulation and on anything
// in a noisy recording. Every check reports its own confidence, and checks that
// cannot be made come back as 'unknown' rather than guessing.

import { PHONES, isVowel, syllableCount } from './phones.js';
import {
  computeFrames, speechRegion, findNuclei, nucleusSpan, formants, smooth
} from './dsp.js';

const MS = (frames, n) => n * frames.hopSec * 1000;

/** Trailing consonant cluster of a phone sequence. */
function finalCluster(p) {
  const out = [];
  for (let i = p.length - 1; i >= 0 && !isVowel(p[i]); i--) out.unshift(p[i]);
  return out;
}
/** Leading consonant cluster. */
function initialCluster(p) {
  const out = [];
  for (let i = 0; i < p.length && !isVowel(p[i]); i++) out.push(p[i]);
  return out;
}

const check = (id, label, status, score, detail, evidence = {}) =>
  ({ id, label, status, score, detail, evidence });

// ---------------------------------------------------------------- gated predicates
//
// Everything below is gated twice: a frame must be well above the noise floor AND
// not too far below the loudest part of the word. Gating on the floor alone lets
// room hiss masquerade as a final /s/, which is exactly the error this app exists
// to detect — so the gate matters more here than anywhere else.

function gates(frames, region) {
  const e = smooth(frames.rms, 1);
  const loudFloor = region.floor + 12;
  const loudPeak = region.peak - 30;
  const isLoud = (i) => e[i] >= loudFloor && e[i] >= loudPeak;

  // Voiceless frication. Two branches, because sibilants and non-sibilants look
  // nothing alike: /s ʃ/ are loud with energy concentrated high up, while /θ f/
  // are quiet and diffuse, spread across the mid and high bands. A detector tuned
  // only for /s/ scores every /θ/ as absent.
  const sibilantFric = (i) => !frames.voiced[i] && frames.hf[i] > 0.30 && frames.zcr[i] > 3500;
  const diffuseFric  = (i) => !frames.voiced[i] && (frames.hf[i] + frames.mid[i]) > 0.45
                              && frames.zcr[i] > 2500 && frames.lf[i] < 0.45;
  const fricRaw = (i) => isLoud(i) &&
    (sibilantFric(i) || diffuseFric(i) || (frames.hf[i] > 0.45 && frames.zcr[i] > 6000));
  // voiced frication (/z/, /v/, /ð/): noisy but with voicing underneath
  const fricVoiced = (i) => isLoud(i) && frames.hf[i] > 0.18 && frames.zcr[i] > 2600;

  /** A frame only counts as frication inside a run of >= minRun frames. */
  function runGated(pred, minRun = 2) {
    const n = frames.n;
    const hit = new Uint8Array(n);
    for (let i = 0; i < n; i++) hit[i] = pred(i) ? 1 : 0;
    const out = new Uint8Array(n);
    let i = 0;
    while (i < n) {
      if (!hit[i]) { i++; continue; }
      let j = i;
      while (j < n && hit[j]) j++;
      if (j - i >= minRun) for (let k = i; k < j; k++) out[k] = 1;
      i = j;
    }
    return out;
  }

  return { e, isLoud, fricRaw, fricVoiced, runGated };
}

// ---------------------------------------------------------------- region stats

/**
 * Summarise the stretch of signal after the last sonorant nucleus.
 *
 * Two things matter and are easy to get wrong:
 *  - a stop closure must be *internal* (energy on both sides, or a burst after it).
 *    Trailing silence at the end of the file is not a closure, it is just silence.
 *  - the offset slope tells an unreleased stop ("the mouth closed") apart from a
 *    deleted one ("the vowel just faded"), which is the distinction this app is for.
 */
function codaStats(frames, region, lastNucEnd, g, voicedTarget) {
  const a = Math.max(region.start, lastNucEnd);
  const b = region.end;
  const { e, isLoud } = g;
  const fricMask = g.runGated(voicedTarget ? g.fricVoiced : g.fricRaw, 2);

  let fricFrames = 0, voicedFrames = 0, nasalFrames = 0;
  let maxBurst = -Infinity, burstAt = -1, maxHf = 0;

  for (let i = a; i < b; i++) {
    if (fricMask[i]) fricFrames++;
    if (isLoud(i) && frames.voiced[i]) voicedFrames++;
    if (isLoud(i) && frames.voiced[i] && frames.lf[i] > 0.55 && e[i] < region.peak - 5) nasalFrames++;
    maxHf = Math.max(maxHf, frames.hf[i]);
    // A burst is a sharp rise out of a closure. Do NOT require high-frequency
    // energy: a /p/ burst is concentrated low down and a /k/ burst mid, so an
    // hf gate here would miss both.
    if (i > a && e[i] > region.floor + 10) {
      const jump = e[i] - e[i - 1];
      if (jump > maxBurst) { maxBurst = jump; burstAt = i; }
    }
  }
  if (!Number.isFinite(maxBurst)) maxBurst = 0;

  // Internal closure: the quiet stretch preceding the burst. This is the
  // structural signature of a stop and is place-independent.
  let internalClosure = 0;
  if (burstAt > a) {
    for (let i = a; i < burstAt; i++) if (e[i] <= region.floor + 9) internalClosure++;
  }

  // how abruptly the voiced part ended
  let offsetDrop = 0, offsetMs = 0;
  const look = Math.round(0.05 / frames.hopSec);
  const from = Math.max(region.start, Math.min(a, frames.n - 1));
  const lvl = e[from];
  for (let i = from; i < Math.min(b, from + look); i++) {
    const d = lvl - e[i];
    if (d > offsetDrop) { offsetDrop = d; offsetMs = MS(frames, i - from); }
  }
  const abrupt = offsetDrop >= 13 && offsetMs <= 32;

  return {
    a, b, durMs: MS(frames, b - a),
    fricMs: MS(frames, fricFrames),
    voicedMs: MS(frames, voicedFrames),
    nasalMs: MS(frames, nasalFrames),
    closureMs: MS(frames, internalClosure),
    maxBurst, burstAt, maxHf,
    offsetDrop, offsetMs, abrupt
  };
}

// ---------------------------------------------------------------- final consonants

function checkFinalConsonant(frames, region, nuclei, phones, g) {
  const cluster = finalCluster(phones);
  if (!cluster.length) {
    return check('final', 'Word ending', 'good', 100,
      'This word ends on a vowel, so there is nothing to clip.');
  }
  if (!nuclei.length) {
    return check('final', 'Word ending', 'unknown', 0,
      'Could not locate the vowel, so the ending could not be checked.');
  }

  const lastNuc = nuclei[nuclei.length - 1];
  const span = nucleusSpan(frames, lastNuc, region);
  const lastPh = PHONES[cluster[cluster.length - 1]];
  const voicedTarget = lastPh.voiced === 1;
  const st = codaStats(frames, region, span.b, g, voicedTarget);
  const names = cluster.map((p) => PHONES[p].ipa).join('');
  const label = `Final /${names}/`;

  const kinds = cluster.map((p) => PHONES[p].type);
  const wantFric = kinds.some((k) => k === 'fricative' || k === 'affricate');
  const wantStop = kinds.some((k) => k === 'stop' || k === 'affricate');
  const wantNasal = kinds.some((k) => k === 'nasal');

  const ev = {
    tailMs: Math.round(st.durMs), fricMs: Math.round(st.fricMs),
    closureMs: Math.round(st.closureMs), burstDb: Math.round(st.maxBurst),
    voicedMs: Math.round(st.voicedMs), offsetDropDb: Math.round(st.offsetDrop),
    offsetMs: Math.round(st.offsetMs)
  };

  // a vowel glued on after the consonant ("cat-uh", "sto-pe")
  const afterStart = st.burstAt > 0 ? st.burstAt + 1 : st.a;
  let added = 0;
  for (let i = afterStart; i < st.b; i++) {
    if (frames.voiced[i] && frames.zcr[i] < 2600 && frames.lf[i] > 0.5 && g.isLoud(i)) added++;
  }
  const addedMs = MS(frames, added);
  ev.addedVowelMs = Math.round(addedMs);

  if (wantFric && !wantStop) {
    if (st.fricMs >= 45) {
      if (addedMs >= 45) return check('final', label, 'off', 42,
        `The /${names}/ is there, but a vowel follows it — "…${names}-uh". Cut your voice the instant the friction stops.`, ev);
      return check('final', label, 'good', 92,
        `${Math.round(st.fricMs)} ms of clear friction at the end. That is what a listener needs to hear.`, ev);
    }
    if (st.fricMs >= 22) return check('final', label, 'close', 62,
      `The ending is there but very short (${Math.round(st.fricMs)} ms). Hold the friction about twice as long.`, ev);
    return check('final', label, 'off', 16,
      `No friction at the end — the word stops on the vowel, so the /${names}/ is lost.`, ev);
  }

  if (wantStop) {
    const released = st.maxBurst >= 7 && st.closureMs >= 20;
    const affricateOk = kinds.includes('affricate') && st.fricMs >= 35;
    if (addedMs >= 45 && (released || affricateOk)) {
      return check('final', label, 'off', 40,
        `The stop is there, but a vowel follows it — "…${names}-uh". English ends on the consonant: stop the air and leave it stopped.`, ev);
    }
    if (released || affricateOk) {
      return check('final', label, 'good', 94,
        `Clean release at the end — a ${Math.round(st.maxBurst)} dB burst. Clearly audible.`, ev);
    }
    if (st.abrupt) {
      return check('final', label, 'good', 80,
        `The vowel stops dead (${Math.round(st.offsetDrop)} dB in ${Math.round(st.offsetMs)} ms), so the closure is there even though you did not release it. That is normal English — though releasing it audibly is easier to check while you practise.`, ev);
    }
    // No burst and no abrupt cutoff. A genuinely deleted ending and a very
    // softly unreleased one are hard to tell apart, so say which is likelier and
    // say why, rather than asserting more than the signal supports.
    const fullLengthVowel = MS(frames, span.b - span.a + 1) >= 170;
    if (fullLengthVowel) {
      return check('final', label, 'off', 22,
        `No sign of the final /${names}/: the vowel runs its full length (${Math.round(MS(frames, span.b - span.a + 1))} ms) and then fades out gradually, with no closure cutting it off. This is the most common Spanish-to-English carryover there is.`, ev);
    }
    return check('final', label, 'off', 34,
      `I cannot hear the /${names}/. If you closed your mouth without releasing the air, that is correct English and simply too quiet to measure — but say it again and release the ending audibly so it can be checked.`, ev);
  }

  if (wantNasal) {
    if (st.nasalMs >= 35 || (st.voicedMs >= 40 && st.durMs >= 40)) {
      return check('final', label, 'good', 90,
        `The nasal is held at the end (${Math.round(Math.max(st.nasalMs, st.voicedMs))} ms of voiced murmur).`, ev);
    }
    return check('final', label, 'close', 55,
      `The final nasal is short. Hold the hum a little longer before stopping.`, ev);
  }

  if (st.voicedMs >= 35) return check('final', label, 'good', 88, `The ending is held and voiced.`, ev);
  return check('final', label, 'close', 55, `The final /${names}/ is faint. Let it ring a little longer.`, ev);
}

// ---------------------------------------------------------------- onset epenthesis

function checkOnsetCluster(frames, region, phones, g) {
  const init = initialCluster(phones);
  if (!(init.length >= 2 && init[0] === 'S')) return null;

  const mask = g.runGated(g.fricRaw, 3);   // need 30 ms of real hiss, not one stray frame
  let fricStart = -1, fricEnd = -1;
  const limit = Math.min(region.end, region.start + Math.round(0.40 / frames.hopSec));
  for (let i = region.start; i < limit; i++) {
    if (mask[i]) { if (fricStart < 0) fricStart = i; fricEnd = i; }
    else if (fricStart >= 0) break;        // first run only
  }

  const ev = {};
  if (fricStart < 0) {
    return check('onset', 'Initial /s/ cluster', 'off', 25,
      'No /s/ hiss at the start of the word — it has to open on the hiss itself.', ev);
  }

  let pre = 0;
  for (let i = region.start; i < fricStart; i++) {
    if (frames.voiced[i] && frames.zcr[i] < 2600 && frames.lf[i] > 0.5 && g.isLoud(i)) pre++;
  }
  const preMs = MS(frames, pre);
  ev.vowelBeforeSMs = Math.round(preMs);
  ev.sLengthMs = Math.round(MS(frames, fricEnd - fricStart + 1));

  if (preMs >= 35) return check('onset', 'Initial /s/ cluster', 'off', 22,
    `There is ${Math.round(preMs)} ms of vowel in front of the /s/ — you said "e-s…". Start the word on the hiss, voice switched off.`, ev);
  if (preMs >= 18) return check('onset', 'Initial /s/ cluster', 'close', 62,
    'A faint vowel is creeping in before the /s/. Begin with the air already hissing.', ev);
  return check('onset', 'Initial /s/ cluster', 'good', 93,
    `The word opens straight onto the /s/ — no "e" in front (${ev.sLengthMs} ms of hiss).`, ev);
}

// ---------------------------------------------------------------- syllables

function checkSyllables(frames, nuclei, phones, word) {
  const want = syllableCount(phones);
  const got = nuclei.length;
  const ev = { expected: want, detected: got };
  if (!got) return check('syllables', 'Syllable count', 'unknown', 0, 'No vowels were detected.', ev);
  if (got === want) return check('syllables', 'Syllable count', 'good', 95,
    `${want} syllable${want === 1 ? '' : 's'}, as expected.`, ev);
  if (got > want) return check('syllables', 'Syllable count', 'off', 35,
    `Heard ${got} syllables where "${word}" has ${want}. You are probably inserting a vowel to break up a consonant group.`, ev);
  return check('syllables', 'Syllable count', 'close', 55,
    `Heard ${got} where "${word}" has ${want}. Either a syllable was swallowed, or it ran together too fast to separate.`, ev);
}

// ---------------------------------------------------------------- vowel quality

function checkVowel(pcm, sr, frames, region, nuclei, item, calib) {
  const vowels = item.p.filter(isVowel);
  if (!vowels.length || !nuclei.length) return null;
  const ordinal = Math.min((item.st || 1) - 1, vowels.length - 1);
  const target = vowels[ordinal];
  const nucIdx = nuclei[Math.min(ordinal, nuclei.length - 1)];

  const span = nucleusSpan(frames, nucIdx, region, 6);
  const centre = Math.round(((span.a + span.b) / 2) * frames.hop + frames.win / 2);
  const f = formants(pcm, sr, centre);
  const durMs = MS(frames, span.b - span.a + 1);

  const ref = PHONES[target];
  const ev = {
    vowel: ref.ipa, f1: Math.round(f.f1), f2: Math.round(f.f2),
    targetF1: ref.f1, targetF2: ref.f2, durMs: Math.round(durMs), ok: f.ok
  };
  if (!f.ok || !f.f1 || !f.f2) return check('vowel', `Vowel /${ref.ipa}/`, 'unknown', 0,
    'The vowel was too short or too noisy to measure reliably.', ev);

  const kf1 = calib?.f1 ?? 0, kf2 = calib?.f2 ?? 0;
  const lf1 = Math.log(f.f1) - kf1, lf2 = Math.log(f.f2) - kf2;
  const dist = (ph) => Math.hypot(lf1 - Math.log(PHONES[ph].f1), (lf2 - Math.log(PHONES[ph].f2)) * 0.8);
  const dTarget = dist(target);
  ev.distance = +dTarget.toFixed(3);

  const allV = Object.keys(PHONES).filter((k) => PHONES[k].type === 'vowel' && !PHONES[k].schwa);
  let nearest = target, nd = Infinity;
  for (const v of allV) { const d = dist(v); if (d < nd) { nd = d; nearest = v; } }
  ev.nearest = PHONES[nearest].ipa;

  let partner = null;
  if (item.pairPhones) {
    const pv = item.pairPhones.filter(isVowel);
    if (pv[ordinal] && pv[ordinal] !== target) partner = pv[ordinal];
  }

  if (partner) {
    const dPartner = dist(partner);
    ev.partner = PHONES[partner].ipa;
    ev.partnerDistance = +dPartner.toFixed(3);
    const margin = dPartner - dTarget;
    if (margin > 0.10) return check('vowel', `Vowel /${ref.ipa}/`, 'good', 92,
      `Clearly /${ref.ipa}/ and not /${PHONES[partner].ipa}/. Measured F1 ${Math.round(f.f1)} Hz, F2 ${Math.round(f.f2)} Hz.`, ev);
    if (margin > -0.02) return check('vowel', `Vowel /${ref.ipa}/`, 'close', 66,
      `Sitting between /${ref.ipa}/ and /${PHONES[partner].ipa}/ — a listener could take it either way. ${vowelNudge(target, partner)}`, ev);
    return check('vowel', `Vowel /${ref.ipa}/`, 'off', 32,
      `This came out closer to /${PHONES[partner].ipa}/ than to /${ref.ipa}/. ${vowelNudge(target, partner)}`, ev);
  }

  if (dTarget < 0.16) return check('vowel', `Vowel /${ref.ipa}/`, 'good', 90,
    `On target. F1 ${Math.round(f.f1)} Hz, F2 ${Math.round(f.f2)} Hz.`, ev);
  if (dTarget < 0.30) {
    const drift = nearest === target
      ? 'a little off centre but still clearly the right vowel.'
      : `drifting toward /${PHONES[nearest].ipa}/.`;
    return check('vowel', `Vowel /${ref.ipa}/`, 'close', 68, `Close to /${ref.ipa}/ — ${drift}`, ev);
  }
  return check('vowel', `Vowel /${ref.ipa}/`, 'off', 38,
    `Measured nearer /${PHONES[nearest].ipa}/ than /${ref.ipa}/.`, ev);
}

function vowelNudge(target, partner) {
  const t = PHONES[target], p = PHONES[partner];
  const bits = [];
  if (t.f1 > p.f1 + 60) bits.push('open your jaw further');
  if (t.f1 < p.f1 - 60) bits.push('close your jaw a little');
  if (t.f2 > p.f2 + 120) bits.push('push the tongue forward');
  if (t.f2 < p.f2 - 120) bits.push('pull the tongue back');
  if (t.long && !p.long) bits.push('and hold it longer');
  if (!t.long && p.long) bits.push('and keep it short and relaxed');
  return bits.length ? `Try to ${bits.join(', ')}.` : '';
}

// ---------------------------------------------------------------- voicing

function checkFinalVoicing(frames, region, nuclei, phones, g) {
  const cluster = finalCluster(phones);
  if (!cluster.length || !nuclei.length) return null;
  const ph = PHONES[cluster[cluster.length - 1]];
  if (!['stop', 'fricative', 'affricate'].includes(ph.type)) return null;

  const span = nucleusSpan(frames, nuclei[nuclei.length - 1], region);
  const vowMs = MS(frames, span.b - span.a + 1);
  const st = codaStats(frames, region, span.b, g, ph.voiced === 1);
  const ev = { vowelMs: Math.round(vowMs), voicedTailMs: Math.round(st.voicedMs), voicedTarget: !!ph.voiced };
  const label = `Voicing of /${ph.ipa}/`;

  if (ph.voiced) {
    const longVowel = vowMs >= 150, buzz = st.voicedMs >= 25;
    if (longVowel && buzz) return check('voicing', label, 'good', 90,
      `Voiced ending: the vowel runs long (${Math.round(vowMs)} ms) and the voice carries into the consonant.`, ev);
    if (longVowel || buzz) return check('voicing', label, 'close', 68,
      `Partly there. Before /${ph.ipa}/ the vowel should stretch out — compare it against the voiceless partner.`, ev);
    return check('voicing', label, 'off', 38,
      `This sounds voiceless. The giveaway is the short vowel (${Math.round(vowMs)} ms); before /${ph.ipa}/ it should be noticeably longer.`, ev);
  }
  if (vowMs <= 230) return check('voicing', label, 'good', 88,
    `Voiceless ending with a suitably short vowel (${Math.round(vowMs)} ms).`, ev);
  return check('voicing', label, 'close', 70,
    `The vowel is long for a voiceless ending — it may come across as the voiced partner.`, ev);
}

// ---------------------------------------------------------------- frication identity

/**
 * /θ/ vs /s/, /ʃ/ vs /s/, /f/ vs /s/ from the spectral shape of the friction.
 * The search is restricted to where that phoneme is expected in the word, because
 * a global search finds the loudest hiss and that is often a different segment.
 */
function checkFricationQuality(frames, region, phones, g) {
  const idx = phones.findIndex((p) => ['TH', 'DH', 'S', 'Z', 'SH', 'F', 'V'].includes(p));
  if (idx < 0) return null;
  const want = phones[idx];
  const ref = PHONES[want];

  const span = region.end - region.start;
  const centre = region.start + span * ((idx + 0.5) / phones.length);
  const lo = Math.max(region.start, Math.round(centre - span * 0.30));
  const hi = Math.min(region.end, Math.round(centre + span * 0.30));

  const mask = g.runGated(ref.voiced ? g.fricVoiced : g.fricRaw, 2);
  let best = -1, bestHf = -1;
  for (let i = lo; i < hi; i++) {
    if (mask[i] && frames.hf[i] > bestHf) { bestHf = frames.hf[i]; best = i; }
  }
  const ev = { target: ref.ipa, searchedMs: Math.round(MS(frames, hi - lo)) };
  if (best < 0) {
    if (ref.type === 'fricative' && !ref.voiced) {
      return check('frication', `The /${ref.ipa}/ sound`, 'off', 30,
        `No friction found where the /${ref.ipa}/ should be.`, ev);
    }
    return check('frication', `The /${ref.ipa}/ sound`, 'unknown', 0,
      'No clear friction was found to measure.', ev);
  }

  const cen = frames.centroid[best], hf = frames.hf[best], flat = frames.flat[best];
  ev.centroidHz = Math.round(cen); ev.hfShare = +hf.toFixed(2); ev.flatness = +flat.toFixed(2);
  const sibilant = hf > 0.55 && cen > 4500;

  if (want === 'TH' || want === 'DH') {
    if (sibilant) return check('frication', `The /${ref.ipa}/ sound`, 'off', 34,
      `The friction is sharp and high (centroid ${Math.round(cen)} Hz) — that is an /s/, not /${ref.ipa}/. Put the tongue tip between your teeth; it should sound much softer and duller.`, ev);
    if (hf > 0.12) return check('frication', `The /${ref.ipa}/ sound`, 'good', 86,
      `Soft, diffuse friction (centroid ${Math.round(cen)} Hz) — consistent with a real /${ref.ipa}/.`, ev);
    return check('frication', `The /${ref.ipa}/ sound`, 'close', 60,
      'Very little friction. Blow a bit more air across the tongue tip.', ev);
  }
  if (want === 'S' || want === 'Z') {
    if (sibilant) return check('frication', `The /${ref.ipa}/ sound`, 'good', 90,
      `Bright, concentrated hiss (centroid ${Math.round(cen)} Hz) — a proper /${ref.ipa}/.`, ev);
    return check('frication', `The /${ref.ipa}/ sound`, 'close', 62,
      `Duller than a typical /${ref.ipa}/ (centroid ${Math.round(cen)} Hz). Bring the tongue nearer the ridge behind your teeth.`, ev);
  }
  if (want === 'SH') {
    if (cen > 1800 && cen < 5200 && hf > 0.35) return check('frication', `The /${ref.ipa}/ sound`, 'good', 88,
      `Lower, rounder friction than /s/ (centroid ${Math.round(cen)} Hz) — correct for /${ref.ipa}/.`, ev);
    return check('frication', `The /${ref.ipa}/ sound`, 'close', 62,
      `Pull the tongue back a little and round your lips — /${ref.ipa}/ sits lower than /s/.`, ev);
  }
  if (sibilant) return check('frication', `The /${ref.ipa}/ sound`, 'close', 58,
    `Sharper than a typical /${ref.ipa}/ — check it is teeth-on-lip, not tongue-on-ridge.`, ev);
  return check('frication', `The /${ref.ipa}/ sound`, 'good', 85,
    `Soft labiodental friction — consistent with /${ref.ipa}/.`, ev);
}

// ---------------------------------------------------------------- orchestration

export const FOCUS_BY_MODULE = {
  'final-stops': 'final',
  'final-fric': 'final',
  'ed-endings': 'syllables',
  's-clusters': 'onset',
  'b-v': 'frication',
  'th': 'frication',
  'i-vowels': 'vowel',
  'a-vowels': 'vowel',
  'u-vowels': 'vowel',
  's-z': 'voicing',
  'h-y-ng': 'final',
  'schwa': 'syllables',
  'r-l': 'final'
};

/**
 * Full analysis of one attempt.
 * @param {Float32Array} pcm  mono samples
 * @param {number} sr         sample rate
 * @param {object} item       lexicon item, optionally with pairPhones
 * @param {object} opt        { calib, moduleId }
 */
export function analyze(pcm, sr, item, opt = {}) {
  const frames = computeFrames(pcm, sr);
  const region = speechRegion(frames);

  if (!region) {
    return {
      ok: false, reason: 'quiet',
      message: 'That recording was too quiet to analyse. Hold the phone a little closer and say the word at normal speaking volume.',
      frames, checks: [], overall: 0
    };
  }

  const durMs = MS(frames, region.end - region.start);
  if (durMs < 90) {
    return {
      ok: false, reason: 'short',
      message: 'That was too short to analyse — try again and say the whole word.',
      frames, region, checks: [], overall: 0
    };
  }

  const nuclei = findNuclei(frames, region);
  const g = gates(frames, region);
  const checks = [];

  const push = (c) => { if (c) checks.push(c); };
  push(checkSyllables(frames, nuclei, item.p, item.w));
  push(checkOnsetCluster(frames, region, item.p, g));
  push(checkVowel(pcm, sr, frames, region, nuclei, item, opt.calib));
  push(checkFricationQuality(frames, region, item.p, g));
  push(checkFinalConsonant(frames, region, nuclei, item.p, g));
  push(checkFinalVoicing(frames, region, nuclei, item.p, g));

  // Overall score: the module's focus counts double, 'unknown' checks are excluded,
  // and the worst single check is blended in. A word with one dropped ending is not
  // 80% right — the ending is the part that carries the meaning — so a mean alone
  // would flatter it.
  const focus = FOCUS_BY_MODULE[opt.moduleId];
  let num = 0, den = 0, worst = 100;
  for (const c of checks) {
    if (c.status === 'unknown') continue;
    const w = c.id === focus ? 2 : 1;
    num += c.score * w; den += w;
    worst = Math.min(worst, c.score);
  }
  const mean = den ? num / den : 0;
  const overall = den ? Math.round(0.65 * mean + 0.35 * worst) : 0;

  return {
    ok: true, frames, region, nuclei, checks, overall,
    durationMs: Math.round(durMs),
    focus,
    envelope: envelopeFor(frames, region)
  };
}

/** Normalised 0..1 energy envelope over the speech region, for drawing. */
function envelopeFor(frames, region) {
  const e = smooth(frames.rms, 1);
  const out = [];
  const lo = region.floor, hi = region.peak;
  for (let i = region.start; i < region.end; i++) {
    out.push(Math.max(0, Math.min(1, (e[i] - lo) / Math.max(1, hi - lo))));
  }
  return out;
}

/**
 * Running speaker calibration. Averages the offset between measured and
 * reference formants in log space so later vowel judgements adapt to this voice.
 */
export function updateCalibration(calib, report, item) {
  const v = report?.checks?.find((c) => c.id === 'vowel');
  if (!v || !v.evidence?.ok || !v.evidence.f1 || !v.evidence.f2) return calib;
  const d1 = Math.log(v.evidence.f1) - Math.log(v.evidence.targetF1);
  const d2 = Math.log(v.evidence.f2) - Math.log(v.evidence.targetF2);
  const n = (calib?.n ?? 0) + 1;
  // only trust offsets from attempts that were judged on target
  if (v.status === 'off') return { ...(calib || { f1: 0, f2: 0, n: 0 }) };
  const a = 1 / Math.min(n, 12);
  return {
    f1: (calib?.f1 ?? 0) * (1 - a) + d1 * a,
    f2: (calib?.f2 ?? 0) * (1 - a) + d2 * a,
    n
  };
}

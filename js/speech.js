// speech.js — reference pronunciation (out) and recognition (in).
//
// Both are capability-dependent and both degrade. The app must stay usable when
// either is missing, so every entry point reports what it can actually do.

let claudeTts = null, claudeTtsTried = false;

async function getClaudeTts() {
  if (claudeTtsTried) return claudeTts;
  claudeTtsTried = true;
  try { claudeTts = (await window.claude?.use?.('tts')) ?? null; } catch { claudeTts = null; }
  return claudeTts;
}

/** Pick a stable en-US voice from the browser's list. */
function pickVoice() {
  const vs = window.speechSynthesis?.getVoices?.() || [];
  if (!vs.length) return null;
  const en = vs.filter((v) => /^en[-_]?US/i.test(v.lang));
  const pool = en.length ? en : vs.filter((v) => /^en/i.test(v.lang));
  if (!pool.length) return null;
  const preferred = ['Samantha', 'Alex', 'Ava', 'Allison', 'Google US English', 'Microsoft Aria'];
  for (const name of preferred) {
    const hit = pool.find((v) => v.name.includes(name));
    if (hit) return hit;
  }
  return pool.find((v) => v.localService) || pool[0];
}

/** Warm up the voice list; Safari populates it asynchronously. */
export function primeVoices() {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

export const canSpeak = () =>
  !!(window.speechSynthesis || window.claude?.use);

/**
 * Speak the reference pronunciation.
 * @param {string} text
 * @param {{rate?: number}} opt  rate 1 = normal, 0.6 = slow for study
 */
export async function speak(text, opt = {}) {
  const rate = opt.rate ?? 1;

  // The browser's own synthesiser is preferred here: it is offline, instant, and
  // on iOS it is the same voice the system uses, which is what learners hear
  // elsewhere. Claude's voice is the fallback when the browser has none.
  if (window.speechSynthesis) {
    try {
      return await new Promise((resolve, reject) => {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const v = pickVoice();
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
        u.rate = Math.max(0.5, Math.min(1.2, rate));
        u.pitch = 1;
        let settled = false;
        u.onend = () => { if (!settled) { settled = true; resolve(); } };
        u.onerror = (e) => { if (!settled) { settled = true; reject(e); } };
        window.speechSynthesis.speak(u);
        // Safari sometimes never fires onend; resolve on a generous timer.
        setTimeout(() => { if (!settled) { settled = true; resolve(); } },
          1200 + text.length * 90);
      });
    } catch { /* fall through */ }
  }

  const t = await getClaudeTts();
  if (t) {
    try { return await t.speak(text, { language: 'en', rate: Math.max(0.7, Math.min(1.5, rate)) }); }
    catch { /* fall through */ }
  }
  throw new Error('no-voice');
}

export function stopSpeaking() {
  try { window.speechSynthesis?.cancel(); } catch {}
  try { claudeTts?.stop?.(); } catch {}
}

// ---------------------------------------------------------------- recognition

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecognise = () => !!SR;

/**
 * Listen once and return what the recogniser heard.
 * This is the "what a listener actually understood" signal — it complements the
 * acoustic checks, because a recogniser can be fooled in exactly the way a person is.
 * Resolves {transcript, confidence} or rejects with a reason string.
 */
export function recogniseOnce({ timeoutMs = 7000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!SR) return reject('unsupported');
    const r = new SR();
    r.lang = 'en-US';
    r.interimResults = false;
    r.maxAlternatives = 3;
    r.continuous = false;

    let done = false;
    const finish = (fn, v) => { if (!done) { done = true; try { r.stop(); } catch {} fn(v); } };
    const timer = setTimeout(() => finish(reject, 'timeout'), timeoutMs);

    r.onresult = (e) => {
      clearTimeout(timer);
      const res = e.results[0];
      const alts = [];
      for (let i = 0; i < res.length; i++) alts.push(res[i].transcript.trim());
      finish(resolve, {
        transcript: alts[0] || '',
        alternatives: alts,
        confidence: res[0]?.confidence ?? 0
      });
    };
    r.onerror = (e) => { clearTimeout(timer); finish(reject, e.error || 'error'); };
    r.onend = () => { clearTimeout(timer); finish(reject, 'no-speech'); };

    try { r.start(); } catch (e) { clearTimeout(timer); finish(reject, 'start-failed'); }
  });
}

/** Did the recogniser hear the target word? Tolerant of articles and plurals. */
export function transcriptMatches(target, transcript) {
  if (!transcript) return false;
  const norm = (s) => s.toLowerCase().replace(/[^a-z\s']/g, '').trim();
  const t = norm(target), h = norm(transcript);
  if (!h) return false;
  if (h === t) return true;
  const words = h.split(/\s+/);
  return words.includes(t);
}

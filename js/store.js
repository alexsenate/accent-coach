// store.js — progress, kept in this browser only.
//
// localStorage can be absent or throw (private windows, storage pressure), so
// every read and write is guarded and the app works with an in-memory fallback.

const KEY = 'accent-coach.v1';

const BLANK = {
  words: {},        // word -> { best, last, attempts, history: [score] }
  modules: {},      // moduleId -> { attempts, best }
  calib: { f1: 0, f2: 0, n: 0 },
  days: [],         // ISO dates practised, most recent last
  totalAttempts: 0,
  vowelPoints: []   // { vowel, f1, f2, status, at } for the vowel chart
};

let mem = null;

function read() {
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(KEY);
    mem = raw ? { ...structuredClone(BLANK), ...JSON.parse(raw) } : structuredClone(BLANK);
  } catch {
    mem = structuredClone(BLANK);
  }
  return mem;
}

function write() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* keep going in memory */ }
}

export const state = () => read();

export function recordAttempt({ word, moduleId, score, vowel }) {
  const s = read();
  const w = (s.words[word] ||= { best: 0, last: 0, attempts: 0, history: [] });
  w.attempts++;
  w.last = score;
  w.best = Math.max(w.best, score);
  w.history.push(score);
  if (w.history.length > 30) w.history.shift();

  const m = (s.modules[moduleId] ||= { attempts: 0, best: 0, scoreSum: 0 });
  m.attempts++;
  m.best = Math.max(m.best, score);
  m.scoreSum = (m.scoreSum || 0) + score;

  s.totalAttempts++;

  const today = new Date().toISOString().slice(0, 10);
  if (s.days[s.days.length - 1] !== today) s.days.push(today);
  if (s.days.length > 400) s.days.shift();

  if (vowel && vowel.f1 && vowel.f2) {
    s.vowelPoints.push({ ...vowel, at: Date.now() });
    if (s.vowelPoints.length > 220) s.vowelPoints.shift();
  }

  write();
  return w;
}

export function setCalibration(calib) {
  const s = read();
  s.calib = calib;
  write();
}

/** Consecutive days practised, counting back from today or yesterday. */
export function streak() {
  const s = read();
  if (!s.days.length) return 0;
  const day = (d) => new Date(d + 'T00:00:00Z').getTime();
  const DAY = 86400000;
  const today = day(new Date().toISOString().slice(0, 10));
  const last = day(s.days[s.days.length - 1]);
  if (today - last > DAY) return 0;
  let n = 1, prev = last;
  for (let i = s.days.length - 2; i >= 0; i--) {
    const d = day(s.days[i]);
    if (prev - d === DAY) { n++; prev = d; }
    else if (prev - d > DAY) break;
  }
  return n;
}

export function moduleAverage(moduleId) {
  const m = read().modules[moduleId];
  if (!m || !m.attempts) return null;
  return Math.round((m.scoreSum || 0) / m.attempts);
}

/**
 * The module most in need of work: lowest average among those practised, or the
 * first unpractised one. Drives the "practise this next" suggestion.
 */
export function weakestModule(moduleIds) {
  const s = read();
  const unseen = moduleIds.find((id) => !s.modules[id]?.attempts);
  if (unseen) return { id: unseen, average: null, reason: 'not started yet' };
  let worst = null;
  for (const id of moduleIds) {
    const avg = moduleAverage(id);
    if (avg == null) continue;
    if (!worst || avg < worst.average) worst = { id, average: avg, reason: 'lowest average so far' };
  }
  return worst;
}

/** Words scored below `below` at their last attempt, worst first. */
export function troubleWords(below = 70, limit = 12) {
  const s = read();
  return Object.entries(s.words)
    .filter(([, w]) => w.attempts > 0 && w.last < below)
    .sort((a, b) => a[1].last - b[1].last)
    .slice(0, limit)
    .map(([word, w]) => ({ word, ...w }));
}

export function reset() {
  mem = structuredClone(BLANK);
  try { localStorage.removeItem(KEY); } catch {}
}

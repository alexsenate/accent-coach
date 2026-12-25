// main.js — app shell, screens, and the practice loop.

import { MODULES, WORD_INDEX, moduleById } from './lexicon.js';
import { analyze, updateCalibration } from './analyze.js';
import { Recorder, encodeWav, decodeFile, trimSilence, play, stopPlayback } from './audio.js';
import { speak, stopSpeaking, primeVoices, canRecognise, recogniseOnce, transcriptMatches } from './speech.js';
import * as store from './store.js';
import {
  el, clear, phonemeStrip, expectedEnvelope, drawWave, scoreRing, drawVowelChart, checkRow, ICONS
} from './ui.js';

const app = {
  moduleId: null,
  index: 0,
  mode: 'words',            // 'words' | 'phrases'
  phraseIndex: 0,
  recorder: new Recorder(),
  armed: false,
  recording: false,
  lastUrl: null,
  lastReport: null,
  micBlocked: false,
  stopTimer: null
};

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- word access

/** Current drill item, with its minimal-pair partner's phones attached. */
function currentItem() {
  const m = moduleById(app.moduleId);
  if (!m) return null;
  const it = m.items[Math.min(app.index, m.items.length - 1)];
  if (!it) return null;
  const pair = it.pair ? WORD_INDEX.get(it.pair.toLowerCase()) : null;
  return pair ? { ...it, pairPhones: pair.p, pairIpa: pair.ipa } : { ...it };
}

function pickStartingModule() {
  const weak = store.weakestModule(MODULES.map((m) => m.id));
  app.moduleId = weak?.id || MODULES[0].id;
  app.index = 0;
}

// ---------------------------------------------------------------- practice screen

function renderPractice() {
  const screen = clear($('screen-practice'));
  const m = moduleById(app.moduleId);
  if (!m) return;

  if (app.mode === 'phrases') return renderPhrases(screen, m);

  const it = currentItem();
  const saved = store.state().words[it.w];

  // module context
  screen.append(el('div', { class: 'card' },
    el('h3', { text: `${m.title} · word ${app.index + 1} of ${m.items.length}` }),
    el('p', { html: m.tip }),
    el('div', { class: 'prog' },
      el('div', { class: 'bar' }, el('i', { style: `width:${((app.index + 1) / m.items.length) * 100}%` }))
    )
  ));

  // hero
  const codaStatus = app.lastReport?.ok
    ? app.lastReport.checks.find((c) => c.id === 'final')?.status
    : null;
  const hero = el('div', { class: 'hero' },
    el('div', { class: 'eyebrow', text: saved?.best ? `your best ${saved.best}` : 'new word' }),
    el('div', { class: 'word', text: it.w }),
    el('div', { class: 'ipa', text: it.ipa }),
    phonemeStrip(it.p, { codaStatus }),
    el('div', { class: 'strip-legend', text: 'each block is one sound · the dashed block is the ending' }),
    it.trap ? el('div', { class: 'trap' }, 'often comes out as ', el('b', { text: it.trap })) : null,
    it.note ? el('div', { class: 'trap', text: it.note }) : null
  );
  screen.append(hero);

  // listen controls
  screen.append(el('div', { class: 'controls' },
    el('button', { class: 'btn btn-primary', onclick: () => doSpeak(it.w, 1) },
      el('span', { html: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>' }),
      'Listen'),
    el('button', { class: 'btn', onclick: () => doSpeak(it.w, 0.6) }, 'Slow'),
    it.pair ? el('button', {
      class: 'btn',
      onclick: () => doSpeak(`${it.w}. ${it.pair}. ${it.w}.`, 0.85)
    }, `vs. ${it.pair}`) : null
  ));

  // record
  const meter = el('i');
  const hint = el('div', { class: 'record-hint', id: 'rec-hint', text: app.recording ? 'listening…' : 'tap, say the word, tap again' });
  const btn = el('button', {
    class: 'btn-record',
    id: 'rec-btn',
    'data-state': app.recording ? 'recording' : 'idle',
    'aria-label': app.recording ? 'Stop recording' : 'Start recording',
    onclick: toggleRecord
  }, el('span', {
    html: app.recording
      ? '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>'
      : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>'
  }));
  screen.append(el('div', { class: 'record-wrap' },
    btn, hint, el('div', { class: 'meter', id: 'rec-meter' }, meter)
  ));

  if (app.micBlocked) screen.append(micFallback());

  // results
  if (app.lastReport) screen.append(renderResult(it));

  // navigation
  screen.append(el('div', { class: 'controls' },
    el('button', { class: 'btn', disabled: app.index === 0, onclick: () => step(-1) }, '← Back'),
    el('button', { class: 'btn btn-primary', onclick: () => step(1) },
      app.index >= m.items.length - 1 ? 'Phrases →' : 'Next word →')
  ));
}

function micFallback() {
  return el('div', { class: 'banner' },
    el('strong', { text: 'The microphone is not available here' }),
    el('p', { class: 'note', text: 'Open this page in Safari rather than inside another app, or record the word with Voice Memos and pick the file below — the analysis is identical.' }),
    el('input', {
      type: 'file', accept: 'audio/*', id: 'file-in', style: 'margin-top:8px;font-size:13px',
      onchange: async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setHint('reading the file…');
        try {
          const { pcm, sr } = await decodeFile(f);
          await handleRecording(pcm, sr);
        } catch { setHint('that file could not be read'); }
      }
    })
  );
}

function renderResult(it) {
  const r = app.lastReport;
  const wrap = el('div', { class: 'card' });

  if (!r.ok) {
    wrap.append(el('h3', { text: 'Not analysed' }), el('p', { text: r.message }));
    if (app.lastUrl) wrap.append(el('div', { class: 'controls' },
      el('button', { class: 'btn', onclick: () => play(app.lastUrl) }, 'Hear what was recorded')));
    return wrap;
  }

  const worst = [...r.checks].filter((c) => c.status !== 'unknown').sort((a, b) => a.score - b.score)[0];
  const verdict = r.overall >= 85 ? 'That one lands.'
    : r.overall >= 70 ? 'Nearly there.'
    : r.overall >= 50 ? 'A listener would notice.'
    : 'This one needs work.';

  wrap.append(el('div', { class: 'result-head' },
    scoreRing(r.overall),
    el('div', { class: 'verdict' },
      el('strong', { text: verdict }),
      el('span', { text: worst ? worst.detail.replace(/\s+/g, ' ').slice(0, 118) : '' })
    )
  ));

  // waveform
  let codaFrom = null;
  if (r.nuclei?.length) {
    const lastNuc = r.nuclei[r.nuclei.length - 1];
    codaFrom = Math.max(0, lastNuc - r.region.start);
  }
  const canvas = el('canvas', { class: 'wave' });
  wrap.append(el('div', { class: 'wave-wrap' },
    el('div', { class: 'wave-label' },
      el('span', { text: 'your energy over time' }),
      el('span', { text: `${r.durationMs} ms` })
    ),
    canvas,
    el('div', { class: 'ev', style: 'font-size:11px;margin-top:4px;color:var(--ink-faint)',
      text: 'Solid area: your recording. Dashed line: the shape to aim for, built from the sounds in the word — not a recording of a speaker. Shaded band: the ending.' })
  ));
  requestAnimationFrame(() => drawWave(canvas, r.envelope,
    expectedEnvelope(it.p, it.st || 1),
    { codaFrom, status: r.checks.find((c) => c.id === 'final')?.status }));

  // playback
  wrap.append(el('div', { class: 'controls', style: 'margin-top:12px' },
    el('button', { class: 'btn', onclick: () => play(app.lastUrl) }, 'Play mine'),
    el('button', { class: 'btn', onclick: () => play(app.lastUrl, { rate: 0.5 }) }, 'Mine, slow'),
    el('button', { class: 'btn btn-primary', onclick: () => doSpeak(it.w, 1) }, 'Reference'),
    el('button', { class: 'btn', onclick: () => abCompare(it.w) }, 'A / B')
  ));

  // checks
  const checks = el('div', { class: 'checks' });
  r.checks.forEach((c, i) => checks.append(checkRow(c, i)));
  wrap.append(checks);

  // recogniser
  if (canRecognise()) {
    const slot = el('div', { class: 'heard', id: 'heard-slot', style: 'margin-top:12px' });
    slot.append(el('button', { class: 'btn', onclick: () => runRecogniser(it) },
      'Check it against a recogniser'));
    wrap.append(slot);
  }
  return wrap;
}

// ---------------------------------------------------------------- phrases

function renderPhrases(screen, m) {
  const phrase = m.phrases[Math.min(app.phraseIndex, m.phrases.length - 1)];
  screen.append(el('div', { class: 'card' },
    el('h3', { text: `${m.title} · in context` }),
    el('p', { text: 'Listen, then say it back and compare the two. Sentences are not scored — the per-sound checks only work on single words — but shadowing a whole phrase is where the habit actually changes.' })
  ));
  screen.append(el('div', { class: 'hero' },
    el('div', { class: 'eyebrow', text: `phrase ${app.phraseIndex + 1} of ${m.phrases.length}` }),
    el('div', { class: 'word', style: 'font-size:clamp(25px,7vw,34px);line-height:1.22', text: phrase })
  ));
  screen.append(el('div', { class: 'controls' },
    el('button', { class: 'btn btn-primary', onclick: () => doSpeak(phrase, 1) }, 'Listen'),
    el('button', { class: 'btn', onclick: () => doSpeak(phrase, 0.65) }, 'Slow')
  ));

  const hint = el('div', { class: 'record-hint', id: 'rec-hint', text: app.recording ? 'listening…' : 'tap, say the phrase, tap again' });
  screen.append(el('div', { class: 'record-wrap' },
    el('button', {
      class: 'btn-record', id: 'rec-btn', 'data-state': app.recording ? 'recording' : 'idle',
      'aria-label': 'Record', onclick: toggleRecord
    }, el('span', {
      html: app.recording
        ? '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>'
        : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>'
    })),
    hint,
    el('div', { class: 'meter', id: 'rec-meter' }, el('i'))
  ));

  if (app.lastUrl) screen.append(el('div', { class: 'controls' },
    el('button', { class: 'btn', onclick: () => play(app.lastUrl) }, 'Play mine'),
    el('button', { class: 'btn', onclick: () => play(app.lastUrl, { rate: 0.6 }) }, 'Mine, slow'),
    el('button', { class: 'btn', onclick: () => abCompare(phrase) }, 'A / B')
  ));

  screen.append(el('div', { class: 'controls' },
    el('button', { class: 'btn', onclick: () => { app.mode = 'words'; app.index = 0; app.lastReport = null; renderPractice(); } }, '← Words'),
    el('button', {
      class: 'btn btn-primary',
      onclick: () => {
        if (app.phraseIndex < m.phrases.length - 1) { app.phraseIndex++; app.lastUrl = null; renderPractice(); }
        else nextModule();
      }
    }, app.phraseIndex >= m.phrases.length - 1 ? 'Next module →' : 'Next phrase →')
  ));
}

// ---------------------------------------------------------------- actions

function setHint(t) { const h = $('rec-hint'); if (h) h.textContent = t; }

async function doSpeak(text, rate) {
  stopPlayback();
  try { await speak(text, { rate }); }
  catch { setHint('no speech voice is available on this device'); }
}

async function abCompare(text) {
  if (!app.lastUrl) return;
  stopSpeaking();
  await play(app.lastUrl).catch(() => {});
  await new Promise((r) => setTimeout(r, 650));
  await doSpeak(text, 0.9);
}

async function toggleRecord() {
  if (app.recording) return stopRecord();
  stopSpeaking(); stopPlayback();

  if (!app.armed) {
    if (!Recorder.supported) { app.micBlocked = true; renderPractice(); return; }
    setHint('allow microphone access…');
    try {
      await app.recorder.arm();
      app.armed = true;
      app.recorder.onLevel = (v) => {
        const m = $('rec-meter')?.firstElementChild;
        if (m) m.style.width = `${Math.round(v * 100)}%`;
      };
    } catch (err) {
      app.micBlocked = true;
      app.armed = false;
      renderPractice();
      return;
    }
  }

  app.recording = true;
  app.recorder.start();
  const btn = $('rec-btn');
  if (btn) {
    btn.dataset.state = 'recording';
    btn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>';
  }
  setHint('listening… tap to stop');
  clearTimeout(app.stopTimer);
  app.stopTimer = setTimeout(() => { if (app.recording) stopRecord(); }, 5000);
}

async function stopRecord() {
  clearTimeout(app.stopTimer);
  if (!app.recording) return;
  const { pcm, sr } = app.recorder.stop();
  app.recording = false;
  const btn = $('rec-btn');
  if (btn) {
    btn.dataset.state = 'idle';
    btn.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>';
  }
  const m = $('rec-meter')?.firstElementChild;
  if (m) m.style.width = '0%';
  setHint('analysing…');
  await handleRecording(pcm, sr);
}

async function handleRecording(pcm, sr) {
  if (!pcm || pcm.length < sr * 0.08) { setHint('nothing was recorded — try again'); return; }

  const trimmed = trimSilence(pcm, sr);
  if (app.lastUrl) URL.revokeObjectURL(app.lastUrl);
  app.lastUrl = URL.createObjectURL(encodeWav(trimmed, sr));

  if (app.mode === 'phrases') { renderPractice(); return; }

  const it = currentItem();
  const calib = store.state().calib;
  const report = analyze(trimmed, sr, it, { moduleId: app.moduleId, calib });
  app.lastReport = report;

  if (report.ok) {
    const v = report.checks.find((c) => c.id === 'vowel');
    store.recordAttempt({
      word: it.w, moduleId: app.moduleId, score: report.overall,
      vowel: v?.evidence?.ok
        ? { vowel: v.evidence.vowel, f1: v.evidence.f1, f2: v.evidence.f2, status: v.status }
        : null
    });
    store.setCalibration(updateCalibration(calib, report, it));
  }
  renderPractice();
  renderHeader();
  // the result lands below the record button, so bring it into view
  requestAnimationFrame(() => {
    const card = $('screen-practice').querySelector('.result-head')?.closest('.card');
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

async function runRecogniser(it) {
  const slot = $('heard-slot');
  if (!slot) return;
  clear(slot).append(el('span', { class: 'q', text: 'say it once more…' }));
  try {
    const res = await recogniseOnce();
    const hit = transcriptMatches(it.w, res.transcript);
    clear(slot).append(
      el('span', { class: 'q', text: 'heard as' }),
      el('span', { class: `a ${hit ? 'hit' : 'miss'}`, text: res.transcript || '(nothing)' }),
      el('span', { class: 'q', text: hit ? '— matches' : `— you wanted "${it.w}"` })
    );
  } catch (e) {
    const why = e === 'not-allowed' ? 'the recogniser was blocked here'
      : e === 'no-speech' || e === 'timeout' ? 'nothing was picked up'
      : 'the recogniser is unavailable here';
    clear(slot).append(el('span', { class: 'q', text: why }));
  }
}

function step(dir) {
  const m = moduleById(app.moduleId);
  app.lastReport = null;
  if (app.lastUrl) { URL.revokeObjectURL(app.lastUrl); app.lastUrl = null; }
  const next = app.index + dir;
  if (next < 0) return;
  if (next >= m.items.length) { app.mode = 'phrases'; app.phraseIndex = 0; renderPractice(); return; }
  app.index = next;
  renderPractice();
  $('screen-practice').scrollTop = 0;
}

function nextModule() {
  const i = MODULES.findIndex((m) => m.id === app.moduleId);
  const next = MODULES[(i + 1) % MODULES.length];
  openModule(next.id);
}

function openModule(id, wordIndex = 0) {
  app.moduleId = id;
  app.index = wordIndex;
  app.mode = 'words';
  app.phraseIndex = 0;
  app.lastReport = null;
  if (app.lastUrl) { URL.revokeObjectURL(app.lastUrl); app.lastUrl = null; }
  showTab('practice');
  renderPractice();
  $('screen-practice').scrollTop = 0;
}

// ---------------------------------------------------------------- modules screen

function renderModules() {
  const screen = clear($('screen-modules'));
  screen.append(el('div', { class: 'card' },
    el('h2', { text: 'What gets in the way' }),
    el('p', { text: 'Thirteen patterns, ordered by how much they cost you. Each one explains why Spanish pushes you toward the error, then drills it word by word and in phrases.' })
  ));

  const list = el('div', { class: 'mod-list' });
  for (const m of MODULES) {
    const avg = store.moduleAverage(m.id);
    list.append(el('button', { class: 'mod', onclick: () => openModule(m.id) },
      el('div', {},
        el('div', { class: 't', text: m.title }),
        el('div', { class: 's', text: m.subtitle }),
        m.tag ? el('span', { class: 'tag', text: m.tag }) : null
      ),
      el('div', { class: 'score' }, avg == null ? '–' : String(avg), el('small', { text: avg == null ? 'new' : 'avg' }))
    ));
  }
  screen.append(list);
}

// ---------------------------------------------------------------- progress screen

function renderProgress() {
  const screen = clear($('screen-progress'));
  const s = store.state();
  const total = s.totalAttempts;

  screen.append(el('div', { class: 'stat-row' },
    el('div', { class: 'stat' }, el('div', { class: 'v', text: String(store.streak()) }), el('div', { class: 'k', text: 'day streak' })),
    el('div', { class: 'stat' }, el('div', { class: 'v', text: String(total) }), el('div', { class: 'k', text: 'attempts' })),
    el('div', { class: 'stat' }, el('div', { class: 'v', text: String(Object.keys(s.words).length) }), el('div', { class: 'k', text: 'words tried' }))
  ));

  // vowel chart
  const chartCard = el('div', { class: 'card' },
    el('h2', { text: 'Your vowel space' }),
    el('p', { text: 'Every vowel you have recorded, measured from its first two resonances. Rings are the English targets; dots are you, newest brightest. If two rings have your dots sitting in a single cloud between them, those two vowels are still one vowel for you.' })
  );
  const canvas = el('canvas', { class: 'chart' });
  chartCard.append(canvas);
  chartCard.append(el('div', { class: 'ev', style: 'font-size:11px;color:var(--ink-faint);margin-top:6px',
    text: 'Formants are estimated from the recording, not measured in a lab. Treat a single dot as a rough reading and the cloud as the real signal.' }));
  screen.append(chartCard);
  if (s.vowelPoints.length) requestAnimationFrame(() => drawVowelChart(canvas, s.vowelPoints));
  else chartCard.append(el('div', { class: 'empty', text: 'Record a few vowel words and they will appear here.' }));

  // trouble words
  const trouble = store.troubleWords(70, 14);
  const tCard = el('div', { class: 'card' }, el('h2', { text: 'Worth another go' }));
  if (!trouble.length) {
    tCard.append(el('div', { class: 'empty', text: total ? 'Nothing below 70 right now.' : 'Record a word to get started.' }));
  } else {
    const grid = el('div', { class: 'word-grid' });
    for (const t of trouble) {
      const info = WORD_INDEX.get(t.word);
      const cls = t.last >= 80 ? 's-good' : t.last >= 60 ? 's-close' : 's-off';
      grid.append(el('button', {
        class: `word-pill ${cls}`,
        onclick: () => {
          const m = moduleById(info.moduleId);
          openModule(info.moduleId, m.items.findIndex((x) => x.w === t.word));
        }
      }, el('b', { text: t.word }), el('i', { text: String(t.last) })));
    }
    tCard.append(grid);
  }
  screen.append(tCard);

  // per module
  const mCard = el('div', { class: 'card' }, el('h2', { text: 'By pattern' }));
  const anyAttempt = MODULES.some((m) => store.moduleAverage(m.id) != null);
  if (!anyAttempt) mCard.append(el('div', { class: 'empty', text: 'No attempts recorded yet.' }));
  for (const m of MODULES) {
    const avg = store.moduleAverage(m.id);
    if (avg == null) continue;
    mCard.append(el('div', { class: 'prog', style: 'margin-top:10px' },
      el('div', { style: 'display:flex;justify-content:space-between;font-size:13.5px' },
        el('span', { text: m.title }),
        el('span', { style: 'font-family:var(--font-mono);font-variant-numeric:tabular-nums', text: String(avg) })
      ),
      el('div', { class: 'bar' }, el('i', { style: `width:${avg}%` }))
    ));
  }
  screen.append(mCard);

  screen.append(el('div', { class: 'card' },
    el('h3', { text: 'Data' }),
    el('p', { text: 'Everything here is kept in this browser only. Nothing is uploaded, and your recordings are never saved — each one is analysed and then discarded.' }),
    el('button', { class: 'btn', onclick: (e) => armErase(e.currentTarget) }, 'Erase my progress')
  ));
}

// window.confirm is refused in some embeddings, so the button arms itself and
// waits for a second tap instead of opening a dialog.
let eraseArmed = false, eraseTimer = null;
function armErase(btn) {
  if (eraseArmed) {
    clearTimeout(eraseTimer);
    eraseArmed = false;
    store.reset();
    renderProgress();
    renderHeader();
    return;
  }
  eraseArmed = true;
  btn.textContent = 'Tap again to erase everything';
  btn.style.borderColor = 'var(--off)';
  btn.style.color = 'var(--off)';
  eraseTimer = setTimeout(() => {
    eraseArmed = false;
    btn.textContent = 'Erase my progress';
    btn.style.borderColor = '';
    btn.style.color = '';
  }, 4000);
}

// ---------------------------------------------------------------- chrome

function renderHeader() {
  const st = store.streak();
  const n = store.state().totalAttempts;
  $('streak').textContent = n ? `${st}-day streak · ${n} attempts` : 'start with any word';
}

function showTab(name) {
  for (const t of ['practice', 'modules', 'progress']) {
    $(`screen-${t}`).hidden = t !== name;
    $(`tab-${t}`).setAttribute('aria-selected', String(t === name));
  }
  if (name === 'modules') renderModules();
  if (name === 'progress') renderProgress();
  if (name === 'practice') renderPractice();
}

function buildTabs() {
  const bar = $('tabbar');
  const mk = (id, label, icon) => el('button', {
    id: `tab-${id}`, role: 'tab', 'aria-selected': String(id === 'practice'),
    onclick: () => showTab(id)
  }, el('span', { html: `<svg viewBox="0 0 24 24">${icon}</svg>` }), label);
  bar.append(mk('practice', 'Practise', ICONS.practice));
  bar.append(mk('modules', 'Patterns', ICONS.modules));
  bar.append(mk('progress', 'Progress', ICONS.progress));
}

function installNote() {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
  if (standalone) return null;
  const framed = window.self !== window.top;   // embedded: Add to Home Screen would save the host page
  if (framed) return null;
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!iOS) return null;
  return el('div', { class: 'note', id: 'install-note' },
    el('strong', { text: 'Add it to your Home Screen: ' }),
    'tap the Share button in Safari, then "Add to Home Screen". It then opens full screen like any other app and works without a connection.'
  );
}

function boot() {
  primeVoices();
  buildTabs();
  pickStartingModule();
  renderHeader();
  showTab('practice');
  const note = installNote();
  if (note) $('screen-practice').prepend(note);

  window.addEventListener('pagehide', () => { app.recorder.release(); stopSpeaking(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopSpeaking(); stopPlayback(); if (app.recording) stopRecord(); }
  });
  // redraw canvases on rotation
  window.addEventListener('resize', () => {
    if (!$('screen-progress').hidden) renderProgress();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

// audio.js — microphone capture, WAV encoding, playback.
//
// Capture is raw PCM rather than MediaRecorder output: the analyser needs exact
// samples at a known rate, and decoding a compressed blob back again on iOS is
// both lossy and slow. A WAV is built from the same samples for playback, so
// what you hear is exactly what was measured.

const WORKLET_SRC = `
class TapProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) this.port.postMessage(new Float32Array(ch));
    return true;
  }
}
registerProcessor('tap-processor', TapProcessor);
`;

export class Recorder {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.node = null;
    this.source = null;
    this.chunks = [];
    this.recording = false;
    this.onLevel = null;      // (rms01) => void, for the live meter
    this._raf = null;
  }

  static get supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia &&
              (window.AudioContext || window.webkitAudioContext));
  }

  /** Ask for the microphone. Call from a click handler. Throws on refusal. */
  async arm() {
    if (this.stream) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,   // these would reshape exactly the cues we measure
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1
      }
    });
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.source = this.ctx.createMediaStreamSource(this.stream);

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.source.connect(this.analyser);

    let worklet = false;
    if (this.ctx.audioWorklet) {
      try {
        const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
        await this.ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        this.node = new AudioWorkletNode(this.ctx, 'tap-processor');
        this.node.port.onmessage = (e) => { if (this.recording) this.chunks.push(e.data); };
        worklet = true;
      } catch { worklet = false; }
    }
    if (!worklet) {
      // ScriptProcessorNode is deprecated but is still the most reliable path on
      // older iOS. It only copies buffers, so the main-thread cost is negligible.
      const n = this.ctx.createScriptProcessor(4096, 1, 1);
      n.onaudioprocess = (e) => {
        if (this.recording) this.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      };
      const sink = this.ctx.createGain();
      sink.gain.value = 0;
      n.connect(sink).connect(this.ctx.destination);
      this.node = n;
    }
    this.source.connect(this.node);
    this.usedWorklet = worklet;
  }

  start() {
    this.chunks = [];
    this.recording = true;
    if (this.onLevel && this.analyser) {
      const buf = new Float32Array(this.analyser.fftSize);
      const tick = () => {
        if (!this.recording) return;
        this.analyser.getFloatTimeDomainData(buf);
        let s = 0;
        for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
        this.onLevel(Math.min(1, Math.sqrt(s / buf.length) * 6));
        this._raf = requestAnimationFrame(tick);
      };
      tick();
    }
  }

  /** Stop and return {pcm, sr}. */
  stop() {
    this.recording = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    const total = this.chunks.reduce((a, c) => a + c.length, 0);
    const pcm = new Float32Array(total);
    let p = 0;
    for (const c of this.chunks) { pcm.set(c, p); p += c.length; }
    this.chunks = [];
    return { pcm, sr: this.ctx ? this.ctx.sampleRate : 48000 };
  }

  /** Release the microphone; the OS indicator goes out. */
  release() {
    this.recording = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    try { this.source?.disconnect(); } catch {}
    try { this.node?.disconnect(); } catch {}
    if (this.stream) { for (const t of this.stream.getTracks()) t.stop(); this.stream = null; }
    if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; }
  }
}

// ---------------------------------------------------------------- WAV

/** 16-bit mono WAV from Float32 samples. */
export function encodeWav(pcm, sr) {
  const n = pcm.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Decode any audio file the viewer picks (the fallback when the mic is blocked). */
export async function decodeFile(file) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    // mix to mono
    const n = buf.length;
    const out = new Float32Array(n);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) out[i] += d[i] / buf.numberOfChannels;
    }
    return { pcm: out, sr: buf.sampleRate };
  } finally {
    ctx.close().catch(() => {});
  }
}

/** Trim leading and trailing near-silence, keeping a short margin. */
export function trimSilence(pcm, sr, marginMs = 80) {
  const w = Math.round(0.01 * sr);
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const thr = Math.max(peak * 0.04, 0.004);
  let a = 0, b = pcm.length;
  for (let i = 0; i + w < pcm.length; i += w) {
    let m = 0; for (let k = 0; k < w; k++) m = Math.max(m, Math.abs(pcm[i + k]));
    if (m > thr) { a = i; break; }
  }
  for (let i = pcm.length - w; i >= 0; i -= w) {
    let m = 0; for (let k = 0; k < w; k++) m = Math.max(m, Math.abs(pcm[i + k]));
    if (m > thr) { b = i + w; break; }
  }
  const margin = Math.round((marginMs / 1000) * sr);
  a = Math.max(0, a - margin);
  b = Math.min(pcm.length, b + margin);
  return pcm.subarray(a, b);
}

/** A single reusable <audio> element; iOS is happier with one than with many. */
let player = null;
export function play(blobUrl, { rate = 1 } = {}) {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
  }
  player.pause();
  player.src = blobUrl;
  player.playbackRate = rate;
  if ('preservesPitch' in player) player.preservesPitch = true;
  return player.play();
}
export function stopPlayback() { try { player?.pause(); } catch {} }

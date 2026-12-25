# Accent Coach

A pronunciation trainer for Spanish speakers learning English. You say a word; it
measures the recording and tells you which sound went wrong.

It is a Progressive Web App — plain HTML, CSS and ES modules, no build step and no
dependencies. Serve the folder over HTTPS and it installs to an iPhone Home Screen
from Safari's Share menu.

## What it actually measures

Everything runs in the browser on raw PCM from the microphone. Nothing is uploaded
and no recording is stored.

| Check | How |
|---|---|
| Dropped final consonant | Looks after the last vowel for a release burst out of a closure, or sustained friction. Distinguishes a genuinely deleted ending from an unreleased one by how abruptly the vowel is cut off. |
| Added vowel | Voiced, low-ZCR energy *after* the final consonant ("cat-uh"), or *before* an initial /s/ cluster ("e-school"). |
| Syllable count | Peaks in the smoothed energy envelope, restricted to voiced low-ZCR frames, with a prominence filter. Catches "walk-ed" and "ve-ge-ta-ble". |
| Vowel quality | F1/F2 from an order-12 LPC envelope after decimation to 12 kHz, compared in log-formant space so vocal-tract length largely cancels. |
| /θ/ vs /s/, /ʃ/ vs /s/ | Spectral centroid, high-frequency share and flatness of the friction, searched where that phoneme is expected rather than globally. |
| Final voicing | Length of the preceding vowel, which is the dominant English cue, plus voicing carried into the consonant. |

Accuracy on synthetic signals with known formants: mean F1 error 39 Hz, F2 error
16 Hz across ten vowels at two pitches.

### What it does not do

It is acoustic cue detection against an expected phone sequence — not forced
alignment, and not a trained pronunciation scorer. It is strong on things that
leave an unmistakable trace (a missing ending, an inserted vowel, a wrong syllable
count, the /ɪ/–/iː/ distance) and weaker on place of articulation and on noisy
recordings. Checks that cannot be made report `unknown` rather than guessing.
Sentences are not scored; only single words are.

## Running it

Any static host over HTTPS works. The microphone requires a secure origin, so
`file://` will not do.

Locally:

    python3 -m http.server 8787
    # then open http://localhost:8787 — localhost counts as secure

### Drag and drop (no account setup, fastest)

Unzip this folder, then drag the **folder itself** onto one of these:

- <https://app.netlify.com/drop>
- <https://pages.cloudflare.com>

You get an HTTPS URL within seconds. Open it in Safari on the iPhone and add it to
the Home Screen. HTTPS is the only hard requirement — the microphone will not work
without it.

### GitHub Pages

1. Push this folder to a repository.
2. Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Open the `https://<user>.github.io/<repo>/` URL **in Safari on the iPhone**.
4. Share → Add to Home Screen.

It then runs full screen with its own icon, and works offline after the first load.

### A note on hosting it publicly

Any of these makes the app's code reachable by URL. That is fine — there is nothing
private in it. Your practice history and your recordings never leave your phone:
progress lives in `localStorage` and each recording is analysed and then discarded,
so putting the app on a public host does not expose anything about you.

## Layout

    index.html              shell and metadata
    styles.css              design tokens, light and dark palettes
    manifest.webmanifest    install metadata
    sw.js                   offline cache
    js/phones.js            phoneme inventory with reference formants
    js/lexicon.js           13 modules, 170 words, 52 phrases
    js/dsp.js               FFT, frame features, pitch, LPC formants
    js/analyze.js           the detectors and scoring
    js/audio.js             capture, WAV encoding, playback
    js/speech.js            reference voice and recogniser
    js/store.js             progress, localStorage only
    js/ui.js                DOM builders and canvas drawing
    js/main.js              screens and the practice loop

## Browser support

Needs `getUserMedia` and the Web Audio API: Safari 14.3+, Chrome, Edge. The
recogniser check needs `SpeechRecognition`, which Firefox lacks — the app hides
that control rather than failing. Where the microphone is blocked entirely it
falls back to picking an audio file, and the analysis is identical.

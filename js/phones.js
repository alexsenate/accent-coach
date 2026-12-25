// phones.js — phoneme inventory with the acoustic properties the analyser needs.
// ARPABET-style keys. Vowel formants are gender-averaged General American values
// (Hillenbrand et al. 1995, rounded); they are reference targets, not absolutes.

export const PHONES = {
  // ---- stops ----
  P:  { type: 'stop', voiced: 0, place: 'labial',  ipa: 'p' },
  B:  { type: 'stop', voiced: 1, place: 'labial',  ipa: 'b' },
  T:  { type: 'stop', voiced: 0, place: 'alveolar', ipa: 't' },
  D:  { type: 'stop', voiced: 1, place: 'alveolar', ipa: 'd' },
  K:  { type: 'stop', voiced: 0, place: 'velar',   ipa: 'k' },
  G:  { type: 'stop', voiced: 1, place: 'velar',   ipa: 'g' },

  // ---- affricates ----
  CH: { type: 'affricate', voiced: 0, sib: 1, ipa: 'tʃ' },
  JH: { type: 'affricate', voiced: 1, sib: 1, ipa: 'dʒ' },

  // ---- fricatives ----
  F:  { type: 'fricative', voiced: 0, sib: 0, ipa: 'f' },
  V:  { type: 'fricative', voiced: 1, sib: 0, ipa: 'v' },
  TH: { type: 'fricative', voiced: 0, sib: 0, ipa: 'θ' },
  DH: { type: 'fricative', voiced: 1, sib: 0, ipa: 'ð' },
  S:  { type: 'fricative', voiced: 0, sib: 1, ipa: 's' },
  Z:  { type: 'fricative', voiced: 1, sib: 1, ipa: 'z' },
  SH: { type: 'fricative', voiced: 0, sib: 1, ipa: 'ʃ' },
  ZH: { type: 'fricative', voiced: 1, sib: 1, ipa: 'ʒ' },
  HH: { type: 'fricative', voiced: 0, sib: 0, ipa: 'h' },

  // ---- nasals ----
  M:  { type: 'nasal', voiced: 1, place: 'labial',   ipa: 'm' },
  N:  { type: 'nasal', voiced: 1, place: 'alveolar', ipa: 'n' },
  NG: { type: 'nasal', voiced: 1, place: 'velar',    ipa: 'ŋ' },

  // ---- approximants ----
  L:  { type: 'approximant', voiced: 1, ipa: 'l' },
  R:  { type: 'approximant', voiced: 1, ipa: 'ɹ' },
  W:  { type: 'glide', voiced: 1, ipa: 'w' },
  Y:  { type: 'glide', voiced: 1, ipa: 'j' },

  // ---- vowels ----  long = phonologically tense/long in GA
  IY: { type: 'vowel', f1: 300, f2: 2300, long: 1, ipa: 'iː' },
  IH: { type: 'vowel', f1: 430, f2: 1990, long: 0, ipa: 'ɪ' },
  EY: { type: 'vowel', f1: 440, f2: 2100, long: 1, diph: 1, ipa: 'eɪ' },
  EH: { type: 'vowel', f1: 580, f2: 1800, long: 0, ipa: 'ɛ' },
  AE: { type: 'vowel', f1: 690, f2: 1780, long: 1, ipa: 'æ' },
  AA: { type: 'vowel', f1: 730, f2: 1150, long: 1, ipa: 'ɑ' },
  AH: { type: 'vowel', f1: 620, f2: 1250, long: 0, ipa: 'ʌ' },
  AO: { type: 'vowel', f1: 570, f2: 880,  long: 1, ipa: 'ɔ' },
  OW: { type: 'vowel', f1: 490, f2: 960,  long: 1, diph: 1, ipa: 'oʊ' },
  UH: { type: 'vowel', f1: 460, f2: 1100, long: 0, ipa: 'ʊ' },
  UW: { type: 'vowel', f1: 320, f2: 940,  long: 1, ipa: 'uː' },
  ER: { type: 'vowel', f1: 490, f2: 1350, long: 1, rhotic: 1, ipa: 'ɝ' },
  AY: { type: 'vowel', f1: 660, f2: 1500, long: 1, diph: 1, ipa: 'aɪ' },
  AW: { type: 'vowel', f1: 680, f2: 1250, long: 1, diph: 1, ipa: 'aʊ' },
  OY: { type: 'vowel', f1: 500, f2: 1000, long: 1, diph: 1, ipa: 'ɔɪ' },
  AX: { type: 'vowel', f1: 500, f2: 1500, long: 0, schwa: 1, ipa: 'ə' }
};

export const isVowel     = (p) => PHONES[p]?.type === 'vowel';
export const isObstruent = (p) => ['stop', 'fricative', 'affricate'].includes(PHONES[p]?.type);
export const isSonorant  = (p) => ['vowel', 'nasal', 'approximant', 'glide'].includes(PHONES[p]?.type);

/** Count the vowels in a phone sequence — our syllable estimate. */
export const syllableCount = (phones) => phones.filter(isVowel).length;

/** Human-readable name for a phone, for feedback copy. */
export function phoneName(p) {
  const d = PHONES[p];
  return d ? `/${d.ipa}/` : p;
}

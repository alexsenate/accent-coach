// lexicon.js — the drill curriculum.
// Modules are ordered roughly by how much they cost a Spanish-speaking learner
// in intelligibility. Each item carries an ARPABET phone sequence, which is what
// the analyser uses to build its acoustic expectations.
//
//   w     the word
//   p     phone sequence (keys of PHONES)
//   ipa   display transcription
//   st    1-based index of the stressed vowel (among the vowels in p)
//   pair  contrasting word in the same module (minimal pair), if any
//   trap  the substitution a Spanish speaker typically produces
//   note  short extra cue

export const MODULES = [
  {
    id: 'final-stops',
    title: 'Word-final stops',
    subtitle: '/p t k b d g/ at the end',
    tag: 'Highest impact',
    why: `Spanish syllables overwhelmingly end in a vowel, and only /n s r l d θ/ ever close a word. So English finals like /t k p g b/ have no home in the system, and they get dropped ("cat" → "ca") or cushioned with a vowel ("cat" → "cat-uh").`,
    tip: `English final stops are often <em>unreleased</em> — you still close the mouth, you just do not puff air afterwards. That closure is not silence: the vowel before it shortens and bends. Aim for "stop the air and hold", not "add a puff" and not "trail off".`,
    items: [
      { w: 'cat',   p: ['K','AE','T'],       ipa: '/kæt/',    st: 1, pair: 'cab',  trap: 'ca' },
      { w: 'cab',   p: ['K','AE','B'],       ipa: '/kæb/',    st: 1, pair: 'cat',  trap: 'ca' },
      { w: 'back',  p: ['B','AE','K'],       ipa: '/bæk/',    st: 1, pair: 'bag',  trap: 'ba' },
      { w: 'bag',   p: ['B','AE','G'],       ipa: '/bæɡ/',    st: 1, pair: 'back', trap: 'ba', note: 'The vowel is noticeably longer than in "back".' },
      { w: 'bad',   p: ['B','AE','D'],       ipa: '/bæd/',    st: 1, pair: 'bat',  trap: 'ba' },
      { w: 'bat',   p: ['B','AE','T'],       ipa: '/bæt/',    st: 1, pair: 'bad',  trap: 'ba' },
      { w: 'light', p: ['L','AY','T'],       ipa: '/laɪt/',   st: 1, pair: 'lied', trap: 'lie' },
      { w: 'need',  p: ['N','IY','D'],       ipa: '/niːd/',   st: 1, pair: 'neat', trap: 'nee' },
      { w: 'make',  p: ['M','EY','K'],       ipa: '/meɪk/',   st: 1, trap: 'ma-ke' },
      { w: 'big',   p: ['B','IH','G'],       ipa: '/bɪɡ/',    st: 1, trap: 'bi' },
      { w: 'stop',  p: ['S','T','AA','P'],   ipa: '/stɑp/',   st: 1, trap: 'es-to' },
      { w: 'job',   p: ['JH','AA','B'],      ipa: '/dʒɑb/',   st: 1, trap: 'jo' },
      { w: 'food',  p: ['F','UW','D'],       ipa: '/fuːd/',   st: 1, trap: 'foo' },
      { w: 'book',  p: ['B','UH','K'],       ipa: '/bʊk/',    st: 1, trap: 'boo' },
      { w: 'hope',  p: ['HH','OW','P'],      ipa: '/hoʊp/',   st: 1, trap: 'o-pe' },
      { w: 'plate', p: ['P','L','EY','T'],   ipa: '/pleɪt/',  st: 1, trap: 'play' },
      { w: 'hard',  p: ['HH','AA','R','D'],  ipa: '/hɑɹd/',   st: 1, trap: 'ar' },
      { w: 'want',  p: ['W','AA','N','T'],   ipa: '/wɑnt/',   st: 1, trap: 'wan' }
    ],
    phrases: [
      'The cat sat on the mat.',
      'I need a big bag.',
      'Stop and look at that.',
      'He made a good plate of food.'
    ]
  },

  {
    id: 'final-fric',
    title: 'Word-final fricatives and -s',
    subtitle: '/s z f v θ ð ʃ tʃ/ at the end',
    tag: 'Grammar-critical',
    why: `Dropping a final fricative does not just sound foreign — it deletes grammar. "cats" becomes "cat", "he leaves" becomes "he leave". Spanish also has no /z/ at all, and in much of the Caribbean and southern Spain final /s/ is aspirated or dropped in the native language too, so the habit is doubly reinforced.`,
    tip: `A fricative is <em>noise you can hold</em>. Try saying the word and stretching the last sound for a full second — sssss, zzzzz, vvvvv. If you can't stretch it, you aren't making it. Then shorten it to normal length.`,
    items: [
      { w: 'bus',    p: ['B','AH','S'],              ipa: '/bʌs/',     st: 1, pair: 'buzz' },
      { w: 'buzz',   p: ['B','AH','Z'],              ipa: '/bʌz/',     st: 1, pair: 'bus', note: 'Voiced — your throat should buzz. The vowel is longer, too.' },
      { w: 'half',   p: ['HH','AE','F'],             ipa: '/hæf/',     st: 1, pair: 'have' },
      { w: 'have',   p: ['HH','AE','V'],             ipa: '/hæv/',     st: 1, pair: 'half' },
      { w: 'bath',   p: ['B','AE','TH'],             ipa: '/bæθ/',     st: 1, pair: 'bass', trap: 'bass' },
      { w: 'wish',   p: ['W','IH','SH'],             ipa: '/wɪʃ/',     st: 1, trap: 'wi' },
      { w: 'rich',   p: ['R','IH','CH'],             ipa: '/ɹɪtʃ/',    st: 1, trap: 'ri' },
      { w: 'cats',   p: ['K','AE','T','S'],          ipa: '/kæts/',    st: 1, trap: 'cat', note: 'Two consonants, no vowel between them.' },
      { w: 'dogs',   p: ['D','AO','G','Z'],          ipa: '/dɔɡz/',    st: 1, trap: 'dog' },
      { w: 'leaves', p: ['L','IY','V','Z'],          ipa: '/liːvz/',   st: 1, trap: 'lee' },
      { w: 'boxes',  p: ['B','AA','K','S','AX','Z'], ipa: '/ˈbɑksəz/', st: 1, note: 'Here the -es really is a syllable: /əz/.' },
      { w: 'days',   p: ['D','EY','Z'],              ipa: '/deɪz/',    st: 1, trap: 'day' },
      { w: 'miss',   p: ['M','IH','S'],              ipa: '/mɪs/',     st: 1 },
      { w: 'his',    p: ['HH','IH','Z'],             ipa: '/hɪz/',     st: 1, trap: 'hiss' },
      { w: 'five',   p: ['F','AY','V'],              ipa: '/faɪv/',    st: 1, trap: 'fai' },
      { w: 'life',   p: ['L','AY','F'],              ipa: '/laɪf/',    st: 1, pair: 'five' },
      { w: 'house',  p: ['HH','AW','S'],             ipa: '/haʊs/',    st: 1 }
    ],
    phrases: [
      'His cats and dogs.',
      'She leaves the house at five.',
      'I have half of it.',
      'Those boxes are his.'
    ]
  },

  {
    id: 'ed-endings',
    title: 'The -ed ending',
    subtitle: 'three sounds, usually no extra syllable',
    tag: 'Grammar-critical',
    why: `Written "-ed" tempts you into an extra syllable: "walk-ed", "stopp-ed". In English it is a bare /t/ after a voiceless sound, a bare /d/ after a voiced one, and a real syllable /əd/ <em>only</em> after /t/ or /d/.`,
    tip: `Say the base verb, then just close the word with one consonant. "walked" is one syllable: /wɔːkt/. Clap once while you say it — one clap, one syllable.`,
    items: [
      { w: 'walked',   p: ['W','AO','K','T'],                  ipa: '/wɔːkt/',     st: 1, trap: 'walk-ed', note: 'Voiceless /k/ → /t/. One syllable.' },
      { w: 'stopped',  p: ['S','T','AA','P','T'],              ipa: '/stɑpt/',     st: 1, trap: 'stop-ed', note: 'One syllable.' },
      { w: 'asked',    p: ['AE','S','K','T'],                  ipa: '/æskt/',      st: 1, trap: 'ask-ed', note: 'Three consonants in a row: /skt/.' },
      { w: 'finished', p: ['F','IH','N','IH','SH','T'],        ipa: '/ˈfɪnɪʃt/',   st: 1, trap: 'finish-ed', note: 'Two syllables, not three.' },
      { w: 'played',   p: ['P','L','EY','D'],                  ipa: '/pleɪd/',     st: 1, trap: 'play-ed', note: 'Voiced /eɪ/ → /d/.' },
      { w: 'called',   p: ['K','AO','L','D'],                  ipa: '/kɔːld/',     st: 1, trap: 'call-ed' },
      { w: 'used',     p: ['Y','UW','Z','D'],                  ipa: '/juːzd/',     st: 1, trap: 'use-ed' },
      { w: 'lived',    p: ['L','IH','V','D'],                  ipa: '/lɪvd/',      st: 1, trap: 'live-ed' },
      { w: 'needed',   p: ['N','IY','D','AX','D'],             ipa: '/ˈniːdəd/',   st: 1, note: 'After /d/ the extra syllable is correct.' },
      { w: 'wanted',   p: ['W','AA','N','T','AX','D'],         ipa: '/ˈwɑntəd/',   st: 1, note: 'After /t/ the extra syllable is correct.' },
      { w: 'decided',  p: ['D','IH','S','AY','D','AX','D'],    ipa: '/dɪˈsaɪdəd/', st: 2, note: 'Three syllables, stress on the second.' }
    ],
    phrases: [
      'I walked and talked.',
      'She stopped and asked.',
      'We finished and then we played.',
      'He needed it and wanted it.'
    ]
  },

  {
    id: 's-clusters',
    title: 'Words starting with s + consonant',
    subtitle: 'no "e" in front',
    tag: 'Very recognisable',
    why: `Spanish has no word-initial /s/+consonant cluster — every such word begins with e- (escuela, español, estudiante). The repair is automatic and almost invisible to the speaker: "school" comes out "eschool".`,
    tip: `Start the word with the hiss itself. Lead in with a long sssss before the rest — ssss-chool — then shorten the hiss. The trick is that your voice must stay <em>off</em> until the vowel.`,
    items: [
      { w: 'school',  p: ['S','K','UW','L'],             ipa: '/skuːl/',     st: 1, trap: 'eschool' },
      { w: 'Spanish', p: ['S','P','AE','N','IH','SH'],   ipa: '/ˈspænɪʃ/',   st: 1, trap: 'espanish' },
      { w: 'street',  p: ['S','T','R','IY','T'],         ipa: '/stɹiːt/',    st: 1, trap: 'estreet' },
      { w: 'student', p: ['S','T','UW','D','AX','N','T'],ipa: '/ˈstuːdənt/', st: 1, trap: 'estudent' },
      { w: 'strong',  p: ['S','T','R','AO','NG'],        ipa: '/stɹɔŋ/',     st: 1, trap: 'estrong' },
      { w: 'special', p: ['S','P','EH','SH','AX','L'],   ipa: '/ˈspɛʃəl/',   st: 1, trap: 'especial' },
      { w: 'speak',   p: ['S','P','IY','K'],             ipa: '/spiːk/',     st: 1, trap: 'espeak' },
      { w: 'sport',   p: ['S','P','AO','R','T'],         ipa: '/spɔːɹt/',    st: 1, trap: 'esport' },
      { w: 'study',   p: ['S','T','AH','D','IY'],        ipa: '/ˈstʌdi/',    st: 1, trap: 'estudy' },
      { w: 'small',   p: ['S','M','AO','L'],             ipa: '/smɔːl/',     st: 1, trap: 'esmall' },
      { w: 'snake',   p: ['S','N','EY','K'],             ipa: '/sneɪk/',     st: 1, trap: 'esnake' },
      { w: 'spoon',   p: ['S','P','UW','N'],             ipa: '/spuːn/',     st: 1, trap: 'espoon' },
      { w: 'stay',    p: ['S','T','EY'],                 ipa: '/steɪ/',      st: 1, trap: 'estay' }
    ],
    phrases: [
      'I speak Spanish at school.',
      'The student studies sports.',
      'A small spoon on the street.',
      'Stay strong.'
    ]
  },

  {
    id: 'b-v',
    title: '/b/ versus /v/',
    subtitle: 'lips together, or lip on teeth',
    tag: 'Merged in Spanish',
    why: `Spanish spells both b and v but pronounces them identically — [b] after a pause or nasal, [β] elsewhere. There is no /v/. So "vote" and "boat" collapse together, and "very" starts like "berry".`,
    tip: `For /v/ put your <em>top teeth on your bottom lip</em> and hum — the lips never meet. For /b/ both lips press together and pop apart. Hold a finger across your lips: /v/ should not move it.`,
    items: [
      { w: 'berry', p: ['B','EH','R','IY'],         ipa: '/ˈbɛɹi/',   st: 1, pair: 'very' },
      { w: 'very',  p: ['V','EH','R','IY'],         ipa: '/ˈvɛɹi/',   st: 1, pair: 'berry', trap: 'berry' },
      { w: 'best',  p: ['B','EH','S','T'],          ipa: '/bɛst/',    st: 1, pair: 'vest' },
      { w: 'vest',  p: ['V','EH','S','T'],          ipa: '/vɛst/',    st: 1, pair: 'best', trap: 'best' },
      { w: 'boat',  p: ['B','OW','T'],              ipa: '/boʊt/',    st: 1, pair: 'vote' },
      { w: 'vote',  p: ['V','OW','T'],              ipa: '/voʊt/',    st: 1, pair: 'boat', trap: 'boat' },
      { w: 'ban',   p: ['B','AE','N'],              ipa: '/bæn/',     st: 1, pair: 'van' },
      { w: 'van',   p: ['V','AE','N'],              ipa: '/væn/',     st: 1, pair: 'ban', trap: 'ban' },
      { w: 'curve', p: ['K','ER','V'],              ipa: '/kɝv/',     st: 1, trap: 'curb' },
      { w: 'love',  p: ['L','AH','V'],              ipa: '/lʌv/',     st: 1, trap: 'lub' },
      { w: 'river', p: ['R','IH','V','ER'],         ipa: '/ˈɹɪvɚ/',   st: 1 },
      { w: 'believe', p: ['B','IH','L','IY','V'],   ipa: '/bɪˈliːv/', st: 2, note: 'Both sounds in one word: /b/ then /v/.' }
    ],
    phrases: [
      'Very best, berry vest.',
      'I vote for the boat.',
      'The van has a ban.',
      'I believe in love.'
    ]
  },

  {
    id: 'th',
    title: '/θ/ and /ð/ — the th sounds',
    subtitle: 'tongue between the teeth',
    tag: 'Absent in Latin America',
    why: `Latin American Spanish has no /θ/ at all (seseo), and /ð/ exists only as a soft allophone of d between vowels. "think" drifts to "sink" or "tink", and "they" to "day".`,
    tip: `Put the tip of your tongue <em>lightly between your teeth</em> and blow. You should feel air on the tongue tip. /θ/ is voiceless (think), /ð/ is voiced (they) — same tongue, throat on.`,
    items: [
      { w: 'think',     p: ['TH','IH','NG','K'],           ipa: '/θɪŋk/',     st: 1, pair: 'sink', trap: 'sink' },
      { w: 'sink',      p: ['S','IH','NG','K'],            ipa: '/sɪŋk/',     st: 1, pair: 'think' },
      { w: 'three',     p: ['TH','R','IY'],                ipa: '/θɹiː/',     st: 1, pair: 'tree', trap: 'tree' },
      { w: 'tree',      p: ['T','R','IY'],                 ipa: '/tɹiː/',     st: 1, pair: 'three' },
      { w: 'thin',      p: ['TH','IH','N'],                ipa: '/θɪn/',      st: 1, pair: 'tin', trap: 'tin' },
      { w: 'bath',      p: ['B','AE','TH'],                ipa: '/bæθ/',      st: 1, pair: 'bass', trap: 'bass' },
      { w: 'thirty',    p: ['TH','ER','T','IY'],           ipa: '/ˈθɝti/',    st: 1, trap: 'sirty' },
      { w: 'something', p: ['S','AH','M','TH','IH','NG'],  ipa: '/ˈsʌmθɪŋ/',  st: 1, note: '/s/ then /θ/ in one word — feel the difference.' },
      { w: 'they',      p: ['DH','EY'],                    ipa: '/ðeɪ/',      st: 1, pair: 'day', trap: 'day' },
      { w: 'this',      p: ['DH','IH','S'],                ipa: '/ðɪs/',      st: 1, trap: 'dis' },
      { w: 'mother',    p: ['M','AH','DH','ER'],           ipa: '/ˈmʌðɚ/',    st: 1 },
      { w: 'weather',   p: ['W','EH','DH','ER'],           ipa: '/ˈwɛðɚ/',    st: 1 },
      { w: 'breathe',   p: ['B','R','IY','DH'],            ipa: '/bɹiːð/',    st: 1, trap: 'breed' }
    ],
    phrases: [
      'I think these three things.',
      'They breathe thirty times.',
      'This weather, that mother.',
      'Something thin in the bath.'
    ]
  },

  {
    id: 'i-vowels',
    title: '/ɪ/ versus /iː/',
    subtitle: 'ship or sheep',
    tag: 'Classic confusion',
    why: `Spanish has one high front vowel, /i/, close to English /iː/. English splits that space in two, and /ɪ/ — lax, lower, shorter — has no Spanish counterpart, so it gets replaced by /iː/.`,
    tip: `/iː/ is tense and long: lips spread, tongue high and forward, like a smile. /ɪ/ is <em>relaxed and short</em>: let the jaw drop a little and the tongue fall back slightly. Don't just shorten /iː/ — change its quality.`,
    items: [
      { w: 'ship',  p: ['SH','IH','P'],    ipa: '/ʃɪp/',   st: 1, pair: 'sheep', trap: 'sheep' },
      { w: 'sheep', p: ['SH','IY','P'],    ipa: '/ʃiːp/',  st: 1, pair: 'ship' },
      { w: 'bit',   p: ['B','IH','T'],     ipa: '/bɪt/',   st: 1, pair: 'beat',  trap: 'beat' },
      { w: 'beat',  p: ['B','IY','T'],     ipa: '/biːt/',  st: 1, pair: 'bit' },
      { w: 'live',  p: ['L','IH','V'],     ipa: '/lɪv/',   st: 1, pair: 'leave', trap: 'leave' },
      { w: 'leave', p: ['L','IY','V'],     ipa: '/liːv/',  st: 1, pair: 'live' },
      { w: 'fill',  p: ['F','IH','L'],     ipa: '/fɪl/',   st: 1, pair: 'feel',  trap: 'feel' },
      { w: 'feel',  p: ['F','IY','L'],     ipa: '/fiːl/',  st: 1, pair: 'fill' },
      { w: 'sit',   p: ['S','IH','T'],     ipa: '/sɪt/',   st: 1, pair: 'seat',  trap: 'seat' },
      { w: 'seat',  p: ['S','IY','T'],     ipa: '/siːt/',  st: 1, pair: 'sit' },
      { w: 'it',    p: ['IH','T'],         ipa: '/ɪt/',    st: 1, pair: 'eat',   trap: 'eat' },
      { w: 'eat',   p: ['IY','T'],         ipa: '/iːt/',   st: 1, pair: 'it' },
      { w: 'hill',  p: ['HH','IH','L'],    ipa: '/hɪl/',   st: 1, pair: 'heel' }
    ],
    phrases: [
      'This ship has sheep.',
      'I live here, I leave now.',
      'Sit in the seat.',
      'It is time to eat.'
    ]
  },

  {
    id: 'a-vowels',
    title: '/æ/, /ɑ/ and /ʌ/',
    subtitle: 'cat, cot, cut',
    tag: 'Three for one',
    why: `Spanish /a/ covers one region; English spreads three distinct vowels across it. Without the split, "cat", "cot" and "cut" all become the same word.`,
    tip: `/æ/ — jaw low, tongue forward, almost a bleat. /ɑ/ — jaw low, tongue <em>back</em>, like a doctor's "ah". /ʌ/ — mid and central, short and relaxed, the sound of a shrug.`,
    items: [
      { w: 'cat',   p: ['K','AE','T'],   ipa: '/kæt/',  st: 1, pair: 'cut' },
      { w: 'cot',   p: ['K','AA','T'],   ipa: '/kɑt/',  st: 1, pair: 'cat' },
      { w: 'cut',   p: ['K','AH','T'],   ipa: '/kʌt/',  st: 1, pair: 'cat' },
      { w: 'hat',   p: ['HH','AE','T'],  ipa: '/hæt/',  st: 1, pair: 'hut' },
      { w: 'hot',   p: ['HH','AA','T'],  ipa: '/hɑt/',  st: 1, pair: 'hat' },
      { w: 'hut',   p: ['HH','AH','T'],  ipa: '/hʌt/',  st: 1, pair: 'hat' },
      { w: 'cap',   p: ['K','AE','P'],   ipa: '/kæp/',  st: 1, pair: 'cup' },
      { w: 'cup',   p: ['K','AH','P'],   ipa: '/kʌp/',  st: 1, pair: 'cap' },
      { w: 'ran',   p: ['R','AE','N'],   ipa: '/ɹæn/',  st: 1, pair: 'run' },
      { w: 'run',   p: ['R','AH','N'],   ipa: '/ɹʌn/',  st: 1, pair: 'ran' },
      { w: 'match', p: ['M','AE','CH'],  ipa: '/mætʃ/', st: 1, pair: 'much' },
      { w: 'much',  p: ['M','AH','CH'],  ipa: '/mʌtʃ/', st: 1, pair: 'match' },
      { w: 'bag',   p: ['B','AE','G'],   ipa: '/bæɡ/',  st: 1, pair: 'bug' },
      { w: 'bug',   p: ['B','AH','G'],   ipa: '/bʌɡ/',  st: 1, pair: 'bag' }
    ],
    phrases: [
      'The cat is hot in the hut.',
      'I ran and then I run.',
      'A cap and a cup.',
      'Not much of a match.'
    ]
  },

  {
    id: 'u-vowels',
    title: '/ʊ/ versus /uː/',
    subtitle: 'full or fool',
    tag: 'Short vs tense',
    why: `Again Spanish has one /u/, near English /uː/. The lax /ʊ/ — shorter, lower, lips barely rounded — is missing, so "full" and "fool" merge.`,
    tip: `/uː/ — lips tightly rounded and pushed forward, long. /ʊ/ — lips <em>barely</em> rounded, tongue slightly lower, very short. Think of the vowel in "good" or "put".`,
    items: [
      { w: 'full',  p: ['F','UH','L'],   ipa: '/fʊl/',  st: 1, pair: 'fool', trap: 'fool' },
      { w: 'fool',  p: ['F','UW','L'],   ipa: '/fuːl/', st: 1, pair: 'full' },
      { w: 'pull',  p: ['P','UH','L'],   ipa: '/pʊl/',  st: 1, pair: 'pool', trap: 'pool' },
      { w: 'pool',  p: ['P','UW','L'],   ipa: '/puːl/', st: 1, pair: 'pull' },
      { w: 'book',  p: ['B','UH','K'],   ipa: '/bʊk/',  st: 1, pair: 'boot' },
      { w: 'boot',  p: ['B','UW','T'],   ipa: '/buːt/', st: 1, pair: 'book' },
      { w: 'good',  p: ['G','UH','D'],   ipa: '/ɡʊd/',  st: 1, pair: 'food' },
      { w: 'food',  p: ['F','UW','D'],   ipa: '/fuːd/', st: 1, pair: 'good' },
      { w: 'look',  p: ['L','UH','K'],   ipa: '/lʊk/',  st: 1, pair: 'Luke' },
      { w: 'would', p: ['W','UH','D'],   ipa: '/wʊd/',  st: 1, note: 'The l is silent.' }
    ],
    phrases: [
      'The pool is full.',
      'Look at the good book.',
      'Would you pull it?',
      'Good food, full plate.'
    ]
  },

  {
    id: 's-z',
    title: '/s/ versus /z/',
    subtitle: 'turning the voice on',
    tag: 'No /z/ in Spanish',
    why: `Spanish has no phonemic /z/ — s is voiceless everywhere except before a voiced consonant. English uses /z/ constantly: plurals, "is", "was", "has", "because". Saying /s/ instead is one of the most persistent markers.`,
    tip: `Put a hand on your throat. /s/ — no vibration. /z/ — buzzing. Try holding sssss then switching the voice on mid-stream: ssssszzzzz. Also note the vowel before /z/ is longer.`,
    items: [
      { w: 'bus',     p: ['B','AH','S'],          ipa: '/bʌs/',      st: 1, pair: 'buzz' },
      { w: 'buzz',    p: ['B','AH','Z'],          ipa: '/bʌz/',      st: 1, pair: 'bus', trap: 'bus' },
      { w: 'price',   p: ['P','R','AY','S'],      ipa: '/pɹaɪs/',    st: 1, pair: 'prize' },
      { w: 'prize',   p: ['P','R','AY','Z'],      ipa: '/pɹaɪz/',    st: 1, pair: 'price', trap: 'price' },
      { w: 'race',    p: ['R','EY','S'],          ipa: '/ɹeɪs/',     st: 1, pair: 'raise' },
      { w: 'raise',   p: ['R','EY','Z'],          ipa: '/ɹeɪz/',     st: 1, pair: 'race', trap: 'race' },
      { w: 'eyes',    p: ['AY','Z'],              ipa: '/aɪz/',      st: 1, trap: 'ice' },
      { w: 'rose',    p: ['R','OW','Z'],          ipa: '/ɹoʊz/',     st: 1 },
      { w: 'zoo',     p: ['Z','UW'],              ipa: '/zuː/',      st: 1, trap: 'soo' },
      { w: 'zero',    p: ['Z','IH','R','OW'],     ipa: '/ˈzɪɹoʊ/',   st: 1, trap: 'sero' },
      { w: 'is',      p: ['IH','Z'],              ipa: '/ɪz/',       st: 1, trap: 'iss' },
      { w: 'was',     p: ['W','AH','Z'],          ipa: '/wʌz/',      st: 1, trap: 'wass' },
      { w: 'because', p: ['B','IH','K','AH','Z'], ipa: '/bɪˈkʌz/',   st: 2, trap: 'becauss' }
    ],
    phrases: [
      'The prize has a price.',
      'His eyes are closed.',
      'It is because of the zoo.',
      'Zero buses, one bus.'
    ]
  },

  {
    id: 'h-y-ng',
    title: '/h/, /j/ vs /dʒ/, and /ŋ/',
    subtitle: 'three small gaps',
    tag: 'Quick wins',
    why: `Spanish h is silent, so "house" loses its onset. Spanish y and ll are already close to /dʒ/ in much of Latin America, so "yellow" becomes "jello". And /ŋ/ is only an allophone before k/g, so final "sing" becomes "sin" or gains a hard g.`,
    tip: `/h/ is just a breath before the vowel — fog a mirror. /j/ is a glide with the tongue near the palate and <em>no contact</em>; /dʒ/ actually touches and releases. For /ŋ/, the back of the tongue stays up and the sound stops there — no g at the end.`,
    items: [
      { w: 'house',    p: ['HH','AW','S'],            ipa: '/haʊs/',     st: 1, trap: 'ouse' },
      { w: 'hello',    p: ['HH','AX','L','OW'],       ipa: '/həˈloʊ/',   st: 2, trap: 'ello' },
      { w: 'happy',    p: ['HH','AE','P','IY'],       ipa: '/ˈhæpi/',    st: 1, trap: 'appy' },
      { w: 'behind',   p: ['B','IH','HH','AY','N','D'], ipa: '/bɪˈhaɪnd/', st: 2 },
      { w: 'yellow',   p: ['Y','EH','L','OW'],        ipa: '/ˈjɛloʊ/',   st: 1, pair: 'jello', trap: 'jello' },
      { w: 'jello',    p: ['JH','EH','L','OW'],       ipa: '/ˈdʒɛloʊ/',  st: 1, pair: 'yellow' },
      { w: 'year',     p: ['Y','IH','R'],             ipa: '/jɪɹ/',      st: 1, pair: 'jeer', trap: 'jeer' },
      { w: 'yet',      p: ['Y','EH','T'],             ipa: '/jɛt/',      st: 1, pair: 'jet', trap: 'jet' },
      { w: 'jet',      p: ['JH','EH','T'],            ipa: '/dʒɛt/',     st: 1, pair: 'yet' },
      { w: 'sing',     p: ['S','IH','NG'],            ipa: '/sɪŋ/',      st: 1, trap: 'sin' },
      { w: 'long',     p: ['L','AO','NG'],            ipa: '/lɔŋ/',      st: 1, trap: 'lon' },
      { w: 'thinking', p: ['TH','IH','NG','K','IH','NG'], ipa: '/ˈθɪŋkɪŋ/', st: 1 },
      { w: 'young',    p: ['Y','AH','NG'],            ipa: '/jʌŋ/',      st: 1, trap: 'jun' }
    ],
    phrases: [
      'A happy young year.',
      'The yellow jet is behind the house.',
      'I am thinking of a long song.',
      'Hello, not yet.'
    ]
  },

  {
    id: 'schwa',
    title: 'Schwa and stress',
    subtitle: 'the vowels you throw away',
    tag: 'Rhythm',
    why: `Spanish gives every vowel its full value; English crushes unstressed vowels into /ə/. "banana" is not ba-na-na but /bəˈnænə/. Giving each syllable equal weight is what makes an accent sound "syllable-timed".`,
    tip: `Find the one strong syllable and make it <em>longer, louder and higher</em>. Then let every other vowel collapse toward a neutral "uh". Exaggerate at first: bəNANə.`,
    items: [
      { w: 'banana',      p: ['B','AX','N','AE','N','AX'],            ipa: '/bəˈnænə/',     st: 2, trap: 'ba-na-na', note: 'Only the middle syllable is full.' },
      { w: 'about',       p: ['AX','B','AW','T'],                     ipa: '/əˈbaʊt/',      st: 2, trap: 'a-bout' },
      { w: 'computer',    p: ['K','AX','M','P','Y','UW','T','ER'],    ipa: '/kəmˈpjuːtɚ/',  st: 2 },
      { w: 'important',   p: ['IH','M','P','AO','R','T','AX','N','T'],ipa: '/ɪmˈpɔːɹtənt/', st: 2 },
      { w: 'family',      p: ['F','AE','M','AX','L','IY'],            ipa: '/ˈfæməli/',     st: 1 },
      { w: 'different',   p: ['D','IH','F','R','AX','N','T'],         ipa: '/ˈdɪfɹənt/',    st: 1, trap: 'di-ffe-rent', note: 'Usually two syllables, not three.' },
      { w: 'chocolate',   p: ['CH','AO','K','L','AX','T'],            ipa: '/ˈtʃɔːklət/',   st: 1, trap: 'cho-co-late', note: 'Two syllables.' },
      { w: 'vegetable',   p: ['V','EH','JH','T','AX','B','AX','L'],   ipa: '/ˈvɛdʒtəbəl/',  st: 1, trap: 've-ge-ta-ble', note: 'Three syllables.' },
      { w: 'comfortable', p: ['K','AH','M','F','T','ER','B','AX','L'],ipa: '/ˈkʌmftɚbəl/',  st: 1, trap: 'com-for-ta-ble', note: 'Three syllables.' },
      { w: 'photograph',  p: ['F','OW','T','AX','G','R','AE','F'],    ipa: '/ˈfoʊtəɡɹæf/',  st: 1, note: 'Stress on 1 — compare "photography".' },
      { w: 'photography', p: ['F','AX','T','AA','G','R','AX','F','IY'],ipa: '/fəˈtɑɡɹəfi/', st: 2, note: 'Stress moves to 2 and the vowels change.' }
    ],
    phrases: [
      'A banana is a vegetable? Not important.',
      'My family is comfortable.',
      'That is a different photograph.',
      'Tell me about the computer.'
    ]
  },

  {
    id: 'r-l',
    title: 'English /ɹ/ and dark /l/',
    subtitle: 'no tap, no trill',
    tag: 'Texture',
    why: `Spanish r is a tap or trill made with the tongue tip hitting the ridge. English /ɹ/ touches nothing — it is a bunched or curled approximant. And English /l/ after a vowel is "dark": the back of the tongue rises, giving "milk" and "full" their hollow quality.`,
    tip: `For /ɹ/, pull the tongue back and <em>down the middle</em>, tip pointing at nothing, lips slightly rounded. Never let the tip tap. For dark /l/, keep the tip on the ridge but let the back of the tongue bunch up, almost like a /w/.`,
    items: [
      { w: 'red',     p: ['R','EH','D'],              ipa: '/ɹɛd/',       st: 1 },
      { w: 'right',   p: ['R','AY','T'],              ipa: '/ɹaɪt/',      st: 1 },
      { w: 'around',  p: ['AX','R','AW','N','D'],     ipa: '/əˈɹaʊnd/',   st: 2 },
      { w: 'very',    p: ['V','EH','R','IY'],         ipa: '/ˈvɛɹi/',     st: 1, note: 'A tap here is the single most audible giveaway.' },
      { w: 'water',   p: ['W','AO','T','ER'],         ipa: '/ˈwɔːtɚ/',    st: 1 },
      { w: 'girl',    p: ['G','ER','L'],              ipa: '/ɡɝl/',       st: 1, note: '/ɝ/ straight into dark /l/.' },
      { w: 'world',   p: ['W','ER','L','D'],          ipa: '/wɝld/',      st: 1 },
      { w: 'milk',    p: ['M','IH','L','K'],          ipa: '/mɪlk/',      st: 1, trap: 'mil' },
      { w: 'full',    p: ['F','UH','L'],              ipa: '/fʊl/',       st: 1 },
      { w: 'cold',    p: ['K','OW','L','D'],          ipa: '/koʊld/',     st: 1, trap: 'col' },
      { w: 'people',  p: ['P','IY','P','AX','L'],     ipa: '/ˈpiːpəl/',   st: 1 },
      { w: 'problem', p: ['P','R','AA','B','L','AX','M'], ipa: '/ˈpɹɑbləm/', st: 1 }
    ],
    phrases: [
      'The girl around the world.',
      'Cold milk and red water.',
      'Very real people.',
      'That is the right problem.'
    ]
  }
];

/** Flat index of every drill word, with its module. */
export const WORD_INDEX = (() => {
  const out = new Map();
  for (const m of MODULES) {
    for (const it of m.items) {
      out.set(it.w.toLowerCase(), { ...it, moduleId: m.id, moduleTitle: m.title });
    }
  }
  return out;
})();

export const moduleById = (id) => MODULES.find((m) => m.id === id);

// Pure helper functions for voice input (no React, easy to test).

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13 };
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii'];
const ALIASES = { 'metro manila': 'national capital region', 'metropolitan manila': 'national capital region' };

/** Turns what the browser heard into text that matches our region names.
 *  "Region 4A." -> "region iv-a"     "region four b" -> "region iv-b"     "Metro Manila" -> "national capital region" */
export function normalizeSpoken(raw = '') {
  let t = String(raw).toLowerCase().replace(/[.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\bregion\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen)(?:\s*-?\s*([ab])(?![a-z]))?(?![a-z0-9])/g,
    (match, n, suffix) => {
      const num = /^\d+$/.test(n) ? parseInt(n, 10) : NUM[n];
      if (!num || num > 13) return match;
      return `region ${ROMAN[num]}${suffix ? `-${suffix}` : ''}`;
    });
  for (const [from, to] of Object.entries(ALIASES)) t = t.replace(from, to);
  return t;
}

/** Maps a SpeechRecognition error code to a status and a plain-language message (null = ignore). */
export function messageForError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return { kind: 'denied', text: 'Microphone access is blocked. Allow the microphone for this site in your browser settings (the lock icon next to the address), then tap the mic again. You can also just type the region name.' };
    case 'no-speech':
      return { kind: 'error', text: 'No speech was heard. Tap the mic and try again, or type the region name.' };
    case 'audio-capture':
      return { kind: 'error', text: 'No microphone was found. Connect one, or type the region name.' };
    case 'network':
      return { kind: 'error', text: 'Voice input needs an internet connection. Check your connection, or type the region name.' };
    case 'language-not-supported':
      return { kind: 'error', text: 'This language is not supported for voice input here. Please type the region name.' };
    case 'aborted':
      return null;
    default:
      return { kind: 'error', text: `Voice input could not finish (${code || 'unknown error'}). Please try again or type the region name.` };
  }
}

// Voice input for a text field, using the browser's built-in Speech Recognition (Web Speech API).
// - The microphone is requested ONLY when the user taps the mic button (never on page load).
// - The words are placed in an editable text field through onText(); nothing is submitted automatically.
// - Typing keeps working everywhere; unsupported browsers just show a message.
import { useCallback, useEffect, useRef, useState } from 'react';
import { messageForError, normalizeSpoken } from './voiceHelpers';

const getRecognition = () =>
  (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);

export function useVoiceInput({ lang = 'en-PH', onText }) {
  const Recognition = getRecognition();
  const supported = !!Recognition;
  const recRef = useRef(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const [status, setStatus] = useState('idle'); // idle | listening | success | denied | unsupported | error
  const [message, setMessage] = useState('');

  const reset = useCallback(() => { setStatus('idle'); setMessage(''); }, []);
  const stop = useCallback(() => { recRef.current?.stop(); }, []);

  const start = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      setMessage('Voice input is not supported in this browser. Please type the region name instead (Chrome and Edge support voice input).');
      return;
    }
    if (!navigator.onLine) {
      setStatus('error');
      setMessage('Voice input needs an internet connection. Please type the region name instead.');
      return;
    }
    // Where the browser allows it, check the microphone permission first so we do not try when it is already blocked.
    try {
      const perm = await navigator.permissions?.query({ name: 'microphone' });
      if (perm?.state === 'denied') {
        const m = messageForError('not-allowed');
        setStatus(m.kind);
        setMessage(m.text);
        return;
      }
    } catch { /* this browser cannot report microphone permission: the permission prompt appears when listening starts */ }

    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;   // show words while the user is still speaking
    rec.continuous = false;      // one short phrase, then stop
    rec.maxAlternatives = 1;
    let heard = '';

    rec.onstart = () => {
      setStatus('listening');
      setMessage('Listening... say a region name, for example “Calabarzon” or “Region 4A”.');
    };
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      heard = normalizeSpoken(text);
      onTextRef.current?.(heard);                       // fills the editable field
      if (e.results[e.results.length - 1].isFinal) {
        setStatus('success');
        setMessage(`Heard: “${heard}”. You can edit the text before using it.`);
      }
    };
    rec.onerror = (e) => {
      const m = messageForError(e.error);
      if (!m) return;
      setStatus(m.kind);
      setMessage(m.text);
    };
    rec.onend = () => {
      recRef.current = null;
      setStatus((s) => (s === 'listening' ? (heard ? 'success' : 'error') : s));
      setMessage((m) => (m.startsWith('Listening')
        ? (heard ? `Heard: “${heard}”. You can edit the text before using it.` : 'No speech was heard. Tap the mic and try again, or type the region name.')
        : m));
    };

    recRef.current = rec;
    try {
      rec.start();   // the browser shows its microphone permission prompt here, the first time
    } catch {
      recRef.current = null;
      setStatus('error');
      setMessage('Voice input could not start. Please try again or type the region name.');
    }
  }, [Recognition, supported, lang]);

  useEffect(() => () => { recRef.current?.abort(); }, []); // stop listening if the page is closed

  return { supported, status, message, start, stop, reset };
}

import { locale } from '../../i18n/language';
import { lowerMusic } from './music';

let current: SpeechSynthesisUtterance | null = null;
export function stopSpeech() {
  if (!current) return;
  current = null;
  window.speechSynthesis.cancel();
  lowerMusic(false);
}

// Only the selected on-device voice may receive text. Never use a cloud default.
export function say(text: string, fallback: () => void) {
  stopSpeech();
  const synth = window.speechSynthesis;
  const voice = synth
    ?.getVoices()
    .find((v) => v.localService && v.lang.split(/[-_]/)[0]?.toLowerCase() === locale);
  if (!voice) return fallback();
  const line = new SpeechSynthesisUtterance(text);
  current = line;
  line.lang = voice.lang;
  line.voice = voice;
  line.rate = 0.86;
  line.volume = 0.65;
  const finish = (failed: boolean) => {
    if (current !== line) return;
    current = null;
    lowerMusic(false);
    if (failed) fallback();
  };
  line.onend = () => finish(false);
  line.onerror = () => finish(true);
  lowerMusic(true);
  try {
    synth.speak(line);
  } catch {
    finish(true);
  }
}

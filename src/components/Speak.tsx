import { useEffect, useState } from 'react';
import { useExam } from '../exam.ts';
import { useText } from '../i18n/index.ts';

const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis;

function findVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = synth?.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang) && !/^(zh.HK|yue)/i.test(v.lang)) ?? [];
  // Voices for Hong Kong speak Cantonese, but the Chinese dictionary is Mandarin.
  // Local voices work offline and keep words on the device; Canadian French is preferred.
  return voices.filter((v) => v.localService).sort((a, b) => Number(/CA$/i.test(b.lang)) - Number(/CA$/i.test(a.lang)))[0];
}

export function Speak({ word, lang }: { word: string; lang: string }) {
  const t = useText();
  const exam = useExam();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    synth?.addEventListener?.('voiceschanged', update);
    return () => synth?.removeEventListener?.('voiceschanged', update);
  }, []);
  const voice = findVoice(lang);
  if (!voice || exam) return null;
  return (
    <button
      type="button"
      className="action"
      aria-label={t('speak', { word })}
      onClick={() => {
        const u = new SpeechSynthesisUtterance(word);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.85;
        synth!.cancel();
        synth!.speak(u);
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-current">
        <path d="M4 9v6h4l5 5V4L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2-3.7v7.4a4.5 4.5 0 0 0 2-3.7Zm-2-8.7v2.1a7 7 0 0 1 0 13.2v2.1a9 9 0 0 0 0-17.4Z" />
      </svg>
    </button>
  );
}

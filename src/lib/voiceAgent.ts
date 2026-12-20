import { useCallback, useEffect, useRef, useState } from 'react';

export type AgentLanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'es' | 'fr';

export interface AgentLanguageOption {
  code: AgentLanguageCode;
  label: string;
  nativeLabel: string;
  bcp47: string;
}

export const AGENT_LANGUAGES: AgentLanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', bcp47: 'en-US' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', bcp47: 'es-ES' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', bcp47: 'fr-FR' },
];

export function getLanguageMeta(code: AgentLanguageCode): AgentLanguageOption {
  return AGENT_LANGUAGES.find((l) => l.code === code) ?? AGENT_LANGUAGES[0];
}

/**
 * Converts quantum symbols and QASM syntax into clear, natural spoken text
 * so voices sound smooth instead of reading punctuation literally.
 */
export function formatTextForSpeech(raw: string): string {
  return raw
    .replace(/\|([01]+)[⟩>]/g, (_, bits: string) => `state ${bits.split('').join(' ')}`)
    .replace(/\|([+\-−])[⟩>]/g, (_, sign: string) =>
      sign === '+' ? 'plus state' : 'minus state',
    )
    .replace(/q\[(\d+)\]/g, 'qubit $1')
    .replace(/c\[(\d+)\]/g, 'classical bit $1')
    .replace(/∠\s*(-?\d+(?:\.\d+)?)°/g, 'phase $1 degrees')
    .replace(/\|α\|²/g, 'squared amplitude')
    .replace(/√2/g, 'square root of 2')
    .replace(/[·→↔]/g, ', ')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreVoiceQuality(voice: SpeechSynthesisVoice, targetBcp47: string): number {
  const voiceLang = voice.lang.toLowerCase();
  const targetLower = targetBcp47.toLowerCase();
  const baseLang = targetLower.split('-')[0];

  let score = 0;
  if (voiceLang === targetLower) score += 100;
  else if (voiceLang.startsWith(baseLang)) score += 60;
  else return -1;

  const name = voice.name.toLowerCase();
  if (name.includes('natural') || name.includes('neural')) score += 50;
  if (name.includes('online')) score += 35;
  if (name.includes('google')) score += 30;
  if (
    name.includes('aria') ||
    name.includes('jenny') ||
    name.includes('ava') ||
    name.includes('shruti') ||
    name.includes('mohan') ||
    name.includes('swara') ||
    name.includes('madhur') ||
    name.includes('pallavi') ||
    name.includes('samantha') ||
    name.includes('emma')
  ) {
    score += 25;
  }
  if (!voice.localService) score += 10;
  if (voice.default) score += 5;

  return score;
}

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  langCode: AgentLanguageCode,
): SpeechSynthesisVoice | null {
  const targetBcp47 = getLanguageMeta(langCode).bcp47;
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const v of voices) {
    const s = scoreVoiceQuality(v, targetBcp47);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoiceAgent(language: AgentLanguageCode) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const ttsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    if (!ttsSupported) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, [ttsSupported]);

  // Stop active TTS / STT on unmount or language switch
  const stopSpeaking = useCallback(() => {
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    utteranceRef.current = null;
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [ttsSupported]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if recognition already ended
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
      utteranceRef.current = null;
      if (ttsSupported) window.speechSynthesis.cancel();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [ttsSupported]);

  const matchingVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(language.toLowerCase()),
  );
  const activeVoice =
    matchingVoices.find((v) => v.voiceURI === selectedVoiceURI) ??
    pickBestVoice(voices, language);

  const speak = useCallback(
    (text: string, messageId?: string) => {
      if (!ttsSupported) {
        setVoiceError('Speech synthesis is not supported in this browser.');
        return;
      }
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
      setVoiceError(null);
      window.speechSynthesis.cancel();

      const spoken = formatTextForSpeech(text);
      if (!spoken) return;

      const utterance = new SpeechSynthesisUtterance(spoken);
      const meta = getLanguageMeta(language);
      utterance.lang = activeVoice?.lang ?? meta.bcp47;
      if (activeVoice) {
        utterance.voice = activeVoice;
      }
      utterance.rate = 0.96;
      utterance.pitch = 1.02;
      utteranceRef.current = utterance;

      utterance.onstart = () => {
        if (utteranceRef.current !== utterance) return;
        setIsSpeaking(true);
        setSpeakingMessageId(messageId ?? null);
      };
      utterance.onend = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };
      utterance.onerror = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      // Small delay after cancel() prevents Chromium's silent-speech queue bug
      speakTimerRef.current = window.setTimeout(() => {
        speakTimerRef.current = null;
        if (utteranceRef.current !== utterance) return;
        window.speechSynthesis.resume?.();
        window.speechSynthesis.speak(utterance);
      }, 40);
    },
    [ttsSupported, language, activeVoice],
  );

  const startListening = useCallback(
    (onTranscript: (text: string, isFinal: boolean) => void) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceError('Voice microphone input requires Chrome or Edge (Web Speech API).');
        return;
      }

      setVoiceError(null);
      stopSpeaking();

      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore
      }

      const rec = new Ctor();
      rec.lang = getLanguageMeta(language).bcp47;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onresult = (event) => {
        let combined = '';
        let final = false;
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) final = true;
        }
        onTranscript(combined.trim(), final);
      };

      rec.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone permission was denied. Allow mic access in your browser.');
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setVoiceError('Could not capture clear speech. Please try again.');
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      setIsListening(true);
      try {
        rec.start();
      } catch {
        setIsListening(false);
        setVoiceError('Unable to start microphone recognition.');
      }
    },
    [language, stopSpeaking],
  );

  return {
    ttsSupported,
    sttSupported,
    voices: matchingVoices,
    activeVoice,
    selectedVoiceURI,
    setSelectedVoiceURI,
    isSpeaking,
    speakingMessageId,
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  };
}

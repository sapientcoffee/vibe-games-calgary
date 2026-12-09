import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LanguageCode } from "../types/workflow";

const RATE_STORAGE_KEY = "alberta_direct_voice_rate_v1";
const VALID_RATES = [0.85, 1, 1.15, 1.3] as const;

export interface SpeechContextValue {
  isSupported: boolean;
  activeId: string | null;
  activeLabel: string | null;
  isPlaying: boolean;
  isPaused: boolean;
  rate: number;
  autoReadback: boolean;
  setAutoReadback: (enabled: boolean) => void;
  toggleAutoReadback: () => void;
  speak: (id: string, text: string, label?: string) => void;
  speakIfAuto: (id: string, text: string, label?: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  cycleRate: () => void;
}

const SpeechContext = createContext<SpeechContextValue | null>(null);

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/https?:\/\/[^\s]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoChunks(text: string, maxLen = 220): string[] {
  const cleaned = cleanSpeechText(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentences = cleaned.match(/[^.!?\n]+[.!?\n]?/g) || [cleaned];
  const chunks: string[] = [];
  let current = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if (current && current.length + sentence.length + 1 > maxLen) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const preferredLang = lang === "fr" ? "fr-CA" : "en-CA";
  const prefix = lang === "fr" ? "fr" : "en";

  return (
    voices.find((v) => v.lang.toLowerCase() === preferredLang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

interface SpeechProviderProps {
  language: LanguageCode;
  children: React.ReactNode;
}

export const SpeechProvider: React.FC<SpeechProviderProps> = ({
  language,
  children,
}) => {
  const isSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [autoReadback, setAutoReadback] = useState(false);
  const [rate, setRate] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(RATE_STORAGE_KEY));
      if (VALID_RATES.includes(saved as (typeof VALID_RATES)[number])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 1;
  });

  const runTokenRef = useRef(0);
  const activeIdRef = useRef<string | null>(null);
  const lastSpokenRef = useRef<{ id: string; text: string; label?: string } | null>(null);

  const stop = useCallback(() => {
    runTokenRef.current += 1;
    activeIdRef.current = null;
    lastSpokenRef.current = null;
    if (isSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors in headless environments
      }
    }
    setActiveId(null);
    setActiveLabel(null);
    setIsPlaying(false);
    setIsPaused(false);
  }, [isSupported]);

  const startSpeakingChunks = useCallback(
    (id: string, text: string, label: string | undefined, playbackRate: number) => {
      if (!isSupported) return;
      const chunks = splitIntoChunks(text);
      if (chunks.length === 0) return;

      const token = runTokenRef.current + 1;
      runTokenRef.current = token;
      activeIdRef.current = id;
      lastSpokenRef.current = { id, text, label };

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }

      setActiveId(id);
      setActiveLabel(label || "Selected text");
      setIsPlaying(true);
      setIsPaused(false);

      const voices = window.speechSynthesis.getVoices?.() || [];
      const selectedVoice = pickVoice(voices, language);
      const targetLang = language === "fr" ? "fr-CA" : "en-CA";

      const speakIndex = (idx: number) => {
        if (runTokenRef.current !== token) return;
        if (idx >= chunks.length) {
          activeIdRef.current = null;
          setActiveId(null);
          setActiveLabel(null);
          setIsPlaying(false);
          setIsPaused(false);
          return;
        }

        try {
          const utterance = new SpeechSynthesisUtterance(chunks[idx]);
          utterance.lang = targetLang;
          utterance.rate = playbackRate;
          if (selectedVoice) {
            utterance.voice = selectedVoice;
          }
          utterance.onend = () => {
            if (runTokenRef.current !== token) return;
            speakIndex(idx + 1);
          };
          utterance.onerror = () => {
            if (runTokenRef.current !== token) return;
            activeIdRef.current = null;
            setActiveId(null);
            setActiveLabel(null);
            setIsPlaying(false);
            setIsPaused(false);
          };
          window.speechSynthesis.speak(utterance);
        } catch {
          activeIdRef.current = null;
          setActiveId(null);
          setActiveLabel(null);
          setIsPlaying(false);
          setIsPaused(false);
        }
      };

      speakIndex(0);
    },
    [isSupported, language]
  );

  const speak = useCallback(
    (id: string, text: string, label?: string) => {
      if (!isSupported) return;
      if (activeIdRef.current === id && (isPlaying || isPaused)) {
        stop();
        return;
      }
      startSpeakingChunks(id, text, label, rate);
    },
    [isSupported, isPlaying, isPaused, rate, startSpeakingChunks, stop]
  );

  const speakIfAuto = useCallback(
    (id: string, text: string, label?: string) => {
      if (!autoReadback || !isSupported) return;
      startSpeakingChunks(id, text, label, rate);
    },
    [autoReadback, isSupported, rate, startSpeakingChunks]
  );

  const pause = useCallback(() => {
    if (!isSupported || !isPlaying || isPaused) return;
    try {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    } catch {
      // Fallback: stop if pause is unsupported
      stop();
    }
  }, [isSupported, isPlaying, isPaused, stop]);

  const resume = useCallback(() => {
    if (!isSupported || !isPaused) return;
    try {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
    } catch {
      stop();
    }
  }, [isSupported, isPaused, stop]);

  const cycleRate = useCallback(() => {
    setRate((prev) => {
      const idx = VALID_RATES.indexOf(prev as (typeof VALID_RATES)[number]);
      const next = VALID_RATES[(idx + 1) % VALID_RATES.length];
      try {
        window.localStorage.setItem(RATE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (lastSpokenRef.current && activeIdRef.current) {
        const { id, text, label } = lastSpokenRef.current;
        startSpeakingChunks(id, text, label, next);
      }
      return next;
    });
  }, [startSpeakingChunks]);

  const toggleAutoReadback = useCallback(() => {
    setAutoReadback((prev) => !prev);
  }, []);

  // Stop speech cleanly when unmounting or switching language
  useEffect(() => {
    stop();
  }, [language, stop]);

  useEffect(() => {
    return () => {
      if (isSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [isSupported]);

  const value = useMemo<SpeechContextValue>(
    () => ({
      isSupported,
      activeId,
      activeLabel,
      isPlaying,
      isPaused,
      rate,
      autoReadback,
      setAutoReadback,
      toggleAutoReadback,
      speak,
      speakIfAuto,
      pause,
      resume,
      stop,
      cycleRate,
    }),
    [
      isSupported,
      activeId,
      activeLabel,
      isPlaying,
      isPaused,
      rate,
      autoReadback,
      toggleAutoReadback,
      speak,
      speakIfAuto,
      pause,
      resume,
      stop,
      cycleRate,
    ]
  );

  return (
    <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>
  );
};

export function useSpeech(): SpeechContextValue {
  const ctx = useContext(SpeechContext);
  if (!ctx) {
    throw new Error("useSpeech must be used inside a SpeechProvider");
  }
  return ctx;
}

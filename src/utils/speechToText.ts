import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechLang = "hi-IN" | "en-IN";

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeechToText(options: {
  onResult: (transcript: string, isFinal: boolean) => void;
  initialLang?: SpeechLang;
}) {
  const { onResult, initialLang = "hi-IN" } = options;
  const [lang, setLang] = useState<SpeechLang>(initialLang);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore abort errors during unmount
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      setError("Aapke browser mein voice-to-text support nahi hai. Chrome ya Edge try karein.");
      return;
    }

    setError(null);
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    try {
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event: SpeechRecognitionResultEventLike) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript || "";
          if (event.results[i]?.isFinal) {
            finalText += `${piece} `;
          } else {
            interimText += `${piece} `;
          }
        }
        const combined = `${finalText}${interimText}`.replace(/\s+/g, " ").trim();
        if (combined) {
          onResultRef.current(combined, !interimText.trim());
        }
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        const code = ev?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError("Mic permission allow karein taaki aap bolkar likh sakein.");
        } else if (code === "no-speech") {
          setError("Koi aawaz nahi sunai di. Dobara mic dabakar bolein.");
        } else if (code !== "aborted") {
          setError("Voice input ruk gaya. Dobara try karein.");
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setError("Mic start nahi ho paya. Browser permission check karein.");
    }
  }, [lang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    lang,
    setLang,
    isListening,
    supported,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
    toggleListening,
  };
}

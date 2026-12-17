import { useCallback, useEffect, useRef, useState } from "react";
import { getVoicePreferences } from "@/services/ai";

/**
 * Thin wrapper around the browser-native Web Speech API
 * (`SpeechRecognition` for voice input, `speechSynthesis` for Felix
 * reading replies aloud). Deliberately not a cloud STT/TTS integration —
 * the spec asks for voice interaction, and the webview already has one
 * built in; adding a second, paid, cloud-dependent path for the same
 * feature would be unjustified scope. Feature-detected: WebKitGTK (this
 * project's Linux dev/test target) typically lacks `SpeechRecognition`,
 * so `supported` is honestly `false` there — the mic button simply isn't
 * shown rather than silently failing. WebView2 (the real Windows target)
 * is expected to support both.
 */

interface SpeechRecognitionResultLike {
  resultIndex: number;
  results: { [i: number]: { [j: number]: { transcript: string }; isFinal: boolean }; length: number };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionResultLike) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

export function useVoice() {
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const sttSupported = typeof window !== "undefined" && getSpeechRecognitionCtor() !== null;
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    getVoicePreferences()
      .then((prefs) => {
        setTtsEnabled(prefs.ttsEnabled && ttsSupported);
        setSpeechRate(prefs.speechRate);
      })
      .catch(() => {
        /* best-effort — voice defaults to off if preferences can't load */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startListening = useCallback((onTranscript: (text: string) => void) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (ev) => {
      const transcript = ev.results[ev.results.length - 1]?.[0]?.transcript;
      if (transcript) onTranscript(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!ttsSupported || !text.trim()) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = speechRate;
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.error("Speech synthesis failed", err);
      }
    },
    [speechRate, ttsSupported]
  );

  return {
    supported: sttSupported,
    ttsSupported,
    listening,
    ttsEnabled,
    startListening,
    stopListening,
    speak,
  };
}

"use client";

// Text to speech helper (Web Speech API). Kept free of DOM imports that break SSR/tests.
export function speakText(text: string, langCode: string = "es-ES", isSlow: boolean = false): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }
    const value = (text ?? "").trim();
    if (!value) {
      resolve();
      return;
    }

    window.speechSynthesis.cancel(); // Stop any pending speech

    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = langCode;
    utterance.rate = isSlow ? 0.6 : 0.95;
    utterance.pitch = 1.0;

    // Pick best matching voice if available
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(langCode.substring(0, 2).toLowerCase()));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });
}

// Client Web Speech Recognition wrapper
export interface SpeechRecognitionResultState {
  transcript: string;
  isFinal: boolean;
  confidence: number;
}

export type SpeechCallback = (result: SpeechRecognitionResultState) => void;
export type SpeechErrorCallback = (error: string) => void;

interface IWindowSpeech extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

export class SpeechRecognitionSession {
  private recognition: any = null;
  private isListening: boolean = false;

  constructor(
    private langCode: string = "es-ES",
    private onResult: SpeechCallback,
    private onError: SpeechErrorCallback
  ) {
    if (typeof window !== "undefined") {
      const win = window as unknown as IWindowSpeech;
      const SpeechConstructor = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (SpeechConstructor) {
        this.recognition = new SpeechConstructor();
        this.recognition.lang = langCode;
        this.recognition.interimResults = true;
        this.recognition.maxAlternatives = 3;
        this.recognition.continuous = false;

        this.recognition.onresult = (event: any) => {
          let interimTranscript = "";
          let finalTranscript = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const piece = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += piece;
            } else {
              interimTranscript += piece;
            }
          }

          const transcript = (finalTranscript || interimTranscript).trim();
          const firstResult = event.results[0]?.[0];
          const confidence =
            typeof firstResult?.confidence === "number" && firstResult.confidence > 0
              ? firstResult.confidence
              : 0.8;

          this.onResult({
            transcript,
            isFinal: !!finalTranscript,
            confidence,
          });
        };

        this.recognition.onerror = (event: any) => {
          this.isListening = false;
          this.onError(event?.error || "Speech recognition error");
        };

        this.recognition.onend = () => {
          this.isListening = false;
        };
      }
    }
  }

  public isSupported(): boolean {
    return !!this.recognition;
  }

  public start() {
    if (!this.recognition || this.isListening) return;
    try {
      this.isListening = true;
      this.recognition.start();
    } catch {
      this.isListening = false;
    }
  }

  public stop() {
    if (!this.recognition || !this.isListening) return;
    try {
      this.recognition.stop();
      this.isListening = false;
    } catch {
      this.isListening = false;
    }
  }
}

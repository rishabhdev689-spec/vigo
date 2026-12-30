/**
 * Android WebView bridge, injected before the app scripts run.
 *
 * The WebView has no window.speechSynthesis and no Web Speech Recognition, so:
 *   - speakText() → window.AndroidSpeech.speak() (native TextToSpeech)
 *   - SpeechRecognition stays undefined, so the app's own fallbacks apply
 *     (LessonModal "Can't speak right now", AITutor text input).
 */
(function () {
  if (typeof window === "undefined" || !window.AndroidSpeech) return;

  try {
    var nativeSpeech = window.AndroidSpeech;
    var synth = {
      speak: function (utterance) {
        try {
          var text = utterance && utterance.text ? String(utterance.text) : "";
          var lang = (utterance && utterance.lang) || "en-GB";
          var rate = (utterance && typeof utterance.rate === "number" && utterance.rate) || 1;
          nativeSpeech.speak(text, lang, rate);
          if (typeof utterance.onend === "function") {
            setTimeout(function () {
              utterance.onend({ type: "end" });
            }, 200);
          }
        } catch (err) {
          if (utterance && typeof utterance.onerror === "function") {
            utterance.onerror({ error: String(err) });
          }
        }
      },
      cancel: function () {
        try {
          nativeSpeech.stop();
        } catch (ignored) {}
      },
      pause: function () {},
      resume: function () {},
      getVoices: function () {
        return [];
      },
      speaking: false,
      pending: false,
      paused: false,
    };

    if (!("speechSynthesis" in window) || !window.speechSynthesis) {
      try {
        Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
      } catch (e) {
        window.speechSynthesis = synth;
      }
    }

    if (typeof window.SpeechSynthesisUtterance === "undefined") {
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.lang = "en-GB";
        this.rate = 1;
        this.pitch = 1;
        this.voice = null;
      };
    }
  } catch (err) {
    console.warn("native speech bridge failed", err);
  }
})();

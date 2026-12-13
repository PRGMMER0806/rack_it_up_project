/**
 * Zero-cost browser Web Speech API helper (STT + TTS).
 */
class VoiceBridge {
  constructor() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.supportedSTT = Boolean(SpeechRec);
    this.SpeechRec = SpeechRec || null;
    this.recognition = null;
    this.listening = false;
  }

  startListening({ onResult, onStatus, onError }) {
    if (!this.supportedSTT) {
      onError("Browser voice input isn't supported here—please type below.");
      return;
    }
    if (this.listening && this.recognition) {
      this.recognition.stop();
      return;
    }

    const rec = new this.SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalTranscript = "";

    rec.onstart = () => {
      this.listening = true;
      onStatus("Listening... speak naturally", true);
    };

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece + " ";
        } else {
          interim += piece;
        }
      }
      if (interim) {
        onStatus(`Hearing: "${interim.trim()}"`, true);
      }
      if (finalTranscript.trim()) {
        onResult(finalTranscript.trim());
        finalTranscript = "";
      }
    };

    rec.onerror = (event) => {
      this.listening = false;
      const msg =
        event.error === "not-allowed"
          ? "Microphone permission denied—you can type below or re-enable mic access."
          : `Mic issue (${event.error})—tap mic to retry or type below.`;
      onError(msg);
    };

    rec.onend = () => {
      this.listening = false;
      onStatus("Tap the mic to speak again...", false);
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch (err) {
      this.listening = false;
      onError("Could not start microphone—type below anytime.");
    }
  }

  stopListening() {
    if (this.recognition && this.listening) {
      this.recognition.stop();
      this.listening = false;
    }
  }

  speak(text, { pitch = 1.0, rate = 1.0 } = {}) {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.pitch = pitch;
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  }

  stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }
}

window.VoiceBridge = VoiceBridge;

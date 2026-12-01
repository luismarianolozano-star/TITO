export class RobotEar {
  constructor(wakeWord, onCommandDetected, onStatusChange) {
    this.wakeWord = wakeWord.toLowerCase();
    this.onCommandDetected = onCommandDetected;
    this.onStatusChange = onStatusChange;
    this.isListening = false;
    this.isPaused = false;
    this.hadNetworkError = false;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'es-AR';
    this.recognition.continuous = true;
    this.recognition.interimResults = false;

    this.setupEvents();

    // Vigilante de seguridad: revive el micrófono solo si no está esperando recuperación de red
    setInterval(() => {
      if (!this.isPaused && !this.isListening && !this.hadNetworkError) {
        try {
          this.recognition.start();
        } catch (e) {}
      }
    }, 3500);
  }

  setupEvents() {
    this.recognition.onstart = () => {
      this.isListening = true;
      this.hadNetworkError = false;
      if (this.onStatusChange) this.onStatusChange(true);
    };

    this.recognition.onresult = (event) => {
      const lastIndex = event.results.length - 1;
      const rawTranscript = event.results[lastIndex][0].transcript.trim().toLowerCase();
      
      const cleanTranscript = rawTranscript.replace(/[.,¿?¡!]/g, "");
      console.log("👂 Escuchado:", cleanTranscript);

      const aliases = this.wakeWord === "tito" 
        ? ["tito", "tita", "tipo"] 
        : [this.wakeWord];

      const matchedWord = aliases.find(word => cleanTranscript.includes(word));

      if (matchedWord) {
        const parts = cleanTranscript.split(matchedWord);
        const command = parts.slice(1).join(matchedWord).trim();
        this.onCommandDetected(command);
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (this.onStatusChange) this.onStatusChange(false);

      if (!this.isPaused) {
        // Si hubo microcorte de red al bajar música, esperar 2 segundos antes de reintentar
        const delay = this.hadNetworkError ? 2000 : 250;

        setTimeout(() => {
          this.hadNetworkError = false;
          if (!this.isPaused && !this.isListening) {
            try {
              this.recognition.start();
            } catch (e) {}
          }
        }, delay);
      }
    };

    this.recognition.onerror = (event) => {
      if (event.error === 'network') {
        this.hadNetworkError = true;
        return; // Ignora el aviso en consola y activa la espera de 2 segundos
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        console.warn("Aviso de micrófono:", event.error);
      }
    };
  }

  start() {
    this.isPaused = false;
    if (!this.isListening) {
      try {
        this.recognition.start();
      } catch (e) {}
    }
  }

  pause() {
    this.isPaused = true;
    try {
      this.recognition.stop();
    } catch (e) {}
  }
}

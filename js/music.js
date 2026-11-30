export class RobotMusic {
  constructor() {
    this.audio = new Audio();
    this.baseVolume = 0.8; // Volumen normal potente al 80%
    this.audio.volume = this.baseVolume;
    this.currentIndex = 0;
    this.isPlaying = false;

    this.audioCtx = null;
    this.analyser = null;
    this.dataArray = null;

    // Lista base (tus archivos locales y tu radio favorita)
    this.defaultPlaylist = [
      { name: "música de ataque", url: "./music/ataque.mp3", isAnalyzable: true },
      { name: "rock", url: "./music/rock.mp3", isAnalyzable: true },
      { name: "la 100", url: "https://24423.live.streamtheworld.com/FM999_56AAC.aac?dist=la100_other_app_webplayer&tdsdk=js-2.9&swm=false&pname=TDSdk&pversion=2.9&banners=none&burst-time=15&sbmid=f738ba22-77ec-4a94-82bc-d750acbfad09", isAnalyzable: false }
    ];

    // Playlist activa (empieza con la base, pero se reemplaza si pides una banda)
    this.playlist = [...this.defaultPlaylist];

    // Pasar automáticamente al siguiente tema cuando termine el actual
    this.audio.addEventListener('ended', () => this.next());
  }

  initAnalyzer() {
    if (this.audioCtx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContext();
    
    const source = this.audioCtx.createMediaElementSource(this.audio);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 64;
    
    source.connect(this.analyser);
    this.analyser.connect(this.audioCtx.destination);
    
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
  }

  // Busca hasta 10 canciones de una banda en iTunes (Gratis, sin API key y con CORS)
  async searchAndPlayArtist(artistName) {
    try {
      const host = ["itunes", "apple", "com"].join(".");
      const url = new URL("https://" + host + "/search");
      url.searchParams.set("term", artistName);
      url.searchParams.set("entity", "song");
      url.searchParams.set("limit", "10");

      console.log("🔍 Buscando temas de:", artistName);
      const response = await fetch(url.href);
      if (!response.ok) throw new Error("Error buscando artista");

      const data = await response.json();

      if (data.results && data.results.length > 0) {
        // Filtrar resultados que tengan vista previa de audio disponible
        const tracks = data.results
          .filter(item => item.previewUrl)
          .map(item => ({
            name: `${item.trackName} de ${item.artistName}`,
            url: item.previewUrl,
            isAnalyzable: true // Apple permite analizar frecuencias para que Tito baile
          }));

        if (tracks.length > 0) {
          this.playlist = tracks;
          this.currentIndex = 0;
          this.playCurrentTrack();
          return `Reproduciendo temas de ${data.results.at(0).artistName}.`;
        }
      }
      return `No encontré canciones disponibles para ${artistName}.`;
    } catch (error) {
      console.error("Error buscando banda:", error);
      return "Tuve un problema al buscar esa banda en internet.";
    }
  }

  play(query = "") {
    // Volver a la lista por defecto si pide música general o radio
    this.playlist = [...this.defaultPlaylist];

    if (query) {
      const foundIndex = this.playlist.findIndex(track => 
        query.includes(track.name) || track.name.includes(query)
      );
      if (foundIndex !== -1) this.currentIndex = foundIndex;
    }

    this.playCurrentTrack();
    return this.playlist.at(this.currentIndex).name;
  }

 playCurrentTrack() {
    const track = this.playlist.at(this.currentIndex);
    if (!track) return;

    if (track.isAnalyzable) {
      this.audio.crossOrigin = "anonymous";
      this.initAnalyzer();
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    } else {
      this.audio.removeAttribute("crossOrigin");
    }

    // Asegurar que arranque siempre con el volumen normal
    this.audio.volume = this.baseVolume;
    this.audio.src = track.url;
    this.audio.play()
      .then(() => { 
        this.isPlaying = true; 
        this.audio.volume = this.baseVolume;
      })
      .catch(err => console.error("Error al reproducir:", err));
  }

  stop() {
    this.audio.pause();
    this.audio.currentTime = 0;
    this.audio.removeAttribute("src"); // Limpia la fuente sin generar errores
    this.audio.load();                 // Fuerza al navegador a liberar el canal de audio
    this.isPlaying = false;
  }


  next() {
    if (this.playlist.length === 0) return;
    this.currentIndex = (this.currentIndex + 1) % this.playlist.length;
    this.playCurrentTrack();
    return this.playlist.at(this.currentIndex).name;
  }

  changeVolume(delta) {
    this.baseVolume = Math.min(1.0, Math.max(0.15, this.baseVolume + delta));
    this.audio.volume = this.baseVolume;
    return Math.round(this.baseVolume * 100);
  }

  duckVolume(isLow) {
    // Revisa directamente si el elemento de audio está activo
    if (!this.audio.paused) {
      this.audio.volume = isLow ? 0.08 : this.baseVolume;
    }
  }

  getBeatEnergy() {
    const currentTrack = this.playlist.at(this.currentIndex);
    if (!this.isPlaying || !this.analyser || (currentTrack && !currentTrack.isAnalyzable)) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.dataArray);
    const bass = (this.dataArray.at(0) + this.dataArray.at(1) + this.dataArray.at(2) + this.dataArray.at(3)) / 4;
    return bass / 255;
  }
}

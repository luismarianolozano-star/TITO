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

      // 1. TUS CANCIONES COMPLETAS (Guarda los MP3 en tu carpeta music/)
    this.localLibrary = [
      { artist: "los redondos", name: "Jijiji - Los Redondos", url: "./music/jijiji.mp3", isAnalyzable: true },
      { artist: "los redondos", name: "La bestia pop - Los Redondos", url: "./music/bestia_pop.mp3", isAnalyzable: true },
      { artist: "ataque", name: "Hacelo por mí - Attaque 77", url: "./music/ataque.mp3", isAnalyzable: true }
    ];

    this.defaultPlaylist = [...this.localLibrary];
    this.playlist = [...this.defaultPlaylist];

    // Pasar automáticamente al siguiente tema cuando termine el actual
    this.audio.addEventListener('ended', () => {
      if (this.isPlaying) {
        this.next();
      }
    });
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


  // Busca cualquier radio en vivo en Argentina usando Radio Browser (Gratis, sin API key y con CORS)
  async searchAndPlayRadio(stationName) {
    try {
      const host = ["de1", "api", "radio-browser", "info"].join(".");
      const url = new URL("https://" + host + "/json/stations/search");
      url.searchParams.set("name", stationName);
      url.searchParams.set("countrycode", "AR");
      url.searchParams.set("hidebroken", "true"); // Solo radios que están funcionando ahora
      url.searchParams.set("order", "votes");     // Las más populares y estables primero
      url.searchParams.set("reverse", "true");
      url.searchParams.set("limit", "5");

      console.log("📻 Buscando radio en vivo:", stationName);
      const response = await fetch(url.href);
      if (!response.ok) throw new Error("Error consultando directorio de radios");

      const stations = await response.json();

      if (stations && stations.length > 0) {
        // Priorizar enlaces HTTPS para que funcionen sin bloqueo en GitHub Pages
        const secureStation = stations.find(s => s.url_resolved && s.url_resolved.startsWith("https://")) || stations.at(0);

        const track = {
          name: secureStation.name.trim(),
          url: secureStation.url_resolved,
          isAnalyzable: false // Evita que CORS silencie las radios comerciales
        };

        this.playlist = [track];
        this.currentIndex = 0;
        this.playCurrentTrack();

        return `Sintonizando ${track.name}.`;
      }

      return `No encontré ninguna transmisión activa para ${stationName}.`;
    } catch (error) {
      console.error("Error buscando radio:", error);
      return "Tuve un problema al buscar esa emisora en internet.";
    }
  }



  // Busca hasta 10 canciones de una banda en iTunes (Gratis, sin API key y con CORS)
   async searchAndPlayArtist(artistName) {
    const query = artistName.toLowerCase();

    // PASO 1: Buscar primero en tus archivos locales (se escuchan COMPLETOS)
    const localMatches = this.localLibrary.filter(track => 
      query.includes(track.artist) || track.artist.includes(query)
    );

    if (localMatches.length > 0) {
      this.playlist = localMatches;
      this.currentIndex = 0;
      this.playCurrentTrack();
      return `Reproduciendo canciones completas de ${artistName} desde tu biblioteca.`;
    }

    // PASO 2: Si no está en tu carpeta, buscar grabaciones completas en Internet Archive
    try {
      const archiveHost = ["archive", "org"].join(".");
      const searchUrl = new URL("https://" + archiveHost + "/advancedsearch.php");
      searchUrl.searchParams.set("q", `title:(${artistName}) AND mediatype:(audio)`);
      searchUrl.searchParams.set("fl[]", "identifier,title");
      searchUrl.searchParams.set("rows", "5");
      searchUrl.searchParams.set("output", "json");

      const res = await fetch(searchUrl.href);
      const data = await res.json();
      const docs = data?.response?.docs || [];

      if (docs.length > 0) {
        // Obtener los archivos MP3 reales del primer disco/recital encontrado
        const itemId = docs.at(0).identifier;
        const metaUrl = `https://${archiveHost}/metadata/${itemId}/files`;
        const metaRes = await fetch(metaUrl);
        const metaData = await metaRes.json();

        const mp3Files = (metaData.result || [])
          .filter(f => f.name && f.name.toLowerCase().endsWith(".mp3"))
          .slice(0, 10)
          .map(f => ({
            name: f.title || f.name.replace(".mp3", ""),
            url: `https://${archiveHost}/download/${itemId}/${encodeURIComponent(f.name)}`,
            isAnalyzable: false
          }));

        if (mp3Files.length > 0) {
          this.playlist = mp3Files;
          this.currentIndex = 0;
          this.playCurrentTrack();
          return `Encontré grabaciones completas de ${artistName} en Internet Archive.`;
        }
      }
    } catch (e) {
      console.warn("No se encontró en Internet Archive, pasando a adelantos...");
    }

    // PASO 3: Respaldo con adelantos de 30s de iTunes si no hubo resultados completos
    try {
      const host = ["itunes", "apple", "com"].join(".");
      const url = new URL("https://" + host + "/search");
      url.searchParams.set("term", artistName);
      url.searchParams.set("entity", "song");
      url.searchParams.set("limit", "10");

      const response = await fetch(url.href);
      const data = await response.json();

      const tracks = (data.results || [])
        .filter(item => item.previewUrl)
        .map(item => ({
          name: `${item.trackName} de ${item.artistName}`,
          url: item.previewUrl,
          isAnalyzable: true
        }));

      if (tracks.length > 0) {
        this.playlist = tracks;
        this.currentIndex = 0;
        this.playCurrentTrack();
        return `Reproduciendo adelantos de ${data.results.at(0).artistName}.`;
      }
    } catch (error) {
      console.error("Error buscando banda:", error);
    }

    return `No encontré canciones disponibles para ${artistName}.`;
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

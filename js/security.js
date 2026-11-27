export class RobotSecurity {
  constructor(videoElement) {
    this.video = videoElement;
    this.isArmed = false;
    this.isArming = false;
    this.alarmTriggered = false;
    this.audioCtx = null;
    this.sirenInterval = null;

    // Canvas oculto para capturar las fotos de la cámara
    this.snapCanvas = document.createElement("canvas");
    this.snapCanvas.width = 320;
    this.snapCanvas.height = 240;
    this.snapCtx = this.snapCanvas.getContext("2d");

    this.intruderLogs = this.loadLogs();
  }

  loadLogs() {
    try {
      const saved = localStorage.getItem("tito_security_logs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  saveLogs() {
    try {
      // Mantener máximo las últimas 15 capturas para no saturar localStorage
      if (this.intruderLogs.length > 15) {
        this.intruderLogs = this.intruderLogs.slice(-15);
      }
      localStorage.setItem("tito_security_logs", JSON.stringify(this.intruderLogs));
    } catch (e) {
      console.warn("Memoria llena al guardar foto:", e);
    }
  }

  clearLogs() {
    this.intruderLogs = [];
    localStorage.removeItem("tito_security_logs");
    this.hideGallery();
    return "Historial y fotos de seguridad borrados por completo.";
  }

  // Toma una foto instantánea en formato JPEG comprimido
  takeSnapshot() {
    if (!this.video || this.video.readyState < 2) return null;
    this.snapCtx.drawImage(this.video, 0, 0, this.snapCanvas.width, this.snapCanvas.height);
    return this.snapCanvas.toDataURL("image/jpeg", 0.7);
  }

  getReport() {
    if (this.intruderLogs.length === 0) {
      return "No hay ninguna alarma registrada. Todo estuvo tranquilo.";
    }

    const count = this.intruderLogs.length;
    const details = this.intruderLogs
      .map((entry, idx) => `Alerta ${idx + 1}: el ${entry.date} a las ${entry.time}`)
      .join(". ");

    return `Se registraron ${count} ${count === 1 ? "alerta" : "alertas"} de intrusos. ${details}.`;
  }

  // Muestra una galería flotante en pantalla con las fotos capturadas
  showGallery() {
    this.hideGallery(); // Evitar duplicados si ya estaba abierta

    if (this.intruderLogs.length === 0) {
      return "No tengo fotos guardadas en el registro de seguridad.";
    }

    const overlay = document.createElement("div");
    overlay.id = "titoSecurityGallery";
    Object.assign(overlay.style, {
      position: "fixed",
      top: "0", left: "0", width: "100%", height: "100%",
      backgroundColor: "rgba(13, 17, 23, 0.95)",
      zIndex: "9999",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "20px",
      overflowY: "auto",
      color: "#00e5ff",
      fontFamily: "sans-serif"
    });

    const header = document.createElement("div");
    header.style.marginBottom = "20px";
    header.innerHTML = `<h2 style="margin-bottom:10px;">📸 Capturas de Seguridad (${this.intruderLogs.length})</h2>`;

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "Cerrar Galería";
    closeBtn.style.background = "#ff4444";
    closeBtn.style.color = "#fff";
    closeBtn.onclick = () => this.hideGallery();
    header.appendChild(closeBtn);
    overlay.appendChild(header);

    const grid = document.createElement("div");
    Object.assign(grid.style, {
      display: "flex",
      flexWrap: "wrap",
      gap: "15px",
      justifyContent: "center"
    });

    // Mostrar de la más reciente a la más antigua
    [...this.intruderLogs].reverse().forEach((entry, index) => {
      const card = document.createElement("div");
      Object.assign(card.style, {
        border: "2px solid #00e5ff",
        borderRadius: "8px",
        padding: "10px",
        background: "#161b22",
        textAlign: "center"
      });

      if (entry.photo) {
        const img = document.createElement("img");
        img.src = entry.photo;
        img.style.width = "260px";
        img.style.borderRadius = "4px";
        img.style.display = "block";
        img.style.marginBottom = "8px";
        card.appendChild(img);
      }

      const caption = document.createElement("div");
      caption.textContent = `📅 ${entry.date} - ⏰ ${entry.time}`;
      caption.style.fontSize = "14px";
      card.appendChild(caption);

      grid.appendChild(card);
    });

    overlay.appendChild(grid);
    document.body.appendChild(overlay);

    return "Aquí tienes las fotos capturadas por la alarma.";
  }

  hideGallery() {
    const existing = document.getElementById("titoSecurityGallery");
    if (existing) existing.remove();
  }

  arm(onArmedCallback) {
    if (this.isArmed || this.isArming) {
      return "El sistema de vigilancia ya está activado.";
    }
    
    this.isArming = true;
    this.alarmTriggered = false;

    setTimeout(() => {
      if (this.isArming) {
        this.isArming = false;
        this.isArmed = true;
        if (onArmedCallback) onArmedCallback();
      }
    }, 10000);

    return "Activando modo vigilancia. Tienes 10 segundos para salir de la habitación.";
  }

  triggerAlarm() {
    this.alarmTriggered = true;
    
    const now = new Date();
    const dateStr = now.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
    const timeStr = now.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
    
    // Capturar foto del intruso en este instante
    const photoData = this.takeSnapshot();

    this.intruderLogs.push({ date: dateStr, time: timeStr, photo: photoData });
    this.saveLogs();

    this.startSiren();
  }

  disarm() {
    const wasTriggered = this.alarmTriggered;
    const lastAlert = this.intruderLogs.at(-1);

    this.isArmed = false;
    this.isArming = false;
    this.alarmTriggered = false;
    this.stopSiren();

    if (wasTriggered && lastAlert) {
      return `Alarma desactivada. Atención: se detectó un intruso a las ${lastAlert.time} y guardé una foto.`;
    }
    return "Alarma desactivada. Todo en orden.";
  }

  startSiren() {
    if (this.sirenInterval) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!this.audioCtx) this.audioCtx = new AudioContext();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

    let highTone = true;
    this.sirenInterval = setInterval(() => {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(highTone ? 880 : 620, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.45, this.audioCtx.currentTime);
      
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.35);
      highTone = !highTone;
    }, 400);
  }

  stopSiren() {
    if (this.sirenInterval) {
      clearInterval(this.sirenInterval);
      this.sirenInterval = null;
    }
  }
}

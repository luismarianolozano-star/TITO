export class RobotStorage {
  constructor() {
    this.fileHandle = null;
    this.data = {
      userName: localStorage.getItem('tito_userName') || null,
      knownFaces: JSON.parse(localStorage.getItem('tito_known_faces') || '[]'),
      securityLogs: JSON.parse(localStorage.getItem('tito_security_logs') || '[]'),
      messages: JSON.parse(localStorage.getItem('tito_messages') || '[]')
    };
  }

  // Detecta si el navegador soporta escritura directa (PC) o usa modo descarga/carga (Celular)
  supportsDirectFile() {
    return typeof window.showSaveFilePicker === 'function';
  }

  // MODO PC: Vincula un archivo local para guardado automático en tiempo real
  async linkFile() {
    if (!this.supportsDirectFile()) return false;

    try {
      this.fileHandle = await window.showSaveFilePicker({
        suggestedName: 'tito_memoria.json',
        types: [{
          description: 'Memoria de Tito (JSON)',
          accept: { 'application/json': ['.json'] }
        }]
      });

      const file = await this.fileHandle.getFile();
      const text = await file.text();
      
      if (text.trim().length > 0) {
        this.loadFromJsonText(text);
      } else {
        await this.saveToFile();
      }
      return true;
    } catch (err) {
      console.warn("Vinculación cancelada:", err);
      return false;
    }
  }

  // MODO CELULAR / UNIVERSAL: Descarga el archivo tito_memoria.json
  exportFile() {
    const jsonStr = JSON.stringify(this.data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "tito_memoria.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // MODO CELULAR / UNIVERSAL: Abre el selector nativo del teléfono para cargar el .json
  importFile() {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";

      input.onchange = async (e) => {
        const file = e.target.files.item(0)
        if (!file) {
          resolve(false);
          return;
        }
        try {
          const text = await file.text();
          this.loadFromJsonText(text);
          resolve(true);
        } catch (err) {
          console.error("Error leyendo archivo:", err);
          resolve(false);
        }
      };

      input.click();
    });
  }

  loadFromJsonText(text) {
    const parsed = JSON.parse(text);
    this.data = { ...this.data, ...parsed };
    this.syncToLocalStorage();
    console.log("📂 Memoria importada con éxito:", this.data);
  }

  async set(key, value) {
    this.data[key] = value;
    this.syncToLocalStorage();
    await this.saveToFile();
  }

  get(key) {
    return this.data[key];
  }

  syncToLocalStorage() {
    if (this.data.userName) localStorage.setItem('tito_userName', this.data.userName);
    localStorage.setItem('tito_known_faces', JSON.stringify(this.data.knownFaces));
    localStorage.setItem('tito_security_logs', JSON.stringify(this.data.securityLogs));
    localStorage.setItem('tito_messages', JSON.stringify(this.data.messages || []))
  }

  async saveToFile() {
    if (!this.fileHandle) return;
    try {
      const writable = await this.fileHandle.createWritable();
      await writable.write(JSON.stringify(this.data, null, 2));
      await writable.close();
    } catch (err) {
      console.error("Error escribiendo en archivo:", err);
    }
  }
}

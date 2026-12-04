import { RobotFace } from './face.js';
import { RobotVoice } from './voice.js';
import { RobotEar } from './ear.js';
import { RobotBrain } from './brain.js';
import { RobotVision } from './vision.js';
import { RobotHardware } from './esp32.js';
import { RobotMusic } from './music.js';
import { RobotNews } from './news.js'; // módulo de noticias
import { RobotWeather } from './weather.js'; //clima
import { RobotFaceID } from './faceId.js'; //rostro
import { RobotJokes } from './jokes.js'; //chistes
import { RobotWiki } from './wiki.js';//enciclopedia
import { RobotSecurity } from './security.js';//seguridad
import { RobotStorage } from './storage.js';
import { RobotMessages } from './messages.js'; //mensajes guaradados

// ⚠️ CAMBIA ESTA IP POR LA QUE TE MUESTRE EL MONITOR SERIE DE TU ESP32
const ENABLE_ESP32 = false; 
const ESP32_IP = "192.168.1.50"; 

const canvas = document.getElementById('robotCanvas');
const micStatus = document.getElementById('micStatus');
const espStatus = document.getElementById('espStatus');

const storage = new RobotStorage();
const messages = new RobotMessages(storage);
const face = new RobotFace(canvas);
const brain = new RobotBrain(storage);
const music = new RobotMusic(); // 2. Inicializar reproductor

const news = new RobotNews(); // 2. Inicializar lector de noticias
const weather = new RobotWeather(); //CLIMA
const jokes = new RobotJokes();//chistes
const wiki = new RobotWiki();//enciclopedia

// 1. Registrar Service Worker para que sea instalable como App (PWA)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => console.log("📱 PWA lista para instalar"))
    .catch(err => console.warn("Error registrando SW:", err));
}

// 2. Cargar configuración guardada (o valores por defecto)
let savedConfig = JSON.parse(localStorage.getItem('tito_config')) || {
  enableEsp: false,
  espIp: "192.168.1.50",
  wakeWord: "tito"
};




// 1. Inicializar conexión con ESP32
const hardware = new RobotHardware(ESP32_IP, (connected) => {
  espStatus.textContent = connected ? "🟢 ESP32 conectado" : "🔴 ESP32 desconectado";
});

if (ENABLE_ESP32) {
  hardware.connect();
} else {
  espStatus.textContent = "⚪ ESP32 en modo simulación";
}

// 2. Inicializar cámara para seguimiento de ojos
const vision = new RobotVision((normX, normY) => {
  face.lookAt(normX, normY);

  // Si la alarma está armada y detecta movimiento:
  if (security.isArmed && !security.alarmTriggered && !checkingIntruder) {
    checkingIntruder = true;

    // Esperar 1.5 segundos para dar tiempo a que faceId reconozca si es una cara guardada
    setTimeout(() => {
      checkingIntruder = false;
      
      // Si sigue armada y NO reconoció a ningún rostro guardado:
      if (security.isArmed && !faceId.currentPerson) {
        security.triggerAlarm();
        btnStopAlarm.style.display = "inline-block"; // Mostrar botón rojo en pantalla
        face.setEmotion("angry");
        hardware.sendCommand("ALARM_ON"); // Enciende las luces en el ESP32
        titoSpeak("¡Alerta! Persona no reconocida detectada.", "angry");
      } else if (faceId.currentPerson) {
        console.log(`✅ Movimiento ignorado: rostro conocido (${faceId.currentPerson})`);
      }
    }, 1500);
  }
});


// Función auxiliar que enciende la cámara y carga modelos solo si estaba apagada
async function ensureCameraOn() {
  if (!vision.isRunning) {
    await vision.start();
    await faceId.loadModels();
    // Dar 1.5 segundos para que la lente enfoque y detecte
    await new Promise(r => setTimeout(r, 1500));
  }
}

document.getElementById('btnStartCam').addEventListener('click', async (e) => {
  const ok = await vision.start();
  if (ok) {
    e.target.style.display = 'none';
    titoSpeak("Cámara activada. Ahora puedo verte.", "surprised");
  }
});

// 3. Voz y oído
let speakSafetyTimer = null;

function titoSpeak(text, emotion = 'happy') {
  face.setEmotion(emotion);
  ear.pause();
  voice.speak(text);

  // Seguro de respaldo: calcular duración estimada y reactivar oído pase lo que pase
  if (speakSafetyTimer) clearTimeout(speakSafetyTimer);
  const estimatedMs = Math.max(2500, text.length * 85);
  
  speakSafetyTimer = setTimeout(() => {
    if (!voice.synth.speaking) {
      face.setEmotion('neutral');
      music.duckVolume(false);
      ear.start();
    }
  }, estimatedMs);
}


const voice = new RobotVoice((isSpeaking) => {
  face.setSpeaking(isSpeaking);
  music.duckVolume(isSpeaking);
  
  if (!isSpeaking) {
    face.setEmotion('neutral');
    music.duckVolume(false); // Fuerza restauración del volumen al 80%
    ear.start();
  }
});

// 2. Inicializar reconocimiento facial compartiendo la cámara de 'vision'
const faceId = new RobotFaceID(vision.video, storage, (recognizedName) => {
  // Si la alarma estaba sonando, desactivarla primero
  if (security.isArmed || security.alarmTriggered) {
    security.disarm();
    hardware.sendCommand("ALARM_OFF");
    btnStopAlarm.style.display = "none";
    titoSpeak(`Hola ${recognizedName}, te reconocí. Alarma desactivada.`, "happy");
    return;
  }

  // Revisar si hay recados guardados para esta persona o "para todos"
  const pendingMsg = messages.checkForPerson(recognizedName);
  if (pendingMsg) {
    titoSpeak(`¡Hola ${recognizedName}! ${pendingMsg}`, "surprised");
    return;
  }

  titoSpeak(`¡Hola ${recognizedName}! Qué bueno verte de nuevo.`, "happy");
});


const security = new RobotSecurity(vision.video, storage);//seguridad
let checkingIntruder = false;

// Al activar la cámara, iniciamos también la carga de modelos faciales
document.getElementById('btnStartCam').addEventListener('click', async (e) => {
  const ok = await vision.start();
  if (ok) {
    e.target.style.display = 'none';
    titoSpeak("Cámara activada. Cargando reconocimiento facial.", "surprised");
    faceId.loadModels();
  }
});

const ear = new RobotEar(
  savedConfig.wakeWord, // <-- Antes decía "tito"
  async (command) => {
    // Pasamos 'faceId.currentPerson' al cerebro para que sepa con quién habla
    const decision = await brain.think(command, faceId.currentPerson);
    titoSpeak(decision.text, decision.emotion);


    // 1. Prender o apagar cámara manualmente por voz
    if (decision.cameraCommand === "on") {
      await ensureCameraOn();
      return;
    }
    if (decision.cameraCommand === "off") {
      vision.stop();
      return;
    }

    // 2. Si le pediste que memorice tu cara: prende cámara, guarda y luego la apaga sola
    if (decision.learnFaceName) {
      await ensureCameraOn();
      const result = await faceId.learnFace(decision.learnFaceName);
      titoSpeak(result.msg, result.ok ? "happy" : "surprised");
      
      // Apagar cámara a los 5 segundos si no está en modo vigilancia
      setTimeout(() => { if (!security.isArmed) vision.stop(); }, 5000);
      return;
    }

    // 3. Si le preguntaste "¿quién soy?": prende cámara, te mira, responde y apaga cámara
    if (decision.checkWhoAmI) {
      await ensureCameraOn();
      const who = faceId.currentPerson;
      if (who) {
        titoSpeak(`¡Claro! Te estoy viendo ahora mismo, eres ${who}.`, "happy");
      } else {
        titoSpeak("No te reconozco todavía. Dime: Tito, recuerda mi cara, soy, y tu nombre.", "surprised");
      }
      setTimeout(() => { if (!security.isArmed) vision.stop(); }, 5000);
      return;
    }

    // 3. Si le pediste que memorice tu rostro
    if (decision.learnFaceName) {
      const result = await faceId.learnFace(decision.learnFaceName);
      setTimeout(() => {
        titoSpeak(result.msg, result.ok ? "happy" : "surprised");
      }, 1500);
    }
    
    if (decision.action) {
      hardware.sendCommand(decision.action);
    }

     if (decision.fetchJoke) {
      const jokeText = await jokes.getJoke(decision.fetchJoke);
      titoSpeak(jokeText, "happy");
    }

    // 4. Ejecutar comandos de música si el cerebro lo pidió
    if (decision.musicCommand) {
      if (decision.musicCommand.type === "radio") {
        const reply = await music.searchAndPlayRadio(decision.musicCommand.query);
        titoSpeak(reply, "happy");
      } else if (decision.musicCommand.type === "artist") {
        const reply = await music.searchAndPlayArtist(decision.musicCommand.query);
        titoSpeak(reply, "happy");
      } else if (decision.musicCommand.type === "play") {
        music.play(decision.musicCommand.track);
      } else if (decision.musicCommand.type === "stop") {
        music.stop();
      } else if (decision.musicCommand.type === "next") {
        music.next();
      } else if (decision.musicCommand.type === "volume") {
        music.changeVolume(decision.musicCommand.delta);
      }
    }
    
      //noticias
    if (decision.fetchNews) {
      const report = await news.getTopNews(decision.fetchNews, 4);
      titoSpeak(report, "neutral");
    }

      //clima
    if (decision.fetchWeather) {
      const forecast = await weather.getForecast(decision.fetchWeather);
      titoSpeak(forecast, "happy");
    }

      //enciclopedia
    if (decision.fetchWiki) {
      const answer = await wiki.search(decision.fetchWiki);
      titoSpeak(answer, "neutral");
    }

    //mensaje guardado
    if (decision.newMessage) {
  const reply = messages.addMessage(
    decision.newMessage.target,
    decision.newMessage.content,
    decision.newMessage.sender
  );
  titoSpeak(reply, "happy");
  return;
  }


    //SEGURIDAD
    if (decision.securityCommand === "arm") {
      // Encender cámara y reconocimiento facial automáticamente
      vision.start();
      faceId.loadModels();
      
      const msg = security.arm(() => {
        titoSpeak("Modo vigilancia armado. Detectando intrusos.", "angry");
      });
      titoSpeak(msg, "surprised");
      return;
    }

    if (decision.securityCommand === "disarm") {
      const msg = security.disarm();
      hardware.sendCommand("ALARM_OFF"); // Apaga las luces en el ESP32
      titoSpeak(msg, "happy");
      return;
    }

    if (decision.securityCommand === "showPhotos") {
      const msg = security.showGallery();
      titoSpeak(msg, "surprised");
      return;
    }

    if (decision.securityCommand === "hidePhotos") {
      security.hideGallery();
      titoSpeak(decision.text, "neutral");
      return;
    }



    if (decision.timer) {
      setTimeout(() => {
        titoSpeak(`¡Atención! Ya pasó el tiempo de ${decision.timer.label}.`, "surprised");
      }, decision.timer.ms);
    }
  },
  (isListening) => {
    micStatus.textContent = isListening ? "🟢 Escuchando ('Tito...')" : "🔴 Micrófono en pausa";
  }
);

document.getElementById('btnStartEar').addEventListener('click', (e) => {
  ear.start();
  e.target.style.display = 'none';
  titoSpeak("Sistemas listos. Di mi nombre cuando me necesites.", "happy");
});

document.querySelectorAll('button[data-emotion]').forEach(btn => {
  btn.addEventListener('click', () => face.setEmotion(btn.dataset.emotion));
});

const btnStopAlarm = document.getElementById('btnStopAlarm');

// Al hacer clic en el botón rojo, apaga la alarma al instante
btnStopAlarm.addEventListener('click', () => {
  const msg = security.disarm();
  hardware.sendCommand("ALARM_OFF");
  btnStopAlarm.style.display = "none";
  titoSpeak(msg, "happy");
});

// Guardar / Exportar memoria (en PC vincula directo; en celular descarga el .json)
document.getElementById('btnExportMem').addEventListener('click', async () => {
  if (storage.supportsDirectFile()) {
    const linked = await storage.linkFile();
    if (linked) {
      refreshModulesFromStorage();
      titoSpeak("Archivo vinculado en tu computadora.", "happy");
      return;
    }
  }
  storage.exportFile();
  titoSpeak("Copia de memoria descargada.", "happy");
});

// Cargar / Importar archivo .json desde el celular o Google Drive
document.getElementById('btnImportMem').addEventListener('click', async () => {
  const ok = await storage.importFile();
  if (ok) {
    refreshModulesFromStorage();
    titoSpeak("Memoria cargada correctamente. Ya recuerdo todo.", "happy");
  }
});


// 3. Lógica del Panel de Opciones
const settingsModal = document.getElementById('settingsModal');
const chkEnableEsp = document.getElementById('chkEnableEsp');
const inpEspIp = document.getElementById('inpEspIp');
const inpWakeWord = document.getElementById('inpWakeWord');

document.getElementById('btnOpenSettings').addEventListener('click', () => {
  chkEnableEsp.checked = savedConfig.enableEsp;
  inpEspIp.value = savedConfig.espIp;
  inpWakeWord.value = savedConfig.wakeWord;
  settingsModal.style.display = "block";
});

document.getElementById('btnCloseSettings').addEventListener('click', () => {
  settingsModal.style.display = "none";
});

document.getElementById('btnSaveSettings').addEventListener('click', () => {
  savedConfig = {
    enableEsp: chkEnableEsp.checked,
    espIp: inpEspIp.value.trim() || "192.168.1.50",
    wakeWord: (inpWakeWord.value.trim() || "tito").toLowerCase()
  };
  localStorage.setItem('tito_config', JSON.stringify(savedConfig));
  ear.wakeWord = savedConfig.wakeWord;
  settingsModal.style.display = "none";
  
  // Recargar para aplicar nueva IP o palabra clave limpiamente
  location.reload();
});

let duckTimer = null;
// Al tocar la cara de Tito en la pantalla, baja la música temporalmente para escucharte bien
canvas.addEventListener('pointerdown', () => {
  // Verificar directamente si hay audio sonando en este momento
  if (!music.audio.paused) {
    music.duckVolume(true); // Baja la música al 8% para escucharte
    micStatus.textContent = "👂 Bajé la música, dime...";
    
    // Reiniciar el temporizador si tocas la pantalla varias veces
    if (duckTimer) clearTimeout(duckTimer);
    
    duckTimer = setTimeout(() => {
      if (!voice.synth.speaking && !music.audio.paused) {
        music.duckVolume(false); // Restaura el volumen al 80%
        micStatus.textContent = "🟢 Escuchando ('Tito...')";
      }
    }, 6000);
  }
});

// Función auxiliar para actualizar los módulos al cargar un archivo nuevo
function refreshModulesFromStorage() {
  brain.memory.userName = storage.get('userName');
  faceId.knownFaces = storage.get('knownFaces') || [];
  faceId.updateMatcher();
  security.intruderLogs = storage.get('securityLogs') || [];
}


function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

let lastTime = 0;
function loop(timestamp) {
  const deltaTime = timestamp - lastTime;
  lastTime = timestamp;
  face.setBeat(music.getBeatEnergy());
  face.update(deltaTime);
  face.draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

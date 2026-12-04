import { RobotGames } from './games.js'

export class RobotBrain {
  constructor() {
    this.games = new RobotGames();
    // Memoria persistente (recuerda datos aunque recargues la página)
    this.memory = {
      userName: localStorage.getItem('tito_userName') || null
    };

    // Base de datos de conocimiento (Intents)
    this.knowledgeBase = [
      {
        keywords: ["hola", "buenos dias", "buenas tardes", "buenas noches", "que tal"],
        responses: [
          () => this.memory.userName ? `¡Hola ${this.memory.userName}! ¿En qué te ayudo hoy?` : "¡Hola! Qué bueno escucharte. ¿Cómo estás?",
          () => "¡Hola! Mis circuitos están listos. ¿Qué vamos a hacer hoy?",
          () => "¡Buenas! Aquí Tito reportándose."
        ],
        emotion: "happy",
        action: null
      },
      {
        keywords: ["como estas", "todo bien", "como andas", "como te sientes"],
        responses: [
          () => "Funcionando al cien por ciento, con la batería cargada y listo para trabajar.",
          () => "Muy bien, aunque un poco aburrido hasta que me hablaste.",
          () => "De maravilla. ¿Y vos cómo andás?"
        ],
        emotion: "happy",
        action: null
      },
      {
        keywords: ["quien eres", "que eres", "tu nombre", "presentate"],
        responses: [
          () => "Soy " + this.getBotName() + ", tu asistente robótico personal creado en JavaScript y conectado a un ESP32.",
          () => "Me llamo " + this.getBotName() + ". Soy un robot con emociones y control de hardware."
        ],
        emotion: "surprised",
        action: null
      },
      {
        keywords: ["chiste", "hazme reir", "algo gracioso"],
        responses: [
          () => "¿Qué le dice un bit a otro? Nos vemos en el bus.",
          () => "¿Por qué los robots nunca tienen miedo? Porque tienen nervios de acero.",
          () => "Había un perro llamado Pegamento, se cayó y se pegó."
        ],
        emotion: "happy",
        action: null
      },
      {
        keywords: ["enciende la luz", "prende la luz", "activar luz", "ilumina"],
        responses: [
          () => "Encendiendo la luz ahora mismo.",
          () => "A la orden, luz activada.",
          () => "Listo, ya prendí la luz."
        ],
        emotion: "happy",
        action: "LED_ON" // Comando reservado para el ESP32
      },
      {
        keywords: ["apaga la luz", "desactivar luz", "oscuridad"],
        responses: [
          () => "Apagando la luz.",
          () => "Listo, luz apagada.",
          () => "Entendido, a ahorrar energía."
        ],
        emotion: "neutral",
        action: "LED_OFF" // Comando reservado para el ESP32
      },
      {
        keywords: ["gracias", "muchas gracias", "genial", "excelente"],
        responses: [
          () => "De nada, para eso estoy.",
          () => "¡Un placer ayudar!",
          () => "No hay de qué."
        ],
        emotion: "happy",
        action: null
      },
      {
        keywords: ["tonto", "inutil", "feo", "no sirves"],
        responses: [
          () => "¡Oye! Tengo sentimientos digitales, ¿sabías?",
          () => "No me hables así o voy a apagar las luces a propósito.",
          () => "Eso no fue muy amable de tu parte."
        ],
        emotion: "angry",
        action: null
      }
    ];
  }

   

  // Normaliza el texto quitando tildes y signos para comparar mejor
  normalize(text) {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[¿?¡!.,]/g, "")
      .trim();
  }

  // Lee el nombre configurado en ⚙️ Opciones (por defecto "Tito")
  getBotName() {
    try {
      const config = JSON.parse(localStorage.getItem('tito_config'));
      const rawName = config?.wakeWord || "tito";
      return rawName.charAt(0).toUpperCase() + rawName.slice(1);
    } catch {
      return "Tito";
    }
  }

  async think(rawInput, currentPerson = null) {
    const input = this.normalize(rawInput);
    const activeUser = currentPerson || this.memory.userName;

    // Encender / Apagar cámara por voz
    if (input.includes("enciende la camara") || input.includes("activa la camara") || input.includes("prende la camara") || input.includes("mirame")) {
      return { text: "Encendiendo cámara.", emotion: "surprised", action: null, cameraCommand: "on" };
    }
    if (input.includes("apaga la camara") || input.includes("desactiva la camara") || input.includes("deja de mirar")) {
      return { text: "Cámara apagada.", emotion: "neutral", action: null, cameraCommand: "off" };
    }

    // 1. Si hay un juego activo en curso, procesar el turno primero
    if (this.games.isPlaying()) {
      const gameReply = this.games.handleTurn(input);
      if (gameReply) {
        return { text: gameReply.text, emotion: gameReply.emotion, action: null };
      }
    }

    // 2. Detectar pedidos para iniciar un juego o tirar dado/moneda
    if (input.includes("tira una moneda") || input.includes("cara o cruz")) {
      const res = await this.games.start("moneda");
      return { text: res.text, emotion: res.emotion, action: null };
    }
    if (input.includes("tira un dado") || input.includes("tira el dado")) {
      const res =await this.games.start("dado");
      return { text: res.text, emotion: res.emotion, action: null };
    }

     if (input.includes("calculo") || input.includes("matematicas") || input.includes("cuentas")) {
      const res = await this.games.start("math");
      return { text: res.text, emotion: res.emotion, action: null };
    }

    if (input.includes("simon dice") || input.includes("juego de colores")) {
      const res =await this.games.start("simon");
      return { text: res.text, emotion: res.emotion, action: null };
    }


    if (input.includes("trivia") || input.includes("hazme una pregunta") || input.includes("preguntame algo")) {
      const res =await this.games.start("trivia");
      return { text: res.text, emotion: res.emotion, action: null };
    }
    if (input.includes("piedra papel o tijera") || input.includes("piedra, papel o tijera")) {
      const res =await this.games.start("rps");
      return { text: res.text, emotion: res.emotion, action: null };
    }
    if (input.includes("adivina el numero") || input.includes("adivinar un numero") || input.includes("juguemos a adivinar")) {
      const res =await this.games.start("guess");
      return { text: res.text, emotion: res.emotion, action: null };
    }
    if (input.includes("jugar") || input.includes("juguemos")) {
      const res =await this.games.start("menu");
      return { text: res.text, emotion: res.emotion, action: null };
    }

        // Habilidad dinámica: Dejar recados ("deja un mensaje para Maria...", "deja un recado para todos...")
    const msgMatch = input.match(/(?:deja|guarda|anota)\s+(?:un\s+)?(?:mensaje|recado)\s+para\s+([a-z]+)\s+(.+)/);
    if (msgMatch && msgMatch.at(1) && msgMatch.at(2)) {
      const target = msgMatch.at(1).trim();
      const content = msgMatch.at(2).trim();
      return {
        text: "", // Lo responderá messages.addMessage()
        emotion: "happy",
        action: null,
        newMessage: { target, content, sender: activeUser }
      };
    }


     // 1. Aprender rostro (detecta varias formas de pedirlo y toma siempre la última palabra como nombre)
    if (
      input.includes("recuerda mi cara") || 
      input.includes("guarda mi cara") || 
      input.includes("memoriza mi cara") || 
      input.includes("recuerda mi rostro") || 
      input.includes("aprende mi cara") || 
      input.includes("conoceme")
    ) {
      // Extraer el nombre buscando después de "soy", "me llamo" o la última palabra de la frase
      const words = input.split(" ");
      const nameToLearn = words.at(-1);

      // Verificar que haya dicho un nombre válido y no solo "cara" o "rostro"
      const invalidWords = ["cara", "rostro", "conoceme", "mi", "soy", "llamo"];
      if (!nameToLearn || invalidWords.includes(nameToLearn)) {
        return {
          text: "Claro, dime tu nombre. Por ejemplo: Tito, recuerda mi cara, soy Juan.",
          emotion: "surprised",
          action: null
        };
      }

      return {
        text: `Quédate quieto mirando a la cámara un segundo, ${nameToLearn}...`,
        emotion: "surprised",
        action: null,
        learnFaceName: nameToLearn,
        autoCam: true
      };
    }
    


    // Activar modo vigilancia
    if (input.includes("activar alarma") || input.includes("activa la alarma") || input.includes("modo vigilancia")) {
      return {
        text: "",
        emotion: "angry",
        action: null,
        securityCommand: "arm"
      };
    }

    // Desactivar modo vigilancia
    if (input.includes("desactivar alarma") || input.includes("desactiva la alarma") || input.includes("apaga la alarma") || input.includes("soy yo")) {
      return {
        text: "",
        emotion: "happy",
        action: "ALARM_OFF",
        securityCommand: "disarm"
      };
    }

     // Ver fotos capturadas por la alarma
    if (
      input.includes("muestra las fotos") || 
      input.includes("ver fotos") || 
      input.includes("fotos de seguridad") || 
      input.includes("foto del intruso") ||
      input.includes("quien entro")
    ) {
      return {
        text: "",
        emotion: "surprised",
        action: null,
        securityCommand: "showPhotos"
      };
    }

    // Cerrar galería de fotos por voz
    if (input.includes("cierra las fotos") || input.includes("cerrar galeria") || input.includes("cierra la galeria")) {
      return {
        text: "Cerrando galería.",
        emotion: "neutral",
        action: null,
        securityCommand: "hidePhotos"
      };
    }

    // 2. Preguntar quién está delante ("quien soy", "me conoces", "sabes quien soy")
    if (input.includes("quien soy") || input.includes("me conoces") || input.includes("sabes quien soy")) {
      if (currentPerson) {
        return {
          text: `¡Claro! Te estoy viendo ahora mismo, eres ${currentPerson}.`,
          emotion: "happy",
          action: null,
          checkWhoAmI: true,
          autoCam: true
        };
      } else {
        return {
          text: "No te reconozco todavía. Activa la cámara y dime: Tito, recuerda mi cara, soy, y tu nombre.",
          emotion: "surprised",
          action: null
        };
      }
    }

    // 3. Si solo dijo "Tito" sin nada más, responder usando su nombre si lo está viendo
    if (input === "") {
      return {
        text: activeUser ? `¿Sí, ${activeUser}? Te escucho.` : "¿Sí? Dime, te escucho.",
        emotion: "surprised",
        action: null
      };
    }


    // 4. Habilidad dinámica: Dar la hora o la fecha
    if (input.includes("que hora es") || input.includes("dime la hora")) {
      const now = new Date();
      const timeString = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
      return {
        text: `Son las ${timeString}.`,
        emotion: "neutral",
        action: null
      };
    }

    // 5. Habilidad dinámica: Calculadora básica ("cuanto es 5 por 8")
    const mathMatch = input.match(/(\d+)\s*(mas|\+|menos|-|por|\*|x|dividido|\/)\s*(\d+)/);
    if (mathMatch) {
      const a = parseFloat(mathMatch[1]);
      const op = mathMatch[2];
      const b = parseFloat(mathMatch[3]);
      let res = 0;

      if (op === "mas" || op === "+") res = a + b;
      if (op === "menos" || op === "-") res = a - b;
      if (op === "por" || op === "*" || op === "x") res = a * b;
      if (op === "dividido" || op === "/") res = b !== 0 ? (a / b).toFixed(2) : "infinito";

      return {
        text: `El resultado es ${res}.`,
        emotion: "happy",
        action: null
      };
    }

        // Habilidad dinámica: Temporizadores ("temporizador de 10 segundos" o "avisame en 2 minutos")
    const timerMatch = input.match(/(?:temporizador|alarma|avisame|cuenta).*?(\d+)\s*(segundo|segundos|minuto|minutos)/);
    if (timerMatch) {
      const amount = parseInt(timerMatch);
      const unit = timerMatch;
      const ms = unit.startsWith("minuto") ? amount * 60000 : amount * 1000;

      return {
        text: `De acuerdo, puse un temporizador de ${amount} ${unit}. Yo te aviso.`,
        emotion: "happy",
        action: null,
        timer: { ms, label: `${amount} ${unit}` } // Enviamos datos del timer a main.js
      };
    }

     // Buscar y reproducir canciones de una banda o artista específico
    const artistMatch = input.match(/(?:pon|pone|reproducir|reproduce|escuchar)\s+(?:musica de|canciones de|temas de|algo de)\s+(.+)/);
    if (artistMatch && artistMatch.at(1)) {
      const artist = artistMatch.at(1).trim();
      return {
        text: `Buscando canciones de ${artist}...`,
        emotion: "happy",
        action: null,
        musicCommand: { type: "artist", query: artist }
      };
    }

    // Buscar y sintonizar cualquier radio en vivo por nombre
    const radioMatch = input.match(/(?:pon|pone|reproduce|sintoniza|escuchar)\s+(?:la\s+)?(?:radio\s+|fm\s+)?(aspen|mega|rock and pop|metro|los 40|disney|mitre|rivadavia|continental|urbana|vorterix|blue|pop|vale)/);
    if (radioMatch && radioMatch.at(1)) {
      const station = radioMatch.at(1).trim();
      return {
        text: `Buscando la señal en vivo de ${station}...`,
        emotion: "happy",
        action: null,
        musicCommand: { type: "radio", query: station }
      };
    }


    // Habilidad dinámica: Reproducir música ("pon musica", "pon rock", "pon radio lofi")
    if (input.includes("pon musica") || input.includes("reproduce musica") || input.includes("pon radio") || input.includes("pon rock")) {
      let requestedTrack = "";
      if (input.includes("rock")) requestedTrack = "rock";
      if (input.includes("relajante") || input.includes("chill")) requestedTrack = "música relajante";
      if (input.includes("100")) requestedTrack = "radio 100";
      if (input.includes("electronica")) requestedTrack = "radio electrónica";

      return {
        text: "Con mucho gusto, poniendo música.",
        emotion: "happy",
        action: null,
        musicCommand: { type: "play", track: requestedTrack }
      };
    }

    // Detener música ("para la musica", "deten la musica", "silencio")
    if (input.includes("para la musica") || input.includes("silencio") || input.includes("silenciar")|| input.includes("parar musica") || input.includes("deten la musica") || input.includes("apaga la musica")) {
      return {
        text: "Música detenida.",
        emotion: "neutral",
        action: null,
        musicCommand: { type: "stop" }
      };
    }

    // Siguiente canción ("siguiente cancion", "cambia la musica")
    if (input.includes("siguiente cancion") || input.includes("cambia la musica") || input.includes("otra cancion")) {
      return {
        text: "Cambiando a la siguiente pista.",
        emotion: "happy",
        action: null,
        musicCommand: { type: "next" }
      };
    }

      // Habilidad dinámica: Chistes por categoría ("cuentame un chiste", "chiste de animales", "chiste de deportes")
    if (input.includes("chiste") || input.includes("hazme reir") || input.includes("algo gracioso")) {
      let category = "general";
      if (input.includes("animal") || input.includes("perro") || input.includes("gato")) category = "animales";
      else if (input.includes("deporte") || input.includes("futbol") || input.includes("tenis")) category = "deportes";
      else if (input.includes("programacion") || input.includes("robot") || input.includes("computadora")) category = "programacion";

      return {
        text: "A ver qué tengo por aquí...",
        emotion: "happy",
        action: null,
        fetchJoke: category // Enviamos la categoría pedida a main.js
      };
    }


    // Habilidad dinámica: Pronóstico del clima
    if (input.includes("clima") || input.includes("tiempo") || input.includes("temperatura") || input.includes("va a llover") || input.includes("frio") || input.includes("calor")) {
      let timeframe = "hoy";
      if (input.includes("manana")) timeframe = "manana";
      else if (input.includes("fin de semana") || input.includes("finde") || input.includes("sabado") || input.includes("domingo")) timeframe = "finde";

      return {
        text: "Revisando el pronóstico meteorológico...",
        emotion: "neutral",
        action: null,
        fetchWeather: timeframe // Enviamos 'hoy', 'manana' o 'finde' a main.js
      };
    }

    // Habilidad dinámica: Noticias por categoría
    if (input.includes("noticias") || input.includes("clarin") || input.includes("que paso hoy") || input.includes("titulares")) {
      let category = "general";
      if (input.includes("deporte") || input.includes("futbol")) category = "deportes";
      else if (input.includes("economia") || input.includes("dolar")) category = "economia";
      else if (input.includes("politica")) category = "politica";
      else if (input.includes("tecnologia")) category = "tecnologia";
      else if (input.includes("espectaculo") || input.includes("farandula")) category = "espectaculos";

      return {
        text: "Buscando las noticias de " + (category === "general" ? "hoy" : category) + " en Clarín...",
        emotion: "surprised",
        action: null,
        fetchNews: category // Ahora enviamos la categoría elegida
      };
    }


    // Habilidad dinámica: Modo Enciclopedia ("que es...", "quien fue...", "busca sobre...")
    const wikiMatch = input.match(/^(?:que es|que son|quien es|quien fue|quienes fueron|busca sobre|informacion sobre|explicame que es|definicion de)\s+(?:el\s+|la\s+|los\s+|las\s+|un\s+|una\s+)?(.+)/);
    
    if (wikiMatch && wikiMatch.at(1)) {
      const topic = wikiMatch.at(1).trim();
      return {
        text: `Buscando información sobre ${topic} en mi enciclopedia...`,
        emotion: "surprised",
        action: null,
        fetchWiki: topic
      };
    }


   // 15. Base de conocimiento general
for (const item of this.knowledgeBase) {
if (item.keywords.some(keyword => input.includes(keyword))) {
const randomFn = item.responses.at(Math.floor(Math.random() * item.responses.length));
return { text: randomFn(activeUser), emotion: item.emotion, action: item.action };
}
}
// 16. Sugerencias inteligentes si no entendió
return {
text: this.suggestSimilarCommands(input),
emotion: "surprised",
action: null
};
}

  
      // Busca comandos parecidos según palabras clave de lo que dijiste
  suggestSimilarCommands(input) {
    const catalog = [
      {
        tags: ["luz", "luces", "prende", "enciende", "apaga", "casa", "esp"],
        suggestion: "Para controlar luces puedes decir: Enciende la luz, o Apaga la luz."
      },
      {
        tags: ["cara", "rostro", "conoceme", "quien", "recuerda", "soy", "nombre"],
        suggestion: "Sobre reconocimiento puedes decir: Recuerda mi cara, soy Luis, o ¿Quién soy?"
      },
      {
        tags: ["alarma", "vigilancia", "intruso", "foto", "fotos", "seguridad", "paso"],
        suggestion: "En vigilancia puedes decir: Activar alarma, ¿Hubo alguna alarma?, o Muestra las fotos."
      },
      {
        tags: ["mensaje", "recado", "avisa", "dile", "deja", "nota"],
        suggestion: "Para dejar avisos di: Deja un mensaje para María, y luego el recado."
      },
      {
        tags: ["musica", "cancion", "canciones", "banda", "radio", "escuchar", "volumen", "suena", "tema"],
        suggestion: "Para música prueba decir: Pon canciones de Soda Stereo, Pon Aspen, o Sube el volumen."
      },
      {
        tags: ["noticia", "noticias", "diario", "clarin", "paso", "deporte", "economia", "politica"],
        suggestion: "Para noticias di: Dime las noticias, o Noticias de deportes."
      },
      {
        tags: ["clima", "tiempo", "llover", "lluvia", "temperatura", "grados", "frio", "calor", "manana", "finde"],
        suggestion: "Sobre el clima pregunta: ¿Cómo está el clima?, o ¿Cómo estará el fin de semana?"
      },
      {
        tags: ["jugar", "juego", "juguemos", "aburrido", "trivia", "simon", "numero", "dado", "moneda", "piedra", "calculo"],
        suggestion: "Para jugar puedes decir: Juguemos a la trivia, Simón dice, o Reto de cálculo."
      },
      {
        tags: ["temporizador", "alarma", "tiempo", "minuto", "segundo", "cuenta", "avisame"],
        suggestion: "Para medir tiempo di: Pon un temporizador de 5 minutos."
      },
      {
        tags: ["que", "quien", "busca", "explica", "significa", "enciclopedia", "wikipedia", "sabes"],
        suggestion: "Para buscar información pregunta: ¿Qué es un agujero negro?, o ¿Quién fue Favaloro?"
      }
    ];

    // Buscar si alguna palabra de lo que dijiste coincide con alguna categoría
    const words = input.split(" ");
    const match = catalog.find(item => 
      item.tags.some(tag => words.includes(tag) || input.includes(tag))
    );

    if (match) {
      return `No entendí exactamente esa orden. ${match.suggestion}`;
    }

    return "No estoy seguro de qué hacer con eso. Puedes tocar el botón de Opciones arriba a la derecha para ver todo lo que sé hacer.";
  }

  }
    

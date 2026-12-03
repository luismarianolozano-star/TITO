export class RobotGames {
  constructor() {
    this.activeGame = null;
    this.simonSequence = [];
    this.mathAnswer = 0;
    this.mathStartTime = 0;
    this.mathScore = 0;
    this.secretNumber = 0;
    this.attempts = 0;
    this.currentQuestion = null;

    this.opentdbHost = ["opentdb", "com"].join(".");
    this.translateHost = ["api", "mymemory", "translated", "net"].join(".");

    this.triviaBank = [
      { q: "¿Cuál es el planeta más grande del sistema solar?", a: ["jupiter"], display: "Júpiter" },
      { q: "¿En qué año llegó el hombre a la Luna?", a: ["1969", "sesenta y nueve"], display: "1969" },
      { q: "¿Cuál es el río más largo del mundo?", a: ["amazonas", "nilo"], display: "Amazonas" },
      { q: "¿Cuántos huesos tiene aproximadamente el cuerpo humano adulto?", a: ["206", "doscientos seis"], display: "206" },
      { q: "¿Quién pintó la Mona Lisa?", a: ["leonardo", "da vinci", "davinci"], display: "Leonardo da Vinci" },
      { q: "¿Cuál es la capital de Japón?", a: ["tokio"], display: "Tokio" },
      { q: "¿Qué animal terrestre es el más rápido del mundo?", a: ["guepardo", "chita"], display: "Guepardo" }
    ];
  }

  isPlaying() {
    return this.activeGame !== null;
  }

  stopGame() {
    this.activeGame = null;
    this.currentQuestion = null;
    return { text: "Juego terminado. ¿Qué hacemos ahora?", emotion: "neutral" };
  }

  cleanText(text) {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[¿?¡!.,]/g, "")
      .trim();
  }

  // Decodifica caracteres especiales HTML (&quot;, &#039;, etc.) que envía OpenTDB
  decodeHtml(html) {
    const txt = document.createElement("textarea");
    txt.innerHTML = html;
    return txt.value;
  }

  // Traduce un texto del inglés al español usando MyMemory (Gratis y sin API key)
  async translateToSpanish(text) {
    try {
      const url = new URL("https://" + this.translateHost + "/get");
      url.searchParams.set("q", text);
      url.searchParams.set("langpair", "en|es");

      const res = await fetch(url.href);
      const data = await res.json();
      if (data && data.responseData && data.responseData.translatedText) {
        return data.responseData.translatedText;
      }
    } catch (e) {
      console.warn("Fallo traduciendo fragmento:", e);
    }
    return text;
  }

  // Descarga trivia infinita de OpenTDB y la traduce al español
  async fetchOnlineTrivia() {
    try {
      const url = new URL("https://" + this.opentdbHost + "/api.php");
      url.searchParams.set("amount", "1");
      url.searchParams.set("type", "multiple");

      const response = await fetch(url.href);
      if (!response.ok) throw new Error("Error en OpenTDB");

      const data = await response.json();
      const item = data.results ? data.results.at(0) : null;

      if (item && item.question && item.correct_answer) {
        // Traducir pregunta y opciones en paralelo para que sea muy rápido
        const rawQ = this.decodeHtml(item.question);
        const rawCorrect = this.decodeHtml(item.correct_answer);
        const rawIncorrects = item.incorrect_answers.map(ans => this.decodeHtml(ans));

        const [questionEs, correctEs, ...incorrectsEs] = await Promise.all([
          this.translateToSpanish(rawQ),
          this.translateToSpanish(rawCorrect),
          ...rawIncorrects.map(inc => this.translateToSpanish(inc))
        ]);

        const allOptions = [correctEs, ...incorrectsEs].sort(() => Math.random() - 0.5);
        const letters = ["a", "b", "c", "d"];
        const correctIndex = allOptions.indexOf(correctEs);
        const correctLetter = letters.at(correctIndex);

        const optionsSpoken = allOptions
          .map((opt, idx) => `Opción ${letters.at(idx).toUpperCase()}: ${opt}`)
          .join(". ");

        return {
          q: `${questionEs} ${optionsSpoken}.`,
          a: [this.cleanText(correctEs), `opcion ${correctLetter}`, `la ${correctLetter}`, correctLetter],
          display: `${correctEs} (Opción ${correctLetter.toUpperCase()})`
        };
      }
    } catch (e) {
      console.warn("Usando trivia local por fallo de red:", e);
    }

    const randomIdx = Math.floor(Math.random() * this.triviaBank.length);
    return this.triviaBank.at(randomIdx);
  }

   addSimonColor() {
    const colors = ["rojo", "azul", "verde", "amarillo"];
    this.simonSequence.push(colors.at(Math.floor(Math.random() * colors.length)));
    return this.simonSequence.join(", ");
  }

    generateMathChallenge() {
    const a = Math.floor(Math.random() * 20) + 5;
    const b = Math.floor(Math.random() * 15) + 3;
    const isSum = Math.random() > 0.4;
    this.mathAnswer = isSum ? (a + b) : (a * 2 + b);
    this.mathStartTime = Date.now();
    return isSum ? `¿Cuánto es ${a} más ${b}?` : `¿Cuánto es el doble de ${a}, más ${b}?`;
  }



  async start(type) {
    if (type === "simon") {
      this.activeGame = "simon";
      this.simonSequence = [];
      const seqText = this.addSimonColor();
      return {
        text: `¡Juguemos a Simón dice! Repite los colores en orden diciendo Tito delante. Nivel 1: ${seqText}.`,
        emotion: "surprised"
      };
    }

    if (type === "math") {
      this.activeGame = "math";
      this.mathScore = 0;
      const q = this.generateMathChallenge();
      return {
        text: `¡Reto de cálculo rápido! Responde lo más veloz que puedas. ${q}`,
        emotion: "happy"
      };
    }

    if (type === "moneda") {
      const side = Math.random() < 0.5 ? "Cara" : "Cruz";
      return { text: `Lancé la moneda al aire... ¡Salió ${side}!`, emotion: "surprised" };
    }

    if (type === "dado") {
      const num = Math.floor(Math.random() * 6) + 1;
      return { text: `Tiré el dado y salió el número ${num}.`, emotion: "happy" };
    }

    if (type === "trivia") {
      this.activeGame = "trivia";
      this.currentQuestion = null; // Reiniciar antes de cargar
      this.currentQuestion = await this.fetchOnlineTrivia();
      return {
        text: `¡Juguemos a la trivia! Dime Tito y tu respuesta. ${this.currentQuestion.q}`,
        emotion: "happy"
      };
    }

    if (type === "rps") {
      this.activeGame = "rps";
      return {
        text: "¡Listo! Juguemos a piedra, papel o tijera. Dime Tito y tu jugada.",
        emotion: "happy"
      };
    }

    if (type === "guess") {
      this.activeGame = "guess";
      this.secretNumber = Math.floor(Math.random() * 10) + 1;
      this.attempts = 0;
      return {
        text: "Pensé un número secreto del 1 al 10. Dime Tito y el número que crees que es.",
        emotion: "surprised"
      };
    }

    return { text: "Podemos jugar a la trivia, piedra papel o tijera, adivinar un número, o tirar un dado o moneda. ¿Qué eliges?", emotion: "happy" };
  }

  handleTurn(rawInput) {
    const input = this.cleanText(rawInput);

    if (input.includes("salir") || input.includes("terminar") || input.includes("dejar de jugar") || input.includes("basta")) {
      return this.stopGame();
    }

    //MATEMATICAS
        if (this.activeGame === "math") {
      const numMatch = input.match(/\d+/);
      if (!numMatch) return { text: "Dime el número del resultado, o di salir.", emotion: "surprised" };

      const userNum = parseInt(numMatch.at(0));
      const seconds = ((Date.now() - this.mathStartTime) / 1000).toFixed(1);

      if (userNum === this.mathAnswer) {
        this.mathScore++;
        const nextQ = this.generateMathChallenge();
        return {
          text: `¡Correcto en ${seconds} segundos! Llevas ${this.mathScore} puntos. Siguiente: ${nextQ}`,
          emotion: "happy"
        };
      } else {
        const finalScore = this.mathScore;
        const rightAns = this.mathAnswer;
        this.activeGame = null;
        return {
          text: `¡Incorrecto! Era ${rightAns}. Terminaste con ${finalScore} puntos.`,
          emotion: "angry"
        };
      }
    }




    //simon dice
        if (this.activeGame === "simon") {
      const expected = this.simonSequence.join(" ");
      const userCleanSeq = input.replace(/\by\b/g, "").replace(/\s+/g, " ").trim();

      if (userCleanSeq === expected) {
        const level = this.simonSequence.length + 1;
        const nextSeq = this.addSimonColor();
        return {
          text: `¡Muy bien! Nivel ${level}. Memoriza: ${nextSeq}.`,
          emotion: "happy"
        };
      } else {
        const score = this.simonSequence.length - 1;
        this.activeGame = null;
        return {
          text: `¡Te equivocaste! La secuencia era ${expected}. Lograste recordar ${score} niveles.`,
          emotion: "angry"
        };
      }
    }


    // 1. TURNO DE TRIVIA (Protegido por si aún está descargando la pregunta)
    if (this.activeGame === "trivia") {
      if (!this.currentQuestion) {
        return { text: "Espera un segundo que estoy buscando la pregunta.", emotion: "surprised" };
      }

      const isCorrect = this.currentQuestion.a.some(ans => {
        if (ans.length === 1) return input === ans;
        return input.includes(ans);
      });

      const correctDisplay = this.currentQuestion.display;
      this.activeGame = null;
      this.currentQuestion = null;

      if (isCorrect) {
        return { text: "¡Respuesta correcta! Eres muy inteligente. ¿Quieres otra pregunta?", emotion: "happy" };
      } else {
        return { text: `¡Incorrecto! La respuesta correcta era ${correctDisplay}.`, emotion: "angry" };
      }
    }

    // 2. TURNO DE PIEDRA, PAPEL O TIJERA
    if (this.activeGame === "rps") {
      let userMove = null;
      if (input.includes("piedra")) userMove = "piedra";
      else if (input.includes("papel")) userMove = "papel";
      else if (input.includes("tijera")) userMove = "tijera";

      if (!userMove) {
        return { text: "No entendí tu jugada. Dime Tito piedra, papel o tijera.", emotion: "surprised" };
      }

      const options = ["piedra", "papel", "tijera"];
      const titoMove = options.at(Math.floor(Math.random() * 3));
      this.activeGame = null;

      if (userMove === titoMove) {
        return { text: `Yo elegí ${titoMove}. ¡Empatamos!`, emotion: "surprised" };
      }

      const userWins =
        (userMove === "piedra" && titoMove === "tijera") ||
        (userMove === "papel" && titoMove === "piedra") ||
        (userMove === "tijera" && titoMove === "papel");

      if (userWins) {
        return { text: `Yo saqué ${titoMove}... ¡Me ganaste esta vez!`, emotion: "angry" };
      } else {
        return { text: `Yo elegí ${titoMove}. ¡Ja ja, te gané!`, emotion: "happy" };
      }
    }

    // 3. TURNO DE ADIVINA EL NÚMERO
    if (this.activeGame === "guess") {
      const numMatch = input.match(/\d+/);
      if (!numMatch) {
        return { text: "Dime un número del 1 al 10, o di salir para terminar.", emotion: "surprised" };
      }

      const guess = parseInt(numMatch.at(0));
      this.attempts++;

      if (guess === this.secretNumber) {
        this.activeGame = null;
        return { text: `¡Adivinaste! El número era el ${this.secretNumber}. Lo lograste en ${this.attempts} intentos.`, emotion: "happy" };
      } else if (guess < this.secretNumber) {
        return { text: "Más alto. Intenta con un número más grande.", emotion: "surprised" };
      } else {
        return { text: "Más bajo. Intenta con un número más chico.", emotion: "surprised" };
      }
    }

    return null;
  }
}

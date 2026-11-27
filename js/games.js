export class RobotGames {
  constructor() {
    this.activeGame = null; // 'trivia', 'rps', 'guess'
    this.secretNumber = 0;
    this.attempts = 0;
    this.currentQuestion = null;

    this.triviaBank = [
      { q: "¿Cuál es el planeta más grande del sistema solar?", a: ["jupiter"] },
      { q: "¿En qué año llegó el hombre a la Luna?", a: ["1969", "sesenta y nueve"] },
      { q: "¿Cuál es el río más largo del mundo?", a: ["amazonas", "nilo"] },
      { q: "¿Cuántos huesos tiene aproximadamente el cuerpo humano adulto?", a: ["206", "doscientos seis"] },
      { q: "¿Quién pintó la Mona Lisa?", a: ["leonardo", "da vinci", "davinci"] },
      { q: "¿Cuál es el metal más caro y precioso conocido por su símbolo A U?", a: ["oro"] },
      { q: "¿Qué gas respiramos las personas que es esencial para vivir?", a: ["oxigeno"] },
      { q: "¿Cuál es la capital de Japón?", a: ["tokio"] },
      { q: "¿Cuántos colores tiene el arcoíris?", a: ["7", "siete"] },
      { q: "¿Qué animal terrestre es el más rápido del mundo?", a: ["guepardo", "chita"] }
    ];
  }

  isPlaying() {
    return this.activeGame !== null;
  }

  stopGame() {
    this.activeGame = null;
    return { text: "Juego terminado. ¿Qué hacemos ahora?", emotion: "neutral" };
  }

  // Inicia un juego según lo que pidas
  start(type) {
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
      const randomIdx = Math.floor(Math.random() * this.triviaBank.length);
      this.currentQuestion = this.triviaBank.at(randomIdx);
      return {
        text: `¡Genial, juguemos a la trivia! Dime Tito y tu respuesta. La pregunta es: ${this.currentQuestion.q}`,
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

  // Procesa tu respuesta mientras hay un juego en curso
  handleTurn(input) {
    if (input.includes("salir") || input.includes("terminar") || input.includes("dejar de jugar") || input.includes("basta")) {
      return this.stopGame();
    }

    // 1. TURNO DE TRIVIA
    if (this.activeGame === "trivia") {
      const isCorrect = this.currentQuestion.a.some(ans => input.includes(ans));
      this.activeGame = null;
      if (isCorrect) {
        return { text: "¡Respuesta correcta! Eres muy inteligente. ¿Quieres otra pregunta?", emotion: "happy" };
      } else {
        return { text: `¡Incorrecto! La respuesta correcta era ${this.currentQuestion.a.at(0)}.`, emotion: "angry" };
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

export class RobotMessages {
  constructor(storage) {
    this.storage = storage;
    this.messages = this.storage ? (this.storage.get('messages') || []) : [];
  }

  save() {
    if (this.storage) {
      this.storage.set('messages', this.messages);
    }
  }

  // Guarda un recado dirigido a una persona o a "todos"
  addMessage(targetName, text, senderName = null) {
    const cleanTarget = targetName.toLowerCase().trim();
    const cleanSender = senderName ? senderName.toLowerCase().trim() : "alguien";

    this.messages.push({
      target: cleanTarget,
      sender: cleanSender,
      text: text.trim()
    });
    this.save();

    if (cleanTarget === "todos") {
      return `Listo, guardé el mensaje para el primero que vea: ${text}.`;
    }
    const displayTarget = cleanTarget.charAt(0).toUpperCase() + cleanTarget.slice(1);
    return `Mensaje guardado para ${displayTarget}: ${text}.`;
  }

  // Revisa si hay mensajes pendientes para la persona que acaba de ver la cámara
  checkForPerson(personName) {
    if (!personName || this.messages.length === 0) return null;

    const cleanPerson = personName.toLowerCase().trim();
    const pendingForHer = [];
    const remaining = [];

    for (const msg of this.messages) {
      // Coincide si es para esa persona exacta, o si es "para todos" (y no lo grabó ella misma)
      const isDirect = msg.target === cleanPerson;
      const isForAll = msg.target === "todos" && msg.sender !== cleanPerson;

      if (isDirect || isForAll) {
        const fromText = msg.sender !== "alguien" ? ` de parte de ${msg.sender}` : "";
        pendingForHer.push(`Tienes un recado${fromText}: ${msg.text}.`);
      } else {
        remaining.push(msg); // Mantener mensajes que son para otras personas
      }
    }

    if (pendingForHer.length > 0) {
      this.messages = remaining; // Borrar los recados ya entregados
      this.save();
      return pendingForHer.join(" ");
    }

    return null;
  }
}

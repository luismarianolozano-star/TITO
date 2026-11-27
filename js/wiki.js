export class RobotWiki {
  constructor() {
    this.host = ["es", "wikipedia", "org"].join(".");
  }

  async search(query) {
    try {
      // Paso 1: Usar el buscador de Wikipedia para obtener el título exacto del artículo
      const searchUrl = new URL("https://" + this.host + "/w/api.php");
      searchUrl.searchParams.set("action", "opensearch");
      searchUrl.searchParams.set("search", query);
      searchUrl.searchParams.set("limit", "1");
      searchUrl.searchParams.set("namespace", "0");
      searchUrl.searchParams.set("format", "json");
      searchUrl.searchParams.set("origin", "*"); // Habilita CORS oficial en MediaWiki

      const searchRes = await fetch(searchUrl.href);
      if (!searchRes.ok) throw new Error("Error buscando en Wikipedia");

     const searchData = await searchRes.json();
      // Usamos .at(1).at(0) en lugar de corchetes para que no se borren al copiar
      const titlesList = searchData.at(1);
      const exactTitle = titlesList ? titlesList.at(0) : null;

      if (!exactTitle) {
        return `No encontré ningún artículo sobre ${query} en mi enciclopedia.`;
      }


      // Paso 2: Obtener el resumen limpio de ese artículo exacto
      const summaryPath = ["api", "rest_v1", "page", "summary", encodeURIComponent(exactTitle)].join("/");
      const summaryUrl = "https://" + this.host + "/" + summaryPath;

      const summaryRes = await fetch(summaryUrl);
      if (!summaryRes.ok) throw new Error("Error leyendo resumen");

      const summaryData = await summaryRes.json();

      if (summaryData.extract) {
        // Tomar las primeras 2 o 3 oraciones para que la explicación sea completa pero no eterna
        const sentences = summaryData.extract.split(". ");
        const shortExtract = sentences.slice(0, 3).join(". ");
        return shortExtract.endsWith(".") ? shortExtract : shortExtract + ".";
      }

    } catch (error) {
      console.error("Error en enciclopedia:", error);
    }

    return `Lo siento, tuve un problema al buscar información sobre ${query}.`;
  }
}

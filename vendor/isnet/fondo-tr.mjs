/* Imagomakk — Quitar fondo, reconocer el fondo y buscar caras en segundo plano (26/11). Antes corrían en la página y la
   congelaban varios segundos mientras el modelo calculaba (Cloudflare Web Analytics: toques que tardaban en responder).
   Usa el mismo código de fondo.mjs. Cada pedido lleva un número para que las respuestas no se crucen. */
import { quitarFondo, mascara, caras } from "./fondo.mjs";
self.onmessage = async (e) => {
  const { id, op, img, o } = e.data;
  // El avance se manda a lo sumo 8 veces por segundo (y siempre el final): cada aviso redibuja el texto en la página.
  let ultimo = 0;
  const opciones = Object.assign({}, o, { alAvance: (a, t) => {
    const ahora = performance.now();
    if (a < t && ahora - ultimo < 125) return;
    ultimo = ahora; self.postMessage({ id, tipo: "avance", a, t });
  } });
  try {
    let r, pasar = [];
    if (op === "quitarFondo") r = await quitarFondo(img, opciones);
    else if (op === "mascara") { r = await mascara(img, opciones); pasar = [r]; }
    else if (op === "caras") r = await caras(img, opciones);
    else throw new Error("op " + op);
    self.postMessage({ id, tipo: "listo", r }, pasar);
  } catch (err) {
    self.postMessage({ id, tipo: "error", detalle: String((err && err.message) || err) });
  } finally {
    img && img.close && img.close();
  }
};

/* Imagomakk — Borrar objetos en segundo plano (22/11): el modelo (LaMa) corre en este trabajador para que la página no
   se congele mientras calcula (el avance y el botón Cancelar siguen respondiendo). Usa el mismo código de fondo.mjs. */
import { borrar } from "./fondo.mjs";
self.onmessage = async (e) => {
  const { img, mascara } = e.data;
  try {
    const m = new OffscreenCanvas(mascara.width, mascara.height);
    m.getContext("2d").drawImage(mascara, 0, 0); mascara.close && mascara.close();
    const c = await borrar(img, m, { alAvance: (a, t) => self.postMessage({ tipo: "avance", a, t }) });
    const b = c.transferToImageBitmap ? c.transferToImageBitmap() : await createImageBitmap(c);
    self.postMessage({ tipo: "listo", b }, [b]);
  } catch (err) {
    self.postMessage({ tipo: "error", detalle: String((err && err.message) || err) });
  }
};

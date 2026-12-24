/* Imagomakk — Colorear fotos en segundo plano (23/11): el modelo (DDColor) corre en este trabajador para que la página
   no se congele mientras calcula. Usa el mismo código de fondo.mjs. */
import { colorear } from "./fondo.mjs";
self.onmessage = async (e) => {
  try {
    const c = await colorear(e.data.img, { alAvance: (a, t) => self.postMessage({ tipo: "avance", a, t }) });
    const b = c.transferToImageBitmap ? c.transferToImageBitmap() : await createImageBitmap(c);
    self.postMessage({ tipo: "listo", b }, [b]);
  } catch (err) {
    self.postMessage({ tipo: "error", detalle: String((err && err.message) || err) });
  }
};

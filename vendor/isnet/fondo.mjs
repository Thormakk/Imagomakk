/* Imagomakk — Quitar fondo con ISNet, código propio (reemplaza la librería de IMG.LY, AGPL, desde el 19/11/2026).
   1. Se baja el motor (ONNX Runtime Web) y el modelo en pedazos de 20 MB (Cloudflare acepta hasta 25 MB por archivo);
      el sitio los guarda en el navegador la primera vez (sw.js) y las siguientes veces no se vuelven a bajar.
   2. La foto se lleva a 1024 × 1024, se normaliza ((valor − 128) / 256, por canal) y pasa por el modelo.
   3. La salida (1024 × 1024, 0 a 1: cuánto es "tema principal" cada punto) se vuelve a llevar al tamaño de la foto
      y queda como transparencia. Nada sale del equipo. */
import * as ort from "./ort.webgpu.min.mjs";

const LADO = 1024;
// Los archivos se buscan junto a este módulo (dirección completa: el motor no resuelve bien las relativas).
const base = new URL("./", import.meta.url).href;
let manifiesto = null, binarioMotor = null, motorListo = null;
const sesiones = {};
let sinPlaca = false;

function leerManifiesto() {
  return manifiesto || (manifiesto = fetch(base + "piezas.json").then(r => { if (!r.ok) throw new Error("fetch piezas.json"); return r.json(); }));
}
/* Baja los pedazos de un archivo y los junta. alAvance(bytesBajados) se llama a medida que llegan.
   Los pedazos miden 20 MiB (el último, lo que sobra) y se bajan de a 3 a la vez: con una sola descarga por vez
   la conexión rinde menos (24/11: 25 MB/s una sola, 41 MB/s cuatro juntas). Si el archivo viene comprimido (gzip,
   el motor: 29 MB → 7 MB), se descomprime con el descompresor del navegador. */
const PIEZA = 20971520, A_LA_VEZ = 3;
const tamBajada = m => m.gzip || m.bytes;
async function bajar(nombre, alAvance) {
  const m = (await leerManifiesto())[nombre];
  const total = tamBajada(m);
  const todo = new Uint8Array(total);
  let pos = 0, sig = 0;
  async function una(i) {
    const r = await fetch(base + m.piezas[i]);
    if (!r.ok) throw new Error("fetch " + m.piezas[i]);
    const lector = r.body.getReader();
    let p = i * PIEZA;
    const fin = Math.min(p + PIEZA, total);
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (p + value.length > fin) throw new Error("fetch " + m.piezas[i] + ": tamaño");
      todo.set(value, p); p += value.length; pos += value.length;
      if (alAvance) alAvance(pos);
    }
    if (p !== fin) throw new Error("fetch " + m.piezas[i] + ": incompleto");
  }
  async function trabajador() { while (sig < m.piezas.length) await una(sig++); }
  await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, m.piezas.length) }, trabajador));
  if (pos !== total) throw new Error("fetch " + nombre + ": incompleto");
  if (!m.gzip) return todo;
  const ds = new Blob([todo]).stream().pipeThrough(new DecompressionStream("gzip"));
  const plano = new Uint8Array(await new Response(ds).arrayBuffer());
  if (plano.length !== m.bytes) throw new Error("fetch " + nombre + ": descompresión");
  return plano;
}
function nombreModelo(calidad, que) {
  if (que === "personas") return "modnet.onnx";
  if (que === "colorear") return "ddcolor.onnx";  // DDColor-tiny (Apache-2.0), pesos en 16 bits que se pasan a 32 al cargar, 136 MB (23/11)
  if (que === "borrar") return "lama.onnx";        // LaMa (Apache-2.0) con pesos int4/int8, 37 MB (22/11)
  if (que === "caras") return "caras.onnx";      // Ultra-Light-Fast-Generic-Face-Detector RFB-640 (MIT), 1,6 MB (22/11)  // MODNet: recorta solo personas (21/11, a pedido de Marcelo)
  return calidad === "máxima" ? "isnet.onnx" : "isnet-fp16.onnx";
}

/* Prepara el motor y el modelo. alAvance(bajado, total) informa la descarga real. */
async function sesion(calidad, gpu, alAvance, que) {
  const clave = nombreModelo(calidad, que) + (gpu && !sinPlaca ? ":gpu" : ":cpu");
  if (sesiones[clave]) return sesiones[clave];
  const man = await leerManifiesto();
  const modelo = nombreModelo(calidad, que);
  const total = (binarioMotor ? 0 : tamBajada(man["motor.wasm"])) + tamBajada(man[modelo]);
  let hecho = 0;
  const av = n => { if (alAvance) alAvance(hecho + n, total); };
  if (!binarioMotor) {
    binarioMotor = await bajar("motor.wasm", av);
    hecho += tamBajada(man["motor.wasm"]);
  }
  if (!motorListo) {
    ort.env.wasm.wasmBinary = binarioMotor;
    ort.env.wasm.wasmPaths = { mjs: new URL("ort-wasm-simd-threaded.asyncify.mjs", import.meta.url).href };
    // (30/11) Siempre un solo hilo: con varios (app de escritorio, página aislada) el motor se quedaba esperando para siempre
    // dentro del trabajador (Desenfocar caras en una secuencia trabado 11 min en la PC de Marcelo; reproducido acá).
    ort.env.wasm.numThreads = 1;
    ort.env.logLevel = "error";
    motorListo = true;
  }
  const datos = await bajar(modelo, av);
  // Con placa de video si el navegador la ofrece. Si la placa no puede con el modelo (por ejemplo, no maneja
  // números de 16 bits), se usa la computadora (WebAssembly) y no se vuelve a intentar con la placa.
  // LaMa trae los pesos comprimidos (int4/int8): con disable_quant_qdq el motor los pasa a números comunes al cargar
  // y calcula igual que el modelo original (lo pide el modelo).
  const extra = modelo === "lama.onnx" ? { extra: { session: { disable_quant_qdq: "1" } } } : {};
  const crear = ep => ort.InferenceSession.create(datos, Object.assign({ executionProviders: [ep], graphOptimizationLevel: "all" }, extra));
  sesiones[clave] = (gpu && !sinPlaca ? crear("webgpu").catch(() => { sinPlaca = true; return crear("wasm"); }) : crear("wasm"))
    .catch(e => { delete sesiones[clave]; throw e; });
  return sesiones[clave];
}

function lienzo(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
}
async function aBitmap(fuente) {
  if (typeof ImageBitmap !== "undefined" && fuente instanceof ImageBitmap) return fuente;
  return createImageBitmap(fuente, { imageOrientation: "from-image" });
}

/* Máscara de personas con MODNet: lado corto a 512 y los dos lados múltiplos de 32 (lo pide el modelo); entrada
   normalizada (valor / 255 − 0,5) / 0,5; salida 0 a 1 = cuánto es persona cada punto. */
async function mascaraPersonas(img, gpu, alAvance) {
  // Siempre en la computadora (WebAssembly): con la placa de video (WebGPU) MODNet da una máscara rota, comprobado el
  // 21/11 en la PC de Marcelo y acá con la placa simulada. Es chico (26 MB, foto a 512): tarda poco igual.
  const s = await sesion("", false, alAvance, "personas");
  const k = 512 / Math.min(img.width, img.height);
  const w = Math.max(32, Math.round(img.width * k / 32) * 32), h = Math.max(32, Math.round(img.height * k / 32) * 32);
  const c = lienzo(w, h), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h).data, n = w * h, entrada = new Float32Array(3 * n);
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    entrada[j] = px[i] / 127.5 - 1;
    entrada[j + n] = px[i + 1] / 127.5 - 1;
    entrada[j + 2 * n] = px[i + 2] / 127.5 - 1;
  }
  const tensor = new ort.Tensor("float32", entrada, [1, 3, h, w]);
  const r = await s.run({ input: tensor });
  const salida = r.output.data;
  const m = new ImageData(w, h), d = m.data;
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    const v = salida[j];
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
  }
  tensor.dispose && tensor.dispose(); r.output.dispose && r.output.dispose();
  x.putImageData(m, 0, 0);
  const g = lienzo(img.width, img.height), gx = g.getContext("2d", { willReadFrequently: true });
  gx.imageSmoothingEnabled = true; gx.imageSmoothingQuality = "high";
  gx.drawImage(c, 0, 0, img.width, img.height);
  return g;
}

/* Devuelve la máscara a tamaño original: lienzo blanco cuya transparencia es el tema principal (255 = se queda).
   que: "principal" (ISNet, lo que se destaca en la foto) o "personas" (MODNet, solo personas). */
async function calcularMascara(img, calidad, gpu, alAvance, que) {
  if (que === "personas") return mascaraPersonas(img, gpu, alAvance);
  const s = await sesion(calidad, gpu, alAvance);
  const [c, x] = (() => { const c = lienzo(LADO, LADO); return [c, c.getContext("2d", { willReadFrequently: true })]; })();
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, LADO, LADO);
  const px = x.getImageData(0, 0, LADO, LADO).data, n = LADO * LADO, entrada = new Float32Array(3 * n);
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    entrada[j] = (px[i] - 128) / 256;
    entrada[j + n] = (px[i + 1] - 128) / 256;
    entrada[j + 2 * n] = (px[i + 2] - 128) / 256;
  }
  const tensor = new ort.Tensor("float32", entrada, [1, 3, LADO, LADO]);
  const r = await s.run({ input: tensor });
  const salida = r.output.data;
  // Máscara chica (1024) en la transparencia de un lienzo blanco…
  const m = new ImageData(LADO, LADO), d = m.data;
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    const v = salida[j];
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
  }
  tensor.dispose && tensor.dispose(); r.output.dispose && r.output.dispose();
  x.putImageData(m, 0, 0);
  // …y llevada al tamaño de la foto (suavizado bilineal del navegador).
  const g = lienzo(img.width, img.height), gx = g.getContext("2d", { willReadFrequently: true });
  gx.imageSmoothingEnabled = true; gx.imageSmoothingQuality = "high";
  gx.drawImage(c, 0, 0, img.width, img.height);
  return g;
}
async function aPng(c) {
  if (c.convertToBlob) return c.convertToBlob({ type: "image/png" });
  return new Promise(ok => c.toBlob(ok, "image/png"));
}

/* Opciones: { calidad: "buena"|"máxima", gpu: bool, alAvance(bajado, total), que: "principal"|"personas" } */
export async function quitarFondo(fuente, o) {
  const img = await aBitmap(fuente);
  const mascara = await calcularMascara(img, o.calidad, o.gpu, o.alAvance, o.que);
  const c = lienzo(img.width, img.height), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const foto = x.getImageData(0, 0, img.width, img.height), a = mascara.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, img.width, img.height).data, p = foto.data;
  for (let i = 3; i < p.length; i += 4) p[i] = Math.round(p[i] * a[i] / 255);
  x.putImageData(foto, 0, 0);
  return aPng(c);
}
export async function mascara(fuente, o) {
  const img = await aBitmap(fuente);
  return createImageBitmap(await calcularMascara(img, o.calidad, o.gpu, o.alAvance, o.que));
}

/* (22/11) Caras: detector Ultra-Light-Fast-Generic-Face-Detector (RFB-640, MIT, 1,6 MB). Entrada 640 × 480,
   (valor − 127) / 128; salida: probabilidad de cara y recuadro (0 a 1) de 17.640 candidatos. Se quedan los de más
   de 0,7 y se quitan los repetidos (NMS). En fotos grandes se mira además en 4 partes que se pisan un poco, para que
   las caras chicas (fotos de grupo) también aparezcan. Devuelve [{ x, y, w, h, p }] en fracciones de la foto. */
async function carasEn(s, img, x0, y0, w0, h0) {
  const c = lienzo(640, 480), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(img, x0, y0, w0, h0, 0, 0, 640, 480);
  const px = x.getImageData(0, 0, 640, 480).data, n = 640 * 480, entrada = new Float32Array(3 * n);
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    entrada[j] = (px[i] - 127) / 128; entrada[j + n] = (px[i + 1] - 127) / 128; entrada[j + 2 * n] = (px[i + 2] - 127) / 128;
  }
  const t = new ort.Tensor("float32", entrada, [1, 3, 480, 640]);
  const r = await s.run({ input: t });
  const sc = r.scores.data, bx = r.boxes.data, out = [];
  for (let k = 0; k < sc.length / 2; k++) {
    const p = sc[2 * k + 1]; if (p < 0.7) continue;
    const a = bx[4 * k], b = bx[4 * k + 1], c2 = bx[4 * k + 2], d = bx[4 * k + 3];
    out.push({ x: (x0 + a * w0) / img.width, y: (y0 + b * h0) / img.height, w: (c2 - a) * w0 / img.width, h: (d - b) * h0 / img.height, p });
  }
  t.dispose && t.dispose();
  return out;
}
function nms(l, umbral) {
  l.sort((a, b) => b.p - a.p);
  const ok = [];
  for (const a of l) {
    if (ok.every(b => {
      const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      const i = ix * iy, u = a.w * a.h + b.w * b.h - i, chica = Math.min(a.w * a.h, b.w * b.h);
      return i / u < umbral && i / chica < 0.6;
    })) ok.push(a);
  }
  return ok;
}
export async function caras(fuente, o) {
  const img = await aBitmap(fuente);
  const s = await sesion("", false, o && o.alAvance, "caras");
  let l = await carasEn(s, img, 0, 0, img.width, img.height);
  if (Math.max(img.width, img.height) > 1200) {
    const w = img.width * 0.6, h = img.height * 0.6;
    for (const [fx, fy] of [[0, 0], [0.4, 0], [0, 0.4], [0.4, 0.4]]) l = l.concat(await carasEn(s, img, img.width * fx, img.height * fy, w, h));
  }
  return nms(l.filter(r => r.w > 0.004 && r.h > 0.004), 0.3).map(r => ({ x: Math.max(0, r.x), y: Math.max(0, r.y), w: Math.min(r.w, 1 - Math.max(0, r.x)), h: Math.min(r.h, 1 - Math.max(0, r.y)) }));
}

/* (22/11) Borrar objetos con LaMa (Samsung, WACV 2022; Apache-2.0). mascara: lienzo del tamaño de la foto; lo que tiene
   transparencia distinta de 0 es lo que se borra. Se recorta un cuadrado alrededor de lo marcado (el doble de grande,
   para que el modelo vea qué hay alrededor), se lleva a 512 × 512, el modelo rellena el hueco y se vuelve a pegar
   SOLO lo marcado (con el borde suavizado): el resto de la foto queda intacto, a su tamaño. Devuelve un lienzo. */
export async function borrar(fuente, mascara, o) {
  const img = await aBitmap(fuente), W = img.width, H = img.height;
  const mx = mascara.getContext("2d", { willReadFrequently: true }), md = mx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (md[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const sal = lienzo(W, H), sx = sal.getContext("2d", { willReadFrequently: true });
  sx.drawImage(img, 0, 0);
  if (x1 < 0) return sal;
  const s = await sesion("", false, o && o.alAvance, "borrar");
  // Cuadrado: el doble de lo marcado más un margen, al menos 256 px, sin pasarse de la foto.
  let lado = Math.max(256, Math.max(x1 - x0 + 1, y1 - y0 + 1) * 2 + 64);
  lado = Math.min(lado, Math.max(W, H));
  const cw = Math.min(lado, W), ch = Math.min(lado, H);
  const cx = Math.max(0, Math.min(Math.round((x0 + x1) / 2 - cw / 2), W - cw)), cy = Math.max(0, Math.min(Math.round((y0 + y1) / 2 - ch / 2), H - ch));
  const N = 512, n = N * N;
  const ci = lienzo(N, N), cix = ci.getContext("2d", { willReadFrequently: true });
  cix.imageSmoothingEnabled = true; cix.imageSmoothingQuality = "high";
  cix.drawImage(img, cx, cy, cw, ch, 0, 0, N, N);
  const cm = lienzo(N, N), cmx = cm.getContext("2d", { willReadFrequently: true });
  cmx.drawImage(mascara, cx, cy, cw, ch, 0, 0, N, N);
  const px = cix.getImageData(0, 0, N, N).data, pm = cmx.getImageData(0, 0, N, N).data;
  const imagen = new Float32Array(3 * n), hueco = new Float32Array(n);
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    imagen[j] = px[i] / 255; imagen[j + n] = px[i + 1] / 255; imagen[j + 2 * n] = px[i + 2] / 255;
    hueco[j] = pm[i + 3] > 0 ? 1 : 0;   // también el borde suave del pincel cuenta como hueco (si no, deja un "fantasma")
  }
  const ti = new ort.Tensor("float32", imagen, [1, 3, N, N]), tm = new ort.Tensor("float32", hueco, [1, 1, N, N]);
  const r = await s.run({ image: ti, mask: tm });
  const o2 = r.output.data, res = new ImageData(N, N), d = res.data;
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    d[i] = o2[j]; d[i + 1] = o2[j + n]; d[i + 2] = o2[j + 2 * n]; d[i + 3] = 255;   // ImageData recorta a 0–255 solo
  }
  ti.dispose && ti.dispose(); tm.dispose && tm.dispose(); r.output.dispose && r.output.dispose();
  cix.putImageData(res, 0, 0);
  // Lo rellenado, a su tamaño, recortado con la máscara (con su borde suave) y pegado sobre la foto.
  const pe = lienzo(cw, ch), pex = pe.getContext("2d");
  pex.imageSmoothingEnabled = true; pex.imageSmoothingQuality = "high";
  pex.drawImage(ci, 0, 0, N, N, 0, 0, cw, ch);
  pex.globalCompositeOperation = "destination-in";
  pex.filter = "blur(" + Math.max(1, Math.round(Math.max(cw, ch) / 512)) + "px)";
  pex.drawImage(mascara, cx, cy, cw, ch, 0, 0, cw, ch);
  pex.filter = "none";
  sx.drawImage(pe, cx, cy);
  return sal;
}

/* (23/11) Colorear fotos con DDColor-tiny. El modelo calcula solo el color (a y b del espacio Lab) a 512 × 512; la luz (L)
   sale de la foto original, a su tamaño: el detalle no se pierde. Lab como el de OpenCV en números con coma (blanco D65). */
const XN = 0.950456, ZN = 1.088754;
const lin8 = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; lin8[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const GAM = new Uint8ClampedArray(4097);
for (let i = 0; i <= 4096; i++) { const c = i / 4096; GAM[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
const fLab = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
const fInv = t => { const t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; };
function luz(d, n) {   // L de cada punto (0 a 100)
  const L = new Float32Array(n);
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    const Y = 0.212671 * lin8[d[i]] + 0.715160 * lin8[d[i + 1]] + 0.072169 * lin8[d[i + 2]];
    L[j] = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y;
  }
  return L;
}
export async function colorear(fuente, o) {
  const img = await aBitmap(fuente), W = img.width, H = img.height;
  const s = await sesion("", false, o && o.alAvance, "colorear");
  const N = 512, n = N * N;
  const ci = lienzo(N, N), cix = ci.getContext("2d", { willReadFrequently: true });
  cix.imageSmoothingEnabled = true; cix.imageSmoothingQuality = "high";
  cix.drawImage(img, 0, 0, N, N);
  const Lc = luz(cix.getImageData(0, 0, N, N).data, n), ent = new Float32Array(3 * n);
  for (let j = 0; j < n; j++) {   // gris con la misma luz (a = b = 0): R = G = B
    const L = Lc[j], Y = L > 8 ? Math.pow((L + 16) / 116, 3) : L / 903.3;
    ent[j] = ent[j + n] = ent[j + 2 * n] = GAM[Math.max(0, Math.min(4096, Math.round(Y * 4096)))] / 255;
  }
  const t = new ort.Tensor("float32", ent, [1, 3, N, N]);
  const r = await s.run({ [s.inputNames[0]]: t });
  const ab = r[s.outputNames[0]].data;
  // La foto a su tamaño: su luz + el color calculado, agrandado con interpolación.
  const sal = lienzo(W, H), sx = sal.getContext("2d", { willReadFrequently: true });
  sx.drawImage(img, 0, 0);
  const id = sx.getImageData(0, 0, W, H), d = id.data, L = luz(d, W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(N - 1.001, Math.max(0, (y + 0.5) * N / H - 0.5)), y0 = fy | 0, ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(N - 1.001, Math.max(0, (x + 0.5) * N / W - 0.5)), x0 = fx | 0, tx = fx - x0, k = y0 * N + x0;
      const a = (ab[k] * (1 - tx) + ab[k + 1] * tx) * (1 - ty) + (ab[k + N] * (1 - tx) + ab[k + N + 1] * tx) * ty;
      const b = (ab[n + k] * (1 - tx) + ab[n + k + 1] * tx) * (1 - ty) + (ab[n + k + N] * (1 - tx) + ab[n + k + N + 1] * tx) * ty;
      const j = y * W + x, Lv = L[j], fy2 = (Lv + 16) / 116;
      const Y = Lv > 8 ? fy2 * fy2 * fy2 : Lv / 903.3, X = XN * fInv(fy2 + a / 500), Z = ZN * fInv(fy2 - b / 200);
      const R = 3.240479 * X - 1.53715 * Y - 0.498535 * Z, G = -0.969256 * X + 1.875992 * Y + 0.041556 * Z, B = 0.055648 * X - 0.204043 * Y + 1.057311 * Z;
      const i = j * 4, q = v => GAM[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)];
      d[i] = q(R); d[i + 1] = q(G); d[i + 2] = q(B);
    }
  }
  t.dispose && t.dispose();
  sx.putImageData(id, 0, 0);
  return sal;
}

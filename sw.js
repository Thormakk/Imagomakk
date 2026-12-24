/* Imagomakk — trabajador de servicio: deja la web guardada en el navegador para que funcione sin conexión.
   · La página y sus archivos propios: primero la red (para recibir las actualizaciones) y, sin conexión, lo guardado.
   · Librerías y modelos (vendor/ y js/trabajador/): primero lo guardado; se guardan la primera vez que se usan.
   Solo guarda archivos de este mismo sitio. Las imágenes del usuario no pasan por la red y nunca se guardan.
   · Al pasar de una página a otra (20/11), la página que se va le deja sus archivos en memoria y la que llega los
     pide; se borran apenas se entregan, o a los 30 s. No se escriben en el disco. */
var VERSION = "imagomakk-2026-12-22-184";
var BASE = "imagomakk-base-" + VERSION, PESADO = "imagomakk-pesado-24"; // subirlo si cambia cualquier archivo de vendor/ o js/trabajador/ (se vuelve a bajar lo que se use)
var ESENCIAL = ["./", "css/imagomakk.css", "js/i18n.js", "js/contenido.js", "js/motor.js", "js/herramientas.js", "js/sobre-foto.js", "js/herramientas2.js", "js/hojas.js", "js/abrir.js", "js/app.js", "js/pasos.js", "js/secuencias.js", "vendor/fflate.min.js",
  "img/icono.svg", "img/tema-sol.png", "img/tema-luna.png", "img/thormakk.png", "fuentes/instrument-serif-latin-400-normal.woff2", "fuentes/instrument-serif-latin-400-italic.woff2",
  "fuentes/inter-latin-400-normal.woff2", "fuentes/inter-latin-500-normal.woff2", "fuentes/inter-latin-600-normal.woff2"];
// El proceso de las herramientas y sus codificadores livianos (unos 1,3 MB): desde el 26/11 ya no se bajan al instalar,
// para no competir con la página en la primera visita. La página los pide cuando quedó quieta un rato (mensaje
// "imagomakk-livianos"), salvo con el ahorro de datos activado; antes, si se usa una herramienta, se guarda lo que use.
// Lo pesado (inteligencia artificial, idiomas del reconocedor de texto, HEIC y AVIF) se guarda recién cuando se usa.
var LIVIANOS = ["js/trabajador/trabajador.js", "js/trabajador/chunk-3RNHDNP5.js", "js/trabajador/mozjpeg_enc.wasm",
  "js/trabajador/squoosh_oxipng-4SQ6MJFO.js", "js/trabajador/squoosh_oxipng-5KT2FHQF.js", "js/trabajador/squoosh_oxipng_bg.wasm",
  "js/trabajador/webp_enc-OSX2N4A3.js", "js/trabajador/webp_enc.wasm", "js/trabajador/webp_enc_simd-P2UFCFTW.js", "js/trabajador/webp_enc_simd.wasm",
  "js/trabajador/UTIF-KMRCYNQB.js", "js/trabajador/imagetracer_v1.2.6-BEI7K4DL.js", "js/trabajador/colores-png.js"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(BASE).then(function (c) { return c.addAll(ESENCIAL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return (k.indexOf("imagomakk-base-") === 0 && k !== BASE) || (k.indexOf("imagomakk-pesado-") === 0 && k !== PESADO); }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
var entregas = {};
self.addEventListener("message", function (e) {
  var d = e.data || {}, p = e.ports && e.ports[0];
  if (d.tipo === "imagomakk-livianos") {
    e.waitUntil(caches.open(PESADO).then(function (c) {
      return Promise.all(LIVIANOS.map(function (u) { return c.match(u).then(function (g) { return g || c.add(u).catch(function () {}); }); }));
    }).then(function () { if (p) p.postMessage({ ok: true }); }));
  } else if (d.tipo === "imagomakk-guardar") {
    var fin, espera = new Promise(function (r) { fin = r; });
    entregas[d.clave] = { archivos: d.archivos || [], fin: fin };
    setTimeout(function () { if (entregas[d.clave]) { delete entregas[d.clave]; fin(); } }, 30000);
    if (p) p.postMessage({ ok: true });
    e.waitUntil(espera); // sigue despierto hasta entregarlos (o 30 s)
  } else if (d.tipo === "imagomakk-pedir" || d.tipo === "imagomakk-soltar") {
    var x = entregas[d.clave]; delete entregas[d.clave];
    if (p) p.postMessage({ archivos: d.tipo === "imagomakk-pedir" && x ? x.archivos : [] });
    if (x) x.fin();
  }
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  var ruta = u.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (/^(api|admin)(\/|$)/.test(ruta)) return; // mensajes, contadores y página privada: siempre a la red, nunca guardados
  if (/^(vendor|js\/trabajador)\//.test(ruta)) {
    e.respondWith(caches.open(PESADO).then(function (c) {
      return c.match(r).then(function (g) {
        return g || fetch(r).then(function (resp) { if (resp.ok && resp.status === 200) c.put(r, resp.clone()); return resp; });
      });
    }));
    return;
  }
  e.respondWith(fetch(r).then(function (resp) {
    if (resp.ok && resp.status === 200) { var copia = resp.clone(); caches.open(BASE).then(function (c) { c.put(r, copia); }); }
    return resp;
  }, function () {
    return caches.match(r, { ignoreSearch: true }).then(function (g) { return g || (r.mode === "navigate" ? caches.match(new URL("./", self.registration.scope).href) : undefined); });
  }));
});

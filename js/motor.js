/* Imagomakk — motor: abre imágenes para la vista previa, manda el trabajo pesado al proceso en segundo plano
   (js/trabajador/trabajador.js) y maneja la inteligencia artificial (quitar fondo, agrandar, texto).
   Todo se carga desde el propio sitio: ninguna imagen sale del equipo. */
(function () {
  "use strict";
  // La raíz del sitio, a partir de dónde está este archivo (js/motor.js): las páginas viven en /herramienta/.
  var BASE = document.currentScript && document.currentScript.src ? new URL("../", document.currentScript.src).href : new URL("./", document.baseURI).href;
  function formatoRaro(f) { return /\.(heic|heif|tiff?)$/i.test(f.name) || /heic|heif|tiff/i.test(f.type || ""); }
  /* (24/11, Marcelo) Fotos RAW de cámara: se revelan con LibRaw (libraw-wasm, el mismo de Foliomakk) con el balance de
     blancos de la cámara, y pasan a ser una JPG común apenas se agregan (ver app.js, agregar). */
  var RAW = /\.(dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|orf|rw2|raf|pef|srw|3fr|erf|kdc|mrw|x3f|iiq|rwl|mos|dcr)$/i;
  function esRaw(f) { return RAW.test(f.name || ""); }
  function abrirRaw(f) {
    var base = (f.name || "foto").replace(/\.[^.]+$/, "");
    return Promise.all([import(BASE + "vendor/libraw/index.js"), f.arrayBuffer()]).then(function (r) {
      var raw = new r[0].default();
      return raw.open(new Uint8Array(r[1]), { useCameraWb: true, outputBps: 8 }).then(function () { return raw.imageData(); }).then(function (img) {
        var w = img.width, h = img.height, n = w * h, s = img.data, rgba = new Uint8ClampedArray(n * 4);
        if (!w || !h || !s || s.length < n * 3) throw { codigo: "imagen" };
        for (var i = 0, j = 0, k = 0; i < n; i++, j += 3, k += 4) { rgba[k] = s[j]; rgba[k + 1] = s[j + 1]; rgba[k + 2] = s[j + 2]; rgba[k + 3] = 255; }
        raw.dispose();
        var c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").putImageData(new ImageData(rgba, w, h), 0, 0);
        return new Promise(function (ok, mal) {
          c.toBlob(function (b) { c.width = c.height = 0; if (!b) return mal({ codigo: "memoria" }); ok(new File([b], base + ".jpg", { type: "image/jpeg", lastModified: f.lastModified })); }, "image/jpeg", 0.95);
        });
      }, function (e) { try { raw.dispose(); } catch (x) {} throw e; });
    }).catch(function (e) { throw { codigo: e && e.codigo === "memoria" ? "memoria" : "imagen", archivo: f.name }; });
  }
  function esSvg(f) { return /\.svg$/i.test(f.name) || f.type === "image/svg+xml"; }
  function extension(f) { var m = (f.name || "").match(/\.(\w+)$/); return m ? m[1].toLowerCase() : ""; }
  function formatoOriginal(f) {
    var e = extension(f);
    if (e === "jpeg" || e === "jfif" || e === "jpg") return "jpg";
    if (e === "png" || e === "webp" || e === "avif") return e;
    if (e === "gif" || e === "bmp" || e === "svg" || e === "ico" || e === "tif" || e === "tiff") return "png";
    return "jpg"; // HEIC y desconocidos: JPG, el formato que cualquier lugar acepta
  }

  /* ---------- Proceso en segundo plano ---------- */
  var trabajador = null, pendientes = {}, sig = 1;
  function nuevoTrabajador() {
    trabajador = new Worker(BASE + "js/trabajador/trabajador.js", { type: "module" });
    trabajador.onmessage = function (e) {
      var m = e.data, p = pendientes[m.id]; if (!p) return;
      if (m.avance) { if (p.avance) p.avance(m.avance[0], m.avance[1]); return; }
      delete pendientes[m.id];
      if (m.error) p.mal(m.error); else p.ok(m.ok);
    };
    trabajador.onerror = function (e) {
      // (20/11) Si el proceso no se pudo cargar (por ejemplo, sin conexión la primera vez), se descarta: el próximo pedido
      // arranca uno nuevo. Antes quedaba roto y los pedidos siguientes esperaban para siempre.
      if (trabajador) { try { trabajador.terminate(); } catch (x) {} trabajador = null; }
      Object.keys(pendientes).forEach(function (k) { pendientes[k].mal({ codigo: "error", detalle: e.message }); delete pendientes[k]; });
    };
  }
  // (22/11) Cuando se instala una versión nueva de la web, el proceso que ya estaba abierto es el viejo: se descarta
  // apenas queda libre y el próximo pedido usa el nuevo, sin tener que recargar la página otra vez.
  var renovar = false;
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("controllerchange", function () { renovar = true; });
  function trabajar(msg, avance, transferir) {
    // Al rehacer un GIF animado cuadro por cuadro, cada cuadro va en PNG sin la compresión extra (sería lenta y el GIF
    // la descarta).
    if (enCuadros && msg.op === "procesar" && msg.salida && msg.salida.formato === "png") msg.salida.calidad = -1;
    if (renovar && trabajador && !Object.keys(pendientes).length) { try { trabajador.terminate(); } catch (x) {} trabajador = null; }
    if (renovar && !trabajador) renovar = false;
    if (!trabajador) nuevoTrabajador();
    return new Promise(function (ok, mal) {
      var id = sig++; msg.id = id;
      pendientes[id] = { ok: ok, mal: mal, avance: avance };
      trabajador.postMessage(msg, transferir || []);
    });
  }
  /* Cancelar: se corta el proceso en el acto y se arranca uno nuevo para lo que venga. */
  function cancelar() {
    if (trabajador) trabajador.terminate();
    trabajador = null;
    if (borrarPendiente) { if (trBorrar) trBorrar.terminate(); trBorrar = null; var m = borrarPendiente; borrarPendiente = null; m({ codigo: "cancelado" }); }
    if (colorPendiente) { if (trColor) trColor.terminate(); trColor = null; var mc = colorPendiente; colorPendiente = null; mc({ codigo: "cancelado" }); }
    if (Object.keys(fondoPend).length) {
      if (trFondo) trFondo.terminate(); trFondo = null; var lf = fondoPend; fondoPend = {};
      Object.keys(lf).forEach(function (k) { lf[k].mal({ codigo: "cancelado" }); });
      carasHechas = {};
    }
    Object.keys(pendientes).forEach(function (k) { pendientes[k].mal({ codigo: "cancelado" }); delete pendientes[k]; });
  }

  /* ---------- Abrir ---------- */
  // SVG: el navegador lo dibuja en la página (el proceso en segundo plano no puede). Se respeta su tamaño propio.
  function svgABitmap(f, lado) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth || 1024, h = im.naturalHeight || 1024, e = lado ? Math.min(1, lado / Math.max(w, h)) : Math.max(1, 1024 / Math.max(w, h));
        var c = document.createElement("canvas"); c.width = Math.round(w * e); c.height = Math.round(h * e);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        createImageBitmap(c).then(ok, mal);
      };
      im.onerror = function () { URL.revokeObjectURL(url); mal({ codigo: "imagen", archivo: f.name }); };
      im.src = url;
    });
  }
  // Imagen completa para trabajar en la página (vista previa, recortes, IA).
  var cacheBitmap = new WeakMap();
  // (23/11, Marcelo) GIF animados: las herramientas que cambian la imagen (girar, recortar, filtros, marca, meme…) la
  // rehacen cuadro por cuadro. Mientras tanto, "la imagen" de ese archivo es el cuadro que se está haciendo.
  var cuadroDe = new WeakMap(), enCuadros = 0;
  function usarCuadro(f, bm) { if (bm) { cuadroDe.set(f, bm); enCuadros++; } else if (cuadroDe.has(f)) { cuadroDe.delete(f); enCuadros--; } }
  function esGifAnimado(f) {
    if (!/\.gif$/i.test(f.name || "") && f.type !== "image/gif") return Promise.resolve(false);
    return f.arrayBuffer().then(function (ab) {
      var b = new Uint8Array(ab), n = 0;
      for (var i = 0; i < b.length - 2 && n < 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04) n++;
      return n > 1;
    }, function () { return false; });
  }
  /* Los cuadros completos de un GIF (cada cuadro del archivo trae solo la parte que cambia), con su demora. */
  function cuadrosDeGif(f) {
    return Promise.all([libVideo(), f.arrayBuffer()]).then(function (r) {
      var lib = r[0], gif = lib.parseGIF(r[1]), fr = lib.decompressFrames(gif, true);
      if (!fr.length) throw { codigo: "imagen", archivo: f.name };
      var W = gif.lsd.width, Hh = gif.lsd.height, pant = document.createElement("canvas"); pant.width = W; pant.height = Hh;
      var g = pant.getContext("2d", { willReadFrequently: true }), parche = document.createElement("canvas"), gp = parche.getContext("2d"), anterior = null, out = [], transparente = false;
      fr.forEach(function (x) {
        var d = x.dims;
        if (x.disposalType === 3) anterior = g.getImageData(0, 0, W, Hh);
        if (parche.width !== d.width || parche.height !== d.height) { parche.width = d.width; parche.height = d.height; }
        gp.putImageData(new ImageData(new Uint8ClampedArray(x.patch), d.width, d.height), 0, 0);
        g.drawImage(parche, d.left, d.top);
        var img = g.getImageData(0, 0, W, Hh);
        if (!transparente) for (var k = 3; k < img.data.length; k += 4 * 7) if (img.data[k] < 128) { transparente = true; break; }
        out.push({ img: img, demora: x.delay && x.delay >= 20 ? x.delay : 100 });
        if (x.disposalType === 2) g.clearRect(d.left, d.top, d.width, d.height);
        else if (x.disposalType === 3 && anterior) g.putImageData(anterior, 0, 0);
      });
      return { W: W, H: Hh, cuadros: out, transparente: transparente };
    });
  }
  /* (26/11) Las fotos comunes se abren en un trabajador chico (js/abrir.js): así la página no se traba al decodificar
     una foto grande. Si no se puede (navegador viejo o error), se abre en la página como antes. */
  var trAbrir = null, abrirSig = 1, abrirPend = {};
  function decodificar(f, lado, bm) {
    var enPagina = function () {
      if (!lado) return createImageBitmap(f, { imageOrientation: "from-image" });
      var k = Math.min(1, lado / Math.max(bm.width, bm.height));
      return createImageBitmap(bm, { resizeWidth: Math.max(1, Math.round(bm.width * k)), resizeHeight: Math.max(1, Math.round(bm.height * k)), resizeQuality: "high" });
    };
    if (typeof Worker === "undefined" || trAbrir === false) return enPagina();
    try {
      if (!trAbrir) {
        trAbrir = new Worker(BASE + "js/abrir.js");
        trAbrir.onmessage = function (e) { var p = abrirPend[e.data.id]; if (!p) return; delete abrirPend[e.data.id]; if (e.data.b) p.ok(e.data.b); else p.mal(); };
        trAbrir.onerror = function () { trAbrir = false; var l = abrirPend; abrirPend = {}; Object.keys(l).forEach(function (k) { l[k].mal(); }); };
      }
    } catch (e) { trAbrir = false; return enPagina(); }
    return new Promise(function (ok, mal) {
      var id = abrirSig++; abrirPend[id] = { ok: ok, mal: mal };
      if (!lado) { trAbrir.postMessage({ id: id, f: f }); return; }
      var k = Math.min(1, lado / Math.max(bm.width, bm.height));
      trAbrir.postMessage({ id: id, f: f, ancho: Math.max(1, Math.round(bm.width * k)), alto: Math.max(1, Math.round(bm.height * k)) });
    }).catch(enPagina);
  }
  /* (26/11) Una copia chica de la foto (lado mayor = lado), achicada fuera de la página. */
  function bitmapChico(f, lado) {
    return bitmap(f).then(function (b) {
      if (Math.max(b.width, b.height) <= lado || cuadroDe.has(f) || esSvg(f) || formatoRaro(f)) return null;
      return decodificar(f, lado, b).catch(function () { return null; });
    });
  }
  function bitmap(f) {
    if (cuadroDe.has(f)) return createImageBitmap(cuadroDe.get(f));
    if (cacheBitmap.has(f)) return cacheBitmap.get(f);
    var p = esSvg(f) ? svgABitmap(f) :
      formatoRaro(f) ? trabajar({ op: "abrir", fuente: f }).then(function (r) { return r.bitmap; }) :
      decodificar(f).catch(function () { throw { codigo: "imagen", archivo: f.name }; });
    p = p.catch(function (e) { cacheBitmap.delete(f); throw e && e.codigo ? Object.assign({ archivo: f.name }, e) : { codigo: "imagen", archivo: f.name }; });
    cacheBitmap.set(f, p);
    return p;
  }
  function aCanvas(img, lado) {
    var e = lado ? Math.min(1, lado / Math.max(img.width, img.height)) : 1;
    var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * e)); c.height = Math.max(1, Math.round(img.height * e));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
  }
  function miniatura(f, lado) {
    return bitmap(f).then(function (img) { return new Promise(function (ok) { aCanvas(img, lado * 2).toBlob(function (b) { ok(URL.createObjectURL(b)); }, "image/png"); }); });
  }
  // Lo que se le pasa al proceso en segundo plano: el archivo tal cual, salvo SVG (ya dibujado).
  function fuente(f) { if (cuadroDe.has(f)) return createImageBitmap(cuadroDe.get(f)); return esSvg(f) ? bitmap(f).then(function (b) { return createImageBitmap(b); }) : Promise.resolve(f); }

  /* ---------- Inteligencia artificial: quitar fondo ---------- */
  // La placa de video se elige UNA vez por página: la librería guarda el primer motor que carga y no se pueden
  // mezclar (comprobado el 19/11 en la PC de Marcelo).
  var usarPlaca = null;
  function placa() {
    if (usarPlaca !== null) return Promise.resolve(usarPlaca);
    if (!navigator.gpu) { usarPlaca = false; return Promise.resolve(false); }
    return navigator.gpu.requestAdapter().then(function (a) { usarPlaca = !!a; return usarPlaca; }, function () { usarPlaca = false; return false; });
  }
  /* Quitar fondo: código propio con ISNet (vendor/isnet/fondo.mjs). Desde el 19/11 ya no se usa la librería de IMG.LY (AGPL). */
  var modFondo = null;
  function libFondo() { return modFondo || (modFondo = import(BASE + "vendor/isnet/fondo.mjs").catch(function (e) { modFondo = null; throw e; })); }
  function errorFondo(e) {
    if (e && e.codigo) return e;
    var s = String(e && e.message || e);
    return { codigo: /fetch|load|session|onnx|wasm/i.test(s) ? "modelo" : /memory|allocate|OOM/i.test(s) ? "memoria" : "error", detalle: s };
  }
  function opcionesFondo(calidad, alAvance, que) {
    return placa().then(function (gpu) {
      return { calidad: calidad, gpu: gpu, que: que || "principal", alAvance: function (a, t) { if (alAvance && t) alAvance(a, t); } };
    });
  }
  /* (26/11) Quitar fondo, el fondo de Desenfocar y las caras corren en su propio trabajador (vendor/isnet/fondo-tr.mjs),
     como Borrar objetos y Colorear: antes calculaban en la página y la congelaban varios segundos (Cloudflare Web
     Analytics mostró toques que tardaban hasta 0,8 s en responder). El trabajador queda vivo con los modelos cargados;
     Cancelar lo cierra. Sin trabajadores de módulo (navegadores viejos), se calcula en la página como antes. */
  var trFondo = null, fondoSig = 1, fondoPend = {};
  function enTrabajadorFondo(op, f, o, alAvance) {
    if (typeof Worker === "undefined") return null;
    var comun = !cuadroDe.has(f) && !esSvg(f) && !formatoRaro(f);
    return (comun ? Promise.resolve(null) : bitmap(f)).then(function (b) {
      return new Promise(function (ok, mal) {
        if (!trFondo) {
          try { trFondo = new Worker(BASE + "vendor/isnet/fondo-tr.mjs", { type: "module" }); } catch (e) { mal(errorFondo(e)); return; }
          trFondo.onmessage = function (e) {
            var d = e.data || {}, p = fondoPend[d.id]; if (!p) return;
            if (d.tipo === "avance") { if (p.avance && d.t) p.avance(d.a, d.t); return; }
            delete fondoPend[d.id];
            if (d.tipo === "listo") p.ok(d.r); else p.mal(errorFondo(d.detalle));
          };
          trFondo.onerror = function (e) {
            trFondo = null; var l = fondoPend; fondoPend = {};
            Object.keys(l).forEach(function (k) { l[k].mal(errorFondo(e && e.message || "worker")); });
          };
        }
        var id = fondoSig++; fondoPend[id] = { ok: ok, mal: mal, avance: alAvance };
        // Una foto común se manda como archivo y se abre allá (copiar la foto abierta trababa la página). Las que el
        // navegador no abre solo (HEIC, TIFF, RAW), los SVG y los cuadros de GIF van ya abiertos, como copia.
        if (!cuadroDe.has(f) && !esSvg(f) && !formatoRaro(f)) { trFondo.postMessage({ id: id, op: op, img: f, o: o }); return; }
        createImageBitmap(b).then(function (c) { trFondo.postMessage({ id: id, op: op, img: c, o: o }, [c]); }, function (e) { delete fondoPend[id]; mal(errorFondo(e)); });
      });
    });
  }
  function quitarFondo(f, calidad, alAvance, que) {
    return opcionesFondo(calidad, alAvance, que).then(function (o) {
      return enTrabajadorFondo("quitarFondo", f, { calidad: o.calidad, gpu: o.gpu, que: o.que }, alAvance) ||
        Promise.all([libFondo(), bitmap(f)]).then(function (r) { return r[0].quitarFondo(r[1], o); });
    }).catch(function (e) { throw errorFondo(e); });
  }
  function mascara(f, calidad, alAvance, que) {
    return opcionesFondo(calidad, alAvance, que).then(function (o) {
      return enTrabajadorFondo("mascara", f, { calidad: o.calidad, gpu: o.gpu, que: o.que }, alAvance) ||
        Promise.all([libFondo(), bitmap(f)]).then(function (r) { return r[0].mascara(r[1], o); });
    }).catch(function (e) { throw errorFondo(e); });
  }

  /* (22/11) Caras: detector chico (1,6 MB) con el mismo motor de Quitar fondo. Devuelve recuadros en fracciones. */
  var carasHechas = {};
  function caras(f, alAvance) {
    var k = f.name + "|" + f.size + "|" + f.lastModified;
    if (carasHechas[k]) return carasHechas[k];
    var av = function (a, t) { if (alAvance && t) alAvance(a, t); };
    return (carasHechas[k] = (enTrabajadorFondo("caras", f, {}, av) ||
      Promise.all([libFondo(), bitmap(f)]).then(function (r) { return r[0].caras(r[1], { alAvance: av }); }))
      .catch(function (e) { delete carasHechas[k]; throw errorFondo(e); }));
  }
  /* (22/11) Borrar objetos: LaMa con el mismo motor. fuente: imagen (bitmap o lienzo) entera; mascara: lienzo del mismo
     tamaño con lo pintado. Devuelve un lienzo con lo pintado borrado. */
  // (22/11, Marcelo: "se freeza la pantalla") Corre en su propio trabajador: la página sigue respondiendo y el avance
  // de la descarga se ve. El trabajador queda vivo con el modelo cargado; Cancelar lo cierra.
  var trBorrar = null;
  function borrar(fuente, mascaraL, alAvance) {
    return Promise.all([createImageBitmap(fuente), createImageBitmap(mascaraL)]).then(function (bs) {
      return new Promise(function (ok, mal) {
        if (!trBorrar) trBorrar = new Worker(BASE + "vendor/isnet/borrar-tr.mjs", { type: "module" });
        var tr = trBorrar;
        tr.onmessage = function (e) {
          var d = e.data || {};
          if (d.tipo === "avance") { if (alAvance && d.t) alAvance(d.a, d.t); return; }
          if (d.tipo === "listo") ok(d.b); else mal(errorFondo(d.detalle));
        };
        tr.onerror = function (e) { trBorrar = null; mal(errorFondo(e && e.message || "worker")); };
        borrarPendiente = mal;
        tr.postMessage({ img: bs[0], mascara: bs[1] }, [bs[0], bs[1]]);
      }).then(function (b) { borrarPendiente = null; return b; }, function (e) { borrarPendiente = null; throw e; });
    });
  }
  var borrarPendiente = null;
  /* (23/11) Colorear fotos: DDColor en su propio trabajador (vendor/isnet/colorear-tr.mjs), igual que Borrar objetos. */
  var trColor = null, colorPendiente = null;
  function colorear(fuente, alAvance) {
    return createImageBitmap(fuente).then(function (b) {
      return new Promise(function (ok, mal) {
        if (!trColor) trColor = new Worker(BASE + "vendor/isnet/colorear-tr.mjs", { type: "module" });
        var tr = trColor;
        tr.onmessage = function (e) {
          var d = e.data || {};
          if (d.tipo === "avance") { if (alAvance && d.t) alAvance(d.a, d.t); return; }
          if (d.tipo === "listo") ok(d.b); else mal(errorFondo(d.detalle));
        };
        tr.onerror = function (e) { trColor = null; mal(errorFondo(e && e.message || "worker")); };
        colorPendiente = mal;
        tr.postMessage({ img: b }, [b]);
      }).then(function (r) { colorPendiente = null; return r; }, function (e) { colorPendiente = null; throw e; });
    });
  }
  /* (22/11) Video: Mediabunny (armar MP4/WebM) y gifuct-js (leer GIF), juntos en vendor/video/video.mjs. */
  var modVideo = null;
  function libVideo() { return modVideo || (modVideo = import(BASE + "vendor/video/video.mjs").catch(function (e) { modVideo = null; throw e; })); }

  /* ---------- Inteligencia artificial: agrandar ---------- */
  var modIa = null;
  function libIa() { return modIa || (modIa = import(BASE + "vendor/ia/ia.mjs").catch(function (e) { modIa = null; throw e; })); }
  function mejorar(clave, f, alAvance, cancelado) {
    return Promise.all([libIa(), bitmap(f)]).then(function (r) {
      var ia = r[0], img = r[1];
      return ia.upscaler(clave, BASE + "vendor/ia/modelos/").then(function (u) {
        var c = aCanvas(img);
        return u.execute(c, { patchSize: 128, padding: 6, output: "tensor", awaitNextFrame: true,
          progress: function (p) { if (alAvance) alAvance(p); if (cancelado && cancelado()) u.abort(); } })
          .then(function (t) {
            var h = t.shape[0], w = t.shape[1], out = document.createElement("canvas"); out.width = w; out.height = h;
            return ia.tf.browser.toPixels(ia.tf.tidy(function () { return t.div(255).clipByValue(0, 1); }), out).then(function () { t.dispose(); return out; });
          });
      });
    }).catch(function (e) {
      if (e && e.codigo) throw e;
      var s = String(e && e.message || e);
      throw { codigo: /abort/i.test(s) ? "cancelado" : /memory|OOM|allocate/i.test(s) ? "memoria" : /fetch|load|model/i.test(s) ? "modelo" : "error", detalle: s };
    });
  }

  /* ---------- Texto de imagen (Tesseract) ---------- */
  var IDIOMAS = { "Español": "spa", "Inglés": "eng", "Portugués": "por", "Francés": "fra", "Italiano": "ita", "Alemán": "deu", "Catalán": "cat",
    "Neerlandés": "nld", "Polaco": "pol", "Rumano": "ron", "Ruso": "rus", "Ucraniano": "ukr", "Griego": "ell", "Árabe": "ara", "Hebreo": "heb",
    "Hindi": "hin", "Chino simplificado": "chi_sim", "Chino tradicional": "chi_tra", "Japonés": "jpn", "Coreano": "kor",
    "Checo": "ces", "Eslovaco": "slk", "Sueco": "swe", "Turco": "tur", "Indonesio": "ind" };   // (08/12) los idiomas de la web que faltaban
  var modOcr = null, ocrIdiomas = "", ocrTrabajador = null, ocrAvance = null, corteOcr = 0;
  function libOcr() {
    return modOcr || (modOcr = new Promise(function (ok, mal) {
      if (window.Tesseract) return ok(window.Tesseract);
      var s = document.createElement("script"); s.src = BASE + "vendor/tesseract/tesseract.min.js";
      s.onload = function () { ok(window.Tesseract); }; s.onerror = function () { modOcr = null; mal({ codigo: "modelo" }); };
      document.head.appendChild(s);
    }));
  }
  function lectorOcr(codigos, alAvance) {
    var clave = codigos.join("+");
    if (ocrTrabajador && ocrIdiomas === clave) return Promise.resolve(ocrTrabajador);
    return libOcr().then(function (T) {
      var previo = ocrTrabajador ? ocrTrabajador.terminate() : Promise.resolve();
      ocrTrabajador = null;
      return previo.then(function () {
        return T.createWorker(codigos, 1, {
          workerPath: BASE + "vendor/tesseract/worker.min.js", corePath: BASE + "vendor/tesseract/core/", langPath: BASE + "vendor/tesseract/idiomas/",
          logger: function (m) { if (ocrAvance) ocrAvance(m); } // (15/12) el avance va a la lectura en curso, no a la primera
        });
      }).then(function (w) { ocrTrabajador = w; ocrIdiomas = clave; return w; });
    }).catch(function (e) { throw e && e.codigo ? e : { codigo: "idioma-ocr", detalle: String(e && e.message || e) }; });
  }
  /* (15/12, de Foliomakk) Lectura en dos tiempos. Primero la imagen tal cual; si la confianza media sale floja (< 70: foto
     de una pantalla con su trama, escaneo flojo, texto sobre celdas de color), se vuelve a leer una imagen "limpia"
     (suavizada con sigma = ancho/1000 y después sin suavizar) y queda la lectura con más letras seguras (confianza >= 60,
     palabras de 2 letras o más). Una imagen que ya se lee bien no se toca. No se juntan palabras de varias lecturas
     (sumaba ruido). El avance de las relecturas sigue subiendo: la primera lectura va de 0 a 60 % y cada relectura suma 20. */
  function calidadOcr(data) {
    var n = 0, suma = 0, seguras = 0;
    (data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) {
      var t = String(w.text || "").replace(/[^0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/g, "");
      if (!t.length) return;
      n += t.length; suma += (w.confidence || 0) * t.length; if (w.confidence >= 60 && t.length >= 2) seguras += t.length;
    }); }); }); });
    return { media: n ? suma / n : 0, seguras: seguras };
  }
  /* La imagen limpia (el mismo cálculo que Foliomakk, js/motor.js imagenLimpia, medido con la foto de la tabla de SOL):
     suavizada (borra la trama), en blanco y negro con un umbral que se adapta a cada zona (media de un cuadrado de W/20
     de lado, con imagen integral) y sin las líneas largas de las tablas (el lector las toma como "|" y "]" y corta los
     números). El brillo del fondo de cada zona (bloques de 4x4) decide qué se busca: fondo claro (>= 100), el texto es lo
     más oscuro y se mira el canal verde; fondo oscuro, el texto es lo más claro y se mira el mínimo de los tres canales.
     Probado y descartado en Foliomakk: el máximo de los canales, la media local con bloques de 4x4. El lado mayor se
     limita a 4000 px (memoria: la imagen integral ocupa 8 bytes por píxel). */
  function imagenLimpia(img, sigma, maxLado) {
    var e = Math.min(1, (maxLado || 4000) / Math.max(img.width, img.height));
    var W = Math.max(1, Math.round(img.width * e)), H = Math.max(1, Math.round(img.height * e)), c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d", { willReadFrequently: true }); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    if (sigma > 0) ctx.filter = "blur(" + (sigma * e).toFixed(2) + "px)";
    ctx.drawImage(img, 0, 0, W, H); ctx.filter = "none";
    var id = ctx.getImageData(0, 0, W, H), d = id.data, n = W * H, k, x, y, neg = new Uint8Array(n);
    var bw = Math.ceil(W / 4), bh = Math.ceil(H / 4), nb = bw * bh, rb = Math.max(2, Math.round(Math.max(8, Math.round(W / 40)) / 4));
    var sY = new Float32Array(nb), cnt = new Float32Array(nb);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var p = 4 * (y * W + x), bi = (y >> 2) * bw + (x >> 2); sY[bi] += (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8; cnt[bi]++; }
    for (k = 0; k < nb; k++) sY[k] /= cnt[k];
    var IB = new Float64Array((bw + 1) * (bh + 1)), claro = new Uint8Array(nb), yy, xx;
    for (yy = 0; yy < bh; yy++) { var fb = 0; for (xx = 0; xx < bw; xx++) { fb += sY[yy * bw + xx]; IB[(yy + 1) * (bw + 1) + xx + 1] = IB[yy * (bw + 1) + xx + 1] + fb; } }
    for (yy = 0; yy < bh; yy++) {
      var by0 = Math.max(0, yy - rb), by1 = Math.min(bh, yy + rb + 1);
      for (xx = 0; xx < bw; xx++) {
        var bx0 = Math.max(0, xx - rb), bx1 = Math.min(bw, xx + rb + 1);
        claro[yy * bw + xx] = (IB[by1 * (bw + 1) + bx1] - IB[by0 * (bw + 1) + bx1] - IB[by1 * (bw + 1) + bx0] + IB[by0 * (bw + 1) + bx0]) / ((bx1 - bx0) * (by1 - by0)) >= 100 ? 1 : 0;
      }
    }
    sY = cnt = IB = null;
    var r = Math.max(8, Math.round(W / 40)), I = new Float64Array((W + 1) * (H + 1)), pasada;
    for (pasada = 0; pasada < 2; pasada++) { // 0: fondo claro (texto oscuro, canal verde), 1: fondo oscuro (texto claro, mínimo)
      for (y = 0; y < H; y++) { var fila = 0; for (x = 0; x < W; x++) { var q = 4 * (y * W + x); fila += pasada ? Math.min(d[q], d[q + 1], d[q + 2]) : d[q + 1]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + fila; } }
      for (y = 0; y < H; y++) {
        var y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
        for (x = 0; x < W; x++) {
          if (claro[(y >> 2) * bw + (x >> 2)] === pasada) continue; // esa zona la resuelve la otra pasada
          var x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), q2 = 4 * (y * W + x);
          var media = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
          neg[y * W + x] = pasada ? (Math.min(d[q2], d[q2 + 1], d[q2 + 2]) > media + 10 ? 1 : 0) : (d[q2 + 1] < media - 10 ? 1 : 0);
        }
      }
    }
    I = null; claro = null;
    // Líneas: tramos oscuros seguidos de al menos W/30, horizontales o verticales; se borran con 2 px de margen.
    var L = Math.max(20, Math.round(W / 30)), linea = new Uint8Array(n), a, q3, nLinea = 0;
    for (y = 0; y < H; y++) for (x = 0; x < W; ) { if (!neg[y * W + x]) { x++; continue; } a = x; while (x < W && neg[y * W + x]) x++; if (x - a >= L) for (q3 = a; q3 < x; q3++) linea[y * W + q3] = 1; }
    for (x = 0; x < W; x++) for (y = 0; y < H; ) { if (!neg[y * W + x]) { y++; continue; } a = y; while (y < H && neg[y * W + x]) y++; if (y - a >= L) for (q3 = a; q3 < y; q3++) linea[q3 * W + x] = 1; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var v = neg[y * W + x];
      if (v) for (var dy = -2; dy <= 2 && v; dy++) { var y2 = y + dy; if (y2 < 0 || y2 >= H) continue; for (var dx = -2; dx <= 2; dx++) { var x2 = x + dx; if (x2 >= 0 && x2 < W && linea[y2 * W + x2]) { v = 0; break; } } }
      var t = v ? 0 : 255, o = 4 * (y * W + x); d[o] = d[o + 1] = d[o + 2] = t; d[o + 3] = 255;
      nLinea += linea[y * W + x];
    }
    ctx.putImageData(id, 0, 0);
    c.lineas = nLinea / (W + H); // largo total de las líneas largas, en "lados" de la imagen
    return c;
  }
  function leerTexto(f, codigos, alAvance) {
    var g0 = corteOcr, base = 0, tramo = 0.6;
    ocrAvance = function (m) {
      if (!alAvance) return;
      if (/recognizing/.test(m.status)) alAvance({ status: m.status, progress: base + (m.progress || 0) * tramo }); else alAvance(m);
    };
    var cortado = function () { if (g0 !== corteOcr) throw { codigo: "cancelado" }; };
    return lectorOcr(codigos).then(function (w) {
      return bitmap(f).then(function (img) {
        var c = aCanvas(img);
        return w.recognize(c, {}, { blocks: true }).then(function (r) {
          cortado();
          var mejor = r.data, cal = calidadOcr(mejor);
          // (15/12) Una tabla con líneas se lee mal aunque la confianza salga alta: medido con una captura nítida de una
          // tabla, el lector devolvió solo el último renglón con 93 de confianza. Si la imagen tiene líneas largas (se
          // mira en una copia chica), también se relee la limpia, que no las tiene.
          if (cal.media >= 70 && imagenLimpia(c, 0, 1200).lineas < 2) return mejor;
          var cad = Promise.resolve();
          [c.width / 1000, 0].forEach(function (sg, i) {
            cad = cad.then(function () {
              cortado();
              base = 0.6 + i * 0.2; tramo = 0.2;
              return w.recognize(imagenLimpia(c, sg), {}, { blocks: true }).then(function (r2) {
                var c2 = calidadOcr(r2.data); if (c2.seguras > cal.seguras) { mejor = r2.data; cal = c2; }
              });
            });
          });
          return cad.then(function () { cortado(); return mejor; });
        });
      });
    });
  }
  function soltarOcr() { corteOcr++; if (ocrTrabajador) { ocrTrabajador.terminate(); ocrTrabajador = null; ocrIdiomas = ""; } }

  window.IMMotor = {
    bitmapChico: bitmapChico,
    BASE: BASE, formatoRaro: formatoRaro, esRaw: esRaw, abrirRaw: abrirRaw, esSvg: esSvg, formatoOriginal: formatoOriginal,
    bitmap: bitmap, aCanvas: aCanvas, miniatura: miniatura, fuente: fuente, usarCuadro: usarCuadro, esGifAnimado: esGifAnimado, cuadrosDeGif: cuadrosDeGif,
    trabajar: trabajar, cancelar: cancelar,
    placa: placa, quitarFondo: quitarFondo, mascara: mascara, mejorar: mejorar, caras: caras, borrar: borrar, colorear: colorear, libVideo: libVideo,
    IDIOMAS: IDIOMAS, leerTexto: leerTexto, soltarOcr: soltarOcr
  };
})();

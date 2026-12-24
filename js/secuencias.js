/* Secuencias de Imagomakk (Marcelo, 28/11 20:51: la misma pieza que «Secuencias» de Foliomakk, adaptada a imágenes).
   Antes solo en la app de escritorio (escritorio/app-secuencias.js); desde el 01/12 (Marcelo) la misma pieza sirve a la
   web (página /secuencias/). Lo que cambia es quién elige los archivos y cómo se procesa: en la app, app-escritorio.js
   (IMAGOMAKK_ESCRITORIO_API: archivos sueltos, carpetas, resultados al disco); en la web, WEB más abajo (los archivos de
   la zona, cada paso en su herramienta dentro de la misma página, y el último procesa como siempre, con sus resultados).
   Reglas: van en cualquier orden las herramientas que dan una imagen; solo al final las que dan otra cosa; solo al
   principio Video a GIF y las que juntan varios archivos en uno (Collage, Crear GIF).
   (01/12 17:08, Marcelo; regla común con Foliomakk) Entran también los pasos que hace la persona (A_MANO): la secuencia
   se detiene ahí y abre la herramienta en una ventana, con «Seguir» y «Cancelar». */
(function () {
  "use strict";
  var APP = !!window.IMAGOMAKK_ESCRITORIO;
  var C = window.IMAGOMAKK, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var IMT = window.IMT || function (s, a) { return String(s).replace(/\{(\d)\}/g, function (x, n) { return a && a[+n] != null ? a[+n] : x; }); };
  var IMTR = window.IMTR || function (s) { return s; };
  function nombre(s) { return C.herramientas[s] ? IMTR(C.herramientas[s].nombre) : s; }

  var INICIO = ["video-a-gif", "collage", "crear-gif"];
  var JUNTAN = ["collage", "crear-gif"]; // todos los archivos juntos dan uno
  var A_MANO = ["recortar-imagen", "agregar-texto-y-dibujos", "borrar-objetos", "desenfocar", "crear-meme"];
  var MEDIO = ["convertir-imagen", "redimensionar-imagen", "tamano-para-instagram", "girar-y-voltear", "quitar-fondo", "agrandar-imagen", "colorear-fotos",
    "desenfocar-caras", "blanco-y-negro-y-filtros", "foto-antigua", "foto-a-dibujo", "bordes-y-esquinas-redondeadas", "marca-de-agua", "foto-carnet-y-pasaporte",
    "dividir-imagen", "ver-y-borrar-datos-de-la-foto", "comprimir-imagen"].concat(A_MANO);
  var FINAL = ["imagen-a-pdf", "imagen-a-svg", "extraer-texto-de-imagen", "crear-favicon", "gif-a-video"];
  // Órdenes que se avisan (no se impiden).
  var ORDEN = [["redimensionar-imagen", "marca-de-agua"], ["quitar-fondo", "bordes-y-esquinas-redondeadas"], ["agrandar-imagen", "marca-de-agua"]];
  var LISTAS = [
    // (Marcelo, 28/11 22:16) De fábrica, 1200 px de ancho manteniendo la proporción; se cambia tocando el paso.
    ["Fotos para la web", [{ slug: "redimensionar-imagen", opciones: { "Cómo": "Por medidas", "#0": "1200", "#1": "", "#2": true }, resumen: [["Cómo", "Por medidas"], ["Ancho (px)", "1200"], ["Mantener la proporción", "Sí"], ["Formato", "Igual que el original"]] }, "marca-de-agua", "comprimir-imagen"]],
    ["Del celular a JPG liviano", ["convertir-imagen", "comprimir-imagen"]],
    ["Fotos sin datos privados", ["ver-y-borrar-datos-de-la-foto", "comprimir-imagen"]]
  ];
  var CLAVE = APP ? "imagomakk-app-secuencias" : "imagomakk-secuencias";
  var PIDE_OPCIONES = ["marca-de-agua"];
  /* (30/11, Marcelo; como en Foliomakk) Con qué opciones arranca cada herramienta (lo que se ve en su página sin tocar
     nada), para mostrarlas en los pasos que todavía no se configuraron. Sale de IM.resumenOpciones() con cada herramienta
     abierta: volver a generarlo cuando cambien sus opciones. */
  var OPC_INI = {
    "quitar-fondo": [["Qué dejar", "Lo principal"], ["Calidad", "Buena"], ["Fondo", "Transparente"], ["Formato", "PNG"]],
    "agrandar-imagen": [["Aumento", "×2"], ["Formato", "PNG"]],
    "colorear-fotos": [["Formato", "Igual que el original"]],
    "convertir-imagen": [["Convertir a", "JPG"], ["Calidad", "Alta"], ["Fondo de las partes transparentes", "Blanco"]],
    "imagen-a-svg": [["Colores", "2 (blanco y negro)"], ["Detalle", "Medio"]],
    "extraer-texto-de-imagen": [["Idiomas", "Inglés"], ["Resultado", "Verlo y copiarlo"]],
    "imagen-a-pdf": [["Tamaño de hoja", "Igual a la imagen"], ["Orientación", "Una por una, con las fotos apaisadas marcadas"], ["Margen", "Sin margen"], ["Imágenes por hoja", "Una"], ["Calidad", "Original"]],
    "video-a-gif": [["Desde (s)", "0"], ["Hasta (s)", "5"], ["Cuadros por segundo", "10"], ["Tamaño", "Mediano (480 px)"], ["Repetir", "Siempre"]],
    "gif-a-video": [["Repetir el GIF", "Una vez"], ["Calidad", "Alta"]],
    "comprimir-imagen": [["Cómo", "Por calidad"], ["Calidad", "Alta"], ["Formato", "Igual que el original"]],
    "redimensionar-imagen": [["Cómo", "Por medidas"], ["Mantener la proporción", "Sí"], ["Formato", "Igual que el original"]],
    "tamano-para-instagram": [["Cómo", "Para redes sociales"], ["Medida", "Instagram, vertical (1080 × 1350)"], ["Si no entra justa", "Recortar al centro"], ["Formato", "Igual que el original"]],
    "dividir-imagen": [["Partes (columnas × filas)", "3 × 3, cuadrícula de Instagram"], ["Formato", "Igual que el original"], ["Resultado", "Todas las partes juntas en un ZIP"]],
    "ver-y-borrar-datos-de-la-foto": [["Qué borrar", "Todos los datos"]],
    "desenfocar-caras": [["Qué desenfocar", "Las caras"], ["Efecto", "Desenfocar"], ["Intensidad", "Media"], ["Formato", "Igual que el original"]],
    "girar-y-voltear": [["Girar", "90° a la derecha"], ["Voltear", "No voltear"], ["Formato", "Igual que el original"]],
    "blanco-y-negro-y-filtros": [["Filtro", "Blanco y negro"], ["Brillo", "0"], ["Contraste", "0"], ["Saturación", "0"], ["Formato", "Igual que el original"]],
    "foto-antigua": [["Estilo", "Sepia"], ["Intensidad", "70"], ["Agregar", "2 de 4"], ["Formato", "Igual que el original"]],
    "foto-a-dibujo": [["Estilo", "Lápiz"], ["Trazo", "Medio"], ["Formato", "Igual que el original"]],
    "bordes-y-esquinas-redondeadas": [["Borde", "Sin borde"], ["Color del borde", "Blanco"], ["Esquinas", "Redondeadas"], ["Sombra", "Sin sombra"], ["Fuera de la imagen", "Transparente"]],
    "marca-de-agua": [["Qué poner", "Un texto"], ["Dónde", "En una esquina"], ["Esquina", "Abajo a la derecha"], ["Tamaño", "Mediano"], ["Color", "Blanco"], ["Transparencia", "50 %"], ["Formato", "Igual que el original"]],
    "crear-favicon": [["Forma", "Como es"], ["Fondo", "Transparente"], ["Margen", "Sin margen"]],
    "collage": [["Diseño", "Cuadrícula"], ["Proporción", "Cuadrada (1:1)"], ["Separación", "Fina"], ["Fondo", "Blanco"], ["Formato", "JPG"]],
    "crear-gif": [["Velocidad", "Normal (0,5 s por imagen)"], ["Tamaño", "Mediano (480 px)"], ["Repetir", "Siempre"]],
    "recortar-imagen": [["Forma", "Libre"], ["Formato", "Igual que el original"]],
    "agregar-texto-y-dibujos": [["Color", "Blanco"], ["Grosor", "Mediano"], ["Letra", "Moderna"], ["Tamaño de letra", "8 %"], ["Contorno de la letra", "Sin contorno"], ["Relleno de rectángulos y círculos", "Sin relleno"], ["Formato", "Igual que el original"]],
    "borrar-objetos": [["Tamaño del pincel", "Mediano"], ["Formato", "Igual que el original"]],
    "desenfocar": [["Qué desenfocar", "Las caras"], ["Efecto", "Desenfocar"], ["Intensidad", "Media"], ["Formato", "Igual que el original"]],
    "crear-meme": [["Letra", "La clásica de los memes (blanca con contorno negro)"], ["Tamaño de letra", "Automático (se ajusta al ancho)"], ["Mayúsculas", "Todo en mayúsculas"], ["Formato", "Igual que el original"]],
    "foto-carnet-y-pasaporte": [["País y documento", "Estados Unidos: pasaporte y visa (51 × 51 mm)"], ["Fondo", "Blanco"], ["Para imprimir", "Solo la foto"]]
  };
  window.IMAGOMAKK_OPC_INI = OPC_INI; // pasos.js lo lee en un paso sin configurar (Convertir imagen, 02/12)

  // Herramientas sin botón propio en la portada que sirven en una secuencia (Marcelo, 28/11 21:00): van en su grupo.
  var SUMAR = { "Tamaño y peso": [["tamano-para-instagram", "redimensionar-imagen"]], "Editar": [["desenfocar-caras", null]] };
  function delGrupo(g) {
    var l = g[1].slice();
    (SUMAR[g[0]] || []).forEach(function (x) { var k = x[1] ? l.indexOf(x[1]) : -1; if (k >= 0) l.splice(k + 1, 0, x[0]); else l.unshift(x[0]); });
    return l.filter(function (s) { return C.herramientas[s] && lugar(s) !== "no"; });
  }
  var pasos = [], avisoTxt = "", editando = null, caja = null, lado = null, lado2 = null, cargada = null; // cargada: nombre de la secuencia guardada en uso
  function lugar(s) { return INICIO.indexOf(s) >= 0 ? "inicio" : MEDIO.indexOf(s) >= 0 ? "medio" : FINAL.indexOf(s) >= 0 ? "final" : "no"; }
  function motivo(l, s, i) {
    var lu = lugar(s);
    if (lu === "no") return IMT("{0} no entra en una secuencia.", [nombre(s)]);
    if (lu === "inicio" && i > 0) return IMT("No puede ir acá: {0} va solo al principio.", [nombre(s)]);
    var antes = l.slice(0, i), despues = l.slice(i);
    var fin = antes.filter(function (x) { return lugar(x) === "final"; })[0];
    if (fin) return IMT("No puede ir acá: después de {0} ya no hay una imagen.", [nombre(fin)]);
    if (lu === "final" && despues.length) return IMT("No puede ir acá: {0} va solo al final.", [nombre(s)]);
    if (despues.some(function (x) { return lugar(x) === "inicio"; })) return IMT("No puede ir acá: {0} va solo al principio.", [nombre(despues.filter(function (x) { return lugar(x) === "inicio"; })[0])]);
    return "";
  }
  function avisosOrden(l) {
    var out = [];
    ORDEN.forEach(function (p) { var a = l.indexOf(p[0]), b = l.indexOf(p[1]); if (a >= 0 && b >= 0 && a > b) out.push(IMT("Conviene {0} antes de {1}.", [nombre(p[0]), nombre(p[1])])); });
    var c = l.indexOf("comprimir-imagen");
    if (c >= 0 && l.slice(c + 1).some(function (x) { return lugar(x) !== "final"; })) out.push(IMT("Conviene {0} al final.", [nombre("comprimir-imagen")]));
    return out;
  }
  function guardadas() { try { return JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch (e) { return []; } }
  function guardar(l) { try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch (e) {} }

  /* (30/11, Marcelo) Debajo de la fila, qué hace cada paso: sus opciones a la vista (las que eligió o, si no tocó nada,
     con las que arranca la herramienta) y el botón para cambiarlas. Rótulo y valor van en elementos aparte para que se
     traduzcan solos, como en la página de la herramienta. */
  function resumenDe(x) {
    var r = x.resumen || (x.opciones ? Object.keys(x.opciones).filter(function (k) { return !/^[#*]/.test(k) && typeof x.opciones[k] === "string"; }).map(function (k) { return [k, x.opciones[k]]; }) : OPC_INI[x.slug]) || [];
    // «Resultado: un archivo por imagen · todos juntos en un ZIP» es de cuando hay varios archivos cargados: en una
    // secuencia cada archivo pasa solo, así que no dice nada.
    r = JSON.parse(JSON.stringify(r)).filter(function (o) { return !(o[0] === "Resultado" && /^(Un archivo por imagen|Todos juntos en un ZIP)/.test(o[1])); });
    if (x.slug === "extraer-texto-de-imagen") r.forEach(function (o) {
      // De a uno sale siempre un archivo (ver ajustarOpciones en js/pasos.js); los idiomas de fábrica dependen del equipo.
      if (o[0] === "Resultado" && /copiarlo/i.test(o[1])) o[1] = "Archivo de texto (.txt)";
      if (o[0] === "Idiomas" && !x.resumen && !x.opciones) o[1] = /^en/i.test(navigator.language || "") ? "Inglés" : IMT("{0} de {1}", [2, 25]);
    });
    return r;
  }
  function resumenPasos() {
    if (!pasos.length) return "";
    return '<ol class="sec-resumen">' + pasos.map(function (x, i) {
      var r = resumenDe(x);
      return '<li><span class="sec-r-nombre">' + (i + 1) + ". <span>" + esc(nombre(x.slug)) + "</span></span>" +
        '<span class="sec-r-opc">' + r.map(function (o) { return '<span class="sec-r-par"><span>' + esc(o[0]) + "</span>: <span>" + esc(o[1]) + "</span></span>"; }).join(" ") + "</span>" +
        '<button type="button" class="boton-borde sec-r-boton" data-config="' + i + '">Opciones</button></li>';
    }).join("") + "</ol>";
  }
  /* (01/12) En la web cada página carga de nuevo (al volver a /secuencias/ desde la herramienta del último paso, por
     ejemplo): la secuencia que se está armando se recuerda en la pestaña (sessionStorage) y vuelve sola. */
  var CLAVE_ACTUAL = "imagomakk-secuencia-actual";
  if (!APP) try { var g0 = JSON.parse(sessionStorage.getItem(CLAVE_ACTUAL) || "null"); if (g0 && g0.pasos) { pasos = g0.pasos; cargada = g0.cargada || null; } } catch (e) {}
  function pintar() {
    if (!APP) try { sessionStorage.setItem(CLAVE_ACTUAL, JSON.stringify({ pasos: pasos, cargada: cargada })); } catch (e) {}
    var p = caja; if (!p || !p.isConnected) return;
    var lista = pasos.map(function (x) { return x.slug; });
    var gs = guardadas();
    var n = window.IM && IM.archivos ? IM.archivos().length : 0;
    // (01/12, como Foliomakk) Archivos sueltos y carpetas van de a uno y sin nadie mirando: no con pasos a mano ni con los que juntan.
    var deAUno = !pasos.some(function (x) { return A_MANO.indexOf(x.slug) >= 0 || JUNTAN.indexOf(x.slug) >= 0; });
    // (01/12 20:38, Marcelo) Con la columna de la derecha, las secuencias listas y las guardadas van en una tarjeta DEBAJO
    // del anuncio: el anuncio tiene que verse siempre, y arriba de él solo va lo que se usa en cada vuelta (Procesar, Guardar).
    // (02/12, Marcelo: en el celular no se veía «Procesar») La columna de la derecha no se ve en pantallas angostas ni con
    // «sin anuncios» (.texto-lado oculta): ahí todo va en la página, con «Procesar» antes de la lista de herramientas.
    var visible = function (e) { var c = e && e.isConnected && (e.closest(".texto-lado") || e.parentElement); return !!(c && c.getClientRects().length); }; // la columna, no el cuadro (vacío se oculta)
    var lado2Ok = visible(lado2);
    var listasHtml = '<p class="sec-listas"><span>Secuencias listas:</span> ' + LISTAS.map(function (l, i) { return '<button type="button" class="boton-borde" data-lista="' + i + '">' + esc(l[0]) + "</button>"; }).join(" ") + "</p>";
    var principal =
      (/sin-intro/.test(p.className) ? "" : '<p class="sec-intro">Hacé varias cosas con tus imágenes de una sola vez, de manera local (sin subirlas a ningún servidor).</p>') +
      (lado2Ok ? "" : listasHtml) +
      '<div class="sec-fila" aria-label="Pasos de la secuencia">' + (pasos.length ? pasos.map(function (x, i) {
        return '<span class="sec-paso" draggable="true" data-i="' + i + '"><button type="button" class="sec-nombre" data-config="' + i + '" title="Opciones de este paso">' + (i + 1) + ". " + esc(nombre(x.slug)) + "</button>" +
          '<button type="button" data-mover="-1" data-i="' + i + '" aria-label="Antes"' + (i ? "" : " disabled") + '>‹</button><button type="button" data-mover="1" data-i="' + i + '" aria-label="Después"' + (i < pasos.length - 1 ? "" : " disabled") + '>›</button><button type="button" data-quitar="' + i + '" aria-label="Quitar">✕</button></span>';
      }).join("") : '<span class="sec-vacia">Arrastrá las herramientas a la fila de pasos, en el orden en que querés que se apliquen. Podés reordenarlas arrastrándolas y quitar cualquiera.</span>') + "</div>" +
      resumenPasos() +
      '<p class="sec-aviso" role="status"' + (avisoTxt && avisoTxt.length ? "" : " hidden") + ">" + partes(avisoTxt) + "</p>" +
      (avisosOrden(lista).length ? '<p class="sec-orden">' + avisosOrden(lista).map(esc).join(" ") + "</p>" : "") +
      '<div class="sec-herrs">' + C.grupos.map(function (g) {
        var hs = delGrupo(g);
        if (!hs.length) return "";
        return '<div class="sec-grupo"><h3>' + esc(g[0]) + "</h3>" + hs.map(function (s) {
          var m = motivo(lista, s, lista.length);
          return '<span class="sec-herr' + (m ? " gris" : "") + '" draggable="true" data-slug="' + s + '"' + (m ? ' data-motivo="' + esc(m) + '"' : "") + '>' + esc(nombre(s)) + '<button type="button" data-agregar="' + s + '" aria-label="Agregar a la secuencia" title="Agregar a la secuencia">+</button></span>';
        }).join("") + "</div>";
      }).join("") + "</div>";
    var guardadasHtml =
      (gs.length ? '<div class="sec-guardadas"><p>Secuencias guardadas:</p>' + gs.map(function (g, i) {
        return '<p><b>' + esc(g.nombre) + '</b> <small>(' + g.pasos.map(function (x) { return esc(nombre(x.slug)); }).join(" → ") + ')</small> <button type="button" data-usar="' + i + '">usar</button> · <button type="button" data-cambiar="' + i + '">cambiar</button> · <button type="button" data-borrar="' + i + '">borrar</button></p>';
      }).join("") + "</div>" : "");
    var acciones =
      // (01/12 20:17, Marcelo) Sin el rótulo «Procesar» arriba: el botón dice «Procesar secuencia».
      '<div class="sec-acciones"><span class="sec-procesar">' +
        '<button type="button" class="boton-principal" data-correr="lista"' + (pasos.length && n ? "" : " disabled") + '>' + IMT("Procesar secuencia") + "</button>" +
        // (30/11, Marcelo) Sin pasos todavía, «Elegir archivos» solo los carga (como en la web): después se arman los pasos
        // y se procesa con «Los N archivos cargados». Con pasos, elige y procesa. En la web los archivos se sueltan o se
        // eligen en la zona de arriba (01/12): solo queda «Procesar» con los archivos cargados.
        (APP ? '<button type="button" class="boton-borde" data-correr="archivos"' + (deAUno ? "" : " disabled") + '>Elegir archivos</button>' : "") +
        (APP ? '<button type="button" class="boton-borde" data-correr="carpeta"' + (pasos.length && deAUno ? "" : " disabled") + ">Una carpeta entera</button>" : "") + "</span>" +
      '<label class="sec-guardar"><span>Guardar la secuencia</span> <input type="text" placeholder="Nombre" data-nombre><button type="button" class="boton-borde" data-guardar' + (pasos.length ? "" : " disabled") + '>Guardar</button></label></div>' +
      (lado2Ok ? "" : guardadasHtml);
    /* (01/12 20:01, Marcelo) En la web, «Procesar», «Guardar la secuencia» y las guardadas van en la columna de la derecha,
       desde la altura del cuadro de archivos, con el anuncio debajo (como en cada herramienta). El resultado va debajo
       del cuadro de archivos. En la app (sin columna ni cuadro de archivos), todo sigue debajo de las herramientas. */
    var conLado = visible(lado), a = conLado ? lado : p, nombreEscrito = (document.querySelector("[data-nombre]") || {}).value || "";
    if (conLado) { p.innerHTML = '<div id="resultados"></div>' + principal; lado.innerHTML = acciones; }
    if (lado2Ok) lado2.innerHTML = '<div class="sec-tarjeta-listas">' + listasHtml + guardadasHtml + "</div>";
    else if (lado2) lado2.innerHTML = "";
    if (!conLado) { if (lado) lado.innerHTML = ""; var k = principal.indexOf('<div class="sec-herrs">'); p.innerHTML = lado ? principal.slice(0, k) + acciones + principal.slice(k) : principal + acciones; }
    if (!n) { var b = $("[data-correr='lista']", a); if (b) b.hidden = true; if (!APP) $(".sec-procesar", a).hidden = true; }
    var nom = document.querySelector("[data-nombre]"); if (nom && nombreEscrito) nom.value = nombreEscrito; // lo escrito no se pierde al rehacer
    if (!conLado) { var acc = $(".sec-acciones", p); if (acc && !$("#resultados", p)) acc.insertAdjacentHTML("afterend", '<div id="resultados"></div>'); }
    if (IM.repintarResultados) IM.repintarResultados();
  }
  function partes(t) { return (Array.isArray(t) ? t : t ? [t] : []).map(function (x) { return "<span>" + esc(x) + "</span>"; }).join(" "); }
  // fijo: el aviso de cómo terminó una secuencia queda hasta que se toque otra cosa (la persona pudo no estar mirando).
  function avisar(t, fijo) { avisoTxt = t; pintar(); clearTimeout(avisar.t); if (t && !fijo) avisar.t = setTimeout(function () { avisoTxt = ""; pintar(); }, 6000); }
  function insertar(slug, i) {
    var l = pasos.map(function (x) { return x.slug; }), m = motivo(l, slug, i);
    if (m) { avisar(m); return; }
    pasos.splice(i, 0, { slug: slug, opciones: null }); avisoTxt = ""; pintar();
  }
  function mover(i, j) {
    if (j < 0 || j >= pasos.length) return;
    var copia = pasos.slice(), x = copia.splice(i, 1)[0]; copia.splice(j, 0, x);
    var l = copia.map(function (p) { return p.slug; }), m = "";
    l.some(function (s, k) { m = motivo(l.slice(0, k).concat(l.slice(k + 1)), s, k); return m; });
    if (m) { avisar(m); return; }
    pasos = copia; avisoTxt = ""; pintar();
  }
  function eventos(p) {
    p.addEventListener("click", function (e) {
      var b = e.target.closest("button"), h = e.target.closest(".sec-herr");
      if (h && h.dataset.motivo && (!b || b.dataset.agregar)) { avisar(h.dataset.motivo); return; }
      if (!b) return;
      if (b.dataset.lista) { pasos = LISTAS[+b.dataset.lista][1].map(function (s) { return typeof s === "string" ? { slug: s, opciones: null } : JSON.parse(JSON.stringify(s)); }); cargada = LISTAS[+b.dataset.lista][0]; avisoTxt = ""; pintar(); }
      else if (b.dataset.correr === "archivos" && !pasos.length) {
        var A0 = host(); if (A0 && A0.elegirArchivos) A0.elegirArchivos().then(function () { pintar(); });
      }
      else if (b.dataset.correr) {
        // Pasos que no tienen con qué trabajar hasta que se eligen sus opciones (la marca de agua necesita su texto o su imagen).
        var falta = pasos.findIndex(function (x) { return PIDE_OPCIONES.indexOf(x.slug) >= 0 && !x.opciones; });
        if (falta >= 0) { avisar(IMT("Antes de procesar, tocá el paso {0}, {1}, y elegí sus opciones.", [falta + 1, nombre(pasos[falta].slug)])); return; }
        // (01/12 17:08) Con los archivos cargados, igual en la web y en la app: sin salir de Secuencias. En la app, «Elegir
        // archivos» y «Una carpeta entera» procesan de a uno y guardan en el disco (no admiten pasos a mano ni los que juntan).
        var API = b.dataset.correr === "lista" ? WEB : host(); if (API && pasos.length) API.correrSecuencia(JSON.parse(JSON.stringify(pasos)), b.dataset.correr, cargada);
      }
      else if (b.dataset.config) {
        if (!(window.IM && IM.archivos && IM.archivos().length)) { avisar("Cargar un archivo para continuar"); return; }
        var i = +b.dataset.config, x = pasos[i], API2 = WEB;
        if (API2) API2.opcionesDePaso(x.slug, x.opciones, IMT("Opciones del paso {0} de la secuencia", [i + 1]), function (o, r) { if (pasos[i] === x) { x.opciones = o; x.resumen = r || null; } });
      }
      else if (b.dataset.agregar) insertar(b.dataset.agregar, pasos.length);
      else if (b.dataset.quitar) { pasos.splice(+b.dataset.quitar, 1); pintar(); }
      else if (b.dataset.mover) mover(+b.dataset.i, +b.dataset.i + +b.dataset.mover);
      else if (b.hasAttribute("data-guardar")) {
        var n = ($("[data-nombre]", p).value || "").trim(); if (!n) { avisar("Escribí un nombre para la secuencia."); return; }
        var gs = guardadas(), k = gs.findIndex(function (g) { return g.nombre === n; }), nueva = { nombre: n, pasos: JSON.parse(JSON.stringify(pasos)) };
        if (k >= 0) gs[k] = nueva; else if (editando !== null && gs[editando]) gs[editando] = nueva; else gs.push(nueva);
        guardar(gs); editando = null; cargada = n; avisar(IMT("Secuencia guardada: {0}.", [n]));
      }
      else if (b.dataset.usar) { var u = guardadas()[+b.dataset.usar]; pasos = JSON.parse(JSON.stringify(u.pasos)); cargada = u.nombre; pintar(); }
      else if (b.dataset.cambiar) { var g = guardadas()[+b.dataset.cambiar]; pasos = JSON.parse(JSON.stringify(g.pasos)); editando = +b.dataset.cambiar; cargada = g.nombre; pintar(); $("[data-nombre]", p).value = g.nombre; }
      else if (b.dataset.borrar) { var gs2 = guardadas(); gs2.splice(+b.dataset.borrar, 1); guardar(gs2); pintar(); }
    });
    var arrastre = null;
    p.addEventListener("dragstart", function (e) {
      var h = e.target.closest(".sec-herr"), ps = e.target.closest(".sec-paso");
      arrastre = h && !h.dataset.motivo ? { slug: h.dataset.slug } : ps ? { desde: +ps.dataset.i } : null;
      if (arrastre) { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", "imagomakk-paso"); } catch (x) {} }
      else e.preventDefault();
    });
    var lugarDe = function (e) {
      var ps = $$(".sec-paso", p); for (var i = 0; i < ps.length; i++) { var r = ps[i].getBoundingClientRect(); if (e.clientY < r.bottom && e.clientX < r.left + r.width / 2 && e.clientY > r.top - 4) return i; }
      return ps.length;
    };
    p.addEventListener("dragover", function (e) {
      if (!arrastre || !e.target.closest(".sec-fila")) return;
      e.preventDefault(); e.stopPropagation();
      var i = lugarDe(e), l = pasos.map(function (x) { return x.slug; }), m;
      if (arrastre.slug) m = motivo(l, arrastre.slug, i);
      else { var c = l.slice(); var s = c.splice(arrastre.desde, 1)[0]; m = motivo(c, s, i > arrastre.desde ? i - 1 : i); }
      $$(".sec-paso", p).forEach(function (x, k) { x.classList.toggle("guia", k === i); x.classList.toggle("guia-gris", k === i && !!m); });
      var fila = $(".sec-fila", p); fila.classList.toggle("guia-fin", i === pasos.length); fila.classList.toggle("guia-gris", i === pasos.length && !!m);
      var a = $(".sec-aviso", p); if (m) { a.textContent = m; a.hidden = false; } else if (!avisoTxt) a.hidden = true;
    });
    p.addEventListener("drop", function (e) {
      if (!arrastre) return; e.preventDefault(); e.stopPropagation();
      var i = lugarDe(e), ar = arrastre; arrastre = null;
      if (!e.target.closest(".sec-fila")) { pintar(); return; }
      if (ar.slug) insertar(ar.slug, i); else mover(ar.desde, i > ar.desde ? i - 1 : i);
    });
    p.addEventListener("dragend", function () { arrastre = null; $$(".guia,.guia-gris,.guia-fin", p).forEach(function (x) { x.classList.remove("guia", "guia-gris", "guia-fin"); }); });
  }


  /* ---------- La web (01/12, Marcelo) ----------
     Procesar: cada paso abre su herramienta dentro de la misma página (la dirección sigue siendo /secuencias/ y no se
     piden anuncios), con todos los archivos uno por uno; lo que sale pasa al paso siguiente. Al terminar queda abierta la
     herramienta del último paso, con los archivos originales cargados y el resultado en su recuadro, como si se hubiera
     procesado ahí. Cancelar o un error vuelven a Secuencias con los archivos originales. */
  function host() { return APP ? window.IMAGOMAKK_ESCRITORIO_API : WEB; }
  // (01/12 17:08, Marcelo; regla común con Foliomakk) Cada herramienta se abre en una ventana sobre Secuencias: nunca se
  // cambia de página ni se renueva el anuncio.
  function ventana(slug, modo) { window.IMAGOMAKK_VENTANA(slug, modo); }
  var WEB = {
    correrSecuencia: function (lista) {
      var P = window.IMPasos, originales = IM.archivos().map(function (a) { return a.original || a.file || a; });
      if (!originales.length) return;
      var actuales = originales.slice(), cancel = false, fuera = [], esperando = null, cerrada = false;
      var terminar = function (f) { if (cerrada) return; cerrada = true; if (esperando) esperando = null; fin(); IM.archivosNuevos(originales); f(); };
      // Pantalla de espera propia, por encima de la ventana de cada herramienta: su «Cancelar» corta toda la secuencia,
      // aunque la herramienta no responda.
      var capa = (function () {
        var c = document.createElement("div"); c.className = "procesando sec-trabajo"; c.setAttribute("role", "alertdialog"); c.setAttribute("aria-live", "polite");
        c.innerHTML = '<div class="proc-caja"><span class="spinner" aria-hidden="true"></span><p class="proc-texto"></p><p class="proc-sub"></p><button type="button" class="boton-borde">Cancelar</button></div>';
        document.body.appendChild(c); requestAnimationFrame(function () { c.classList.add("visible"); });
        // (01/12 20:26, Marcelo) Una sola pantalla de espera: la de cada herramienta no se ve (sec-corriendo) y su avance
        // real («Página 3 de 8», «21 %») se muestra acá, debajo del paso.
        document.body.classList.add("sec-corriendo");
        var reloj = setInterval(function () {
          var o = document.querySelector(".procesando:not(.sec-trabajo) .proc-texto"), sub = c.querySelector(".proc-sub"), t = o ? o.textContent.trim() : "";
          if (sub.textContent !== t) sub.textContent = t;
        }, 250);
        // (15/12, Marcelo: Cancelar responde en el acto) Se corta el paso en curso y la pantalla se cierra ya, con el aviso;
        // lo que la cadena de pasos haga después se descarta (cerrada).
        $("button", c).addEventListener("click", function () {
          if (cancel) return; cancel = true; P.cortar();
          terminar(function () { avisar(IMT("Cancelado. Tus archivos siguen cargados."), true); });
        });
        return {
          texto: function (t) { $(".proc-texto", c).textContent = t; },
          ver: function (si) { c.classList.toggle("visible", si); c.style.pointerEvents = si ? "" : "none"; document.body.classList.toggle("sec-mano", !si); }, // en un paso a mano, la herramienta muestra su propia espera
          cerrar: function () { clearInterval(reloj); document.body.classList.remove("sec-corriendo", "sec-mano"); c.classList.remove("visible"); setTimeout(function () { c.remove(); }, 460); }
        };
      })();
      P.reiniciar(); P.sumar(1); IM.congelarLista(true);
      var fin = function () { P.sumar(-1); capa.cerrar(); ventana(null); IM.congelarLista(false); };
      var motivoDe = function (e, pantalla) {
        var m = String((e && e.texto) || pantalla || "").replace(/^[^:]*\.[a-z0-9]{2,5}: /i, "").trim();
        if (!m || /^(no se pudo (procesar|abrir))$/i.test(m)) m = /abrir/.test(m) ? "No se pudo abrir." : "No se pudo procesar.";
        if (!/[.。।]$/.test(m)) m += ".";
        return m;
      };
      var aArchivos = function (res) { return res.map(function (r) { return new File([r.blob], IM.nombreSalida ? IM.nombreSalida(r.nombre) : r.nombre, { type: r.blob.type }); }); };
      lista.reduce(function (cad, x, k) {
        return cad.then(function () {
          if (cancel) throw { cancelado: true, k: k };
          var juntos = JUNTAN.indexOf(x.slug) >= 0, mano = A_MANO.indexOf(x.slug) >= 0;
          ventana(x.slug, mano ? "mano" : "proceso");
          return P.esperarHerramienta(x.slug, 15000).then(function () {
            var paso = IMT("Paso {0} de {1}: {2}.", [k + 1, lista.length, P.titulo(x.slug)]);
            // Las que juntan todos los archivos en uno, y los pasos que hace la persona: todos los archivos juntos.
            if (juntos || mano) {
              var listo = Promise.resolve();
              if (mano) {
                IM.archivosNuevos(actuales);
                listo = new Promise(function (ok, mal) {
                  setTimeout(function () {
                    if (x.opciones) IM.ponerOpciones(x.opciones);
                    capa.ver(false);
                    esperando = mal;
                    IM.tarjetaPaso(paso, [["Seguir", function () { esperando = null; capa.ver(true); ventana(x.slug, "proceso"); ok(); }],
                      ["Cancelar", function () { esperando = null; cancel = true; capa.ver(true); mal({ cancelado: true, k: k }); }]], true);
                  }, 400);
                });
              }
              return listo.then(function () {
                capa.texto(IMT("{0}. Paso {1} de {2}: {3}.", [actuales.length === 1 ? actuales[0].name : IMT("Los {0} archivos cargados", [actuales.length]), k + 1, lista.length, P.titulo(x.slug)]));
                var pantalla = "";
                return P.variosPorLaHerramienta(actuales, mano ? null : x.opciones, mano).then(function (res) {
                  if (res.length) { actuales = aArchivos(res); return; }
                  return new Promise(function (ok) { setTimeout(ok, 300); }).then(function () { pantalla = P.errorEnPantalla(); throw { texto: pantalla }; });
                });
              });
            }
            // Las demás, de a un archivo: el que no sale de un paso queda afuera y los otros siguen.
            var salen = [], total = actuales.length, primero = null;
            return actuales.reduce(function (q, f, j) {
              return q.then(function () {
                if (cancel) throw { cancelado: true, k: k };
                capa.texto(total > 1 ? IMT("Archivo {0} de {1}: {2}. Paso {3} de {4}: {5}.", [j + 1, total, f.name, k + 1, lista.length, P.titulo(x.slug)])
                  : IMT("{0}. Paso {1} de {2}: {3}.", [f.name, k + 1, lista.length, P.titulo(x.slug)]));
                var pantalla = "";
                return P.unoPorLaHerramienta(f, x.opciones).then(function (res) {
                  // El nombre de cada paso, en el idioma de la página («-blurred-faces», no «-caras-desenfocadas»).
                  salen.push.apply(salen, aArchivos(res));
                  if (res.length) return;
                  // Sin resultado: la herramienta dice por qué un momento después (por ejemplo, «No se encontraron caras…»).
                  return new Promise(function (ok) { setTimeout(ok, 300); }).then(function () { pantalla = P.errorEnPantalla(); throw { texto: pantalla }; });
                }).catch(function (e) {
                  if (cancel || (e && e.codigo === "cancelado")) throw { cancelado: true, k: k };
                  var m = motivoDe(e, pantalla);
                  fuera.push([IMT("{0} quedó afuera en el paso {1}, {2}.", [f.name, k + 1, P.titulo(x.slug)]), m]);
                  if (!primero) primero = m;
                });
              });
            }, Promise.resolve()).then(function () { if (!salen.length) throw { texto: (primero || "No se pudo procesar.").replace(/[.。।]$/, "") }; actuales = salen; });
          }).catch(function (e) {
            if (cancel || (e && (e.cancelado || e.codigo === "cancelado"))) throw { cancelado: true, k: k };
            var m = String((e && e.texto) || "").trim();
            if (!m || /^no se pudo procesar$/i.test(m)) m = "No se pudo procesar."; else if (/^no se pudo abrir$/i.test(m)) m = "No se pudo abrir.";
            throw { k: k, motivo: m };
          });
        });
      }, Promise.resolve()).then(function () {
        if (cancel || cerrada) return;
        terminar(function () {});
        // (01/12 17:08, Marcelo) El resultado queda en Secuencias, debajo de «Procesar», con los archivos de antes cargados.
        if (fuera.length) avisar([].concat.apply([], fuera), true); else { avisoTxt = ""; pintar(); }
        IM.entregarResultados(actuales.map(function (f) { return { nombre: f.name, blob: f }; }), (cargada ? cargada.replace(/[\\/:*?"<>|]+/g, "") : "secuencia") + ".zip");
        setTimeout(function () { var r = caja && $("#resultados", caja); if (r && r.scrollIntoView) r.scrollIntoView({ block: "center", behavior: "smooth" }); }, 500);
      }, function (e) {
        terminar(function () {
        // Cada parte en su propio elemento: así cada una se traduce entera (la del paso es un molde; el motivo, el texto de la herramienta).
        avisar(e && e.cancelado ? IMT("Cancelado. Tus archivos siguen cargados.")
          : e && e.k != null ? [IMT("La secuencia se detuvo en el paso {0}, {1}.", [e.k + 1, nombre(lista[e.k].slug)]), e.motivo]
          : IMT("No se pudo terminar. Tus archivos siguen cargados."), true);
        });
      });
    },
    opcionesDePaso: function (slug, opciones, rotulo, listo) {
      var P = window.IMPasos;
      P.sumar(1); ventana(slug, "opciones"); P.sumar(-1);
      P.esperarHerramienta(slug, 15000).then(function () {
        if (opciones) IM.ponerOpciones(opciones);
        var cerrar = function () { document.removeEventListener("keydown", tecla); ventana(null); };
        var tecla = function (e) { if (e.key === "Escape" && !document.querySelector(".desp-lista:not([hidden])")) { e.preventDefault(); quitarTarjeta(); cerrar(); } };
        var quitarTarjeta = IM.tarjetaPaso(rotulo, [["Hecho", function () { listo(IM.leerOpciones(), IM.resumenOpciones()); cerrar(); pintar(); }], ["Cancelar", cerrar]]);
        document.addEventListener("keydown", tecla);
      });
    }
  };

  window.IMSecuencias = {
    pintar: function (cuerpo, op) {
      caja = document.createElement("div"); caja.className = "secuencias" + (op && op.sinIntro ? " sin-intro" : ""); cuerpo.appendChild(caja); eventos(caja);
      lado = op && op.lado ? op.lado : null; if (lado) { lado.classList.add("secuencias", "sec-lado"); eventos(lado); }
      lado2 = op && op.lado2 ? op.lado2 : null; if (lado2) { lado2.classList.add("secuencias", "sec-lado2"); eventos(lado2); }
      pintar();
      // (02/12) Si la columna de la derecha aparece o desaparece (cambio de ancho, «sin anuncios»), se rearma.
      if (lado && !pintar.mirando) {
        pintar.mirando = true;
        var colVisible = function () { var c = lado && lado.closest(".texto-lado"); return !!(c && c.getClientRects().length); }, antes = colVisible();
        var revisar = function () { if (!caja || !caja.isConnected) return; var v = colVisible(); if (v !== antes) { antes = v; pintar(); } };
        window.addEventListener("resize", revisar);
        new MutationObserver(revisar).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      }
    },
    guardadas: guardadas, nombre: nombre, motivo: motivo,
    _pasos: function (l) { pasos = l.map(function (s) { return { slug: s, opciones: null }; }); pintar(); }
  };
  // En la web, la lista de archivos cambia en la misma pantalla (zona de arriba): «Procesar» se rehace.
  document.addEventListener("imagomakk-archivos", function () { if (!APP && caja && caja.isConnected) pintar(); });
  // La página /secuencias/ se dibuja antes de que cargue este archivo: acá se completa.
  if (!APP) { var l0 = document.getElementById("lugar-sec"); if (l0 && !l0.firstChild) window.IMSecuencias.pintar(l0, { sinIntro: true, lado: document.getElementById("lado-sec"), lado2: document.getElementById("lado-sec2") }); }
})();


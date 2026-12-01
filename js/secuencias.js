(function() {
  "use strict";
  var APP = !!window.IMAGOMAKK_ESCRITORIO;
  var C = window.IMAGOMAKK, $ = function(s, r) {
    return (r || document).querySelector(s);
  }, $$ = function(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  function esc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var IMT = window.IMT || function(s, a) {
    return String(s).replace(/\{(\d)\}/g, function(x, n) {
      return a && a[+n] != null ? a[+n] : x;
    });
  };
  var IMTR = window.IMTR || function(s) {
    return s;
  };
  function nombre(s) {
    return C.herramientas[s] ? IMTR(C.herramientas[s].nombre) : s;
  }
  var INICIO = [ "video-a-gif" ];
  var MEDIO = [ "convertir-imagen", "redimensionar-imagen", "tamano-para-instagram", "girar-y-voltear", "quitar-fondo", "agrandar-imagen", "colorear-fotos", "desenfocar-caras", "blanco-y-negro-y-filtros", "foto-antigua", "foto-a-dibujo", "bordes-y-esquinas-redondeadas", "marca-de-agua", "foto-carnet-y-pasaporte", "dividir-imagen", "ver-y-borrar-datos-de-la-foto", "comprimir-imagen" ];
  var FINAL = [ "imagen-a-pdf", "imagen-a-svg", "extraer-texto-de-imagen", "crear-favicon", "gif-a-video" ];
  var ORDEN = [ [ "redimensionar-imagen", "marca-de-agua" ], [ "quitar-fondo", "bordes-y-esquinas-redondeadas" ], [ "agrandar-imagen", "marca-de-agua" ] ];
  var LISTAS = [ [ "Fotos para la web", [ {
    slug: "redimensionar-imagen",
    opciones: {
      "Cómo": "Por medidas",
      "#0": "1200",
      "#1": "",
      "#2": true
    },
    resumen: [ [ "Cómo", "Por medidas" ], [ "Ancho (px)", "1200" ], [ "Mantener la proporción", "Sí" ], [ "Formato", "Igual que el original" ] ]
  }, "marca-de-agua", "comprimir-imagen" ] ], [ "Del celular a JPG liviano", [ "convertir-imagen", "comprimir-imagen" ] ], [ "Fotos sin datos privados", [ "ver-y-borrar-datos-de-la-foto", "comprimir-imagen" ] ] ];
  var CLAVE = APP ? "imagomakk-app-secuencias" : "imagomakk-secuencias";
  var PIDE_OPCIONES = [ "marca-de-agua" ];
  var OPC_INI = {
    "quitar-fondo": [ [ "Qué dejar", "Lo principal" ], [ "Calidad", "Buena" ], [ "Fondo", "Transparente" ], [ "Formato", "PNG" ] ],
    "agrandar-imagen": [ [ "Aumento", "×2" ], [ "Formato", "PNG" ] ],
    "colorear-fotos": [ [ "Formato", "Igual que el original" ] ],
    "convertir-imagen": [ [ "Convertir a", "JPG" ], [ "Calidad", "Alta" ], [ "Fondo de las partes transparentes", "Blanco" ] ],
    "imagen-a-svg": [ [ "Colores", "2 (blanco y negro)" ], [ "Detalle", "Medio" ] ],
    "extraer-texto-de-imagen": [ [ "Idiomas", "Inglés" ], [ "Resultado", "Verlo y copiarlo" ] ],
    "imagen-a-pdf": [ [ "Tamaño de hoja", "Igual a la imagen" ], [ "Orientación", "Una por una, con las fotos apaisadas marcadas" ], [ "Margen", "Sin margen" ], [ "Imágenes por hoja", "Una" ], [ "Calidad", "Original" ] ],
    "video-a-gif": [ [ "Desde (s)", "0" ], [ "Hasta (s)", "5" ], [ "Cuadros por segundo", "10" ], [ "Tamaño", "Mediano (480 px)" ], [ "Repetir", "Siempre" ] ],
    "gif-a-video": [ [ "Repetir el GIF", "Una vez" ], [ "Calidad", "Alta" ] ],
    "comprimir-imagen": [ [ "Cómo", "Por calidad" ], [ "Calidad", "Alta" ], [ "Formato", "Igual que el original" ] ],
    "redimensionar-imagen": [ [ "Cómo", "Por medidas" ], [ "Mantener la proporción", "Sí" ], [ "Formato", "Igual que el original" ] ],
    "tamano-para-instagram": [ [ "Cómo", "Para redes sociales" ], [ "Medida", "Instagram, vertical (1080 × 1350)" ], [ "Si no entra justa", "Recortar al centro" ], [ "Formato", "Igual que el original" ] ],
    "dividir-imagen": [ [ "Partes (columnas × filas)", "3 × 3, cuadrícula de Instagram" ], [ "Formato", "Igual que el original" ], [ "Resultado", "Todas las partes juntas en un ZIP" ] ],
    "ver-y-borrar-datos-de-la-foto": [ [ "Qué borrar", "Todos los datos" ] ],
    "desenfocar-caras": [ [ "Qué desenfocar", "Las caras" ], [ "Efecto", "Desenfocar" ], [ "Intensidad", "Media" ], [ "Formato", "Igual que el original" ] ],
    "girar-y-voltear": [ [ "Girar", "90° a la derecha" ], [ "Voltear", "No voltear" ], [ "Formato", "Igual que el original" ] ],
    "blanco-y-negro-y-filtros": [ [ "Filtro", "Blanco y negro" ], [ "Brillo", "0" ], [ "Contraste", "0" ], [ "Saturación", "0" ], [ "Formato", "Igual que el original" ] ],
    "foto-antigua": [ [ "Estilo", "Sepia" ], [ "Intensidad", "70" ], [ "Agregar", "2 de 4" ], [ "Formato", "Igual que el original" ] ],
    "foto-a-dibujo": [ [ "Estilo", "Lápiz" ], [ "Trazo", "Medio" ], [ "Formato", "Igual que el original" ] ],
    "bordes-y-esquinas-redondeadas": [ [ "Borde", "Sin borde" ], [ "Color del borde", "Blanco" ], [ "Esquinas", "Redondeadas" ], [ "Sombra", "Sin sombra" ], [ "Fuera de la imagen", "Transparente" ] ],
    "marca-de-agua": [ [ "Qué poner", "Un texto" ], [ "Dónde", "En una esquina" ], [ "Esquina", "Abajo a la derecha" ], [ "Tamaño", "Mediano" ], [ "Color", "Blanco" ], [ "Transparencia", "50 %" ], [ "Formato", "Igual que el original" ] ],
    "crear-favicon": [ [ "Forma", "Como es" ], [ "Fondo", "Transparente" ], [ "Margen", "Sin margen" ] ],
    "foto-carnet-y-pasaporte": [ [ "País y documento", "Estados Unidos: pasaporte y visa (51 × 51 mm)" ], [ "Fondo", "Blanco" ], [ "Para imprimir", "Solo la foto" ] ]
  };
  var SUMAR = {
    "Tamaño y peso": [ [ "tamano-para-instagram", "redimensionar-imagen" ] ],
    Editar: [ [ "desenfocar-caras", null ] ]
  };
  function delGrupo(g) {
    var l = g[1].slice();
    (SUMAR[g[0]] || []).forEach(function(x) {
      var k = x[1] ? l.indexOf(x[1]) : -1;
      if (k >= 0) l.splice(k + 1, 0, x[0]); else l.unshift(x[0]);
    });
    return l.filter(function(s) {
      return C.herramientas[s] && lugar(s) !== "no";
    });
  }
  var pasos = [], avisoTxt = "", editando = null, caja = null, cargada = null;
  function lugar(s) {
    return INICIO.indexOf(s) >= 0 ? "inicio" : MEDIO.indexOf(s) >= 0 ? "medio" : FINAL.indexOf(s) >= 0 ? "final" : "no";
  }
  function motivo(l, s, i) {
    var lu = lugar(s);
    if (lu === "no") return IMT("{0} no entra en una secuencia.", [ nombre(s) ]);
    if (lu === "inicio" && i > 0) return IMT("No puede ir acá: {0} va solo al principio.", [ nombre(s) ]);
    var antes = l.slice(0, i), despues = l.slice(i);
    var fin = antes.filter(function(x) {
      return lugar(x) === "final";
    })[0];
    if (fin) return IMT("No puede ir acá: después de {0} ya no hay una imagen.", [ nombre(fin) ]);
    if (lu === "final" && despues.length) return IMT("No puede ir acá: {0} va solo al final.", [ nombre(s) ]);
    if (despues.some(function(x) {
      return lugar(x) === "inicio";
    })) return IMT("No puede ir acá: {0} va solo al principio.", [ nombre(despues.filter(function(x) {
      return lugar(x) === "inicio";
    })[0]) ]);
    return "";
  }
  function avisosOrden(l) {
    var out = [];
    ORDEN.forEach(function(p) {
      var a = l.indexOf(p[0]), b = l.indexOf(p[1]);
      if (a >= 0 && b >= 0 && a > b) out.push(IMT("Conviene {0} antes de {1}.", [ nombre(p[0]), nombre(p[1]) ]));
    });
    var c = l.indexOf("comprimir-imagen");
    if (c >= 0 && l.slice(c + 1).some(function(x) {
      return lugar(x) !== "final";
    })) out.push(IMT("Conviene {0} al final.", [ nombre("comprimir-imagen") ]));
    return out;
  }
  function guardadas() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE) || "[]");
    } catch (e) {
      return [];
    }
  }
  function guardar(l) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(l));
    } catch (e) {}
  }
  function resumenDe(x) {
    var r = x.resumen || (x.opciones ? Object.keys(x.opciones).filter(function(k) {
      return !/^[#*]/.test(k) && typeof x.opciones[k] === "string";
    }).map(function(k) {
      return [ k, x.opciones[k] ];
    }) : OPC_INI[x.slug]) || [];
    r = JSON.parse(JSON.stringify(r)).filter(function(o) {
      return !(o[0] === "Resultado" && /^(Un archivo por imagen|Todos juntos en un ZIP)/.test(o[1]));
    });
    if (x.slug === "extraer-texto-de-imagen") r.forEach(function(o) {
      if (o[0] === "Resultado" && /copiarlo/i.test(o[1])) o[1] = "Archivo de texto (.txt)";
      if (o[0] === "Idiomas" && !x.resumen && !x.opciones) o[1] = /^en/i.test(navigator.language || "") ? "Inglés" : IMT("{0} de {1}", [ 2, 20 ]);
    });
    return r;
  }
  function resumenPasos() {
    if (!pasos.length) return "";
    return '<ol class="sec-resumen">' + pasos.map(function(x, i) {
      var r = resumenDe(x);
      return '<li><span class="sec-r-nombre">' + (i + 1) + ". <span>" + esc(nombre(x.slug)) + "</span></span>" + '<span class="sec-r-opc">' + r.map(function(o) {
        return '<span class="sec-r-par"><span>' + esc(o[0]) + "</span>: <span>" + esc(o[1]) + "</span></span>";
      }).join(" ") + "</span>" + '<button type="button" class="boton-borde sec-r-boton" data-config="' + i + '">Opciones</button></li>';
    }).join("") + "</ol>";
  }
  var CLAVE_ACTUAL = "imagomakk-secuencia-actual";
  if (!APP) try {
    var g0 = JSON.parse(sessionStorage.getItem(CLAVE_ACTUAL) || "null");
    if (g0 && g0.pasos) {
      pasos = g0.pasos;
      cargada = g0.cargada || null;
    }
  } catch (e) {}
  function pintar() {
    if (!APP) try {
      sessionStorage.setItem(CLAVE_ACTUAL, JSON.stringify({
        pasos: pasos,
        cargada: cargada
      }));
    } catch (e) {}
    var p = caja;
    if (!p || !p.isConnected) return;
    var lista = pasos.map(function(x) {
      return x.slug;
    });
    var gs = guardadas();
    var n = window.IM && IM.archivos ? IM.archivos().length : 0;
    p.innerHTML = (/sin-intro/.test(p.className) ? "" : '<p class="sec-intro">Hacé varias cosas con tus imágenes de una sola vez, de manera local (sin subirlas a ningún servidor).</p>') + '<p class="sec-listas"><span>Secuencias listas:</span> ' + LISTAS.map(function(l, i) {
      return '<button type="button" class="boton-borde" data-lista="' + i + '">' + esc(l[0]) + "</button>";
    }).join(" ") + "</p>" + '<div class="sec-fila" aria-label="Pasos de la secuencia">' + (pasos.length ? pasos.map(function(x, i) {
      return '<span class="sec-paso" draggable="true" data-i="' + i + '"><button type="button" class="sec-nombre" data-config="' + i + '" title="Opciones de este paso">' + (i + 1) + ". " + esc(nombre(x.slug)) + "</button>" + '<button type="button" data-mover="-1" data-i="' + i + '" aria-label="Antes"' + (i ? "" : " disabled") + '>‹</button><button type="button" data-mover="1" data-i="' + i + '" aria-label="Después"' + (i < pasos.length - 1 ? "" : " disabled") + '>›</button><button type="button" data-quitar="' + i + '" aria-label="Quitar">✕</button></span>';
    }).join("") : '<span class="sec-vacia">Arrastrá las herramientas a la fila de pasos, en el orden en que querés que se apliquen. Podés reordenarlas arrastrándolas y quitar cualquiera.</span>') + "</div>" + resumenPasos() + '<p class="sec-aviso" role="status"' + (avisoTxt && avisoTxt.length ? "" : " hidden") + ">" + partes(avisoTxt) + "</p>" + (avisosOrden(lista).length ? '<p class="sec-orden">' + avisosOrden(lista).map(esc).join(" ") + "</p>" : "") + '<div class="sec-herrs">' + C.grupos.map(function(g) {
      var hs = delGrupo(g);
      if (!hs.length) return "";
      return '<div class="sec-grupo"><h3>' + esc(g[0]) + "</h3>" + hs.map(function(s) {
        var m = motivo(lista, s, lista.length);
        return '<span class="sec-herr' + (m ? " gris" : "") + '" draggable="true" data-slug="' + s + '"' + (m ? ' data-motivo="' + esc(m) + '"' : "") + ">" + esc(nombre(s)) + '<button type="button" data-agregar="' + s + '" aria-label="Agregar a la secuencia" title="Agregar a la secuencia">+</button></span>';
      }).join("") + "</div>";
    }).join("") + "</div>" + '<div class="sec-acciones"><span class="sec-procesar"><span>Procesar</span>' + '<button type="button" class="boton-principal" data-correr="lista"' + (pasos.length && n ? "" : " disabled") + ">" + (n === 1 ? IMT("El archivo cargado") : IMT("Los {0} archivos cargados", [ n ])) + "</button>" + (APP ? '<button type="button" class="boton-borde" data-correr="archivos">Elegir archivos</button>' : "") + (APP ? '<button type="button" class="boton-borde" data-correr="carpeta"' + (pasos.length ? "" : " disabled") + ">Una carpeta entera</button>" : "") + "</span>" + '<label class="sec-guardar">Guardar la secuencia <input type="text" placeholder="Nombre" data-nombre><button type="button" class="boton-borde" data-guardar' + (pasos.length ? "" : " disabled") + ">Guardar</button></label></div>" + (gs.length ? '<div class="sec-guardadas"><p>Secuencias guardadas:</p>' + gs.map(function(g, i) {
      return "<p><b>" + esc(g.nombre) + "</b> <small>(" + g.pasos.map(function(x) {
        return esc(nombre(x.slug));
      }).join(" → ") + ')</small> <button type="button" data-usar="' + i + '">usar</button> · <button type="button" data-cambiar="' + i + '">cambiar</button> · <button type="button" data-borrar="' + i + '">borrar</button></p>';
    }).join("") + "</div>" : "");
    if (!n) {
      var b = $("[data-correr='lista']", p);
      if (b) b.hidden = true;
      if (!APP) $(".sec-procesar", p).hidden = true;
    }
  }
  function partes(t) {
    return (Array.isArray(t) ? t : t ? [ t ] : []).map(function(x) {
      return "<span>" + esc(x) + "</span>";
    }).join(" ");
  }
  function avisar(t, fijo) {
    avisoTxt = t;
    pintar();
    clearTimeout(avisar.t);
    if (t && !fijo) avisar.t = setTimeout(function() {
      avisoTxt = "";
      pintar();
    }, 6e3);
  }
  function insertar(slug, i) {
    var l = pasos.map(function(x) {
      return x.slug;
    }), m = motivo(l, slug, i);
    if (m) {
      avisar(m);
      return;
    }
    pasos.splice(i, 0, {
      slug: slug,
      opciones: null
    });
    avisoTxt = "";
    pintar();
  }
  function mover(i, j) {
    if (j < 0 || j >= pasos.length) return;
    var copia = pasos.slice(), x = copia.splice(i, 1)[0];
    copia.splice(j, 0, x);
    var l = copia.map(function(p) {
      return p.slug;
    }), m = "";
    l.some(function(s, k) {
      m = motivo(l.slice(0, k).concat(l.slice(k + 1)), s, k);
      return m;
    });
    if (m) {
      avisar(m);
      return;
    }
    pasos = copia;
    avisoTxt = "";
    pintar();
  }
  function eventos(p) {
    p.addEventListener("click", function(e) {
      var b = e.target.closest("button"), h = e.target.closest(".sec-herr");
      if (h && h.dataset.motivo && (!b || b.dataset.agregar)) {
        avisar(h.dataset.motivo);
        return;
      }
      if (!b) return;
      if (b.dataset.lista) {
        pasos = LISTAS[+b.dataset.lista][1].map(function(s) {
          return typeof s === "string" ? {
            slug: s,
            opciones: null
          } : JSON.parse(JSON.stringify(s));
        });
        cargada = LISTAS[+b.dataset.lista][0];
        avisoTxt = "";
        pintar();
      } else if (b.dataset.correr === "archivos" && !pasos.length) {
        var A0 = host();
        if (A0 && A0.elegirArchivos) A0.elegirArchivos().then(function() {
          pintar();
        });
      } else if (b.dataset.correr) {
        var falta = pasos.findIndex(function(x) {
          return PIDE_OPCIONES.indexOf(x.slug) >= 0 && !x.opciones;
        });
        if (falta >= 0) {
          avisar(IMT("Antes de procesar, tocá el paso {0}, {1}, y elegí sus opciones.", [ falta + 1, nombre(pasos[falta].slug) ]));
          return;
        }
        var API = host();
        if (API && pasos.length) API.correrSecuencia(JSON.parse(JSON.stringify(pasos)), b.dataset.correr, cargada);
      } else if (b.dataset.config) {
        var i = +b.dataset.config, x = pasos[i], API2 = host();
        if (API2) API2.opcionesDePaso(x.slug, x.opciones, IMT("Opciones del paso {0}: {1}.", [ i + 1, nombre(x.slug) ]), function(o, r) {
          if (pasos[i] === x) {
            x.opciones = o;
            x.resumen = r || null;
          }
        });
      } else if (b.dataset.agregar) insertar(b.dataset.agregar, pasos.length); else if (b.dataset.quitar) {
        pasos.splice(+b.dataset.quitar, 1);
        pintar();
      } else if (b.dataset.mover) mover(+b.dataset.i, +b.dataset.i + +b.dataset.mover); else if (b.hasAttribute("data-guardar")) {
        var n = ($("[data-nombre]", p).value || "").trim();
        if (!n) {
          avisar("Escribí un nombre para la secuencia.");
          return;
        }
        var gs = guardadas(), k = gs.findIndex(function(g) {
          return g.nombre === n;
        }), nueva = {
          nombre: n,
          pasos: JSON.parse(JSON.stringify(pasos))
        };
        if (k >= 0) gs[k] = nueva; else if (editando !== null && gs[editando]) gs[editando] = nueva; else gs.push(nueva);
        guardar(gs);
        editando = null;
        cargada = n;
        avisar(IMT("Secuencia guardada: {0}.", [ n ]));
      } else if (b.dataset.usar) {
        var u = guardadas()[+b.dataset.usar];
        pasos = JSON.parse(JSON.stringify(u.pasos));
        cargada = u.nombre;
        pintar();
      } else if (b.dataset.cambiar) {
        var g = guardadas()[+b.dataset.cambiar];
        pasos = JSON.parse(JSON.stringify(g.pasos));
        editando = +b.dataset.cambiar;
        cargada = g.nombre;
        pintar();
        $("[data-nombre]", p).value = g.nombre;
      } else if (b.dataset.borrar) {
        var gs2 = guardadas();
        gs2.splice(+b.dataset.borrar, 1);
        guardar(gs2);
        pintar();
      }
    });
    var arrastre = null;
    p.addEventListener("dragstart", function(e) {
      var h = e.target.closest(".sec-herr"), ps = e.target.closest(".sec-paso");
      arrastre = h && !h.dataset.motivo ? {
        slug: h.dataset.slug
      } : ps ? {
        desde: +ps.dataset.i
      } : null;
      if (arrastre) {
        e.dataTransfer.effectAllowed = "move";
        try {
          e.dataTransfer.setData("text/plain", "imagomakk-paso");
        } catch (x) {}
      } else e.preventDefault();
    });
    var lugarDe = function(e) {
      var ps = $$(".sec-paso", p);
      for (var i = 0; i < ps.length; i++) {
        var r = ps[i].getBoundingClientRect();
        if (e.clientY < r.bottom && e.clientX < r.left + r.width / 2 && e.clientY > r.top - 4) return i;
      }
      return ps.length;
    };
    p.addEventListener("dragover", function(e) {
      if (!arrastre || !e.target.closest(".sec-fila")) return;
      e.preventDefault();
      e.stopPropagation();
      var i = lugarDe(e), l = pasos.map(function(x) {
        return x.slug;
      }), m;
      if (arrastre.slug) m = motivo(l, arrastre.slug, i); else {
        var c = l.slice();
        var s = c.splice(arrastre.desde, 1)[0];
        m = motivo(c, s, i > arrastre.desde ? i - 1 : i);
      }
      $$(".sec-paso", p).forEach(function(x, k) {
        x.classList.toggle("guia", k === i);
        x.classList.toggle("guia-gris", k === i && !!m);
      });
      var fila = $(".sec-fila", p);
      fila.classList.toggle("guia-fin", i === pasos.length);
      fila.classList.toggle("guia-gris", i === pasos.length && !!m);
      var a = $(".sec-aviso", p);
      if (m) {
        a.textContent = m;
        a.hidden = false;
      } else if (!avisoTxt) a.hidden = true;
    });
    p.addEventListener("drop", function(e) {
      if (!arrastre) return;
      e.preventDefault();
      e.stopPropagation();
      var i = lugarDe(e), ar = arrastre;
      arrastre = null;
      if (!e.target.closest(".sec-fila")) {
        pintar();
        return;
      }
      if (ar.slug) insertar(ar.slug, i); else mover(ar.desde, i > ar.desde ? i - 1 : i);
    });
    p.addEventListener("dragend", function() {
      arrastre = null;
      $$(".guia,.guia-gris,.guia-fin", p).forEach(function(x) {
        x.classList.remove("guia", "guia-gris", "guia-fin");
      });
    });
  }
  function host() {
    return APP ? window.IMAGOMAKK_ESCRITORIO_API : WEB;
  }
  function irDentro(slug) {
    window.IMAGOMAKK_IR_DENTRO(slug);
  }
  var WEB = {
    correrSecuencia: function(lista) {
      var P = window.IMPasos, originales = IM.archivos().map(function(a) {
        return a.original || a.file || a;
      });
      if (!originales.length) return;
      var actuales = originales.slice(), cancel = false, ultimo = lista[lista.length - 1].slug, fuera = [];
      var capa = function() {
        var c = document.createElement("div");
        c.className = "procesando sec-trabajo";
        c.setAttribute("role", "alertdialog");
        c.setAttribute("aria-live", "polite");
        c.innerHTML = '<div class="proc-caja"><span class="spinner" aria-hidden="true"></span><p class="proc-texto"></p><button type="button" class="boton-borde">Cancelar</button></div>';
        document.body.appendChild(c);
        requestAnimationFrame(function() {
          c.classList.add("visible");
        });
        $("button", c).addEventListener("click", function() {
          if (cancel) return;
          cancel = true;
          this.disabled = true;
          this.textContent = IMT("Cancelando…");
          P.cortar();
        });
        return {
          texto: function(t) {
            $(".proc-texto", c).textContent = t;
          },
          cerrar: function() {
            c.classList.remove("visible");
            setTimeout(function() {
              c.remove();
            }, 460);
          }
        };
      }();
      P.reiniciar();
      P.sumar(1);
      var fin = function() {
        P.sumar(-1);
        capa.cerrar();
      };
      lista.reduce(function(cad, x, k) {
        return cad.then(function() {
          if (cancel) throw {
            cancelado: true,
            k: k
          };
          irDentro(x.slug);
          return P.esperarHerramienta(x.slug, 15e3).then(function() {
            var salen = [], total = actuales.length, primero = null;
            return actuales.reduce(function(q, f, j) {
              return q.then(function() {
                if (cancel) throw {
                  cancelado: true,
                  k: k
                };
                capa.texto(total > 1 ? IMT("Archivo {0} de {1}: {2}. Paso {3} de {4}: {5}.", [ j + 1, total, f.name, k + 1, lista.length, P.titulo(x.slug) ]) : IMT("{0}. Paso {1} de {2}: {3}.", [ f.name, k + 1, lista.length, P.titulo(x.slug) ]));
                var pantalla = "";
                return P.unoPorLaHerramienta(f, x.opciones).then(function(res) {
                  res.forEach(function(r) {
                    salen.push(new File([ r.blob ], IM.nombreSalida ? IM.nombreSalida(r.nombre) : r.nombre, {
                      type: r.blob.type
                    }));
                  });
                  if (res.length) return;
                  return new Promise(function(ok) {
                    setTimeout(ok, 300);
                  }).then(function() {
                    pantalla = P.errorEnPantalla();
                    throw {
                      texto: pantalla
                    };
                  });
                }).catch(function(e) {
                  if (cancel || e && e.codigo === "cancelado") throw {
                    cancelado: true,
                    k: k
                  };
                  var m = String(e && e.texto || pantalla || "").replace(/^[^:]*\.[a-z0-9]{2,5}: /i, "").trim();
                  if (!m || /^(no se pudo (procesar|abrir))$/i.test(m)) m = /abrir/.test(m) ? "No se pudo abrir." : "No se pudo procesar.";
                  if (!/[.。।]$/.test(m)) m += ".";
                  fuera.push([ IMT("{0} quedó afuera en el paso {1}, {2}.", [ f.name, k + 1, P.titulo(x.slug) ]), m ]);
                  if (!primero) primero = m;
                });
              });
            }, Promise.resolve()).then(function() {
              if (!salen.length) throw {
                texto: (primero || "No se pudo procesar.").replace(/[.。।]$/, "")
              };
              actuales = salen;
            });
          }).catch(function(e) {
            if (cancel || e && (e.cancelado || e.codigo === "cancelado")) throw {
              cancelado: true,
              k: k
            };
            var m = String(e && e.texto || "").trim();
            if (!m || /^no se pudo procesar$/i.test(m)) m = "No se pudo procesar."; else if (/^no se pudo abrir$/i.test(m)) m = "No se pudo abrir.";
            throw {
              k: k,
              motivo: m
            };
          });
        });
      }, Promise.resolve()).then(function() {
        fin();
        if (IM.ruta().slug !== ultimo) irDentro(ultimo);
        IM.archivosNuevos(originales);
        IM.entregarResultados(actuales.map(function(f) {
          return {
            nombre: f.name,
            blob: f
          };
        }), (cargada ? cargada.replace(/[\\/:*?"<>|]+/g, "") : "secuencia") + ".zip");
        if (fuera.length) {
          IM.aviso("·");
          var av = document.getElementById("aviso-herr");
          if (av) av.innerHTML = partes([].concat.apply([], fuera));
        }
        var r = document.getElementById("resultados");
        if (r && r.scrollIntoView) r.scrollIntoView({
          block: "center"
        });
      }, function(e) {
        fin();
        irDentro("secuencias");
        IM.archivosNuevos(originales);
        avisar(e && e.cancelado ? IMT("Cancelado. Tus archivos siguen cargados.") : e && e.k != null ? [ IMT("La secuencia se detuvo en el paso {0}, {1}.", [ e.k + 1, nombre(lista[e.k].slug) ]), e.motivo ] : IMT("No se pudo terminar. Tus archivos siguen cargados."), true);
      });
    },
    opcionesDePaso: function(slug, opciones, rotulo, listo) {
      var P = window.IMPasos;
      P.sumar(1);
      irDentro(slug);
      P.sumar(-1);
      P.esperarHerramienta(slug, 15e3).then(function() {
        if (opciones) IM.ponerOpciones(opciones);
        var b = document.createElement("div");
        b.className = "sec-banda esc-banda";
        b.setAttribute("role", "status");
        b.innerHTML = "<b>" + esc(rotulo) + '</b><button type="button" class="boton-borde" data-usar>Usar estas opciones</button><button type="button" class="quitar" data-volver>Cancelar</button>';
        var v = document.getElementById("vista-herramienta"), c = v && v.querySelector(".h-cabeza");
        if (c) c.insertAdjacentElement("afterend", b); else if (v) v.prepend(b);
        var cerrar = function() {
          b.remove();
          document.removeEventListener("imagomakk-ruta", alSalir);
        };
        var alSalir = function() {
          if (IM.ruta().slug !== slug) cerrar();
        };
        document.addEventListener("imagomakk-ruta", alSalir);
        b.addEventListener("click", function(e) {
          var t = e.target.closest("button");
          if (!t) return;
          if (t.hasAttribute("data-usar")) listo(IM.leerOpciones(), IM.resumenOpciones());
          cerrar();
          irDentro("secuencias");
        });
      });
    }
  };
  window.IMSecuencias = {
    pintar: function(cuerpo, op) {
      caja = document.createElement("div");
      caja.className = "secuencias" + (op && op.sinIntro ? " sin-intro" : "");
      cuerpo.appendChild(caja);
      eventos(caja);
      pintar();
    },
    guardadas: guardadas,
    nombre: nombre,
    motivo: motivo,
    _pasos: function(l) {
      pasos = l.map(function(s) {
        return {
          slug: s,
          opciones: null
        };
      });
      pintar();
    }
  };
  document.addEventListener("imagomakk-archivos", function() {
    if (!APP && caja && caja.isConnected) pintar();
  });
  if (!APP) {
    var l0 = document.getElementById("lugar-sec");
    if (l0 && !l0.firstChild) window.IMSecuencias.pintar(l0, {
      sinIntro: true
    });
  }
})();
(function() {
  "use strict";
  var C = window.IMAGOMAKK, $ = function(s, r) {
    return (r || document).querySelector(s);
  };
  var IMT = window.IMT || function(s, a) {
    return String(s).replace(/\{(\d)\}/g, function(x, n) {
      return a && a[+n] != null ? a[+n] : x;
    });
  };
  var IMTR = window.IMTR || function(s) {
    return s;
  };
  function titulo(slug) {
    return C.herramientas[slug] && C.herramientas[slug].titulo ? IMTR(C.herramientas[slug].titulo) : slug;
  }
  function irA(slug) {
    (window.IMAGOMAKK_IR_DENTRO || window.IMAGOMAKK_IR)(slug);
  }
  var automatico = 0;
  var pasoEnCurso = null, cortado = false;
  function cortar() {
    cortado = true;
    if (pasoEnCurso) pasoEnCurso();
    try {
      if (IM.cancelarProceso) IM.cancelarProceso();
    } catch (e) {}
    try {
      if (window.IMMotor && IMMotor.cancelar) IMMotor.cancelar();
    } catch (e) {}
  }
  function esperarListo(ms) {
    var t0 = Date.now(), listo = 0, quieto = 0;
    return new Promise(function(ok) {
      (function mirar() {
        if (IM.botonListo() && !IM.enCurso()) listo++; else listo = 0;
        if (!IM.botonListo() && !IM.enCurso()) quieto++; else quieto = 0;
        if (listo >= 3 || quieto >= 40 || Date.now() - t0 > ms) {
          ok(IM.botonListo());
          return;
        }
        setTimeout(mirar, 250);
      })();
    });
  }
  function esperarHerramienta(slug, ms) {
    var t0 = Date.now();
    return new Promise(function(ok) {
      (function mirar() {
        var r = IM.ruta();
        if (r.tipo === "herramienta" && r.slug === slug && window.IMHerramientas && $("#procesar") || Date.now() - t0 > ms) {
          ok();
          return;
        }
        setTimeout(mirar, 150);
      })();
    });
  }
  var SIN_CAMBIOS = [ "redimensionar-imagen", "ver-y-borrar-datos-de-la-foto" ];
  function ajustarOpciones(slug, o) {
    if (slug === "extraer-texto-de-imagen" && (!o || !o.Resultado || /copiarlo/i.test(o.Resultado))) {
      var t = JSON.parse(JSON.stringify(o || {}));
      t.Resultado = "Archivo de texto (.txt)";
      return t;
    }
    if (!o || slug !== "redimensionar-imagen" || !o["#2"]) return o;
    var c = JSON.parse(JSON.stringify(o));
    if (c["#0"] === "" || c["#0"] == null) delete c["#0"];
    if (c["#1"] === "" || c["#1"] == null) delete c["#1"];
    return c;
  }
  function errorEnPantalla() {
    var a = $("#vista-herramienta .aviso-herr");
    return a && !a.hidden && a.textContent.trim() ? a.textContent.trim() : "";
  }
  function agrandaria(file, o) {
    var c = o && o["Cómo"] || "";
    if (/porcentaje/i.test(c)) return Promise.resolve(+String(o["#3"] || "").replace(",", ".") > 100);
    if (!/medidas/i.test(c)) return Promise.resolve(false);
    var W = +o["#0"] || 0, H = +o["#1"] || 0;
    if (!W && !H) return Promise.resolve(false);
    return (window.IMMotor && IMMotor.bitmap ? IMMotor.bitmap(file) : createImageBitmap(file)).then(function(im) {
      return W && H && !o["#2"] ? W > im.width || H > im.height : Math.min(W ? W / im.width : Infinity, H ? H / im.height : Infinity) > 1.002;
    }, function() {
      return false;
    });
  }
  function yaEnFormato(file, o) {
    var f = String(o && o["Convertir a"] || "").toLowerCase().replace("jpeg", "jpg");
    var e = ((file.name || "").match(/\.(\w+)$/) || [ , "" ])[1].toLowerCase().replace("jpeg", "jpg");
    return !!f && f === e;
  }
  function opcionesIniciales(slug) {
    var o = {};
    ((window.IMAGOMAKK_OPC_INI || {})[slug] || []).forEach(function(p) {
      o[p[0]] = p[1];
    });
    return o;
  }
  function unoPorLaHerramienta(file, opciones) {
    var slug = IM.ruta().slug;
    if (slug === "convertir-imagen" && yaEnFormato(file, opciones || opcionesIniciales(slug))) return Promise.resolve([ {
      nombre: file.name,
      blob: file
    } ]);
    if (slug === "redimensionar-imagen") {
      var o = opciones || IM.leerOpciones();
      return agrandaria(file, o).then(function(si) {
        return si ? [ {
          nombre: file.name,
          blob: file
        } ] : unoPorLaHerramienta2(file, opciones);
      });
    }
    return unoPorLaHerramienta2(file, opciones);
  }
  function unoPorLaHerramienta2(file, opciones) {
    return variosPorLaHerramienta([ file ], opciones, false);
  }
  function variosPorLaHerramienta(files, opciones, yaCargados) {
    var file = files[0];
    if (!yaCargados) IM.archivosNuevos(files);
    var slug = IM.ruta().slug, igual = files.length === 1 && SIN_CAMBIOS.indexOf(slug) >= 0;
    return new Promise(function(ok) {
      setTimeout(ok, yaCargados ? 0 : 400);
    }).then(function() {
      if (cortado) throw {
        texto: "cancelado",
        codigo: "cancelado"
      };
      var oa = ajustarOpciones(slug, opciones);
      if (oa) IM.ponerOpciones(oa);
      return esperarListo(igual ? 6e3 : 12e4);
    }).then(function(listo) {
      if (!listo && igual && !errorEnPantalla() && !IM.enCurso()) return [ {
        nombre: file.name,
        blob: file
      } ];
      if (!listo) throw {
        texto: "no se pudo abrir"
      };
      return new Promise(function(ok, mal) {
        var hecho = false, quieto = 0;
        IM.capturar({
          ok: function(res) {
            hecho = true;
            pasoEnCurso = null;
            ok(res);
          },
          mal: function(e, t) {
            hecho = true;
            pasoEnCurso = null;
            mal({
              texto: t || "no se pudo procesar",
              codigo: e && e.codigo
            });
          }
        });
        pasoEnCurso = function() {
          if (hecho) return;
          hecho = true;
          pasoEnCurso = null;
          IM.capturar(null);
          mal({
            texto: "cancelado",
            codigo: "cancelado"
          });
        };
        if (cortado) {
          pasoEnCurso();
          return;
        }
        IM.procesarHerramienta();
        (function mirar() {
          if (hecho) return;
          if (!IM.enCurso()) quieto++; else quieto = 0;
          if (quieto > 12) {
            var t = errorEnPantalla().replace(/^[^:]*\.[a-z0-9]{2,5}: /i, "");
            IM.capturar(null);
            IM.aviso("·");
            IM.aviso("");
            mal({
              texto: t ? t.replace(/\.$/, "") : "no se pudo procesar"
            });
            return;
          }
          setTimeout(mirar, 250);
        })();
      });
    });
  }
  function porPasos(file, pasos, alPaso) {
    var actuales = [ file ];
    automatico++;
    return pasos.reduce(function(p, x, k) {
      return p.then(function() {
        if (alPaso) alPaso(k);
        if (IM.ruta().slug !== x.slug) irA(x.slug);
        return esperarHerramienta(x.slug, 15e3).then(function() {
          var salen = [];
          return actuales.reduce(function(q, f) {
            return q.then(function() {
              return unoPorLaHerramienta(f, x.opciones).then(function(res) {
                res.forEach(function(r) {
                  salen.push(new File([ r.blob ], r.nombre, {
                    type: r.blob.type
                  }));
                });
              });
            });
          }, Promise.resolve()).then(function() {
            if (!salen.length) throw {
              texto: "no se pudo procesar"
            };
            actuales = salen;
          });
        }).catch(function(e) {
          throw {
            texto: IMT("en el paso {0}, {1}: {2}", [ k + 1, titulo(x.slug), e && e.texto ? IMTR(e.texto) : IMT("no se pudo procesar") ])
          };
        });
      });
    }, Promise.resolve()).then(function(x) {
      automatico--;
      return actuales.map(function(f) {
        return {
          nombre: f.name,
          blob: f
        };
      });
    }, function(e) {
      automatico--;
      throw e;
    });
  }
  window.IMPasos = {
    esperarListo: esperarListo,
    esperarHerramienta: esperarHerramienta,
    ajustarOpciones: ajustarOpciones,
    unoPorLaHerramienta: unoPorLaHerramienta,
    variosPorLaHerramienta: variosPorLaHerramienta,
    porPasos: porPasos,
    errorEnPantalla: errorEnPantalla,
    cortar: cortar,
    reiniciar: function() {
      cortado = false;
    },
    cortado: function() {
      return cortado;
    },
    automatico: function() {
      return automatico;
    },
    sumar: function(n) {
      automatico += n;
    },
    titulo: titulo
  };
})();
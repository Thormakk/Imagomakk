/* (02/12/2026, Marcelo) Cámara propia de la página: abre la cámara trasera directo, sin que el teléfono pregunte con qué
   app. Se carga recién al tocar "O sacar una foto" (no pesa para quien no la usa). La foto no sale del teléfono: se arma
   en memoria y entra a la lista como cualquier archivo. Misma pieza en Imagomakk y en Foliomakk.
   window.CAMARA_ABRIR() → Promise<File|null>  (null = la persona canceló). Si no se puede abrir, rechaza. */
(function () {
  var T = function (s) { return window.TR ? window.TR(s) : s; };
  var MS = 460, quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CSS = ".cam{position:fixed;inset:0;z-index:200;background:#000;display:flex;flex-direction:column;opacity:0;" +
    "transition:opacity " + MS + "ms var(--resorte,ease)}.cam.visible{opacity:1}" +
    ".cam video{flex:1;min-height:0;width:100%;object-fit:cover;background:#000}" +
    ".cam .cam-barra{position:relative;display:flex;align-items:center;justify-content:center;height:128px;" +
    "padding-bottom:env(safe-area-inset-bottom)}" +
    ".cam .cam-cancelar{position:absolute;left:20px;top:50%;transform:translateY(-50%);background:none;border:0;" +
    "color:#F0ECE4;font:500 15px/1 Inter,system-ui,sans-serif;min-height:44px;padding:0 8px}" +
    ".cam .cam-disparar{width:72px;height:72px;border-radius:50%;border:4px solid #F0ECE4;background:transparent;" +
    "padding:4px;cursor:pointer}.cam .cam-disparar::after{content:'';display:block;width:100%;height:100%;" +
    "border-radius:50%;background:#F0ECE4;transition:transform .2s var(--resorte,ease)}" +
    ".cam .cam-disparar:active::after{transform:scale(.88)}" +
    ".cam .cam-aviso{flex:1;display:flex;align-items:center;justify-content:center;padding:32px;text-align:center;" +
    "color:#F0ECE4;font:400 16px/1.5 Inter,system-ui,sans-serif}" +
    "@media (prefers-reduced-motion:reduce){.cam{transition:none}}";
  var estilo = null;
  function nombre() {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return "foto-" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + ".jpg";
  }
  window.CAMARA_ABRIR = function () {
    return new Promise(function (resolver) {
      if (!estilo) { estilo = document.createElement("style"); estilo.textContent = CSS; document.head.appendChild(estilo); }
      var capa = document.createElement("div"); capa.className = "cam"; capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true");
      var video = document.createElement("video"); video.setAttribute("playsinline", ""); video.muted = true; video.autoplay = true;
      var barra = document.createElement("div"); barra.className = "cam-barra";
      var cancelar = document.createElement("button"); cancelar.type = "button"; cancelar.className = "cam-cancelar"; cancelar.textContent = T("Cancelar");
      var disparar = document.createElement("button"); disparar.type = "button"; disparar.className = "cam-disparar"; disparar.setAttribute("aria-label", T("Sacar una foto")); disparar.disabled = true;
      barra.appendChild(cancelar); barra.appendChild(disparar); capa.appendChild(video); capa.appendChild(barra);
      document.body.appendChild(capa); var ov = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
      requestAnimationFrame(function () { capa.classList.add("visible"); });
      var flujo = null, listo = false;
      function cerrar(archivo) {
        if (listo) return; listo = true;
        if (flujo) flujo.getTracks().forEach(function (t) { t.stop(); });
        capa.classList.remove("visible"); document.documentElement.style.overflow = ov;
        setTimeout(function () { capa.remove(); }, quieto ? 0 : MS);
        document.removeEventListener("keydown", tecla); resolver(archivo || null);
      }
      function tecla(e) { if (e.key === "Escape") cerrar(null); }
      document.addEventListener("keydown", tecla);
      cancelar.addEventListener("click", function () { cerrar(null); });
      function aviso() {
        video.remove(); var p = document.createElement("p"); p.className = "cam-aviso";
        p.textContent = T("No se pudo abrir la cámara. Permití el acceso a la cámara en el navegador.");
        capa.insertBefore(p, barra); disparar.style.visibility = "hidden";
      }
      navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 4096 }, height: { ideal: 4096 } } })
        .then(function (s) {
          if (listo) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          flujo = s; video.srcObject = s;
          video.addEventListener("loadedmetadata", function () { disparar.disabled = false; }, { once: true });
        })
        .catch(aviso);
      disparar.addEventListener("click", function () {
        if (!flujo || disparar.disabled) return; disparar.disabled = true;
        var pista = flujo.getVideoTracks()[0];
        // Foto fija a la resolución completa del sensor cuando el navegador lo permite; si no, el cuadro del video.
        var foto = (window.ImageCapture ? new ImageCapture(pista).takePhoto().catch(function () { return null; }) : Promise.resolve(null));
        foto.then(function (blob) {
          if (blob) return blob;
          return new Promise(function (ok) {
            var c = document.createElement("canvas"); c.width = video.videoWidth; c.height = video.videoHeight;
            c.getContext("2d").drawImage(video, 0, 0); c.toBlob(ok, "image/jpeg", 0.92);
          });
        }).then(function (blob) {
          if (!blob) { disparar.disabled = false; return; }
          cerrar(new File([blob], nombre(), { type: blob.type || "image/jpeg", lastModified: Date.now() }));
        });
      });
    });
  };
})();

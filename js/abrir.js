/* Imagomakk — abre (decodifica) las fotos fuera de la página (26/11). Decodificar una foto de 12 MP en la página la
   trababa un momento justo después de cargarla y los toques tardaban en responder. El resultado vuelve sin copiarse.
   Con "ancho" y "alto", la foto se abre ya achicada (para la vista de la herramienta). */
self.onmessage = function (e) {
  var d = e.data, o = { imageOrientation: "from-image" };
  if (d.ancho) { o.resizeWidth = d.ancho; o.resizeHeight = d.alto; o.resizeQuality = "high"; }
  createImageBitmap(d.f, o).then(function (b) {
    self.postMessage({ id: d.id, b: b }, [b]);
  }, function () { self.postMessage({ id: d.id, error: true }); });
};

// seguranca-frame.js
// Mitigação de clickjacking: a diretiva CSP frame-ancestors é ignorada
// quando entregue via <meta> (só funciona como cabeçalho HTTP, que o
// alojamento estático não permite definir). Se a app for embutida num
// frame de outra origem, tenta sair dele; se não conseguir, esconde o
// conteúdo para não ser usada sob uma camada enganosa.
(function () {
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location.href;
      // Se a navegação do topo for bloqueada, não mostrar a app embutida.
      document.addEventListener("DOMContentLoaded", function () {
        document.body.style.display = "none";
      });
    }
  } catch (_erro) {
    document.addEventListener("DOMContentLoaded", function () {
      document.body.style.display = "none";
    });
  }
})();

// Served from a different origin. Registers its own click listener (so this script is the LoAF invoker).
(function () {
  function busy(ms) { var t = performance.now(); while (performance.now() - t < ms) {} }
  function bind(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function crossOriginHandler() { busy(120); el.textContent = 'done'; });
  }
  bind(document.currentScript && document.currentScript.dataset.target || 'c2');
})();

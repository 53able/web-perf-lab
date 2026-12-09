// Same-origin script with a named slow handler.
function busy(ms) { const t = performance.now(); while (performance.now() - t < ms) {} }
document.getElementById('c1').addEventListener('click', function sameOriginHandler(e) {
  busy(120); e.target.textContent = 'done';
});
// c4: work split into 4 x 40ms tasks (each below the 50ms threshold)
document.getElementById('c4').addEventListener('click', function splitHandler(e) {
  busy(40);
  for (let i = 0; i < 3; i++) setTimeout(function splitChunk() { busy(40); }, 0);
  e.target.textContent = 'done';
});
// c5: work moved to a worker
const worker = new Worker('/v3/worker.js');
document.getElementById('c5').addEventListener('click', function workerHandler(e) {
  worker.postMessage(300);
  worker.onmessage = () => { e.target.textContent = 'done'; };
});

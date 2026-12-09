onmessage = (e) => { const t = performance.now(); while (performance.now() - t < e.data) {} postMessage('ok'); };

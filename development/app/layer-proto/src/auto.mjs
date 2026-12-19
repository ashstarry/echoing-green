// Automated acceptance run (only loaded with ?auto=<plan>). Renders fixed states, reads the canvas back with
// readPixels and posts raw RGBA to the dev server (tools/serve.mjs), which writes PNGs. Not part of the product.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const raf = () => new Promise(r => requestAnimationFrame(r));

export async function run(P) {
  const plan = new URLSearchParams(location.search).get('auto') || 'all';
  const gl = P.renderer.getContext();
  const log = {};
  const post = (name, obj) => fetch(`/__log?name=${name}`, { method: 'POST', body: JSON.stringify(obj, null, 1) });
  async function capture(name, dir = 'shots') {
    P.renderOnce();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    await fetch(`/__save?name=${name}&w=${w}&h=${h}&flip=1&dir=${dir}`, { method: 'POST', body: px });
  }
  P.pause(true);
  await raf(); await raf();
  log.gpu = P.gpu; log.userAgent = navigator.userAgent; log.districtOrder = P.districts; log.centroids = P.grid.centroid;
  log.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE); log.dpr = devicePixelRatio;
  const setPreset = n => P.applyPreset(n);

  if (plan === 'explore' || plan === 'all') {
    P.setFixedSize(2560, 1440); P.resetView(); setPreset('Dusk');
    P.setToggles({ movers: true, shadows: true }); P.step(0);
    await capture('explore-movers', 'explore');
    // light values per unit at t=0, for the report
    log.unitLight = Object.fromEntries(P.movers.units.map(u => [u.name, [u.light.value.x, u.light.value.y, u.light.value.z].map(v => +v.toFixed(4))]));
    P.scene.getObjectByName('town').material.uniforms.uMode.value = 1; P.step(0);
    await capture('explore-depthbands', 'explore');
    P.scene.getObjectByName('town').material.uniforms.uMode.value = 0;
  }
  if (plan === 'all' || plan === 'match') {
    P.setFixedSize(2560, 1440); P.resetView(); setPreset('Dusk');
    P.setToggles({ movers: false, shadows: false }); await P.setRef(0); P.step(0);
    const nd = new URLSearchParams(location.search).has('nodither');
    await capture(nd ? 'match-composite-nodither' : 'match-composite', nd ? 'raw' : 'shots');
    if (nd) { await post('auto-match-nodither', { errors: P.errors }); await fetch('/__log?name=done-' + plan, { method: 'POST', body: '{}' }); return; }
    await P.setRef(1); await sleep(300); P.step(0); await capture('reference-overlay-100', 'raw');
    await P.setRef(0);
  }
  if (plan === 'all' || plan === 'shots') {
    P.setFixedSize(2560, 1440); setPreset('Dusk'); P.setToggles({ movers: true, shadows: true });
    for (const s of (await import('./shotplan.mjs')).SHOTS) {
      P.resetView(); setPreset(s.preset || 'Dusk');
      if (s.river !== undefined) P.applyPreset('Light river', s.river);
      if (s.view) P.lookAt(s.view.at, s.view.zoom);
      P.clearWalkers(); for (const [u, v] of Object.entries(s.walkers || {})) P.setWalker(u, v);
      P.step(s.time ?? 0); P.step(s.time ?? 0); // twice: lights settle (fixed time => no smoothing)
      await capture(s.name);
      if (s.lights) log['light:' + s.name] = Object.fromEntries(s.lights.map(n => { const u = P.unitByName[n]; return [n, u ? [u.light.value.x, u.light.value.y, u.light.value.z].map(v => +v.toFixed(4)) : null]; }));
    }
    P.release(); P.clearWalkers();
  }
  if (plan === 'all' || plan === 'speed') {
    setPreset('Dusk'); P.setToggles({ movers: true, shadows: true, walking: true }); P.release();
    log.speed = [];
    for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1440]]) {
      P.setFixedSize(w, h); P.resetView(); P.pause(false);
      await sleep(1500);
      const t0 = performance.now(); let frames = 0; const f0 = P.renderer.info.render.frame;
      await sleep(5000);
      frames = P.renderer.info.render.frame - f0; const secs = (performance.now() - t0) / 1000;
      const info = P.renderer.info.render;
      P.pause(true);
      // synchronous timing: render + 1-pixel readPixels forces the GPU to finish each frame
      const px = new Uint8Array(4); const n = 60; const s0 = performance.now();
      for (let i = 0; i < n; i++) { P.update(performance.now() / 1000, 1 / 60); P.renderer.render(P.scene, P.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      const syncMs = (performance.now() - s0) / n;
      // GPU time per frame with EXT_disjoint_timer_query_webgl2, when the browser exposes it
      let gpuMs = null; const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (tq) {
        const qs = [];
        for (let i = 0; i < 30; i++) { const q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); P.update(performance.now() / 1000, 1 / 60); P.renderer.render(P.scene, P.camera); gl.endQuery(tq.TIME_ELAPSED_EXT); qs.push(q); }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        await sleep(300);
        const t = []; for (const q of qs) { for (let k = 0; k < 50 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await sleep(10); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) t.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); }
        t.sort((a, b) => a - b); gpuMs = t.length ? +t[t.length >> 1].toFixed(3) : 'disjoint';
      }
      log.speed.push({ w, h, rafFps: +(frames / secs).toFixed(1), calls: info.calls, triangles: info.triangles, syncFrameMs: +syncMs.toFixed(2), gpuMsMedian: gpuMs, timerQuery: !!tq, programs: P.renderer.info.programs.length, geometries: P.renderer.info.memory.geometries, textures: P.renderer.info.memory.textures });
    }
  }
  log.assetBytes = P.assetBytes(); log.texInfo = P.texInfo; log.texBytesEstimate = P.texBytes;
  log.resources = performance.getEntriesByType('resource').map(e => ({ name: e.name.replace(location.origin, ''), encoded: e.encodedBodySize, transfer: e.transferSize }));
  log.errors = P.errors.slice();
  log.location = location.href;
  const mode = new URLSearchParams(location.search).get('mode');
  await post('auto-' + plan + (mode ? '-' + mode : ''), log);
  await fetch('/__log?name=done-' + plan, { method: 'POST', body: '{"done":true}' });
}

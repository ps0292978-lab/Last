(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const welcome = $("welcome"), heartStage = $("heartStage"), specialStage = $("specialStage");
  const welcomeBtn = $("welcomeBtn"), heartNext = $("heartNext"), specialBtn = $("specialBtn");
  const heartCanvas = $("heartCanvas"), heartCtx = heartCanvas.getContext("2d");
  const scene = $("scene"), ctx = scene.getContext("2d");
  const terminal = $("terminal"), terminalText = $("terminalText");
  const caption = $("caption"), lastSurprise = $("lastSurprise");
  const errorBox = $("error"), letterModal = $("letterModal");

  // Keep photo.jpg in the same folder as index.html.
  const photo = new Image();
  photo.src = "photo.jpg";

  let heartPoints = [], heartIndex = 0, heartTimer = null, heartDone = false;
  let W = 0, H = 0, dpr = 1, targets = [], started = false, startTime = 0, raf = 0;
  let resizeTimer = 0, cellW = 6, cellH = 9, revealFinished = false;

  const glyphs = "@#%*+=-:. ";
  const lines = [
    "Loading portrait data...",
    "Sampling image colours...",
    "Mapping facial details...",
    "Converting pixels to characters...",
    "Building particle field...",
    "Reconstructing portrait...",
    "Render sequence initialized."
  ];

  function show(el) { el.classList.remove("hidden"); }
  function hide(el) { el.classList.add("hidden"); }

  function resizeHeart() {
    const d = Math.min(window.devicePixelRatio || 1, 1.5);
    heartCanvas.width = Math.round(window.innerWidth * d);
    heartCanvas.height = Math.round(window.innerHeight * d);
    heartCtx.setTransform(d, 0, 0, d, 0, 0);
    makeHeartPoints();
    if (heartDone) drawHeart();
  }

  function makeHeartPoints() {
    const width = window.innerWidth, height = window.innerHeight;
    const scale = Math.min(width / 39, height / 35, 16);
    heartPoints = [];
    for (let layer = 11; layer <= 16; layer++) {
      for (let i = 0; i < 120; i++) {
        const angle = i * Math.PI * 2 / 120;
        const x = 16 * Math.pow(Math.sin(angle), 3) * layer * scale / 16;
        const y = (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) -
          2 * Math.cos(3 * angle) - Math.cos(4 * angle)) * layer * scale / 16;
        heartPoints.push({ x: width / 2 + x, y: height / 2 - y });
      }
    }
  }

  function drawHeartPoint(point) {
    heartCtx.fillStyle = "#ff69b4";
    heartCtx.font = "bold 12px Arial";
    heartCtx.shadowColor = "#ff4d9d";
    heartCtx.shadowBlur = 8;
    heartCtx.fillText("Happy Birthday", point.x, point.y);
  }

  function drawHeart() {
    heartCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    heartPoints.forEach(drawHeartPoint);
  }

  function animateHeart() {
    if (heartIndex < heartPoints.length) {
      drawHeartPoint(heartPoints[heartIndex]);
      heartIndex++;
      // Slightly faster than the original 80ms so the full heart stays engaging.
      heartTimer = setTimeout(() => requestAnimationFrame(animateHeart), 8);
    } else {
      heartDone = true;
      $("heartHint").textContent = "Made with love, just for you ❤️";
      show(heartNext);
    }
  }

  function setError(message) {
    errorBox.textContent = message;
    welcomeBtn.disabled = true;
    welcomeBtn.textContent = "PHOTO NOT READY";
  }

  function resizeCanvas() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    scene.width = Math.round(W * dpr);
    scene.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (photo.complete && photo.naturalWidth) buildPortrait();
  }

  function buildPortrait() {
    targets = [];
    const mobile = W < 650;
    cellW = mobile ? 5.2 : 6.8;
    cellH = mobile ? 7.5 : 9.5;
    const maxW = W * 0.96, maxH = H * 0.78;
    const scale = Math.min(maxW / photo.naturalWidth, maxH / photo.naturalHeight);
    const iw = Math.max(1, Math.floor(photo.naturalWidth * scale));
    const ih = Math.max(1, Math.floor(photo.naturalHeight * scale));
    const buffer = document.createElement("canvas");
    buffer.width = iw; buffer.height = ih;
    const bctx = buffer.getContext("2d", { willReadFrequently: true });
    bctx.drawImage(photo, 0, 0, iw, ih);
    let pixels;
    try { pixels = bctx.getImageData(0, 0, iw, ih).data; }
    catch (err) { setError("Photo access blocked. Keep photo.jpg beside the website files."); return; }

    const ox = (W - iw) / 2, oy = (H - ih) / 2;
    const cols = Math.ceil(iw / cellW), rows = Math.ceil(ih / cellH);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const sx = Math.min(iw - 1, Math.floor(col * cellW));
        const sy = Math.min(ih - 1, Math.floor(row * cellH));
        const i = (sy * iw + sx) * 4, a = pixels[i + 3];
        if (a < 32) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const glyphIndex = Math.round((1 - lum / 255) * (glyphs.length - 1));
        const glyph = glyphs[Math.max(0, Math.min(glyphs.length - 1, glyphIndex))];
        if (glyph === " ") continue;
        const tx = ox + col * cellW, ty = oy + row * cellH;
        const delay = (row / rows) * 1.6 + Math.random() * 1.15;
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.max(W, H) * (0.35 + Math.random() * 0.45);
        targets.push({
          x: W / 2 + Math.cos(angle) * radius,
          y: H / 2 + Math.sin(angle) * radius,
          tx, ty, glyph, r, g, b, delay, size: cellH, seed: Math.random() * 10
        });
      }
    }
    if (!targets.length) { setError("Could not create portrait from this photo."); return; }
    errorBox.textContent = "";
  }

  function typeTerminal() {
    let index = 0;
    terminalText.textContent = "";
    const timer = setInterval(() => {
      if (index >= lines.length) return clearInterval(timer);
      terminalText.textContent += "> " + lines[index++] + "\n";
    }, 320);
  }

  function render(now) {
    if (!started) return;
    ctx.fillStyle = "rgba(5, 6, 8, 0.32)";
    ctx.fillRect(0, 0, W, H);
    const elapsed = (now - startTime) / 1000;
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    for (const p of targets) {
      const t = elapsed - p.delay;
      if (t < 0) continue;
      const ease = Math.min(1, t / 1.25);
      const eased = 1 - Math.pow(1 - ease, 3);
      const jitter = (1 - eased) * 10;
      const x = p.x + (p.tx - p.x) * eased + Math.sin(now * .002 + p.seed) * jitter;
      const y = p.y + (p.ty - p.y) * eased + Math.cos(now * .002 + p.seed) * jitter;
      ctx.globalAlpha = Math.min(1, t / .3);
      const lift = 1.08;
      const red = Math.min(255, Math.round(p.r * lift + 10));
      const green = Math.min(255, Math.round(p.g * lift + 10));
      const blue = Math.min(255, Math.round(p.b * lift + 10));
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.font = `${p.size}px monospace`;
      ctx.shadowColor = "#ffffff"; ctx.shadowBlur = ease < 1 ? 4 : 0;
      ctx.fillText(p.glyph, x, y);
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (elapsed > 6.5) caption.style.opacity = "1";
    const latestArrival = targets.reduce((max, p) => Math.max(max, p.delay + 1.25), 0);
    if (!revealFinished && elapsed > latestArrival + .35) {
      revealFinished = true;
      show(lastSurprise);
    }
    raf = requestAnimationFrame(render);
  }

  photo.onload = () => {
    resizeCanvas();
    welcomeBtn.disabled = false;
  };
  photo.onerror = () => setError("photo.jpg could not be loaded. Keep it in the same folder as the HTML file.");

  welcomeBtn.addEventListener("click", () => {
    hide(welcome);
    show(heartStage);
    resizeHeart();
    heartIndex = 0; heartDone = false;
    heartCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    animateHeart();
  });

  heartNext.addEventListener("click", () => {
    hide(heartStage);
    show(specialStage);
  });

  specialBtn.addEventListener("click", () => {
    hide(specialStage);
    scene.classList.add("active");
    terminal.style.opacity = "1";
    typeTerminal();
    started = true;
    revealFinished = false;
    lastSurprise.classList.add("hidden");
    setTimeout(() => {
      ctx.clearRect(0, 0, W, H);
      startTime = performance.now();
      raf = requestAnimationFrame(render);
    }, 2200);
  });

  lastSurprise.addEventListener("click", () => show(letterModal));
  $("closeLetter").addEventListener("click", () => hide(letterModal));
  letterModal.addEventListener("click", (event) => {
    if (event.target === letterModal) hide(letterModal);
  });

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeHeart();
      resizeCanvas();
      if (started && targets.length) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, W, H);
        startTime = performance.now();
        revealFinished = false;
        hide(lastSurprise);
        raf = requestAnimationFrame(render);
      }
    }, 160);
  });

  resizeHeart();
  resizeCanvas();
  welcomeBtn.disabled = true;
  welcomeBtn.textContent = "PREPARING YOUR SURPRISE...";
})();

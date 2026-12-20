const ASCII_QUALITY = {
  low: { fps: 12, pixels: 1.25, cells: 26000 },
  normal: { fps: 24, pixels: 1.75, cells: 46000 },
  high: { fps: 40, pixels: 2, cells: 72000 },
};
const ASCII_DENSITY = { low: 14, normal: 11, high: 9 };

function asciiEngine(canvas, context) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const systemTheme = matchMedia("(prefers-color-scheme: light)");
  let config;
  let frame;
  let elapsed = 0;
  let lastTime = 0;
  let raf = 0;
  let timer = 0;
  let visible = false;
  let onScreen = false;
  let disposed = false;

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = timer = lastTime = 0;
  }

  function prepare() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || !config) return false;
    const quality = ASCII_QUALITY[config.quality];
    const scale = Math.min(devicePixelRatio || 1, quality.pixels, Math.sqrt(8400000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.textBaseline = "alphabetic";
    const style = getComputedStyle(canvas);
    const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const ratio = config.scene === "wave" ? 1 : 1.22;
    const baseSize = ASCII_DENSITY[config.density] + (config.scene === "wave" ? 1 : 0);
    let size = Math.max(8, baseSize * rootSize / 16);
    const metrics = () => {
      context.font = `${size}px "JetBrains Mono", monospace`;
      return context.measureText("M");
    };
    let font = metrics();
    const count = width * height / (font.width * size * ratio);
    if (count > quality.cells) {
      size *= Math.sqrt(count / quality.cells);
      font = metrics();
    }
    const advance = font.width;
    const lineHeight = size * ratio;
    const ascent = font.actualBoundingBoxAscent ?? size * .8;
    const columns = Math.max(1, Math.floor(width / advance));
    const rows = Math.max(1, Math.floor(height / lineHeight));
    const glyphs = Array.from(config.charset);
    frame = {
      width, height, advance, lineHeight, ascent,
      columns, rows, levels: glyphs.length,
      cells: new Uint8Array(columns * rows),
      depth: new Float32Array(columns * rows),
      glyphs, color: style.color,
    };
    canvas.dataset.columns = columns;
    canvas.dataset.rows = rows;
    return true;
  }

  function draw(timestamp) {
    raf = 0;
    if (!visible || !onScreen || disposed || !config) return;
    if (!frame && !prepare()) return;
    const started = performance.now();
    const animate = !config.paused && !motion.matches;
    if (animate && lastTime) elapsed += Math.min(120, timestamp - lastTime) * config.speed / 1000;
    lastTime = timestamp;

    const { width, height, advance, lineHeight, columns, rows, cells, ascent, glyphs, color } = frame;
    ASCII_SCENES[config.scene](frame, elapsed, config.intensity / 100);
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    const left = (width - columns * advance) / 2;
    const top = (height - rows * lineHeight) / 2 + (lineHeight + ascent) / 2;
    const brightness = config.brightness / 100;
    let last = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const level = cells[row * columns + column];
        if (!level) continue;
        if (level !== last) {
          context.globalAlpha = (.25 + .72 * level / glyphs.length) * brightness;
          last = level;
        }
        context.fillText(glyphs[level - 1], left + column * advance, top + row * lineHeight);
      }
    }

    if (animate) {
      const cost = performance.now() - started;
      const period = 1000 / ASCII_QUALITY[config.quality].fps;
      timer = setTimeout(() => { raf = requestAnimationFrame(draw); }, Math.max(period - cost, cost * .7));
    }
  }

  function invalidate() {
    frame = null;
    stop();
    if (visible && onScreen && !disposed) raf = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    invalidate();
  });
  observer.observe(canvas);
  const resizeObserver = new ResizeObserver(invalidate);
  resizeObserver.observe(canvas);
  motion.addEventListener("change", invalidate);
  systemTheme.addEventListener("change", invalidate);
  document.fonts?.ready.then(invalidate);
  document.addEventListener("motd:appearance", invalidate);

  return {
    configure(next) {
      if (config?.scene !== next.scene) elapsed = 0;
      config = next;
      invalidate();
    },
    setVisible(value) {
      if (visible === value) return;
      visible = value;
      invalidate();
    },
    destroy() {
      disposed = true;
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      motion.removeEventListener("change", invalidate);
      systemTheme.removeEventListener("change", invalidate);
      document.removeEventListener("motd:appearance", invalidate);
    },
  };
}

function createAscii(el) {
  el.classList.add("expandable", "scene");
  el.innerHTML = `
    <div class="panel__head"><h2>ASCII / <span></span></h2>
      <div class="panel__actions"><button type="button" class="btn ascii-pause">Pause</button><button type="button" class="btn ascii-expand">Expand</button></div>
    </div>
    <canvas aria-hidden="true"></canvas>`;
  const title = el.querySelector("h2 span");
  const pause = el.querySelector(".ascii-pause");
  const canvas = el.querySelector("canvas");
  const context = canvas.getContext("2d", { alpha: true });
  const cleanup = motdFullscreen.attach(el, el.querySelector(".ascii-expand"));
  const engine = context ? asciiEngine(canvas, context) : null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let config;

  function updatePause() {
    pause.disabled = motion.matches || !engine;
    pause.textContent = motion.matches ? "Reduced motion" : config?.paused ? "Resume" : "Pause";
  }
  pause.addEventListener("click", () => setAsciiPaused(!config.paused));
  motion.addEventListener("change", updatePause);

  return {
    configure(next) {
      config = next;
      title.textContent = SCENE_NAMES[config.scene];
      el.dataset.height = config.height;
      updatePause();
      engine?.configure(config);
    },
    setVisible: engine?.setVisible,
    destroy() {
      engine?.destroy();
      motion.removeEventListener("change", updatePause);
      cleanup();
    },
  };
}

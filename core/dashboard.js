// Fullscreen is part of the dashboard script so widgets can start in a single load.
const fullscreen = (() => {
  let fallback = null;
  let origin = null;
  let previous = null;
  let pending = false;
  const controls = new Map();
  const current = () => document.fullscreenElement ?? fallback;

  function sync() {
    const panel = current();
    for (const [element, button] of controls) {
      button.textContent = panel === element ? "Collapse" : "Expand";
      button.setAttribute("aria-expanded", String(panel === element));
      element.classList.toggle("is-expanded", panel === element);
    }

    if (panel && panel !== previous) controls.get(panel)?.focus({ preventScroll: true });
    if (!panel && previous) {
      const target = origin?.isConnected ? origin : controls.get(previous);
      target?.focus({ preventScroll: true });
      origin = null;
    }
    previous = panel;
    document.dispatchEvent(new Event("motd:fullscreen"));
  }

  async function exit() {
    if (fallback) {
      fallback = null;
      sync();
    } else if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { sync(); }
    }
  }

  async function toggle(panel) {
    if (!controls.has(panel) || pending) return false;
    if (current()) {
      await exit();
      return true;
    }
    pending = true;
    origin = document.activeElement;
    try {
      if (!document.fullscreenEnabled || !panel.requestFullscreen) throw new Error("Fullscreen unavailable");
      await panel.requestFullscreen();
      sync();
    } catch {
      if (!panel.isConnected || !controls.has(panel)) return false;
      fallback = panel;
      sync();
    } finally {
      pending = false;
    }
    return true;
  }

  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !current()) return;
    event.preventDefault();
    event.stopPropagation();
    exit();
  }, true);

  return {
    current,
    toggle,
    attach(panel, button) {
      controls.set(panel, button);
      button.setAttribute("aria-expanded", "false");
      button.addEventListener("click", () => toggle(panel));
      return () => {
        if (current() === panel) exit();
        controls.delete(panel);
      };
    },
  };
})();

function fetchIntegration(url, { signal, ...options }) {
  const requestSignal = AbortSignal.any && AbortSignal.timeout
    ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : signal;
  return fetch(url, { ...options, signal: requestSignal });
}

// A widget owns its DOM and timers. The dashboard can configure, suspend or remove it.
function timedWidget(render, { interval = () => 0, key = () => "", refreshOnConnect = false } = {}) {
  let settings;
  let visible = false;
  let timer;
  let request;
  let lastKey;
  let frequency;

  function stop() {
    clearInterval(timer);
    request?.abort();
  }

  function update(force = false) {
    if (!visible || !settings) return;
    const nextKey = key(settings);
    const nextFrequency = interval(settings);
    if (!force && nextKey === lastKey && nextFrequency === frequency) return;
    lastKey = nextKey;
    frequency = nextFrequency;
    stop();

    function run() {
      request?.abort();
      request = new AbortController();
      render(settings, request.signal);
    }

    run();
    if (frequency) timer = setInterval(run, frequency);
  }

  return {
    configure(config) { settings = config; },
    update,
    setVisible(value) {
      if (value === visible) return;
      visible = value;
      if (visible) update(true);
      else stop();
    },
    online() { if (refreshOnConnect) update(true); },
    destroy: stop,
  };
}

function createDashboard(container, registry) {
  const active = new Map();
  let modeId;
  let empty;

  function updateVisibility() {
    const expanded = fullscreen.current();
    for (const { element, lifecycle } of active.values()) {
      lifecycle.setVisible?.(!document.hidden && (!expanded || expanded === element));
    }
  }

  function show(mode) {
    const needed = new Set(mode.widgets.map((widget) => widget.type));
    for (const [type, entry] of active) {
      if (needed.has(type)) continue;
      entry.observer?.disconnect();
      entry.lifecycle.destroy?.();
      entry.element.remove();
      active.delete(type);
    }

    if (mode.widgets.length) {
      empty?.remove();
      empty = null;
    } else if (!empty) {
      empty = document.createElement("p");
      empty.className = "grid__empty";
      empty.textContent = "Add widgets from Edit modes.";
      container.append(empty);
    }

    mode.widgets.forEach((widget, index) => {
      const { type, span, tall } = widget;
      let entry = active.get(type);
      if (!entry) {
        const element = document.createElement("section");
        element.className = "panel";
        element.dataset.widget = type;
        element.setAttribute("aria-label", WIDGET_NAMES[type]);
        const lifecycle = registry[type](element);
        const observer = lifecycle.resize && new ResizeObserver(lifecycle.resize);
        observer?.observe(element);
        entry = { element, lifecycle, observer };
        active.set(type, entry);
      }

      const { element, lifecycle } = entry;
      element.style.setProperty("--span", span);
      element.style.setProperty("--rows", tall ? 2 : 1);
      element.style.setProperty("--tablet-span", span === 12 ? 12 : 6);
      const position = container.children[index];
      if (position !== element) container.insertBefore(element, position ?? null);
      const nextConfig = JSON.stringify(widget.config ?? {});
      if (entry.config !== nextConfig) {
        entry.config = nextConfig;
        lifecycle.configure?.(widgetConfig(type, widget.config));
      }
      lifecycle.update?.();
    });

    updateVisibility();
    if (modeId !== mode.id) {
      modeId = mode.id;
      container.dataset.mode = mode.id;
      container.classList.remove("is-entering");
      void container.offsetWidth;
      container.classList.add("is-entering");
    }
  }

  document.addEventListener("visibilitychange", updateVisibility);
  document.addEventListener("motd:fullscreen", updateVisibility);
  window.addEventListener("online", () => {
    for (const { lifecycle } of active.values()) lifecycle.online?.();
  });
  window.addEventListener("offline", () => {
    for (const { lifecycle } of active.values()) lifecycle.online?.();
  });
  return { show };
}

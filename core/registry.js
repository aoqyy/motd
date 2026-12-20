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

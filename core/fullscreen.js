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

const $ = (id) => document.getElementById(id);
let state = loadState();
if (state.preferences.startupMode !== "last") {
  state.preferences.activeMode = state.preferences.startupMode;
}
let data = state.data;

const dashboard = createDashboard($("dashboard"), {
  clock: createClock,
  deadlines: createMilestones,
  ascii: createAscii,
  releases: createReleases,
  activity: createActivity,
  scratchpad: createScratchpad,
  weather: createWeather,
  links: createLinks,
  progress: createProgress,
});

function activeMode() {
  return getMode(state.preferences.activeMode);
}

function renderDashboard(previous) {
  const { theme, scale } = state.preferences;
  if (theme !== previous?.preferences.theme || scale !== previous?.preferences.scale) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty("--interface-scale", scale / 100);
    document.dispatchEvent(new Event("motd:appearance"));
  }
  $("path").textContent = `C:\\${data.name}\\motd`;
  $("demo-badge").hidden = !data.demo;
  if (state.preferences !== previous?.preferences) renderModeButtons();
  dashboard.show(activeMode());
}

function applyState(next, silent = false) {
  const previous = state;
  state = next;
  data = state.data;
  if (!silent) renderDashboard(previous);
}

function commitState(patch, { silent = false, allowUnsaved = false } = {}) {
  const next = { ...state, ...patch };
  let saved = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    if (!allowUnsaved) throw error;
    saved = false;
    console.warn("Could not save the selected MOTD mode", error);
  }
  applyState(next, silent);
  return saved;
}

function editData(change, extra = {}) {
  const own = structuredClone(data);
  const wasDemo = own.demo;
  if (own.demo) {
    own.deadlines = [];
    own.links = [];
    own.github = "";
    own.demo = false;
  }
  change(own);
  commitState({ data: { ...sanitizeData(own), demo: false }, ...extra });
  return wasDemo ? "\n→ demo cleared, this page is yours now" : "";
}

function changeActiveWidgets(change) {
  const modes = structuredClone(state.preferences.modes);
  const mode = modes.find((entry) => entry.id === state.preferences.activeMode);
  change(mode.widgets);
  commitState({ preferences: { ...state.preferences, modes } });
}

function ensureWidget(type) {
  if (!activeMode().widgets.some((widget) => widget.type === type)) {
    changeActiveWidgets((widgets) => widgets.push({ type, span: 6 }));
  }
}

function setAsciiPaused(paused) {
  if (!activeMode().widgets.some((widget) => widget.type === "ascii")) return false;
  try {
    changeActiveWidgets((widgets) => {
      const widget = widgets.find((entry) => entry.type === "ascii");
      widget.config = { ...widget.config, paused };
    });
    return true;
  } catch {
    $("output").textContent = "Could not save your setting. Browser storage may be full or disabled.";
    return false;
  }
}

function connectionStatus() {
  $("connection").textContent = navigator.onLine ? "Local first" : "Offline";
}

window.addEventListener("online", connectionStatus);
window.addEventListener("offline", connectionStatus);
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY && event.newValue !== null) {
    try { applyState(readBackup(JSON.parse(event.newValue), state)); }
    catch (error) { console.warn("Could not read the MOTD 2 update", error); }
  }
});

renderDashboard();
connectionStatus();

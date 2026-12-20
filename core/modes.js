const PRESETS = {
  idle: { name: "Idle", widgets: [
    { type: "clock", span: 6, config: { size: "large", overview: true } },
    { type: "ascii", span: 6, config: { scene: "orbit" } },
    { type: "deadlines", span: 6 },
    { type: "weather", span: 6 },
    { type: "links", span: 12 },
  ] },
  study: { name: "Study", widgets: [
    { type: "deadlines", span: 8, tall: true, config: { size: "large" } },
    { type: "clock", span: 4 },
    { type: "ascii", span: 4, config: { scene: "wave", height: "short", brightness: 100 } },
    { type: "scratchpad", span: 8 },
    { type: "progress", span: 4 },
  ] },
  gaming: { name: "Gaming", widgets: [
    { type: "ascii", span: 8, tall: true, config: { scene: "vortex", height: "tall", quality: "low" } },
    { type: "clock", span: 4 },
    { type: "links", span: 4 },
    { type: "deadlines", span: 12 },
  ] },
  dev: { name: "Dev", widgets: [
    { type: "releases", span: 7, config: { repos: ["aoqyy/motd"] } },
    { type: "ascii", span: 5, config: { scene: "torus" } },
    { type: "clock", span: 4 },
    { type: "activity", span: 8 },
  ] },
};

const WIDGET_NAMES = {
  clock: "World Clock",
  deadlines: "Milestones",
  ascii: "ASCII",
  releases: "Release Radar",
  activity: "GitHub Activity",
  scratchpad: "Scratchpad",
  weather: "Weather",
  links: "Quick Links",
  progress: "Time Progress",
};

const WIDGET_SPANS = [4, 5, 6, 7, 8, 12];
const SCENE_NAMES = {
  orbit: "Orbit", wave: "Wave", vortex: "Vortex", torus: "Torus",
  cube: "Wireframe Cube", terrain: "Terrain", fireflies: "Fireflies",
};

// Shared by storage validation and the widget editor. Widget defaults are per instance.
const WIDGET_FIELDS = {
  clock: {
    size: { label: "Clock size", choices: { compact: "Compact", large: "Large" }, default: "compact" },
    format: { label: "Time format", choices: { "24h": "24-hour", "12h": "12-hour" }, default: "24h" },
    style: { label: "Clock style", choices: { digital: "Digital", flip: "Flip" }, default: "digital" },
    seconds: { label: "Show seconds", default: false },
    overview: { label: "Show milestone and weather overview", default: false },
    zones: { label: "Additional IANA time zones", hint: "One per line. Example: Asia/Tokyo", default: [], max: 5, validate: isTimeZone },
  },
  deadlines: {
    size: { label: "Countdown size", choices: { compact: "Compact", large: "Large" }, default: "compact" },
    count: { label: "Events to display", min: 1, max: 30, default: 6 },
    archive: { label: "Show completed milestones", default: false },
  },
  ascii: {
    scene: { label: "Scene", choices: SCENE_NAMES, default: "orbit" },
    height: { label: "Canvas height", choices: { short: "Short", normal: "Standard", tall: "Tall" }, default: "normal" },
    speed: { label: "Speed", min: 0.25, max: 3, step: 0.05, default: 1 },
    charset: { label: "Characters (dark to bright)", default: ".:-=+*#%@", minLength: 2, maxLength: 24, validate: (value) => /^[ -~]+$/.test(value) },
    density: { label: "Character density", choices: { low: "Open", normal: "Standard", high: "Dense" }, default: "normal" },
    quality: { label: "Quality", choices: { low: "Low · up to 12 fps", normal: "Standard · up to 24 fps", high: "High · up to 40 fps" }, default: "normal" },
    brightness: { label: "Brightness", min: 40, max: 100, default: 95 },
    intensity: { label: "Intensity", min: 0, max: 100, default: 65 },
    paused: { label: "Pause motion", default: false },
  },
  releases: {
    repos: { label: "Public GitHub repositories", hint: "One owner/repository per line", default: [], max: 10, validate: isRepository },
    interval: { label: "Refresh interval", choices: { "30": "30 minutes", "60": "1 hour", "180": "3 hours", "720": "12 hours" }, default: "60" },
    description: { label: "Show release descriptions", default: false },
  },
  activity: {
    username: { label: "GitHub username override", hint: "Leave blank to use Settings", default: "", maxLength: 39, validate: (value) => !value || cleanGithubUser(value) === value },
  },
  scratchpad: {
    lines: { label: "Visible lines", min: 2, max: 16, default: 4 },
  },
  weather: {
    forecast: { label: "Show daily forecast and wind", default: true },
  },
  links: {
    brackets: { label: "Brackets", choices: { default: "Use Settings", "[]": "[link]", "{}": "{link}" }, default: "default" },
  },
};

function isTimeZone(zone) {
  if (!zone || !/^[a-z0-9_+/-]+$/i.test(zone) || zone.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function isRepository(repo) {
  return /^[a-z\d][a-z\d-]{0,38}\/(?!\.{1,2}$)[a-z\d_.-]{1,100}$/i.test(repo);
}

function widgetConfig(type, overrides) {
  const fields = WIDGET_FIELDS[type] ?? {};
  const defaults = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.default]));
  return { ...defaults, ...overrides };
}

function defaultPreferences() {
  const modes = Object.entries(structuredClone(PRESETS)).map(([id, mode]) => ({ id, ...mode }));
  return { theme: "auto", scale: 100, activeMode: "idle", startupMode: "last", modes };
}

function getMode(query) {
  const key = query.trim().toLowerCase();
  return state.preferences.modes.find((mode) =>
    mode.id === key || mode.name.toLowerCase() === key);
}

function selectMode(id) {
  const mode = getMode(id);
  if (!mode) return null;
  const saved = state.preferences.activeMode === mode.id ||
    commitState({ preferences: { ...state.preferences, activeMode: mode.id } }, { allowUnsaved: true });
  return { saved };
}

function renderModeButtons() {
  const bar = $("modes");
  const focused = bar.contains(document.activeElement) ? document.activeElement.dataset.mode : "";
  const buttons = state.preferences.modes.map((mode) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mode-button";
    button.dataset.mode = mode.id;
    button.textContent = mode.name;
    button.setAttribute("aria-pressed", String(mode.id === state.preferences.activeMode));
    button.addEventListener("click", () => {
      try {
        const selection = selectMode(mode.id);
        if (selection?.saved === false) $("output").textContent = "Mode changed for this session. Browser storage is unavailable.";
      } catch (error) {
        console.error("Could not switch MOTD modes", error);
        $("output").textContent = "Could not switch modes.";
      }
    });
    return button;
  });
  bar.replaceChildren(...buttons);
  buttons.find((button) => button.dataset.mode === focused)?.focus();
}

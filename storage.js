const STORAGE_KEY = "motd:v2";
const LEGACY_DATA_KEYS = ["motd:data", "start:data"];
const SCHEMA_VERSION = 2;

const str = (value, max = 200) => typeof value === "string" ? value.trim().slice(0, max) : "";
const list = (value) => Array.isArray(value) ? value : [];
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function cacheLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Cached data is optional when storage is disabled or full.
  }
}

function sanitizeCity(city) {
  const name = str(city?.name, 100);
  if (!name) return { ...DEFAULTS.city };
  const { lat, lon } = city;
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? { name, lat, lon }
    : { name };
}

function sanitizeMilestone(item) {
  const milestone = { date: str(item?.date, 10), title: str(item?.title) };
  const description = str(item?.description, 1000);
  if (description) milestone.description = description;
  if (!DATE_PATTERN.test(milestone.date) || !milestone.title) return null;
  return milestone;
}

function sanitizeData(src) {
  return {
    name: str(src.name, 20) || DEFAULTS.name,
    city: sanitizeCity(src.city),
    deadlines: list(src.deadlines).map(sanitizeMilestone).filter(Boolean),
    links: list(src.links)
      .map((item) => ({ title: str(item?.title, 50), url: safeUrl(str(item?.url, 2000)) }))
      .filter((item) => item.title && item.url),
    prefixes: list(src.prefixes)
      .map((item) => ({ key: str(item?.key, 20).toLowerCase(), url: safeUrl(str(item?.url, 2000)) }))
      .filter((item) => /^[a-z0-9-]+$/.test(item.key) && item.url?.includes("%s")),
    github: cleanGithubUser(str(src.github, 100)),
    linkStyle: src.linkStyle === "{}" ? "{}" : "[]",
  };
}

function freshState() {
  return {
    version: SCHEMA_VERSION,
    data: { ...structuredClone(DEFAULTS), ...structuredClone(DEMO_DATA), demo: true },
    preferences: defaultPreferences(),
    archive: [],
    note: "",
  };
}

function requireValid(condition) {
  if (!condition) throw new Error("Invalid MOTD backup or configuration");
}

function validField(field, value) {
  if (field.choices) return typeof value === "string" && Object.hasOwn(field.choices, value);
  if (Array.isArray(field.default)) {
    return Array.isArray(value) && value.length <= field.max &&
      value.every((item) => typeof item === "string" && field.validate(item));
  }
  if (typeof field.default === "boolean") return typeof value === "boolean";
  if (typeof field.default === "number") {
    return Number.isFinite(value) && value >= field.min && value <= field.max &&
      (field.step != null || Number.isInteger(value));
  }
  return typeof value === "string" && Array.from(value).length >= (field.minLength ?? 0) &&
    Array.from(value).length <= field.maxLength &&
    (!field.validate || field.validate(value)) && !/[\r\n\t]/.test(value);
}

function validatePreferences(raw) {
  requireValid(record(raw) && ["auto", "dark", "light"].includes(raw.theme));
  requireValid([85, 100, 115, 130, 150].includes(raw.scale));
  requireValid(Array.isArray(raw.modes) && raw.modes.length <= 24);
  const ids = new Set();
  const names = new Set();
  const modes = raw.modes.map((mode) => {
    requireValid(record(mode) && typeof mode.id === "string" &&
      (Object.hasOwn(PRESETS, mode.id) || /^custom-[a-z0-9-]{1,60}$/.test(mode.id)) && !ids.has(mode.id));
    const name = str(mode.name, 30);
    requireValid(name && name === mode.name && !/[\r\n\t]/.test(name) && !names.has(name.toLowerCase()));
    // Preset names remain reserved so every preset is always accessible by its terminal ID.
    const key = name.toLowerCase();
    requireValid(!Object.hasOwn(PRESETS, key) || key === mode.id);
    requireValid(key !== "list" && (!key.startsWith("custom-") || key === mode.id));
    ids.add(mode.id);
    names.add(key);
    requireValid(Array.isArray(mode.widgets) && mode.widgets.length <= Object.keys(WIDGET_NAMES).length);
    const types = new Set();
    const widgets = mode.widgets.map((widget) => {
      requireValid(record(widget) && Object.hasOwn(WIDGET_NAMES, widget.type) && !types.has(widget.type));
      requireValid(WIDGET_SPANS.includes(widget.span) && (widget.tall === undefined || typeof widget.tall === "boolean"));
      types.add(widget.type);
      const fields = WIDGET_FIELDS[widget.type] ?? {};
      const config = widget.config ?? {};
      requireValid(record(config) && Object.entries(config).every(([key, value]) =>
        Object.hasOwn(fields, key) && validField(fields[key], value)));
      return { type: widget.type, span: widget.span, tall: Boolean(widget.tall), config };
    });
    return { id: mode.id, name, widgets };
  });
  requireValid(Object.keys(PRESETS).every((id) => ids.has(id)) && ids.has(raw.activeMode));
  requireValid(raw.startupMode === "last" || ids.has(raw.startupMode));
  return { theme: raw.theme, scale: raw.scale, activeMode: raw.activeMode, startupMode: raw.startupMode, modes };
}

function validateBackupData(raw) {
  requireValid(record(raw));
  requireValid(Object.keys(DEFAULTS).some((key) => Object.hasOwn(raw, key)));
  for (const key of ["name", "github", "linkStyle"]) {
    requireValid(raw[key] === undefined || typeof raw[key] === "string");
  }
  requireValid(raw.city === undefined || (record(raw.city) && typeof raw.city.name === "string"));
  requireValid(raw.deadlines === undefined || (Array.isArray(raw.deadlines) &&
    raw.deadlines.every((item) => record(item) && typeof item.date === "string" &&
      DATE_PATTERN.test(item.date) && typeof item.title === "string" && item.title.trim() &&
      (item.description === undefined || typeof item.description === "string"))));
  for (const [key, field] of [["links", "title"], ["prefixes", "key"]]) {
    requireValid(raw[key] === undefined || (Array.isArray(raw[key]) && raw[key].every((item) =>
      record(item) && typeof item[field] === "string" && item[field].trim() &&
      typeof item.url === "string" && safeUrl(item.url) &&
      (key !== "prefixes" || (/^[a-z0-9-]{1,20}$/i.test(item.key.trim()) && item.url.includes("%s"))))));
  }
  return sanitizeData(raw);
}

function readBackup(raw, current) {
  requireValid(record(raw));
  if (raw.version === undefined) {
    return { ...current, data: { ...validateBackupData(raw), demo: false } };
  }
  requireValid(raw.version === SCHEMA_VERSION && record(raw.data) && typeof raw.data.demo === "boolean");
  const storedData = validateBackupData(raw.data);
  const preferences = validatePreferences(raw.preferences);
  requireValid(typeof raw.note === "string" && raw.note.length <= 20000 && Array.isArray(raw.archive));
  const archive = raw.archive.map((item) => {
    const milestone = sanitizeMilestone(item);
    requireValid(milestone && typeof item.completedAt === "string" && Number.isFinite(Date.parse(item.completedAt)));
    return { ...milestone, completedAt: item.completedAt };
  });
  const data = raw.data.demo ? freshState().data : { ...storedData, demo: false };
  return { version: SCHEMA_VERSION, preferences, data, archive, note: raw.note };
}

function loadState() {
  const fresh = freshState();
  const saved = readLocal(STORAGE_KEY);
  if (saved !== null) {
    try {
      return readBackup(saved, fresh);
    } catch (error) {
      console.warn("Could not read the MOTD 2 backup", error);
    }
  }

  for (const key of LEGACY_DATA_KEYS) {
    const legacy = readLocal(key);
    if (!record(legacy)) continue;
    const migrated = { ...fresh, data: { ...sanitizeData(legacy), demo: false } };
    if (saved === null) cacheLocal(STORAGE_KEY, migrated);
    return migrated;
  }
  return fresh;
}

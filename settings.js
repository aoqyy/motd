const settingsEl = $("settings");
const settingsForm = settingsEl.querySelector("form");
const importFile = $("import-file");
const milestoneSettings = $("milestone-settings");
let draftArchive = [];

function settingsStatus(text) {
  $("settings-status").textContent = text;
}

function linesFor(items, a, b) {
  return items.map((item) => `${item[a]} | ${item[b]}`).join("\n");
}

function parseLines(text, key) {
  return text.split("\n").filter((line) => line.trim()).map((line) => {
    const split = line.indexOf("|");
    const name = split > 0 ? line.slice(0, split).trim() : "";
    const url = split > 0 ? safeUrl(line.slice(split + 1)) : null;
    if (!name || !url) throw new Error(`Invalid ${key}: ${line}`);
    if (key === "key" && (!/^[a-z0-9-]{1,20}$/i.test(name) || !url.includes("%s"))) {
      throw new Error(`Invalid prefix: ${line}`);
    }
    return { [key]: name, url };
  });
}

function addMilestoneRow(item = {}) {
  const row = document.createElement("div");
  row.className = "milestone-field";
  row.dataset.originalDate = item.date ?? "";
  row.innerHTML = `
    <div class="settings__columns">
      <label>Title <input data-milestone="title" maxlength="200" required></label>
      <label>Date <input data-milestone="date" placeholder="YYYY-MM-DD" maxlength="10" required></label>
    </div>
    <label>Description <textarea data-milestone="description" rows="2" maxlength="1000"></textarea></label>
    <button class="btn" type="button">Remove milestone</button>`;
  for (const input of row.querySelectorAll("[data-milestone]")) input.value = item[input.dataset.milestone] ?? "";
  row.querySelector("button").addEventListener("click", () => {
    row.remove();
    $("add-milestone").focus();
  });
  milestoneSettings.append(row);
  return row.querySelector("input");
}

function readMilestoneRows() {
  return Array.from(milestoneSettings.children, (row) => {
    const values = Object.fromEntries(Array.from(row.querySelectorAll("[data-milestone]"),
      (input) => [input.dataset.milestone, input.value.trim()]));
    if (!values.title) throw new Error("Every milestone needs a title.");
    if (!calendarDate(values.date) && values.date !== row.dataset.originalDate) {
      throw new Error(`Enter a valid YYYY-MM-DD date for "${values.title}".`);
    }
    return sanitizeMilestone(values);
  }).filter(Boolean);
}

function renderArchive() {
  const archive = $("archive-list");
  archive.replaceChildren();
  if (!draftArchive.length) {
    const row = document.createElement("li");
    row.textContent = "No completed milestones.";
    archive.append(row);
    return;
  }
  [...draftArchive].reverse().forEach((item) => {
    const row = document.createElement("li");
    const label = document.createElement("span");
    const restore = document.createElement("button");
    label.textContent = `${item.title} · ${item.date}`;
    restore.type = "button";
    restore.className = "btn";
    restore.textContent = "Restore";
    restore.addEventListener("click", () => {
      draftArchive.splice(draftArchive.indexOf(item), 1);
      renderArchive();
      addMilestoneRow(item).focus();
    });
    row.append(label, restore);
    archive.append(row);
  });
}

function openSettings() {
  const fields = settingsForm.elements;
  const { preferences } = state;
  fields.theme.value = preferences.theme;
  fields.scale.value = preferences.scale;
  fields.startupMode.replaceChildren(new Option("Last used", "last"), ...preferences.modes.map((mode) =>
    new Option(mode.name, mode.id)));
  fields.startupMode.value = preferences.startupMode;
  fields.username.value = data.demo ? "" : data.name;
  fields.city.value = data.city.name;
  fields.links.value = data.demo ? "" : linesFor(data.links, "title", "url");
  fields.linkStyle.value = data.linkStyle;
  fields.prefixes.value = linesFor(data.prefixes, "key", "url");
  fields.github.value = data.demo ? "" : data.github;
  milestoneSettings.replaceChildren();
  if (!data.demo) data.deadlines.forEach(addMilestoneRow);
  draftArchive = [...state.archive];
  renderArchive();
  $("archive-settings").open = false;
  settingsStatus("");
  settingsEl.showModal();
}

function saveSettings() {
  if (!settingsForm.reportValidity()) return;
  const fields = settingsForm.elements;
  try {
    const city = fields.city.value.trim() || DEFAULTS.city.name;
    const username = fields.username.value.trim();
    const github = fields.github.value.trim();
    if (github && !cleanGithubUser(github)) throw new Error("Enter a valid GitHub username.");
    const deadlines = readMilestoneRows();
    const links = fields.links.value === linesFor(data.links, "title", "url") && !data.demo
      ? data.links : parseLines(fields.links.value, "title");
    const prefixes = fields.prefixes.value === linesFor(data.prefixes, "key", "url")
      ? data.prefixes : parseLines(fields.prefixes.value, "key");
    const profileEdited = username || github || city !== DEFAULTS.city.name || deadlines.length ||
      links.length || prefixes.length || fields.linkStyle.value !== DEFAULTS.linkStyle;
    const nextData = data.demo && !profileEdited ? data : {
      ...sanitizeData({
        name: username, github, deadlines, links, prefixes, linkStyle: fields.linkStyle.value,
        city: city === data.city.name ? data.city : { name: city },
      }),
      demo: false,
    };
    const preferences = validatePreferences({
      ...state.preferences,
      theme: fields.theme.value,
      scale: Number(fields.scale.value),
      startupMode: fields.startupMode.value,
    });
    commitState({ preferences, data: nextData, archive: draftArchive });
    settingsEl.close();
  } catch (error) {
    settingsStatus(error instanceof DOMException ? "Could not save your settings. Check browser storage." : error.message);
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `motd-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  settingsStatus("Backup downloaded.");
}

async function importData() {
  const file = importFile.files[0];
  if (!file) return;
  try {
    const next = readBackup(JSON.parse(await file.text()), state);
    commitState(next);
    settingsEl.close();
    $("output").textContent = "MOTD backup imported.";
  } catch (error) {
    settingsStatus(error instanceof DOMException ? "Could not write the backup to browser storage." :
      "Backup could not be imported. Check the file format, widget settings and URLs.");
  } finally {
    importFile.value = "";
  }
}

function resetSettings() {
  if (!confirm("Reset appearance and modes to their defaults?")) return;
  try {
    commitState({ preferences: defaultPreferences() });
    settingsEl.close();
  } catch {
    settingsStatus("Could not save the default settings.");
  }
}

function resetDashboardData() {
  if (!confirm("Delete dashboard data, completed milestones and the scratchpad, and return to the demo?")) return;
  try {
    commitState(freshState());
    for (const key of LEGACY_DATA_KEYS) localStorage.removeItem(key);
    for (const key of ["start:weather", WEATHER_CACHE_KEY, ACTIVITY_CACHE_KEY, "motd:geocode", RELEASE_CACHE_KEY]) {
      localStorage.removeItem(key);
    }
    settingsEl.close();
  } catch {
    settingsStatus("Could not reset dashboard data.");
  }
}

$("settings-btn").addEventListener("click", openSettings);
$("save-btn").addEventListener("click", saveSettings);
$("add-milestone").addEventListener("click", () => addMilestoneRow().focus());
$("export-btn").addEventListener("click", exportData);
$("import-btn").addEventListener("click", () => importFile.click());
$("reset-btn").addEventListener("click", resetSettings);
$("reset-data-btn").addEventListener("click", resetDashboardData);
importFile.addEventListener("change", importData);

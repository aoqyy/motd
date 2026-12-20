const editor = $("mode-editor");
const modeSelect = $("edit-mode");
const modeName = $("mode-name");
const widgetEditor = $("widget-editor");
const widgetSelect = $("new-widget");
let draftModes;

const editingMode = () => draftModes.find((mode) => mode.id === modeSelect.value);
const editorStatus = (text) => { $("editor-status").textContent = text; };

function editorButton(text, description, clicked) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn";
  button.textContent = text;
  button.setAttribute("aria-label", description);
  button.addEventListener("click", clicked);
  return button;
}

function fieldControl(text, control, hint) {
  const label = document.createElement("label");
  if (control.type === "checkbox") label.className = "settings__check";
  label.append(text, control);
  if (hint) {
    const help = document.createElement("span");
    help.className = "muted";
    help.textContent = hint;
    label.append(help);
  }
  return label;
}

function setOptions(select, choices, value) {
  select.replaceChildren(...choices.map(([key, text]) => new Option(text, key)));
  select.value = value;
}

function widgetSetting(widget, key, field) {
  const current = widget.config?.[key] ?? field.default;
  let control;
  let read;
  if (field.choices) {
    control = document.createElement("select");
    setOptions(control, Object.entries(field.choices), current);
    read = () => control.value;
  } else if (Array.isArray(field.default)) {
    control = document.createElement("textarea");
    control.rows = 3;
    control.value = current.join("\n");
    read = () => control.value.split("\n").map((line) => line.trim()).filter(Boolean);
  } else {
    control = document.createElement("input");
    if (typeof field.default === "boolean") {
      control.type = "checkbox";
      control.checked = current;
      read = () => control.checked;
    } else if (typeof field.default === "number") {
      control.type = "number";
      control.min = field.min;
      control.max = field.max;
      control.step = field.step ?? 1;
      control.value = current;
      control.required = true;
      read = () => control.valueAsNumber;
    } else {
      control.type = "text";
      control.maxLength = field.maxLength;
      control.value = current;
      read = () => control.value;
    }
  }
  control.addEventListener("input", () => {
    const value = read();
    widget.config = { ...widget.config, [key]: value };
    control.setCustomValidity(validField(field, value) ? "" : `Check ${field.label.toLowerCase()}.`);
  });
  return fieldControl(field.label, control, field.hint);
}

function renderWidgetEditor(focusType) {
  const { widgets } = editingMode();
  const previous = new Set(Array.from(widgetEditor.querySelectorAll("details[open]"), (el) => el.dataset.type));
  widgetEditor.replaceChildren(...widgets.map((widget, index) => {
    const title = WIDGET_NAMES[widget.type];
    const panel = document.createElement("details");
    panel.className = "widget-config";
    panel.dataset.type = widget.type;
    panel.open = previous.has(widget.type) || focusType === widget.type;
    const summary = document.createElement("summary");
    summary.textContent = title;
    const actions = document.createElement("div");
    actions.className = "settings__row";
    const move = (direction) => {
      const neighbor = index + direction;
      [widgets[index], widgets[neighbor]] = [widgets[neighbor], widgets[index]];
      renderWidgetEditor(widget.type);
    };
    const up = editorButton("Up", `Move ${title} up`, () => move(-1));
    const down = editorButton("Down", `Move ${title} down`, () => move(1));
    up.disabled = index === 0;
    down.disabled = index === widgets.length - 1;
    actions.append(up, down, editorButton("Remove", `Remove ${title}`, () => {
      widgets.splice(index, 1);
      renderWidgetEditor();
      widgetSelect.focus();
    }));

    const layout = document.createElement("div");
    layout.className = "settings__columns";
    const width = document.createElement("select");
    const spanNames = { 4: "One third", 5: "Five columns", 6: "Half", 7: "Seven columns", 8: "Two thirds", 12: "Full width" };
    setOptions(width, WIDGET_SPANS.map((span) => [span, spanNames[span]]), widget.span);
    width.addEventListener("input", () => { widget.span = Number(width.value); });
    const rows = document.createElement("select");
    setOptions(rows, [["1", "One row"], ["2", "Two rows"]], widget.tall ? "2" : "1");
    rows.addEventListener("input", () => { widget.tall = rows.value === "2"; });
    layout.append(fieldControl("Width", width), fieldControl("Height in desktop layout", rows));

    const options = document.createElement("div");
    options.className = "settings__columns widget-fields";
    for (const [key, field] of Object.entries(WIDGET_FIELDS[widget.type] ?? {})) {
      options.append(widgetSetting(widget, key, field));
    }
    panel.append(summary, layout, options, actions);
    return panel;
  }));
  const available = Object.entries(WIDGET_NAMES).filter(([type]) =>
    !widgets.some((widget) => widget.type === type));
  const next = available.some(([type]) => type === widgetSelect.value) ? widgetSelect.value : available[0]?.[0];
  setOptions(widgetSelect, available, next);
  widgetSelect.disabled = available.length === 0;
  $("add-widget").disabled = available.length === 0;
  if (focusType) widgetEditor.querySelector(`[data-type="${focusType}"] summary`)?.focus();
}

function showModeEditor(id) {
  setOptions(modeSelect, draftModes.map((mode) => [mode.id, mode.name || "Untitled"]), id);
  const mode = editingMode();
  modeName.value = mode.name;
  widgetEditor.replaceChildren();
  renderWidgetEditor();
  const preset = Object.hasOwn(PRESETS, id);
  $("reset-mode").disabled = !preset;
  $("delete-mode").disabled = preset;
  $("new-mode").disabled = $("duplicate-mode").disabled = draftModes.length >= 24;
  editorStatus("");
}

function newEditorMode(copy) {
  if (draftModes.length >= 24) return;
  const base = copy ? `${copy.name.slice(0, 24)} copy` : "New mode";
  let name = base;
  let number = 2;
  while (draftModes.some((mode) => mode.name.toLowerCase() === name.toLowerCase())) {
    const suffix = ` ${number++}`;
    name = base.slice(0, 30 - suffix.length) + suffix;
  }
  const id = `custom-${crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)}`;
  draftModes.push({ id, name, widgets: copy ? structuredClone(copy.widgets) : [] });
  showModeEditor(id);
  modeName.select();
  modeName.focus();
}

function saveEditor() {
  const preferences = state.preferences;
  const invalid = widgetEditor.querySelector(":is(input, select, textarea):invalid");
  if (invalid) {
    invalid.closest("details").open = true;
    invalid.reportValidity();
    return;
  }
  try {
    const startupMode = draftModes.some((mode) => mode.id === preferences.startupMode) ? preferences.startupMode : "last";
    const next = validatePreferences({ ...preferences, modes: draftModes, activeMode: modeSelect.value, startupMode });
    commitState({ preferences: next });
    editor.close();
  } catch (error) {
    editorStatus(error instanceof DOMException ? "Could not save your modes. Check browser storage." :
      "Check mode names and widget settings. Names must be unique, and preset names and “list” are reserved.");
  }
}

$("edit-mode-btn").addEventListener("click", () => {
  draftModes = structuredClone(state.preferences.modes);
  showModeEditor(state.preferences.activeMode);
  editor.showModal();
});
modeSelect.addEventListener("change", () => showModeEditor(modeSelect.value));
modeName.addEventListener("input", () => {
  editingMode().name = modeName.value.trim().replace(/\s+/g, " ");
  modeSelect.selectedOptions[0].textContent = editingMode().name || "Untitled";
});
$("new-mode").addEventListener("click", () => newEditorMode());
$("duplicate-mode").addEventListener("click", () => newEditorMode(editingMode()));
$("delete-mode").addEventListener("click", () => {
  const index = draftModes.indexOf(editingMode());
  if (Object.hasOwn(PRESETS, draftModes[index].id)) return;
  draftModes.splice(index, 1);
  showModeEditor(draftModes[Math.max(0, index - 1)].id);
  modeSelect.focus();
});
$("reset-mode").addEventListener("click", () => {
  const mode = editingMode();
  Object.assign(mode, structuredClone(PRESETS[mode.id]));
  showModeEditor(mode.id);
});
$("add-widget").addEventListener("click", () => {
  const type = widgetSelect.value;
  if (!type) return;
  editingMode().widgets.push({ type, span: 6 });
  renderWidgetEditor(type);
});
$("save-mode").addEventListener("click", saveEditor);

const HISTORY_KEY = "motd:history";
const HISTORY_MAX = 50;
const DEFAULT_ENGINE = "g";

// %s is replaced with the encoded query
const BUILTIN_ENGINES = {
  g:   "https://www.google.com/search?q=%s",
  gh:  "https://github.com/search?q=%s",
  yt:  "https://www.youtube.com/results?search_query=%s",
  w:   "https://en.wikipedia.org/w/index.php?search=%s",
  r:   "https://www.reddit.com/search/?q=%s",
  ani: "https://anilist.co/search/anime?search=%s",
};

const HELP = `search    g gh yt w r ani <query>      e.g. yt lofi
open      <link name> | <url>          e.g. github, vk.com
add       <YYYY-MM-DD | +days> <title> e.g. add +3 report
done      <title>                      remove a deadline
undo                                   bring back the last removed deadline
prefix    list | add <key> <url> | rm <key>
                                       e.g. prefix add so https://stackoverflow.com/search?q=%s
activity  <github username>            show your contribution grid
weather   <city>                       change city
name      <name>                       change your name
mode      [list | <name>]              list or switch modes
widget    list                         list widgets in this mode
fullscreen [ascii | clock]             expand the ASCII scene or clock
ascii     pause | resume               control ASCII motion in this mode
settings                               open settings
clear                                  clear this output
anything else searches google · ↑↓ history · tab or → accepts hint · ctrl+enter opens in a new tab`;

const cmdInput = document.getElementById("cmd");
const ghost = document.getElementById("cmd-ghost");
const output = document.getElementById("output");

let history = loadHistory();
let historyPos = history.length;

function loadHistory() {
  const saved = readLocal(HISTORY_KEY) ?? readLocal("start:history");
  return list(saved).filter((entry) => typeof entry === "string").slice(-HISTORY_MAX);
}

function pushHistory(line) {
  if (history[history.length - 1] !== line) history.push(line);
  history = history.slice(-HISTORY_MAX);
  cacheLocal(HISTORY_KEY, history);
  historyPos = history.length;
}

function print(text) {
  output.textContent = text;
}

// last line of defense: never navigate to anything but http(s)
function go(url, newTab) {
  const safe = safeUrl(url);
  if (!safe) {
    print("✗ blocked: only http(s) links can be opened");
    return;
  }
  if (newTab) {
    window.open(safe, "_blank", "noopener");
    print("→ opened in a new tab");
  } else {
    location.href = safe;
  }
}

// built-in engines with the user's prefixes on top, so a custom one can override "g"
function engines() {
  const custom = data.prefixes.map((p) => [p.key.toLowerCase(), p.url]);
  return { ...BUILTIN_ENGINES, ...Object.fromEntries(custom) };
}

function isCustomPrefix(key) {
  return data.prefixes.some((p) => p.key.toLowerCase() === key);
}

function searchUrl(engine, query) {
  return engines()[engine].replace("%s", encodeURIComponent(query));
}

// "vk.com", "github.com/aoqyy", "https://..." but not "hello world"
function looksLikeUrl(text) {
  return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(text);
}

const COMMANDS = {
  help: () => HELP,
  clear: () => "",
  cls: () => "",

  settings() {
    openSettings();
    return "";
  },

  add(args) {
    const [when, ...rest] = args;
    const title = rest.join(" ").slice(0, 200);
    if (!when || !title) return "✗ usage: add <YYYY-MM-DD | +days> <title>";

    const date = /^\+\d+$/.test(when) ? daysFromNow(Number(when.slice(1))) : when;
    if (!calendarDate(date)) return `✗ bad date: ${when}`;

    const note = editData((own) => own.deadlines.push({ date, title }));
    return `✓ added "${title}" · ${whenText(daysLeft(date, new Date()))}${note}`;
  },

  done(args) {
    const query = args.join(" ").toLowerCase();
    if (!query) return "✗ usage: done <title>";
    if (data.demo) return "✗ these are demo deadlines, add your own with add";

    const exact = data.deadlines.filter((d) => d.title.toLowerCase() === query);
    const matches = exact.length
      ? exact
      : data.deadlines.filter((d) => d.title.toLowerCase().includes(query));

    if (!matches.length) return `✗ no deadline matching "${query}"`;
    if (matches.length > 1) return `✗ which one? ${matches.map((d) => d.title).join(", ")}`;

    const removed = matches[0];
    const index = data.deadlines.indexOf(removed);
    const archive = [...state.archive, { ...removed, completedAt: new Date().toISOString() }];
    editData((own) => own.deadlines.splice(index, 1), { archive });
    return `✓ done: ${removed.title} · undo to bring it back`;
  },

  undo() {
    const { completedAt, ...restored } = state.archive.at(-1) ?? {};
    if (!completedAt) return "✗ nothing to undo";

    editData((own) => own.deadlines.push(restored), { archive: state.archive.slice(0, -1) });
    const more = state.archive.length ? ` · ${state.archive.length} more to undo` : "";
    return `✓ restored "${restored.title}" · ${whenText(daysLeft(restored.date, new Date()))}${more}`;
  },

  prefix(args) {
    const [action = "list", rawKey, url] = args;
    const key = rawKey?.toLowerCase();

    if (action === "list") {
      return Object.entries(engines())
        .map(([k, u]) => `${k.padEnd(6)} ${u}${isCustomPrefix(k) ? "   *custom" : ""}`)
        .join("\n");
    }

    if (action === "add") {
      if (!key || !url) return "✗ usage: prefix add <key> <url with %s>";
      if (!/^[a-z0-9-]{1,20}$/.test(key)) return "✗ key can only have 1–20 letters, digits and -";
      if (Object.hasOwn(COMMANDS, key)) return `✗ "${key}" is a command`;
      if (!url.includes("%s") || !safeUrl(url)) return "✗ url must be http(s) and contain %s";

      const note = editData((own) => {
        own.prefixes = own.prefixes.filter((p) => p.key.toLowerCase() !== key);
        own.prefixes.push({ key, url: safeUrl(url) });
      });
      const overrides = Object.hasOwn(BUILTIN_ENGINES, key) ? " (overrides built-in)" : "";
      return `✓ ${key} → ${url}${overrides}${note}`;
    }

    if (action === "rm") {
      if (!key) return "✗ usage: prefix rm <key>";
      if (!isCustomPrefix(key)) {
        return Object.hasOwn(BUILTIN_ENGINES, key) ? `✗ "${key}" is built in` : `✗ no prefix "${key}"`;
      }
      editData((own) => { own.prefixes = own.prefixes.filter((p) => p.key.toLowerCase() !== key); });
      const restored = Object.hasOwn(BUILTIN_ENGINES, key) ? ", built-in restored" : "";
      return `✓ removed ${key}${restored}`;
    }

    return "✗ usage: prefix [list | add <key> <url> | rm <key>]";
  },

  activity(args) {
    if (!args.length) {
      return data.github ? `→ @${data.github}` : "✗ usage: activity <github username>";
    }
    const user = cleanGithubUser(args[0]);
    if (!user) return `✗ not a github username: ${args[0]}`;

    const note = editData((own) => { own.github = user; });
    ensureWidget("activity");
    return `→ loading activity for @${user}${note}`;
  },

  weather(args) {
    const city = args.join(" ").slice(0, 100);
    if (!city) return `→ ${data.city.name}`;

    const note = editData((own) => { own.city = { name: city }; });
    ensureWidget("weather");
    return `→ loading weather for ${city}${note}`;
  },

  name(args) {
    const name = args.join(" ").slice(0, 20);
    if (!name) return "✗ usage: name <name>";

    const note = editData((own) => { own.name = name; });
    return `✓ hi, ${name}.${note}`;
  },

  mode(args) {
    const query = args.join(" ");
    if (!query || query.toLowerCase() === "list") {
      return state.preferences.modes.map((mode) =>
        `${mode.id === activeMode().id ? ">" : " "} ${mode.name}`).join("\n");
    }
    const selection = selectMode(query);
    if (!selection) return `✗ unknown mode: ${query}`;
    return `→ ${activeMode().name}${selection.saved ? "" : " · for this session"}`;
  },

  widget(args) {
    if (args[0] !== "list") return "✗ usage: widget list";
    return activeMode().widgets.map(({ type }) => WIDGET_NAMES[type]).join("\n") || "No widgets in this mode";
  },

  ascii(args) {
    if (!["pause", "resume"].includes(args[0])) return "✗ usage: ascii pause | resume";
    if (!activeMode().widgets.some((widget) => widget.type === "ascii")) return "✗ add ASCII in Edit modes";
    return setAsciiPaused(args[0] === "pause") ? `→ ASCII ${args[0] === "pause" ? "paused" : "resumed"}` : "✗ could not save";
  },

  fullscreen(args) {
    const target = args[0] ?? (activeMode().widgets.some((widget) => widget.type === "ascii") ? "ascii" : "clock");
    if (!["ascii", "clock"].includes(target)) return "✗ usage: fullscreen [ascii | clock]";
    const panel = document.querySelector(`[data-widget="${target}"]`);
    if (!panel) return `✗ add ${WIDGET_NAMES[target]} in Edit modes`;
    motdFullscreen.toggle(panel);
    return "";
  },
};

function run(line, newTab) {
  const input = line.trim();
  if (!input) return;
  pushHistory(input);

  const [head, ...args] = input.split(/\s+/);
  const key = head.toLowerCase();

  const existingPrefix = isCustomPrefix(key) && args.length && (
    (key === "mode" && args[0].toLowerCase() !== "list" && !getMode(args.join(" "))) ||
    (key === "ascii" && !["pause", "resume"].includes(args[0])) ||
    (key === "fullscreen" && !["ascii", "clock"].includes(args[0])) ||
    (key === "widget" && args[0] !== "list")
  );
  if (Object.hasOwn(COMMANDS, key) && !existingPrefix) {
    try { print(COMMANDS[key](args)); }
    catch (error) {
      console.warn("MOTD command failed", error);
      print("✗ could not apply the command. Check browser storage and try again.");
    }
    return;
  }

  if (Object.hasOwn(engines(), key) && args.length) {
    go(searchUrl(key, args.join(" ")), newTab);
    return;
  }

  const link = data.links.find((l) => l.title.toLowerCase() === input.toLowerCase());
  if (link) {
    go(link.url, newTab);
    return;
  }

  if (looksLikeUrl(input)) {
    go(input, newTab);
    return;
  }

  go(searchUrl(DEFAULT_ENGINE, input), newTab);
}

// full-line suggestions for what is typed so far
function completions(value) {
  const lower = value.toLowerCase();

  if (lower.startsWith("mode ")) {
    return ["mode list", ...state.preferences.modes.map((mode) => `mode ${mode.name}`)]
      .filter((entry) => entry.toLowerCase().startsWith(lower));
  }

  if (lower.startsWith("done ")) {
    return data.deadlines
      .map((d) => `done ${d.title}`)
      .filter((s) => s.toLowerCase().startsWith(lower));
  }

  if (lower.startsWith("prefix ")) {
    const options = [
      "prefix list",
      "prefix add ",
      ...data.prefixes.map((p) => `prefix rm ${p.key}`),
    ];
    return options.filter((s) => s.startsWith(lower));
  }

  if (/\s/.test(value)) return [];

  const words = [
    ...Object.keys(COMMANDS).filter((c) => c !== "cls"),
    ...Object.keys(engines()),
    ...data.links.map((l) => l.title),
  ];
  return words.filter((w) => w.toLowerCase().startsWith(lower));
}

// best single guess: latest matching history entry first, then completions
function suggestion(value) {
  if (!value) return "";
  const lower = value.toLowerCase();
  const longer = (s) => s.length > value.length && s.toLowerCase().startsWith(lower);

  for (let i = history.length - 1; i >= 0; i--) {
    if (longer(history[i])) return history[i];
  }
  return completions(value).find(longer) ?? "";
}

function updateGhost() {
  const value = cmdInput.value;
  const hint = suggestion(value);

  // hide when the caret isn't at the end or the text is scrolled
  const atEnd = cmdInput.selectionStart === value.length;
  if (!hint || !atEnd || cmdInput.scrollLeft > 0) {
    ghost.replaceChildren();
    return;
  }

  const typed = document.createElement("span");
  typed.className = "cmd-ghost__typed";
  typed.textContent = value;
  ghost.replaceChildren(typed, hint.slice(value.length));
}

function acceptHint() {
  const hint = suggestion(cmdInput.value);
  if (!hint) return false;
  cmdInput.value = hint;
  updateGhost();
  return true;
}

function complete() {
  const options = [...new Set(completions(cmdInput.value))];
  acceptHint();
  print(options.length > 1 ? options.join("   ") : "");
}

cmdInput.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if (e.key === "Enter") {
    e.preventDefault();
    const line = cmdInput.value;
    cmdInput.value = "";
    updateGhost();
    run(line, e.ctrlKey || e.metaKey);
  } else if (e.key === "Tab" && cmdInput.value) {
    if (!e.shiftKey && (suggestion(cmdInput.value) || completions(cmdInput.value).length > 1)) {
      e.preventDefault();
      complete();
    }
  } else if (e.key === "ArrowRight" && cmdInput.selectionStart === cmdInput.value.length) {
    if (acceptHint()) e.preventDefault();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (historyPos > 0) cmdInput.value = history[--historyPos];
    updateGhost();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    historyPos = Math.min(history.length, historyPos + 1);
    cmdInput.value = history[historyPos] ?? "";
    updateGhost();
  } else if (e.key === "Escape") {
    cmdInput.value = "";
    updateGhost();
    print("");
  }
});

cmdInput.addEventListener("input", updateGhost);
cmdInput.addEventListener("click", updateGhost);
cmdInput.addEventListener("blur", () => ghost.replaceChildren());
cmdInput.addEventListener("focus", updateGhost);

// typing anywhere on the page goes to the terminal
document.addEventListener("keydown", (e) => {
  if (motdFullscreen.current() || document.querySelector("dialog[open]")) return;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.target.closest?.("input, textarea, select, button, a, summary, [contenteditable]")) return;
  if (e.key.length !== 1 || e.key === " ") return;
  e.preventDefault();
  cmdInput.focus();
  cmdInput.setRangeText(e.key, cmdInput.selectionStart, cmdInput.selectionEnd, "end");
  updateGhost();
});

if (matchMedia("(pointer: fine)").matches) cmdInput.focus({ preventScroll: true });

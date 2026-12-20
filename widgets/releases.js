const RELEASE_CACHE_KEY = "motd:releases";
const RELEASE_LIMIT_KEY = "motd:releases:retry";
const releaseDateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

async function fetchRelease(repo, signal) {
  const res = await fetchIntegration(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" },
    signal,
  });
  if (res.status === 404) return null;
  if (res.status === 403 || res.status === 429) {
    const now = Date.now();
    const retry = Math.max(now + 60000,
      (Number(res.headers.get("x-ratelimit-reset")) || 0) * 1000,
      now + (Number(res.headers.get("retry-after")) || 0) * 1000);
    cacheLocal(RELEASE_LIMIT_KEY, retry);
    throw new Error("GitHub rate limit · retry later");
  }
  if (!res.ok) throw new Error("GitHub unavailable");
  const json = await res.json();
  const version = str(json.tag_name, 120);
  if (!version || !Number.isFinite(Date.parse(json.published_at))) throw new Error("Invalid release response");
  return {
    version,
    title: str(json.name) || version,
    date: json.published_at,
    description: str(json.body, 450),
  };
}

function createReleases(el) {
  el.innerHTML = `<h2>Release Radar</h2><p class="muted" hidden></p><ul class="releases"></ul>`;
  const message = el.querySelector("p");
  const rows = el.querySelector("ul");

  function show(row, repo, release, note, description) {
    const header = document.createElement("div");
    const name = document.createElement("a");
    name.href = `https://github.com/${repo}`;
    name.textContent = repo;
    header.append(name);
    row.replaceChildren(header);
    if (release && typeof release.version === "string" && Number.isFinite(Date.parse(release.date))) {
      const version = document.createElement("a");
      version.className = "release-version";
      version.textContent = release.version;
      version.href = `https://github.com/${repo}/releases/tag/${encodeURIComponent(release.version)}`;
      header.append(version);
      const details = document.createElement("p");
      details.textContent = `${release.title} · ${releaseDateFormat.format(new Date(release.date))}`;
      row.append(details);
      if (description && release.description) {
        const summary = document.createElement("p");
        summary.className = "release-description";
        summary.textContent = release.description;
        row.append(summary);
      }
    }
    if (note) {
      const status = document.createElement("p");
      status.className = "muted";
      status.textContent = note;
      row.append(status);
    }
  }

  const interval = (config) => Number(config.interval) * 60000;
  return timedWidget(async (config, signal) => {
    const repos = [...new Map(config.repos.map((repo) => [repo.toLowerCase(), repo])).values()];
    const cache = readLocal(RELEASE_CACHE_KEY) ?? {};
    const entries = repos.map((repo) => {
      const row = document.createElement("li");
      const saved = cache[repo.toLowerCase()];
      const fresh = saved && Date.now() - saved.time < interval(config);
      const note = !navigator.onLine ? (saved ? "Cached · offline" : "Offline · releases unavailable") :
        fresh ? (saved.release ? "" : "No published release or repository unavailable") :
          saved ? "Cached · refreshing…" : "Loading…";
      show(row, repo, saved?.release, note, config.description);
      return { repo, row, saved, fresh };
    });
    message.hidden = repos.length > 0;
    message.textContent = "Add public repositories in Edit modes.";
    rows.replaceChildren(...entries.map((entry) => entry.row));
    if (!navigator.onLine) return;

    for (const { repo, row, saved, fresh } of entries) {
      if (signal.aborted) return;
      if (fresh) continue;
      const blocked = readLocal(RELEASE_LIMIT_KEY) > Date.now();
      if (blocked) {
        show(row, repo, saved?.release, saved ? "Cached · GitHub rate limit" : "GitHub rate limit · retry later", config.description);
        continue;
      }
      try {
        const release = await fetchRelease(repo, signal);
        if (signal.aborted) return;
        const latestCache = readLocal(RELEASE_CACHE_KEY) ?? {};
        latestCache[repo.toLowerCase()] = { time: Date.now(), release };
        const recent = Object.entries(latestCache).sort((a, b) => b[1].time - a[1].time).slice(0, 60);
        cacheLocal(RELEASE_CACHE_KEY, Object.fromEntries(recent));
        show(row, repo, release, release ? "" : "No published release or repository unavailable", config.description);
      } catch {
        if (signal.aborted) return;
        const rateLimited = readLocal(RELEASE_LIMIT_KEY) > Date.now();
        const failure = rateLimited ? "GitHub rate limit" : "Update unavailable";
        show(row, repo, saved?.release, saved ? `Cached · ${failure.toLowerCase()}` : failure, config.description);
      }
    }
  }, { interval, key: JSON.stringify, refreshOnConnect: true });
}

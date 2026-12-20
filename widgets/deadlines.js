function calendarDate(value) {
  if (!DATE_PATTERN.test(value)) return null;
  const day = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+day) && day.toISOString().slice(0, 10) === value ? day : null;
}

function daysLeft(date, now) {
  const target = calendarDate(date);
  if (!target) return NaN;
  // Compare calendar days instead of local midnights, which may be 23 or 25 hours apart.
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  return (target - today) / 86400000;
}

function whenText(days) {
  if (Number.isNaN(days)) return "invalid date";
  if (days < 0) return `overdue · ${-days}d`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `${days} days`;
}

const milestoneDateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function milestoneRow(item, now) {
  const row = document.createElement("li");
  const details = document.createElement("div");
  const title = document.createElement("span");
  const date = document.createElement("time");
  const when = document.createElement("span");
  const days = daysLeft(item.date, now);
  row.className = item.completedAt || days < 0 ? "past" : days <= 3 ? "urgent" : "";
  title.className = "milestone-title";
  title.textContent = item.title;
  date.dateTime = item.date;
  const day = calendarDate(item.date);
  date.textContent = day ? milestoneDateFormat.format(day) : item.date;
  details.append(title, date);
  if (item.description) {
    const description = document.createElement("p");
    description.className = "milestone-description";
    description.textContent = item.description;
    details.append(description);
  }
  when.className = "milestone-when";
  when.textContent = item.completedAt ? "completed" : whenText(days);
  row.append(details, when);
  return row;
}

function createMilestones(el) {
  el.innerHTML = `<h2>Milestones</h2><p class="muted" hidden>Add a milestone in Settings.</p><ul class="milestones"></ul>`;
  const listEl = el.querySelector("ul");
  const message = el.querySelector("p");
  return timedWidget((config) => {
    el.dataset.size = config.size;
    const now = new Date();
    const chronological = [...data.deadlines].sort((a, b) => a.date.localeCompare(b.date));
    const upcoming = chronological.filter((item) => daysLeft(item.date, now) >= 0);
    const other = chronological.filter((item) => !(daysLeft(item.date, now) >= 0));
    const items = [...upcoming, ...other].slice(0, config.count);
    if (config.archive) items.push(...state.archive.slice(-config.count).reverse());
    message.hidden = items.length > 0;
    listEl.replaceChildren(...items.map((item) => milestoneRow(item, now)));
  }, {
    interval: () => 60000,
    key: (config) => JSON.stringify([config, data.deadlines, config.archive ? state.archive : null]),
  });
}

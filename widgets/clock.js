function greeting(hour) {
  if (hour < 5 || hour >= 23) return "good night";
  if (hour < 12) return "good morning";
  if (hour < 18) return "good afternoon";
  return "good evening";
}

function createClock(el) {
  el.classList.add("expandable");
  el.innerHTML = `
    <div class="panel__head"><h2>Local time</h2><div class="panel__actions"><button type="button" class="btn">Expand</button></div></div>
    <div class="clock-display">
      <div class="clock-face"><time class="sr-only"></time><span class="clock-digits" aria-hidden="true"></span><span class="clock-period" aria-hidden="true"></span></div>
      <p class="clock-date"></p>
      <p class="clock-hello muted"></p>
      <p class="clock-overview muted" hidden></p>
      <ul class="clock-zones"></ul>
    </div>`;
  const digits = el.querySelector(".clock-digits");
  const clockTime = el.querySelector("time");
  const period = el.querySelector(".clock-period");
  const date = el.querySelector(".clock-date");
  const hello = el.querySelector(".clock-hello");
  const overview = el.querySelector(".clock-overview");
  const zones = el.querySelector(".clock-zones");
  const dateFormat = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" });
  const cleanup = motdFullscreen.attach(el, el.querySelector("button"));
  let formatters;
  let previous = "";
  let overviewMinute;
  let overviewData;
  let overviewOnline;

  function render(config) {
    const now = new Date();
    const parts = formatters[0].formatToParts(now);
    const time = parts.filter((part) => part.type !== "dayPeriod").map((part) => part.value).join("").trim();
    const marker = parts.find((part) => part.type === "dayPeriod")?.value ?? "";
    const stamp = `${time}${marker}:${now.toDateString()}:${data.name}`;
    const minute = Math.floor(+now / 60000);
    if (config.overview && (overviewMinute !== minute || overviewData !== data || overviewOnline !== navigator.onLine)) {
      const city = knownWeatherCity(data.city);
      const forecast = readWeatherCache(city);
      const due = data.deadlines.filter((item) => daysLeft(item.date, now) === 0).length;
      const next = [...data.deadlines].sort((a, b) => a.date.localeCompare(b.date))
        .find((item) => daysLeft(item.date, now) > 0);
      const cached = forecast && (!navigator.onLine || Date.now() - forecast.time >= WEATHER_TTL);
      overview.textContent = [
        forecast ? `${deg(forecast.weather.temp)} · ${city.name}${cached ? " (cached)" : ""}` : "",
        due ? `${due} due today` : "Nothing due today",
        next ? `Next: ${next.title} · ${whenText(daysLeft(next.date, now))}` : "",
      ].filter(Boolean).join(" / ");
      overviewMinute = minute;
      overviewData = data;
      overviewOnline = navigator.onLine;
    }
    if (previous === stamp) return;
    previous = stamp;

    if (digits.children.length !== time.length) digits.replaceChildren(...Array.from(time, () => document.createElement("span")));
    Array.from(digits.children).forEach((character, i) => {
      if (character.textContent === time[i]) return;
      character.textContent = time[i];
      character.className = /\d/.test(time[i]) ? "clock-digit" : "clock-separator";
      if (el.dataset.style === "flip" && character.className === "clock-digit" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        character.getAnimations().forEach((animation) => animation.cancel());
        character.animate([{ transform: "rotateX(-65deg)", opacity: .5 }, { transform: "rotateX(0)", opacity: 1 }],
          { duration: 330, easing: "ease-out" });
      }
    });
    clockTime.textContent = marker ? `${time} ${marker}` : time;
    clockTime.dateTime = now.toISOString();
    period.textContent = marker;
    date.textContent = dateFormat.format(now);
    hello.textContent = `${greeting(now.getHours())}, ${data.name}.`;
    Array.from(zones.children).forEach((row, i) => {
      row.lastElementChild.textContent = formatters[i + 1].format(now);
    });
  }

  const lifecycle = timedWidget(render, {
    interval: () => 1000,
    key: (config) => JSON.stringify([config, data.name, config.overview ? [data.city, data.deadlines] : null]),
    refreshOnConnect: true,
  });
  return {
    ...lifecycle,
    configure(config) {
      el.dataset.size = config.size;
      el.dataset.style = config.style;
      el.classList.toggle("clock--seconds", config.seconds);
      overview.hidden = !config.overview;
      const options = { hour: "2-digit", minute: "2-digit", hourCycle: config.format === "12h" ? "h12" : "h23" };
      if (config.seconds) options.second = "2-digit";
      formatters = [new Intl.DateTimeFormat("en-GB", options), ...config.zones.map((timeZone) =>
        new Intl.DateTimeFormat("en-GB", { ...options, timeZone }))];
      zones.replaceChildren(...config.zones.map((zone) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = zone.replaceAll("_", " ");
        row.append(label, document.createElement("span"));
        return row;
      }));
      previous = "";
      lifecycle.configure(config);
    },
    destroy() {
      lifecycle.destroy();
      cleanup();
    },
  };
}

const LINK_STYLES = ["[]", "{}"];

// "github.com" -> "https://github.com"; anything that isn't http(s) is dropped
function safeUrl(raw) {
  const input = typeof raw === "string" ? raw.trim() : "";
  if (!input || /[\s\u0000-\u001f]/.test(input)) return null;
  const explicit = /^[a-z][a-z\d+.-]*:/i.test(input);
  const hostAndPort = /^(?:localhost|[\w-]+(?:\.[\w-]+)+):\d+(?:[/?#]|$)/i.test(input);
  if (explicit && !hostAndPort && !/^https?:\/\//i.test(input)) return null;
  const url = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function initLinks(el) {
  el.innerHTML = `<h2>links</h2><nav class="links"></nav>`;
}

function renderLinks(el, data) {
  const nav = el.querySelector(".links");
  const [open, close] = LINK_STYLES.includes(data.linkStyle) ? data.linkStyle : "[]";
  const links = data.links
    .map((l) => ({ title: l.title, href: safeUrl(l.url) }))
    .filter((l) => l.href);

  if (!links.length) {
    nav.innerHTML = `<span class="muted">// empty, add some in [settings]</span>`;
    return;
  }

  nav.replaceChildren(...links.map(({ title, href }) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = `${open}${title}${close}`;
    return a;
  }));
}

function createLinks(el) {
  initLinks(el);
  return timedWidget((config) => {
    const linkStyle = config.brackets === "default" ? data.linkStyle : config.brackets;
    renderLinks(el, { links: data.links, linkStyle });
  }, { key: (config) => JSON.stringify([config, data.links, data.linkStyle]) });
}

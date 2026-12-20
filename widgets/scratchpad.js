function createScratchpad(el) {
  el.innerHTML = `<h2>Scratchpad</h2><textarea aria-label="Scratchpad note" maxlength="20000" placeholder="Write a note…"></textarea>
    <p class="muted" role="status"></p>`;
  const note = el.querySelector("textarea");
  const status = el.querySelector("p");
  note.value = state.note;
  note.addEventListener("input", () => {
    try {
      commitState({ note: note.value }, { silent: true });
      status.textContent = "";
    } catch {
      status.textContent = "Could not save your note. Browser storage may be full or disabled.";
    }
  });
  return {
    configure(config) { note.rows = config.lines; },
    update() { if (note.value !== state.note && document.activeElement !== note) note.value = state.note; },
  };
}

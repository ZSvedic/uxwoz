// Copy buttons (KPM014): one click puts an issue's text on the clipboard, for pasting into the chat.
const COPY_ICON = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4">' +
  '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5V9A1.5 1.5 0 0 0 4 10.5h1.5"/></svg>';

function copyButton(text, label) {
  const b = document.createElement("span");
  b.className = "copy";
  b.setAttribute("role", "button");
  b.tabIndex = 0;
  b.dataset.copy = text;
  b.title = "Copy " + label;
  b.setAttribute("aria-label", b.title);
  b.innerHTML = COPY_ICON;
  return b;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  const a = document.createElement("textarea");          // the old way, for when the page is not focused
  a.value = text;
  a.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.append(a);
  a.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) {}
  a.remove();
  return ok;
}

// A blank line goes in front, so the text lands on its own line when pasted.
async function copyFrom(b) {
  const ok = await copyText("\n" + b.dataset.copy);
  b.querySelector(".copied")?.remove();
  const hint = document.createElement("span");
  hint.className = "copied" + (ok ? "" : " bad");
  hint.textContent = ok ? "Copied" : "Copy failed";
  b.append(hint);
  setTimeout(() => hint.classList.add("fade"), 900);
  setTimeout(() => hint.remove(), 1500);
}

for (const kind of ["click", "keydown"]) {
  document.addEventListener(kind, e => {
    const b = e.target.closest && e.target.closest(".copy");
    if (!b || (kind === "keydown" && e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();                                    // a copy icon on a card does not open the card
    e.stopPropagation();
    copyFrom(b);
  }, true);
}

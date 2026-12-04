// talk.js: the words on screen. A small prompt over someone you can talk to, the dialogue box at the bottom (one line
// per tap, letters running in quickly), and a short note at the top ("This way to ... (coming later)"). No imports.
export function makeTalk(parent) {
  const css = `
.tk-prompt{position:fixed;transform:translate(-50%,-100%);padding:4px 12px 5px;border-radius:14px;background:rgba(29,22,38,.78);
  border:1px solid rgba(231,185,106,.7);color:#f3e8d6;font:15px Georgia,'Iowan Old Style',serif;pointer-events:none;z-index:8;
  opacity:0;transition:opacity .2s;white-space:nowrap}
.tk-prompt.on{opacity:1}
.tk-prompt:after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:rgba(231,185,106,.7)}
.tk-box{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(92vw,620px);
  min-height:104px;padding:12px 18px 16px;border-radius:14px;background:linear-gradient(rgba(36,27,48,.93),rgba(24,18,33,.95));
  border:1px solid rgba(231,185,106,.55);box-shadow:0 6px 24px rgba(0,0,0,.45);color:#f3e8d6;z-index:9;display:none;
  font:17px/1.42 Georgia,'Iowan Old Style',serif;-webkit-user-select:none;user-select:none;touch-action:none}
.tk-box.on{display:block}
.tk-name{color:#e7b96a;font-size:15px;letter-spacing:.04em;margin-bottom:4px}
.tk-more{position:absolute;right:14px;bottom:8px;color:#e7b96a;font-size:13px;animation:tkb 1s ease-in-out infinite}
@keyframes tkb{50%{transform:translateY(3px);opacity:.6}}
.tk-note{position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:88vw;padding:8px 16px;
  border-radius:16px;background:rgba(29,22,38,.82);border:1px solid rgba(243,232,214,.3);color:#f3e8d6;text-align:center;
  font:15px Georgia,'Iowan Old Style',serif;z-index:8;opacity:0;transition:opacity .35s;pointer-events:none}
.tk-note.on{opacity:1}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const prompt = document.createElement('div'); prompt.className = 'tk-prompt';
  const box = document.createElement('div'); box.className = 'tk-box'; box.innerHTML = '<div class="tk-name"></div><div class="tk-line"></div><div class="tk-more">▼</div>';
  const note = document.createElement('div'); note.className = 'tk-note';
  parent.append(prompt, box, note);
  const nameEl = box.children[0], lineEl = box.children[1], moreEl = box.children[2];

  let lines = null, i = 0, shown = 0, full = '', onEnd = null, noteT = 0;
  const open = () => !!lines;
  function start(name, ls, end) { lines = ls; i = 0; onEnd = end; nameEl.textContent = name; box.classList.add('on'); prompt.classList.remove('on'); setLine(); }
  function setLine() { full = lines[i]; shown = 0; lineEl.textContent = ''; moreEl.style.visibility = 'hidden'; }
  // a tap: finish the line if it is still running in, else the next line, else close
  function next() {
    if (!lines) return false;
    if (shown < full.length) { shown = full.length; lineEl.textContent = full; moreEl.style.visibility = 'visible'; return true; }
    i++;
    if (i >= lines.length) { lines = null; box.classList.remove('on'); const f = onEnd; onEnd = null; if (f) f(); return true; }
    setLine(); return true;
  }
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); next(); });
  function update(dt) {
    if (lines && shown < full.length) {
      shown = Math.min(full.length, shown + dt * 48);
      lineEl.textContent = full.slice(0, Math.floor(shown));
      if (shown >= full.length) moreEl.style.visibility = 'visible';
    }
    if (noteT > 0) { noteT -= dt; if (noteT <= 0) note.classList.remove('on'); }
  }
  // the prompt over someone's head: x, y in screen pixels, or null to hide it
  function showPrompt(text, x, y) {
    if (text == null || lines) { prompt.classList.remove('on'); return; }
    if (prompt.textContent !== text) prompt.textContent = text;
    prompt.style.left = x + 'px'; prompt.style.top = y + 'px'; prompt.classList.add('on');
  }
  function say(text, secs = 2.8) { note.textContent = text; note.classList.add('on'); noteT = secs; }
  return { start, next, update, open, showPrompt, say, get line() { return lines ? lines[i] : null; }, box, prompt, note };
}

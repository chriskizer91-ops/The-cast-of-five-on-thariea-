// The airship call: pushing hard against the wind brings up one small prompt, "Call the airship?". For now it only
// shows the prompt and reports the choice (the airship slip does the flight). Kept small: one line, two buttons.
const CSS = `
#edgeCall{position:fixed;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 64px);transform:translate(-50%,-6px);z-index:7;
  display:flex;align-items:center;gap:8px;padding:5px 6px 5px 14px;border-radius:22px;background:rgba(20,8,30,.72);
  border:1px solid rgba(240,201,122,.45);font:italic 600 16px var(--serif,Georgia,serif);color:#fff3df;text-shadow:0 1px 4px #000;
  opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;white-space:nowrap}
#edgeCall.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#edgeCall button{min-width:44px;height:32px;padding:0 12px;border-radius:16px;border:1px solid rgba(240,201,122,.55);
  background:rgba(42,18,54,.85);font:600 15px var(--serif,Georgia,serif);color:#f0c97a;font-style:normal}
#edgeCall button.no{color:#d9cce6;border-color:rgba(255,255,255,.22)}
#edgeCall button:focus-visible{outline:2px solid #f0c97a}
@media (max-width:600px){#edgeCall{top:calc(max(12px,env(safe-area-inset-top)) + 160px)}} /* on a phone: below the little map */`;

export class AirshipPrompt {
  constructor() {
    if (!document.getElementById('edgeCallCss')) { const s = document.createElement('style'); s.id = 'edgeCallCss'; s.textContent = CSS; document.head.appendChild(s); }
    const el = this.el = document.createElement('div'); el.id = 'edgeCall'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Call the airship?');
    el.innerHTML = '<span>Call the airship?</span><button class="yes" type="button">Yes</button><button class="no" type="button">Not now</button>';
    document.body.appendChild(el);
    this.open = false; this.onChoice = null;
    const pick = yes => e => { e.preventDefault(); e.stopPropagation(); this.choose(yes); };
    for (const [c, y] of [['.yes', true], ['.no', false]]) { const b = el.querySelector(c); b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', pick(y)); }
    // keys while it is open: Y or Enter for yes, N for not now
    addEventListener('keydown', e => { if (!this.open) return; if (e.code === 'KeyY' || e.code === 'Enter') this.choose(true); else if (e.code === 'KeyN') this.choose(false); });
  }
  show() { if (this.open) return; this.open = true; this.el.classList.add('on'); }
  hide() { this.open = false; this.el.classList.remove('on'); }
  choose(yes) { if (!this.open) return; this.hide(); if (this.onChoice) this.onChoice(yes); }
}

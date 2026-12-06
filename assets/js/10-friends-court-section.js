/* Friends Court: full section (tab between Room Court and Mess Court) + High Court appeal. Self-contained. */
(() => {
const KEY = 'roomco_friends_cases_v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = n => Math.max(0, Math.min(100, Math.round(+n || 50)));
const pick = a => a[Math.floor(Math.random() * a.length)];
const CATS = [['🔊', 'Noise'], ['💸', 'Paise'], ['🍜', 'Khaana'], ['👕', 'Cheez udhaari'], ['👻', 'Ghosting'], ['🧹', 'Safai'], ['🎮', 'Wifi/Gaming']];
const MOODS = [['warden', '👮 Strict Warden'], ['senior', '😎 Chill Senior'], ['savage', '🔥 Savage']];
const WAIT = ['Judge dono ki chat history padh rahe hain…', 'Gawah ko chai pilayi ja rahi hai…', 'Seen-zone ka forensic chal raha hai…', 'Hathoda polish ho raha hai…'];
const APWAIT = ['High Court ki file Justice Chai-wala tak pahunchi…', 'Peshkar chai laane gaya hai…', 'Appeal ka vazan nap rahe hain…'];
let cases = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })();
let st = { cat: 'Noise', mood: 'savage', cur: null, appealer: 0 };
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(cases.slice(0, 30))); } catch {} };

/* ---------- offline fallback (always tells you WHY) ---------- */
function offlineTrial(p) {
  const A = 30 + Math.floor(Math.random() * 41);
  return { blameA: A, headline: `${p.category} ka mamla: dono ne kaand kiya`,
    ruling: `Court ne dono sides suni. ${A >= 50 ? p.a : p.b} thoda zyada galat hai, par ${A >= 50 ? p.b : p.a} bhi saint nahi hai.`,
    sentences: [`${A >= 50 ? p.a : p.b} ek chai sponsor karega.`, 'Dono 24 ghante tak ek dusre ko "bhai" bolenge.', 'Agli baar GC mein pehle poochna, phir court aana.'],
    meme: pick(['"Dosti ka court, chai ka sulah." ☕', '"Bhai tu mera bhai hai, bas ye ek case hai." 💀']) };
}
function offlineAppeal(p) {
  const prior = p.prior, r = Math.random(), toApp = p.appellantIdx === 0 ? -1 : 1;
  let outcome, A = prior.blameA, line;
  if (r < .3) { outcome = 'upheld'; line = 'Lower court ka faisla barkaraar. Appeal mein dum nahi tha.'; }
  else if (r < .6) { outcome = 'reduced'; A += toApp * 15; line = 'Saza thodi kam. Appeal mein thoda point tha.'; }
  else if (r < .8) { outcome = 'overturned'; A = 100 - A; line = 'Faisla palat diya gaya! Lower court ki class lagegi.'; }
  else { outcome = 'frivolous'; A -= toApp * 10; line = 'Faltu appeal! Time waste karne ka jurmana laga.'; }
  return { outcome, blameA: clamp(A), ruling: `${line} High Court ka faisla antim hai.`,
    sentences: outcome === 'frivolous' ? [`${p.appellant} 3 logon ko chai pilayega.`] : ['Saza wahi, bas ab shikayat band.'],
    meme: '"Supreme Chai Bench has left the chat." ⚖️' };
}

async function ask(p, fallback) {
  try {
    const r = await fetch('/api/friends-judge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' from /api/friends-judge');
    const j = await r.json();
    if (!j.ok) throw new Error(j.reason || 'unknown');
    return { data: j.data, ai: true };
  } catch (e) { return { data: fallback(p), ai: false, why: e.message }; }
}

/* ---------- UI ---------- */
const CSS = `
#view-friends .fc-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;align-items:start}
@media(max-width:860px){#view-friends .fc-grid{grid-template-columns:1fr}}
#view-friends .fc-box{display:flex;flex-direction:column;gap:16px}
#view-friends .fc-bar{display:flex;height:18px;border-radius:99px;overflow:hidden;border:2px solid var(--ink,#1a1433)}
#view-friends .fc-bar i{display:block;transition:width .9s cubic-bezier(.2,.9,.3,1.2)}
#view-friends .fc-a{background:var(--lime,#c8f23a)}#view-friends .fc-b{background:var(--pink,#ff3d8b)}
#view-friends .fc-lab{display:flex;justify-content:space-between;font-weight:800;margin-top:6px}
#view-friends .fc-stamp{display:inline-block;font:800 22px 'Bricolage Grotesque',sans-serif;border:3px solid var(--pink,#ff3d8b);color:var(--pink,#ff3d8b);padding:2px 12px;border-radius:8px;transform:rotate(-4deg)}
#view-friends .fc-stamp.hc{border-color:var(--ink,#1a1433);color:var(--ink,#1a1433);background:var(--sun,#ffd23f)}
#view-friends .fc-why{font-size:13px;font-weight:700;color:var(--muted,#6b6785)}
#view-friends .fc-hc{border:3px dashed var(--ink,#1a1433);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;background:rgba(255,210,63,.18)}
#view-friends .fc-think{text-align:center;padding:36px 12px;display:none}
#view-friends .fc-think .bigemo{font-size:56px;display:inline-block;animation:fcbang .5s infinite alternate}
@keyframes fcbang{to{transform:rotate(-25deg) translateY(6px)}}
#view-friends .fc-shake{animation:fcshake .5s}
@keyframes fcshake{25%{transform:translateX(-6px) rotate(-1deg)}75%{transform:translateX(6px) rotate(1deg)}}
#view-friends .fc-hist{display:flex;flex-direction:column;gap:8px}
#view-friends .fc-hist button{text-align:left;cursor:pointer;font:inherit;font-weight:700;padding:10px 12px;border:2px solid var(--ink,#1a1433);border-radius:12px;background:#fff}
@media(prefers-reduced-motion:reduce){#view-friends *{animation:none!important;transition:none!important}}`;

function build() {
  if ($('#view-friends')) return;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const tabs = $('nav.tabs'), messTab = tabs && $('[data-tab="mess"]', tabs), messView = $('#view-mess');
  if (tabs) {
    const t = document.createElement('a'); t.className = 'tab'; t.href = '#friends'; t.dataset.tab = 'friends'; t.textContent = '🤝 Friends Court';
    messTab ? tabs.insertBefore(t, messTab) : tabs.appendChild(t);
  }
  const sec = document.createElement('section'); sec.className = 'view'; sec.id = 'view-friends'; sec.style.display = 'none';
  sec.innerHTML = `<div class="wrap"><div class="court-head"><div>
<div class="eyebrow">Court no. 2.5 · Yaar-yaar ke jhagde</div><h1>Friends Court 🤝</h1>
<p>Doston ka scene? Dono side likho. Faisla na jame to High Court mein appeal karo (sirf ek baar!).</p></div></div>
<div class="fc-grid"><form class="card panel fc-box" id="fcForm" autocomplete="off">
<div class="two"><div class="field"><label class="label" for="fcA">Tum</label><input class="input" id="fcA" maxlength="20" value="Aditya"></div>
<div class="field"><label class="label" for="fcB">Dost</label><input class="input" id="fcB" maxlength="20" placeholder="e.g. Ankush"></div></div>
<div class="field"><span class="label">Jurm</span><div class="chips" id="fcCats"></div></div>
<div class="field"><label class="label" for="fcSA">Teri side</label><textarea class="textarea" id="fcSA" placeholder="Kya hua?"></textarea></div>
<div class="vs">VS</div>
<div class="field"><label class="label" for="fcSB">Uski side</label><textarea class="textarea" id="fcSB" placeholder="Wo kya bolta hai?"></textarea></div>
<div class="field"><span class="label">Judge ka mood</span><div class="seg" id="fcMoods"></div></div>
<button class="btn" type="submit">🔨 Court shuru karo</button><div class="fc-why" id="fcErr"></div></form>
<div class="fc-box"><div class="card panel" id="fcOut"><p class="fc-why">Verdict yahan aayega. Pehle case file karo 👈</p></div>
<div class="card panel"><h2 class="section-title">Purane cases 📂</h2><div class="fc-hist" id="fcHist"></div></div></div></div></div>`;
  messView ? messView.parentNode.insertBefore(sec, messView) : $('main').appendChild(sec);
  $('#fcCats').innerHTML = CATS.map(([e, n]) => `<button type="button" class="chip" data-c="${n}" aria-pressed="${n === st.cat}">${e} ${n}</button>`).join('');
  $('#fcMoods').innerHTML = MOODS.map(([k, n]) => `<button type="button" data-m="${k}" aria-pressed="${k === st.mood}">${n}</button>`).join('');
  $('#fcCats').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; st.cat = b.dataset.c; [...$('#fcCats').children].forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#fcMoods').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; st.mood = b.dataset.m; [...$('#fcMoods').children].forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#fcForm').onsubmit = onTrial;
  $('#fcHist').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; st.cur = cases.find(c => c.id == b.dataset.id); render(); };
  renderHist();
  routing();
}

function thinking(msgs) {
  const out = $('#fcOut'); let i = 0;
  out.innerHTML = `<div class="fc-think" style="display:block"><div class="bigemo">🔨</div><p id="fcMsg">${msgs[0]}</p></div>`;
  return setInterval(() => { const m = $('#fcMsg'); if (m) m.textContent = msgs[++i % msgs.length]; }, 1100);
}

async function onTrial(e) {
  e.preventDefault();
  const a = $('#fcA').value.trim() || 'Tum', b = $('#fcB').value.trim(), sa = $('#fcSA').value.trim(), sb = $('#fcSB').value.trim();
  if (!b || sa.length < 5 || sb.length < 5) { $('#fcErr').textContent = 'Dost ka naam aur dono sides likho (kam se kam 5 akshar).'; return; }
  $('#fcErr').textContent = '';
  const p = { stage: 'trial', a, b, sideA: sa, sideB: sb, category: st.cat, mood: st.mood };
  const t = thinking(WAIT);
  const [res] = await Promise.all([ask(p, offlineTrial), new Promise(r => setTimeout(r, 2200))]);
  clearInterval(t);
  const v = res.data; v.blameA = clamp(v.blameA);
  st.cur = { id: Date.now(), p, verdict: v, ai: res.ai, why: res.why, appeal: null };
  cases.unshift(st.cur); persist(); render(true); renderHist();
}

const bar = (A, a, b) => `<div class="fc-bar" role="img" aria-label="${esc(a)} ${A}%, ${esc(b)} ${100 - A}%"><i class="fc-a" style="width:${A}%"></i><i class="fc-b" style="width:${100 - A}%"></i></div><div class="fc-lab"><span>${esc(a)} ${A}%</span><span>${esc(b)} ${100 - A}%</span></div>`;
const list = s => `<ol class="sentences">${(s || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;

function render(shake) {
  const c = st.cur; if (!c) return;
  const { a, b } = c.p, v = c.verdict, ap = c.appeal;
  const warn = c.ai ? '' : `<div class="fc-why">AI judge unavailable, offline ruling di gayi. Reason: ${esc(c.why || 'unknown')}</div>`;
  let h = `<div class="fc-box${shake ? ' fc-shake' : ''}"><span class="fc-stamp">LOWER COURT</span><div class="v-head">${esc(v.headline)}</div>${bar(v.blameA, a, b)}
<p class="quote">${esc(v.ruling)}</p><div><div class="label">Saza</div>${list(v.sentences)}</div><div class="meme-line">${esc(v.meme || '')}</div>${warn}`;
  if (ap) {
    h += `<span class="fc-stamp hc">HIGH COURT: ${esc(String(ap.result.outcome).toUpperCase())}</span><div class="label">Appeal by ${esc(ap.by)}: "${esc(ap.reason)}"</div>
${bar(clamp(ap.result.blameA), a, b)}<p class="quote">${esc(ap.result.ruling)}</p>${list(ap.result.sentences)}<div class="meme-line">${esc(ap.result.meme || '')}</div>
${ap.ai ? '' : `<div class="fc-why">High Court offline. Reason: ${esc(ap.why || 'unknown')}</div>`}<div class="fc-why">Final order. Aur appeal nahi ho sakti. 🔒</div>`;
  } else {
    h += `<div class="fc-hc"><b>⚖️ High Court mein appeal</b><div class="seg" id="fcWho"><button type="button" data-w="0" aria-pressed="${st.appealer === 0}">${esc(a)} appeal kare</button><button type="button" data-w="1" aria-pressed="${st.appealer === 1}">${esc(b)} appeal kare</button></div>
<textarea class="textarea" id="fcReason" placeholder="Kyun lagta hai faisla galat hai? (weak appeal = jurmana 😈)"></textarea><button class="btn sun sm" id="fcAppeal" type="button">⚖️ Appeal file karo</button><small class="fc-why">Sirf ek appeal. High Court ka faisla antim.</small></div>`;
  }
  h += `<div class="v-actions"><button class="btn sun sm" id="fcCopy" type="button">📋 Group pe bhejo</button><a class="btn lime sm" href="#wheel">🎡 Saza wheel</a></div></div>`;
  $('#fcOut').innerHTML = h;
  const who = $('#fcWho'); if (who) who.onclick = e => { const x = e.target.closest('[data-w]'); if (!x) return; st.appealer = +x.dataset.w; [...who.children].forEach(y => y.setAttribute('aria-pressed', y === x)); };
  const ab = $('#fcAppeal'); if (ab) ab.onclick = onAppeal;
  $('#fcCopy').onclick = () => {
    const f = ap ? ap.result : v, A = clamp(f.blameA);
    const txt = `⚖️ Friends Court\n${a} vs ${b} (${c.p.category})\n${a} ${A}% | ${b} ${100 - A}%\n${f.ruling}\nSaza: ${(f.sentences || []).join(' / ')}${ap ? '\n(High Court ka antim faisla)' : ''}`;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => ($('#fcCopy').textContent = '✅ Copy ho gaya'), () => prompt('Copy karo:', txt));
  };
}

async function onAppeal() {
  const c = st.cur, reason = $('#fcReason').value.trim();
  if (reason.length < 5) { $('#fcReason').focus(); $('#fcReason').placeholder = 'Kuch to likho, my lord ko batana padega!'; return; }
  const idx = st.appealer, by = idx ? c.p.b : c.p.a;
  const p = { ...c.p, stage: 'appeal', prior: c.verdict, appellant: by, appellantIdx: idx, reason };
  const t = thinking(APWAIT);
  const [res] = await Promise.all([ask(p, offlineAppeal), new Promise(r => setTimeout(r, 2600))]);
  clearInterval(t);
  c.appeal = { by, reason, result: res.data, ai: res.ai, why: res.why };
  persist(); render(true); renderHist();
}

function renderHist() {
  $('#fcHist').innerHTML = cases.length ? cases.slice(0, 8).map(c => `<button type="button" data-id="${c.id}">${esc(c.p.a)} vs ${esc(c.p.b)} · ${esc(c.p.category)} ${c.appeal ? '· ⚖️ appealed' : ''}</button>`).join('') : '<p class="fc-why">Abhi koi case nahi. Sab dost abhi tak shaant hain 🕊️</p>';
}

/* Fallback router: shows/hides #view-friends even if 04-routing.js does not know this tab */
function routing() {
  const sec = $('#view-friends');
  const sync = () => {
    const on = location.hash === '#friends';
    document.querySelectorAll('main > .view').forEach(v => { if (v !== sec) v.style.display = on ? 'none' : ''; });
    sec.style.display = on ? 'block' : 'none';
    document.querySelectorAll('nav.tabs .tab').forEach(t => { const me = t.dataset.tab === 'friends'; if (on) t.classList.toggle('active', me); t.setAttribute('aria-current', on && me ? 'page' : 'false'); });
    if (on) window.scrollTo(0, 0);
  };
  addEventListener('hashchange', sync); sync();
}
build();
})();

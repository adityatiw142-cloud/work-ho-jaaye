const crypto = require('crypto');
const RU = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const RT = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const SECRET = process.env.AUTH_SECRET || crypto.createHash('sha256').update(String(RT)).digest('hex');
const PREF = process.env.GEMINI_MODEL || '';
const h = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex');
const clean = s => { s = String(s || '').trim().toLowerCase(); return /^[a-z0-9_]{3,16}$/.test(s) ? s : ''; };
const clamp = n => Math.max(0, Math.min(100, Math.round(+n || 50)));
const pick = a => a[Math.floor(Math.random() * a.length)];

async function R(...c) {
  const x = await fetch(RU, { method: 'POST', headers: { Authorization: 'Bearer ' + RT }, body: JSON.stringify(c) });
  const j = await x.json();
  if (j.error) throw new Error('Redis: ' + j.error);
  return j.result;
}
const getJ = async k => { const v = await R('GET', k); return v ? JSON.parse(v) : null; };
const setJ = (k, o) => R('SET', k, JSON.stringify(o));

let GOOD = null;
const GURL = 'https://generativelanguage.googleapis.com/v1beta/';
async function tmo(url, opt, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opt, signal: ctl.signal }); } finally { clearTimeout(t); }
}
async function candidates(key) {
  const out = [];
  if (GOOD) out.push(GOOD);
  if (PREF) out.push(PREF.replace(/^models\//, ''));
  try {
    const r = await tmo(GURL + 'models?pageSize=200', { headers: { 'x-goog-api-key': key } }, 2500);
    if (r.ok) {
      const j = await r.json();
      const score = x => (/preview|exp/.test(x) ? 2 : 0) + (/lite/.test(x) ? 0 : 1);
      const ms = (j.models || [])
        .filter(m => /flash/.test(m.name) && !/image|tts|live|audio|embed|robot|computer/.test(m.name) && (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace('models/', ''))
        .sort((x, y) => (score(x) - score(y)) || (y > x ? 1 : -1));
      out.push(...ms);
    }
  } catch (e) {}
  out.push('gemini-flash-latest');
  return [...new Set(out)].slice(0, 3);
}
const call = (m, prompt, key, cfg, ms) => tmo(`${GURL}models/${m}:generateContent`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
  body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: cfg })
}, ms);
async function gem(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY missing on Vercel');
  const end = Date.now() + 24000;
  let last = 'no Gemini model worked';
  for (const m of await candidates(key)) {
    const ms = Math.min(12000, end - Date.now());
    if (ms < 2500) break;
    const base = { responseMimeType: 'application/json', temperature: 1, maxOutputTokens: 900 };
    let r;
    try {
      r = await call(m, prompt, key, { ...base, thinkingConfig: { thinkingBudget: 0 } }, ms);
      if (r.status === 400) r = await call(m, prompt, key, base, Math.max(2500, Math.min(12000, end - Date.now())));
    } catch (e) { last = `${m}: ${e.name === 'AbortError' ? 'timeout' : e.message}`; continue; }
    if (r.ok) {
      const j = await r.json();
      const txt = (j?.candidates?.[0]?.content?.parts?.[0]?.text || '').replace(/```json|```/g, '').trim();
      try { const o = JSON.parse(txt); GOOD = m; return o; }
      catch (e) { last = `${m}: JSON parse failed`; continue; }
    }
    last = `Gemini ${r.status} (${m}): ${(await r.text()).slice(0, 120)}`;
    if (![404, 429, 503].includes(r.status)) break;
  }
  throw new Error(last);
}

const trialP = c => `You are the judge of a funny Indian hostel friends court. Language: Hinglish. Mood: ${c.mood}.
Case type: ${c.cat}. ${c.a} (plaintiff) says: "${c.sideA}". ${c.b} (defendant) says: "${c.sideB}".
Return ONLY JSON: {"blameA":0-100 int (plaintiff's share of blame),"headline":"short funny title","ruling":"2 sentences","sentences":["3 silly but harmless punishments"],"meme":"one-liner"}`;
const appealP = (c, by, reason) => `You are the High Court judge (Justice Chai-wala) of a funny Indian hostel court. Hinglish. Mood: ${c.mood}.
Case: ${c.a} (plaintiff) vs ${c.b} (defendant), type ${c.cat}. Lower court ruling: ${JSON.stringify(c.verdict)}.
${by} appeals: "${reason}".
Pick outcome: upheld | reduced | overturned | frivolous (frivolous = weak appeal, appellant gets extra blame).
Return ONLY JSON: {"outcome":"...","blameA":0-100 int (plaintiff's share after appeal),"ruling":"2 sentences","sentences":["2-3 punishments"],"meme":"one-liner"}`;

const offT = c => {
  const A = 30 + Math.floor(Math.random() * 41), w = A >= 50 ? c.a : c.b, l = A >= 50 ? c.b : c.a;
  return { blameA: A, headline: `${c.cat} ka mamla: dono ne kaand kiya`,
    ruling: `Court ne dono sides suni. @${w} thoda zyada galat hai, par @${l} bhi saint nahi hai.`,
    sentences: [`@${w} ek chai sponsor karega.`, 'Dono 24 ghante tak ek dusre ko "bhai" bolenge.', 'Agli baar GC mein pehle poochna, phir court aana.'],
    meme: pick(['"Dosti ka court, chai ka sulah." ☕', '"Bhai tu mera bhai hai, bas ye ek case hai." 💀']) };
};
const offA = (c, by) => {
  const r = Math.random(), toApp = by === c.a ? -1 : 1; let o, A = c.verdict.blameA, line;
  if (r < .3) { o = 'upheld'; line = 'Lower court ka faisla barkaraar. Appeal mein dum nahi tha.'; }
  else if (r < .6) { o = 'reduced'; A += toApp * 15; line = 'Saza thodi kam. Appeal mein thoda point tha.'; }
  else if (r < .8) { o = 'overturned'; A = 100 - A; line = 'Faisla palat diya gaya! Lower court ki class lagegi.'; }
  else { o = 'frivolous'; A -= toApp * 10; line = 'Faltu appeal! Time waste karne ka jurmana laga.'; }
  return { outcome: o, blameA: clamp(A), ruling: `${line} High Court ka faisla antim hai.`,
    sentences: o === 'frivolous' ? [`@${by} 3 logon ko chai pilayega.`] : ['Saza wahi, bas ab shikayat band.'],
    meme: '"Supreme Chai Bench has left the chat." ⚖️' };
};

async function rule(c) {
  try { c.verdict = await gem(trialP(c)); c.ai = true; delete c.why; }
  catch (e) { c.verdict = offT(c); c.ai = false; c.why = e.message; }
  c.verdict.blameA = clamp(c.verdict.blameA); c.status = 'judged';
}
const C = async id => { const c = await getJ('fc:c:' + String(id).replace(/[^a-z0-9]/gi, '')); if (!c) throw new Error('Case nahi mila'); return c; };
async function state(me) {
  const u = await getJ('fc:u:' + me);
  const ids = await R('LRANGE', 'fc:uc:' + me, 0, 29);
  const cases = (await Promise.all(ids.map(i => getJ('fc:c:' + i)))).filter(Boolean);
  return { me, friends: u.friends, cases };
}

const A = {
  async signup(b) {
    const n = clean(b.name), pin = String(b.pin || '');
    if (!n) throw new Error('Username 3-16 chars: a-z, 0-9, _');
    if (!/^\d{4}$/.test(pin)) throw new Error('PIN 4 digit ka hona chahiye');
    if (await getJ('fc:u:' + n)) throw new Error('Ye username le liya gaya hai');
    await setJ('fc:u:' + n, { name: n, ph: h('p:' + n + pin), friends: [] });
    return { name: n, token: h('t:' + n) };
  },
  async login(b) {
    const n = clean(b.name), u = n && await getJ('fc:u:' + n);
    if (!u || u.ph !== h('p:' + n + String(b.pin || ''))) throw new Error('Username ya PIN galat');
    return { name: n, token: h('t:' + n) };
  },
  state: (b, me) => state(me),
  async addfriend(b, me) {
    const f = clean(b.friend);
    if (!f || f === me) throw new Error('Sahi friend username daalo');
    const [u, v] = await Promise.all([getJ('fc:u:' + me), getJ('fc:u:' + f)]);
    if (!v) throw new Error(`@${f} ka account nahi mila. Usse bolo pehle sign up kare.`);
    if (!u.friends.includes(f)) u.friends.push(f);
    if (!v.friends.includes(me)) v.friends.push(me);
    await Promise.all([setJ('fc:u:' + me, u), setJ('fc:u:' + f, v)]);
    return state(me);
  },
  async file(b, me) {
    const u = await getJ('fc:u:' + me), f = clean(b.against), side = String(b.side || '').trim().slice(0, 500);
    if (!u.friends.includes(f)) throw new Error('Pehle usse dost banao');
    if (side.length < 5) throw new Error('Apni side thodi detail mein likho');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const c = { id, a: me, b: f, cat: String(b.cat || 'Noise').slice(0, 20), mood: ['warden', 'senior', 'savage'].includes(b.mood) ? b.mood : 'savage', sideA: side, sideB: null, status: 'waiting', ts: Date.now() };
    await setJ('fc:c:' + id, c);
    await Promise.all([R('LPUSH', 'fc:uc:' + me, id), R('LPUSH', 'fc:uc:' + f, id)]);
    return state(me);
  },
  async reply(b, me) {
    const c = await C(b.id), side = String(b.side || '').trim().slice(0, 500);
    if (c.b !== me || c.status !== 'waiting') throw new Error('Ye case tumhare jawab ke liye nahi hai');
    if (side.length < 5) throw new Error('Apni side thodi detail mein likho');
    c.sideB = side; await rule(c); await setJ('fc:c:' + c.id, c); return state(me);
  },
  async force(b, me) {
    const c = await C(b.id);
    if (c.a !== me || c.status !== 'waiting') throw new Error('Ab ex-parte nahi ho sakta');
    c.sideB = '(Kuch nahi bola. Ex-parte faisla.)'; await rule(c); await setJ('fc:c:' + c.id, c); return state(me);
  },
  async appeal(b, me) {
    const c = await C(b.id), reason = String(b.reason || '').trim().slice(0, 400);
    if (![c.a, c.b].includes(me) || c.status !== 'judged') throw new Error('Appeal nahi ho sakti');
    if (c.appeal) throw new Error('Appeal pehle hi ho chuki hai. High Court ka faisla antim hai.');
    if (reason.length < 5) throw new Error('Appeal ki wajah likho');
    let result, ai = true, why;
    try { result = await gem(appealP(c, me, reason)); } catch (e) { result = offA(c, me); ai = false; why = e.message; }
    result.blameA = clamp(result.blameA);
    c.appeal = { by: me, reason, result, ai, why }; await setJ('fc:c:' + c.id, c); return state(me);
  }
};

async function handler(req, res) {
  const out = o => res.status(200).json(o);
  if (req.method !== 'POST') return out({ error: 'POST only' });
  if (!RU || !RT) return out({ error: 'Redis set nahi hai (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN ya KV_REST_API_URL / KV_REST_API_TOKEN Vercel mein add karo)' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return out({ error: 'bad body' }); } }
  b = b || {};
  try {
    const f = A[b.action];
    if (!f) return out({ error: 'unknown action' });
    let me = null;
    if (b.action !== 'signup' && b.action !== 'login') {
      me = clean(b.name);
      if (!me || h('t:' + me) !== b.token) return out({ error: 'Login expire ho gaya. Phir se login karo.', auth: true });
    }
    return out(await f(b, me));
  } catch (e) { return out({ error: e.message }); }
}
module.exports = handler;

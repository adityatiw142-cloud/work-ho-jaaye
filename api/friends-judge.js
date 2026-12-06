const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const trial = p => `You are the judge of a funny Indian hostel friends court. Language: Hinglish. Mood: ${p.mood}.
Case type: ${p.category}. ${p.a} says: "${p.sideA}". ${p.b} says: "${p.sideB}".
Return ONLY JSON: {"blameA":0-100 (A's share of blame, int),"headline":"short funny title","ruling":"2 sentences","sentences":["3 silly but harmless punishments"],"meme":"one-liner"}`;

const appeal = p => `You are the High Court judge (Justice Chai-wala) of a funny Indian hostel court. Hinglish. Mood: ${p.mood}.
Case: ${p.a} vs ${p.b}, type ${p.category}. Original ruling: ${JSON.stringify(p.prior)}.
${p.appellant} appeals: "${p.reason}".
Pick outcome: upheld | reduced | overturned | frivolous (frivolous = weak appeal, appellant gets extra blame).
Return ONLY JSON: {"outcome":"...","blameA":0-100 int (A's share after appeal),"ruling":"2 sentences","sentences":["2-3 punishments"],"meme":"one-liner"}`;

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(200).json({ ok: false, reason: 'GEMINI_API_KEY missing on server' });
  let p = req.body;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { return res.status(400).json({ ok: false, reason: 'bad JSON body' }); } }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: p.stage === 'appeal' ? appeal(p) : trial(p) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 1 }
      })
    });
    if (!r.ok) {
      const body = (await r.text()).slice(0, 200);
      return res.status(200).json({ ok: false, reason: `Gemini ${r.status} (model: ${MODEL}): ${body}` });
    }
    const j = await r.json();
    const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const data = JSON.parse(txt.replace(/```json|```/g, '').trim());
    return res.status(200).json({ ok: true, data });
  } catch (e) {
    return res.status(200).json({ ok: false, reason: e.name === 'AbortError' ? 'Gemini timeout (20s)' : 'parse/network: ' + e.message });
  } finally { clearTimeout(t); }
}
module.exports = handler;

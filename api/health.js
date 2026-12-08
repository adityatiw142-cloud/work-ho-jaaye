function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end(JSON.stringify({ error: 'method_not_allowed' }));
    return;
  }
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      status: 'ok',
      service: 'roomco',
      ai: process.env.GEMINI_API_KEY ? 'gemini' : 'offline-fallback',
      sharedStore: Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL),
      time: new Date().toISOString(),
    })
  );
}
module.exports = handler;

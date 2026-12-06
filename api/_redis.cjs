/**
 * Tiny Upstash Redis REST client shared by the social endpoints.
 * Commands are sent as a pipeline: redis(cfg, [['GET', 'k'], ['SMEMBERS', 's']]) -> [result, result].
 */
function config() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function redis(cfg, commands) {
  const response = await fetch(cfg.url + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!response.ok) throw new Error('Redis responded with ' + response.status);
  const results = await response.json();
  return results.map((entry) => {
    if (entry.error) throw new Error(entry.error);
    return entry.result;
  });
}

module.exports = { config, redis };

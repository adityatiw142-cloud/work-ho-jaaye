// Placeholder: shared leaderboard needs a database (e.g. Vercel KV / Upstash). Until then the app shows only your own room.
module.exports = (req, res) => {
  if (req.method === 'GET') return res.status(200).json({ configured: false, rooms: [] });
  return res.status(204).end();
};

// Vercel Serverless API for Cross-Device Registrations + Organizer Auth
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const ORG_USER = process.env.ORGANIZER_USER || "admin";
const ORG_PASS = process.env.ORGANIZER_PASS || "robofiesta2026";
const REDIS_KEY = "robofiesta_2026_registrations";

async function redisCmd(commandArray) {
  const res = await fetch(REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(commandArray)
  });
  if (!res.ok) throw new Error("Redis request failed");
  return res.json();
}

function isOrganizer(req) {
  const user = req.headers["x-organizer-user"] || "";
  const pass = req.headers["x-organizer-pass"] || "";
  return user === ORG_USER && pass === ORG_PASS;
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const cloudEnabled = Boolean(REDIS_URL && REDIS_TOKEN);

  try {
    // 1. Organizer Login Check & Fetch All Registrations
    if (req.method === "GET") {
      if (!isOrganizer(req)) {
        return res.status(401).json({ error: "Unauthorized. Organizer login required." });
      }
      if (!cloudEnabled) {
        return res.status(200).json({ mode: "local", registrations: [] });
      }
      const data = await redisCmd(["LRANGE", REDIS_KEY, "0", "-1"]);
      const registrations = (data.result || []).map((item) => {
        try { return JSON.parse(item); } catch { return null; }
      }).filter(Boolean);
      return res.status(200).json({ mode: "cloud", registrations });
    }

    // 2. Public Team Registration OR Organizer Login Verification
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});

      if (body.action === "login") {
        if (body.username === ORG_USER && body.password === ORG_PASS) {
          return res.status(200).json({ ok: true, mode: cloudEnabled ? "cloud" : "local" });
        }
        return res.status(401).json({ ok: false, error: "Invalid organizer username or password." });
      }

      if (!body.passId || !body.eventId || !body.teamName || !body.leaderName) {
        return res.status(400).json({ error: "Missing required registration fields." });
      }

      if (!cloudEnabled) {
        return res.status(200).json({ saved: true, mode: "local", entry: body });
      }

      await redisCmd(["LPUSH", REDIS_KEY, JSON.stringify(body)]);
      return res.status(201).json({ saved: true, mode: "cloud", entry: body });
    }

    // 3. Organizer Clear All Registrations
    if (req.method === "DELETE") {
      if (!isOrganizer(req)) {
        return res.status(401).json({ error: "Unauthorized." });
      }
      if (cloudEnabled) {
        await redisCmd(["DEL", REDIS_KEY]);
      }
      return res.status(200).json({ cleared: true, mode: cloudEnabled ? "cloud" : "local" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: "Server error", details: err.message });
  }
};
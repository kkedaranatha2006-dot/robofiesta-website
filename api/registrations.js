// Vercel Serverless API for Cross-Device Registrations, Organizer Auth & Adding Organizers
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const ORG_USER = process.env.ORGANIZER_USER || "admin";
const ORG_PASS = process.env.ORGANIZER_PASS || "robofiesta2026";

const REGS_KEY = "robofiesta_2026_registrations";
const ORGS_KEY = "robofiesta_2026_organizers";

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

async function getCloudOrganizers() {
  if (!REDIS_URL || !REDIS_TOKEN) return [];
  try {
    const data = await redisCmd(["LRANGE", ORGS_KEY, "0", "-1"]);
    return (data.result || [])
      .map((item) => {
        try { return JSON.parse(item); } catch { return null; }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function verifyOrganizer(username, password) {
  if (username === ORG_USER && password === ORG_PASS) {
    return { valid: true, name: "Lead Organizer", isDefault: true };
  }
  const cloudOrgs = await getCloudOrganizers();
  const match = cloudOrgs.find((o) => o.username === username && o.password === password);
  if (match) {
    return { valid: true, name: match.name, isDefault: false };
  }
  return { valid: false };
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const cloudEnabled = Boolean(REDIS_URL && REDIS_TOKEN);

  try {
    // 1. Fetch Registrations & Organizers (Authenticated Organizers Only)
    if (req.method === "GET") {
      const user = req.headers["x-organizer-user"] || "";
      const pass = req.headers["x-organizer-pass"] || "";
      const auth = await verifyOrganizer(user, pass);

      if (!auth.valid) {
        return res.status(401).json({ error: "Unauthorized. Organizer login required." });
      }
      if (!cloudEnabled) {
        return res.status(200).json({ mode: "local", registrations: [], organizers: [] });
      }

      const regData = await redisCmd(["LRANGE", REGS_KEY, "0", "-1"]);
      const registrations = (regData.result || [])
        .map((item) => {
          try { return JSON.parse(item); } catch { return null; }
        })
        .filter(Boolean);

      const organizers = await getCloudOrganizers();
      return res.status(200).json({ mode: "cloud", registrations, organizers });
    }

    // 2. Login, Add Organizer, or Public Team Registration
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});

      // Organizer Login
      if (body.action === "login") {
        const auth = await verifyOrganizer(body.username, body.password);
        if (auth.valid) {
          return res.status(200).json({
            ok: true,
            name: auth.name,
            mode: cloudEnabled ? "cloud" : "local"
          });
        }
        return res.status(401).json({ ok: false, error: "Invalid organizer username or password." });
      }

      // Add New Organizer
      if (body.action === "add_organizer") {
        const user = req.headers["x-organizer-user"] || "";
        const pass = req.headers["x-organizer-pass"] || "";
        const auth = await verifyOrganizer(user, pass);
        if (!auth.valid) {
          return res.status(401).json({ error: "Unauthorized." });
        }

        const newOrg = {
          name: String(body.name || "").trim(),
          username: String(body.username || "").trim(),
          password: String(body.password || "").trim()
        };

        if (!newOrg.name || !newOrg.username || !newOrg.password) {
          return res.status(400).json({ error: "Name, username, and password are required." });
        }

        if (cloudEnabled) {
          await redisCmd(["LPUSH", ORGS_KEY, JSON.stringify(newOrg)]);
        }
        return res.status(201).json({ ok: true, mode: cloudEnabled ? "cloud" : "local", organizer: newOrg });
      }

      // Public Team Registration
      if (!body.passId || !body.eventId || !body.teamName || !body.leaderName) {
        return res.status(400).json({ error: "Missing required registration fields." });
      }

      if (!cloudEnabled) {
        return res.status(200).json({ saved: true, mode: "local", entry: body });
      }

      await redisCmd(["LPUSH", REGS_KEY, JSON.stringify(body)]);
      return res.status(201).json({ saved: true, mode: "cloud", entry: body });
    }

    // 3. Clear All Registrations
    if (req.method === "DELETE") {
      const user = req.headers["x-organizer-user"] || "";
      const pass = req.headers["x-organizer-pass"] || "";
      const auth = await verifyOrganizer(user, pass);
      if (!auth.valid) {
        return res.status(401).json({ error: "Unauthorized." });
      }
      if (cloudEnabled) {
        await redisCmd(["DEL", REGS_KEY]);
      }
      return res.status(200).json({ cleared: true, mode: cloudEnabled ? "cloud" : "local" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: "Server error", details: err.message });
  }
};
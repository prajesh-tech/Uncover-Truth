const path = require("path");
const express = require("express");
const { createAiRouter } = require("./ai/aiRoutes");
const { puzzles, publicPuzzle, checkPuzzle } = require("../shared/puzzles");

const app = express();
const port = Number(process.env.PORT || 3000);
const clientDist = path.join(__dirname, "..", "client", "dist");

app.use(express.json());
app.use("/api/ai", createAiRouter());

// Basic security headers (lightweight alternative to helmet)
app.use((_req, res, next) => {
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "geolocation=()");
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/levels", (_req, res) => {
  res.json({ levels: puzzles.map(publicPuzzle) });
});

app.post("/api/levels/:index/check", (req, res) => {
  const index = Number(req.params.index);
  const assignments = req.body?.assignments || {};
  const result = checkPuzzle(index, assignments);
  res.status(result.ok ? 200 : 400).json(result);
});

app.use(express.static(clientDist));

app.get("*", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

function startServer(listenPort = port) {
  return app.listen(listenPort, () => {
    console.log(`Truth & Lies is running on http://localhost:${listenPort}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };

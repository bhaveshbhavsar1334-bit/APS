"use strict";

const { sendJson } = require("./_lib/geminiProxy");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }
  return sendJson(res, 200, {
    ok: true,
    configured: Boolean((process.env.GEMINI_API_KEY || "").trim())
  });
};

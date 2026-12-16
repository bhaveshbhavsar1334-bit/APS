"use strict";

const { handleGenerateRequest } = require("./_lib/geminiProxy");

module.exports = async function handler(req, res) {
  return handleGenerateRequest(req, res);
};

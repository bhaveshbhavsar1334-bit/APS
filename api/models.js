"use strict";

const { handleModelsRequest } = require("./_lib/geminiProxy");

module.exports = async function handler(req, res) {
  return handleModelsRequest(req, res);
};

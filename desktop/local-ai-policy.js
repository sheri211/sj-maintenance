"use strict";

function modelName(record) {
  if (!record || typeof record !== "object") return "";
  const value = typeof record.name === "string" ? record.name : record.model;
  return typeof value === "string" ? value.trim() : "";
}

/**
 * A model is eligible for local-only inference only when Ollama reports a
 * concrete model name that is neither a cloud-tagged model nor a remote host.
 */
function isLocalOllamaModel(record) {
  const name = modelName(record);
  if (!name || name.length > 160) return false;
  if (/:cloud(?:$|:)/i.test(name)) return false;
  if (record.remote_host) return false;
  return true;
}

function hasInstalledLocalModel(records, requestedName) {
  if (!Array.isArray(records) || typeof requestedName !== "string") return false;
  const name = requestedName.trim();
  if (!name || name.length > 160) return false;
  return records.some(record => isLocalOllamaModel(record) && modelName(record) === name);
}

module.exports = Object.freeze({ isLocalOllamaModel, hasInstalledLocalModel });

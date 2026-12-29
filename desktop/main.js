/* Hardened desktop shell for Windows, macOS and Linux. The UI is the shared web app served over sj://app. */
const { app, BrowserWindow, Menu, ipcMain, net, protocol, safeStorage, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { isLocalOllamaModel, hasInstalledLocalModel } = require("./local-ai-policy");

const WEB = path.join(__dirname, "web");
const ORIGIN = "sj://app/";
const MAX_DATA = 20 * 1024 * 1024;
const MAX_SESSION = 16 * 1024;

protocol.registerSchemesAsPrivileged([{ scheme: "sj", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const dataFile = () => path.join(app.getPath("userData"), "sj-data.enc");
const sessionFile = () => path.join(app.getPath("userData"), "sj-cloud-session.enc");
const apiSecretsFile = () => path.join(app.getPath("userData"), "sj-api-secrets.enc");
const trusted = event => Boolean(event.senderFrame?.url.startsWith(ORIGIN));

/* Encryption key is held by the OS (DPAPI, Keychain, Secret Service). Without a real keyring we do not claim encryption. */
function encryptionAvailable() {
  if (!safeStorage.isEncryptionAvailable()) return false;
  return !(process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text");
}

ipcMain.on("sj:secure", event => {
  /* Once an encrypted file exists we never fall back to plain storage, so it cannot be silently replaced. */
  event.returnValue = trusted(event) && (fs.existsSync(dataFile()) || encryptionAvailable());
});
ipcMain.on("sj:load", event => {
  try {
    if (!trusted(event)) throw new Error("untrusted sender");
    const data = fs.existsSync(dataFile()) ? safeStorage.decryptString(fs.readFileSync(dataFile())) : "";
    event.returnValue = { ok: true, data };
  } catch {
    event.returnValue = { ok: false, error: "حافظه امن قابل خواندن نیست." };
  }
});
ipcMain.on("sj:save", (event, text) => {
  try {
    if (!trusted(event) || typeof text !== "string" || text.length > MAX_DATA || !encryptionAvailable()) throw new Error("rejected");
    const file = dataFile();
    fs.writeFileSync(file + ".tmp", safeStorage.encryptString(text), { mode: 0o600 });
    if (fs.existsSync(file)) fs.copyFileSync(file, file + ".previous");
    fs.renameSync(file + ".tmp", file);
    event.returnValue = true;
  } catch (error) {
    console.error("secure save failed", error.message);
    event.returnValue = false;
  }
});


ipcMain.on("sj:session-load", event => {
  try {
    if (!trusted(event) || !encryptionAvailable()) throw new Error("secure session storage unavailable");
    const file = sessionFile();
    const data = fs.existsSync(file) ? safeStorage.decryptString(fs.readFileSync(file)) : "";
    event.returnValue = { ok: true, data };
  } catch {
    event.returnValue = { ok: false, data: "", error: "حافظه امن نشست قابل خواندن نیست." };
  }
});
ipcMain.on("sj:session-save", (event, text) => {
  try {
    if (!trusted(event) || typeof text !== "string" || Buffer.byteLength(text, "utf8") > MAX_SESSION || !encryptionAvailable()) {
      throw new Error("rejected");
    }
    const file = sessionFile();
    const previous = file + ".previous";
    if (text.length === 0) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
      if (fs.existsSync(previous)) fs.unlinkSync(previous);
      event.returnValue = true;
      return;
    }
    fs.writeFileSync(file + ".tmp", safeStorage.encryptString(text), { mode: 0o600 });
    if (fs.existsSync(file)) fs.copyFileSync(file, previous);
    fs.renameSync(file + ".tmp", file);
    event.returnValue = true;
  } catch (error) {
    console.error("secure session save failed", error.message);
    event.returnValue = false;
  }
});


ipcMain.on("sj:api-secrets-load", event => {
  try {
    if (!trusted(event) || !encryptionAvailable()) throw new Error("secure API storage unavailable");
    const file = apiSecretsFile();
    const data = fs.existsSync(file) ? safeStorage.decryptString(fs.readFileSync(file)) : "{}";
    event.returnValue = { ok: true, data };
  } catch { event.returnValue = { ok: false, data: "", error: "مخزن امن کلیدهای API قابل خواندن نیست." }; }
});
ipcMain.on("sj:api-secrets-save", (event, text) => {
  try {
    if (!trusted(event) || typeof text !== "string" || Buffer.byteLength(text, "utf8") > 64 * 1024 || !encryptionAvailable()) throw new Error("rejected");
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid secret map");
    const file = apiSecretsFile();
    if (!Object.keys(parsed).length) { if (fs.existsSync(file)) fs.unlinkSync(file); event.returnValue = true; return; }
    fs.writeFileSync(file + ".tmp", safeStorage.encryptString(text), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
    event.returnValue = true;
  } catch (error) { console.error("secure API secret save failed", error.message); event.returnValue = false; }
});

// Local automotive model service. The UI cannot choose an arbitrary host or URL:
// this bridge is intentionally pinned to Ollama on the same machine.
const OLLAMA_ORIGIN = "http://127.0.0.1:11434";
async function ollamaRequest(path, init = {}) {
  const url = new URL(path, OLLAMA_ORIGIN);
  if (url.origin !== OLLAMA_ORIGIN || !url.pathname.startsWith("/api/")) throw new Error("درخواست محلی نامعتبر است.");
  const response = await fetch(url.href, { ...init, signal: AbortSignal.timeout(45000),
    headers: { Accept: "application/json", ...(init.headers || {}) }, cache: "no-store" });
  if (!response.ok) throw new Error("Ollama در دسترس نیست یا خطا برگرداند (HTTP " + response.status + ").");
  return response.json();
}
ipcMain.handle("sj:local-ai-models", async event => {
  if (!trusted(event)) throw new Error("untrusted sender");
  const payload = await ollamaRequest("/api/tags");
  return { models: (Array.isArray(payload.models) ? payload.models : []).filter(isLocalOllamaModel).map(row => ({
    name: String(row.name || row.model || "").slice(0, 160),
    size: Number(row.size || 0),
    modified_at: String(row.modified_at || "").slice(0, 80)
  })).filter(row => row.name) };
});
ipcMain.handle("sj:local-ai-chat", async (event, input) => {
  if (!trusted(event) || !input || typeof input !== "object") throw new Error("درخواست مجاز نیست.");
  const model = typeof input.model === "string" ? input.model.trim().slice(0, 160) : "";
  const messages = Array.isArray(input.messages) ? input.messages : [];
  if (!model || messages.length < 2 || messages.length > 10) throw new Error("درخواست مدل ناقص است.");
  if (Buffer.byteLength(JSON.stringify(messages), "utf8") > 128 * 1024) throw new Error("زمینه ارسالی بیش از حد بزرگ است.");
  for (const message of messages) {
    if (!message || !["system", "user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" || message.content.length > 20000) {
      throw new Error("ساختار پیام مدل معتبر نیست.");
    }
  }
  const available = await ollamaRequest("/api/tags");
  const installed = hasInstalledLocalModel(available.models, model);
  if (!installed) throw new Error("مدل انتخاب‌شده در Ollama نصب نیست.");
  const payload = await ollamaRequest("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false,
      options: { temperature: 0.15, num_ctx: 8192 } })
  });
  const reply = payload && payload.message && payload.message.content;
  if (typeof reply !== "string" || !reply.trim()) throw new Error("پاسخ مدل محلی خالی یا نامعتبر است.");
  return { message: { content: reply.slice(0, 12000) }, model };
});

function serve(request) {
  const url = new URL(request.url);
  const file = path.join(WEB, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
  if (url.host !== "app" || !file.startsWith(WEB + path.sep) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

const openExternal = url => { if (url.startsWith("https://")) shell.openExternal(url); };

function createWindow() {
  const window = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 600,
    backgroundColor: "#07080a", title: "SJ Maintenance", autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  window.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: "deny" }; });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(ORIGIN)) { event.preventDefault(); openExternal(url); }
  });
  window.loadURL(ORIGIN + "index.html");
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { const [window] = BrowserWindow.getAllWindows(); if (window) { window.restore(); window.focus(); } });
  app.whenReady().then(() => {
    protocol.handle("sj", serve);
    const allowed = new Set(["clipboard-sanitized-write"]);
    session.defaultSession.setPermissionRequestHandler((contents, permission, done) => done(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((contents, permission) => allowed.has(permission));
    /* The spell checker would download dictionaries from a third party. */
    session.defaultSession.setSpellCheckerEnabled(false);
    /* macOS needs an application menu for copy, paste and quit shortcuts. */
    Menu.setApplicationMenu(process.platform === "darwin" ? Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]) : null);
    createWindow();
    app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}

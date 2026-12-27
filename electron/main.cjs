
const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  safeStorage,
  dialog
} = require("electron");

const { autoUpdater } = require("electron-updater");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

let win = null;
let approvedFolder = "";
let updateState = "idle";

const DEFAULT_CONFIG = {
  provider: "gemini",
  model: "gemini-2.0-flash",
  language: "ur-PK",
  voiceEnabled: true,
  key: "",
  encryptedKey: false
};

const ALLOWED_PROVIDERS = ["gemini", "openrouter"];

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 850,
    minHeight: 600,
    backgroundColor: "#070b14",
    title: "A9 Voice Agent",

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, "../ui/index.html"));

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);

      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        shell.openExternal(parsed.href);
      }
    } catch {
      // Invalid URL: do not open.
    }

    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) {
      event.preventDefault();
    }
  });

  win.on("closed", () => {
    win = null;
  });
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) {
    win.webContents.send(channel, payload);
  }
}

function configPath() {
  return path.join(app.getPath("userData"), "a9-settings.json");
}

function readConfig() {
  try {
    const data = JSON.parse(
      fs.readFileSync(configPath(), "utf8")
    );

    return {
      ...DEFAULT_CONFIG,
      ...data
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function writeConfig(data) {
  const folder = path.dirname(configPath());

  fs.mkdirSync(folder, { recursive: true });

  fs.writeFileSync(
    configPath(),
    JSON.stringify(data, null, 2),
    { encoding: "utf8", mode: 0o600 }
  );
}

function validateProvider(provider) {
  if (!ALLOWED_PROVIDERS.includes(provider)) {
    throw new Error("Invalid AI provider.");
  }
}

function keyFor(provider) {
  const cfg = readConfig();

  if (cfg.provider !== provider || !cfg.key) {
    return "";
  }

  try {
    if (cfg.encryptedKey) {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error("Windows secure storage available nahi hai.");
      }

      return safeStorage.decryptString(
        Buffer.from(cfg.key, "base64")
      );
    }

    // Purani plaintext key ko dobara use nahi karna.
    return "";
  } catch (error) {
    throw new Error(
      "API key decrypt nahi ho saki. Settings mein key dobara save karo."
    );
  }
}

function saveProvider({ provider, model, key }) {
  validateProvider(provider);

  const old = readConfig();
  const sameProvider = old.provider === provider;

  const actualKey =
    typeof key === "string" && key.trim()
      ? key.trim()
      : sameProvider
        ? keyFor(provider)
        : "";

  if (actualKey && !safeStorage.isEncryptionAvailable()) {
    throw new Error(
      "Secure key storage available nahi hai. API key save nahi ki gayi."
    );
  }

  const storedKey = actualKey
    ? safeStorage.encryptString(actualKey).toString("base64")
    : "";

  writeConfig({
    ...old,
    provider,
    model:
      typeof model === "string" && model.trim()
        ? model.trim()
        : old.model,
    key: storedKey,
    encryptedKey: !!actualKey
  });

  return {
    ok: true,
    hasKey: !!actualKey
  };
}

async function readResponse(res) {
  const text = await res.text();

  let data;

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Server ne invalid response diya. HTTP ${res.status}`);
  }

  if (!res.ok) {
    throw new Error(
      data.error?.message ||
      data.error?.metadata?.raw ||
      `API request failed. HTTP ${res.status}`
    );
  }

  return data;
}

async function askAI({ text }) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("AI ko bhejne ke liye text zaroori hai.");
  }

  if (text.length > 20000) {
    throw new Error("Message bohat lamba hai.");
  }

  const cfg = readConfig();
  validateProvider(cfg.provider);

  const key = keyFor(cfg.provider);

  if (!key) {
    throw new Error("Settings mein API key save karo.");
  }

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 45000);

  try {
    if (cfg.provider === "gemini") {
      const model = cfg.model || "gemini-2.0-flash";

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: text.trim() }]
              }
            ]
          }),
          signal: controller.signal
        }
      );

      const data = await readResponse(res);

      const answer = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("");

      return answer || "Koi jawab nahi mila.";
    }

    if (cfg.provider === "openrouter") {
      const res = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${key}`,
            "HTTP-Referer": "https://github.com",
            "X-Title": "A9 Voice Agent"
          },
          body: JSON.stringify({
            model: cfg.model || "openai/gpt-4o-mini",
            messages: [
              {
                role: "user",
                content: text.trim()
              }
            ]
          }),
          signal: controller.signal
        }
      );

      const data = await readResponse(res);

      return (
        data.choices?.[0]?.message?.content ||
        "Koi jawab nahi mila."
      );
    }

    throw new Error("Unknown AI provider.");
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("AI request timeout. Internet connection check karo.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function setupUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => {
    updateState = "checking";
    send("update:status", updateState);
  });

  autoUpdater.on("update-available", info => {
    updateState = "available";
    send("update:available", info);
    send("update:status", updateState);
  });

  autoUpdater.on("update-not-available", () => {
    updateState = "current";
    send("update:status", updateState);
  });

  autoUpdater.on("download-progress", progress => {
    send("update:progress", progress);
  });

  autoUpdater.on("update-downloaded", info => {
    updateState = "downloaded";
    send("update:downloaded", info);
    send("update:status", updateState);
  });

  autoUpdater.on("error", error => {
    updateState = "error";
    send("update:error", error.message);
    send("update:status", updateState);
  });
}

app.whenReady().then(() => {
  createWindow();
  setupUpdater();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// APP VERSION

ipcMain.handle("app:version", () => {
  return app.getVersion();
});

// SETTINGS

ipcMain.handle("settings:get", () => {
  const cfg = readConfig();

  return {
    provider: cfg.provider,
    model: cfg.model,
    language: cfg.language || "ur-PK",
    voiceEnabled: cfg.voiceEnabled !== false,
    hasKey: !!cfg.key
  };
});

ipcMain.handle("settings:save", (_event, data) => {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid settings data.");
  }

  const current = readConfig();

  const provider = data.provider || current.provider;
  const model = data.model || current.model;
  const key = typeof data.key === "string" ? data.key : "";

  const result = saveProvider({
    provider,
    model,
    key
  });

  const language =
    typeof data.language === "string" && data.language.trim()
      ? data.language
      : current.language;

  const voiceEnabled =
    typeof data.voiceEnabled === "boolean"
      ? data.voiceEnabled
      : current.voiceEnabled;

  writeConfig({
    ...readConfig(),
    language,
    voiceEnabled
  });

  return result;
});

// PROVIDER CONNECTION TEST

ipcMain.handle("provider:test", async (_event, data) => {
  if (data?.key) {
    saveProvider(data);
  }

  const reply = await askAI({
    text: "Reply with exactly: A9 connection successful."
  });

  return {
    ok: true,
    reply
  };
});

// AI REQUEST

ipcMain.handle("ai:ask", async (_event, data) => {
  return askAI(data);
});

// SYSTEM INFORMATION

ipcMain.handle("tools:system-info", () => {
  const cpus = os.cpus();

  return {
    platform: process.platform,
    release: os.release(),
    arch: os.arch(),
    cpu: cpus?.[0]?.model || "Unknown",
    cores: cpus?.length || 0,
    totalMemoryGB: +(
      os.totalmem() / 1073741824
    ).toFixed(1),
    freeMemoryGB: +(
      os.freemem() / 1073741824
    ).toFixed(1)
  };
});

// OPEN WEBSITE

ipcMain.handle("tools:open-url", async (_event, value) => {
  const url = String(value || "").trim();

  let parsed;

  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Valid website URL enter karo.");
  }

  if (
    parsed.protocol !== "https:" &&
    parsed.protocol !== "http:"
  ) {
    throw new Error("Sirf HTTP/HTTPS websites allowed hain.");
  }

  await shell.openExternal(parsed.href);

  return true;
});

// SELECT APPROVED FOLDER

ipcMain.handle("tools:choose-folder", async () => {
  const result = await dialog.showOpenDialog(win, {
    properties: ["openDirectory", "createDirectory"]
  });

  if (result.canceled || !result.filePaths[0]) {
    return "";
  }

  approvedFolder = result.filePaths[0];

  return approvedFolder;
});

// CREATE TEXT FILE IN APPROVED FOLDER

ipcMain.handle(
  "tools:create-text-file",
  async (_event, data) => {
    if (!approvedFolder) {
      throw new Error("Pehle approved folder select karo.");
    }

    if (!data || typeof data !== "object") {
      throw new Error("Invalid file data.");
    }

    const name = data.name;
    const content = data.content;

    if (typeof name !== "string" || typeof content !== "string") {
      throw new Error("Filename aur content text hona chahiye.");
    }

    if (content.length > 1000000) {
      throw new Error("File content bohat bara hai.");
    }

    const safeName = path.basename(name);

    if (
      !safeName ||
      safeName !== name ||
      safeName === "." ||
      safeName === ".." ||
      !safeName.toLowerCase().endsWith(".txt")
    ) {
      throw new Error("Sirf simple .txt filename allowed hai.");
    }

    const target = path.join(approvedFolder, safeName);

    if (fs.existsSync(target)) {
      throw new Error("File pehle se mojood hai.");
    }

    fs.writeFileSync(target, content, {
      encoding: "utf8",
      flag: "wx"
    });

    return target;
  }
);

// CHECK FOR UPDATES

ipcMain.handle("update:check", async () => {
  if (!app.isPackaged) {
    return {
      ok: false,
      message: "Updates installed EXE mein check hoti hain."
    };
  }

  const result = await autoUpdater.checkForUpdates();

  return {
    ok: true,
    version: result?.updateInfo?.version || "",
    state: updateState
  };
});

// DOWNLOAD UPDATE

ipcMain.handle("update:download", async () => {
  if (!app.isPackaged) {
    throw new Error("Development mode mein update download nahi hoti.");
  }

  if (updateState !== "available") {
    throw new Error("Abhi koi update available nahi hai.");
  }

  await autoUpdater.downloadUpdate();

  return true;
});

// INSTALL DOWNLOADED UPDATE

ipcMain.handle("update:install", () => {
  if (updateState !== "downloaded") {
    throw new Error("Update abhi download nahi hui.");
  }

  autoUpdater.quitAndInstall();

  return true;
});

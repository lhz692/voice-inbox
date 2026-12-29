"use strict";

const {
  Plugin,
  ItemView,
  PluginSettingTab,
  Setting,
  Notice,
  TFile,
  MarkdownView,
  requestUrl,
  normalizePath,
  setIcon
} = require("obsidian");
const core = (() => {
  const module = { exports: {} };
  const exports = module.exports;
  const PROVIDER_DEFINITIONS = Object.freeze({
    "openai-compatible": {
      label: "自定义 OpenAI 兼容 /audio/transcriptions",
      group: "通用接口",
      description: "可连接任何兼容 /audio/transcriptions 的云端或本地服务。",
      defaults: { baseUrl: "", apiKey: "", model: "", language: "zh", prompt: "" },
      fields: ["baseUrl", "apiKey", "model", "language", "prompt"]
    },
    "whisper-cpp": {
      label: "本地 whisper.cpp /inference",
      group: "通用接口",
      description: "连接 whisper.cpp server 的 /inference 接口。",
      defaults: { baseUrl: "", model: "", language: "zh", prompt: "" },
      fields: ["baseUrl", "model", "language", "prompt"]
    },
    siliconFlow: {
      label: "硅基流动 SiliconFlow",
      group: "OpenAI 兼容服务",
      description: "调用硅基流动的 /audio/transcriptions 转写接口。",
      defaults: {
        baseUrl: "https://api.siliconflow.cn/v1",
        apiKey: "",
        model: "FunAudioLLM/SenseVoiceSmall",
        language: "",
        prompt: ""
      },
      fields: ["baseUrl", "apiKey", "model", "language", "prompt"]
    },
    openaiOfficial: {
      label: "OpenAI 官方",
      group: "OpenAI 兼容服务",
      description: "固定连接 https://api.openai.com/v1/audio/transcriptions。",
      defaults: { apiKey: "", model: "gpt-transcribe", language: "", prompt: "" },
      fields: ["apiKey", "model", "language", "prompt"]
    },
    localOpenAiCompatible: {
      label: "本地 OpenAI 兼容服务（faster-whisper 等）",
      group: "OpenAI 兼容服务",
      description: "连接本机 faster-whisper、WhisperX 或其他兼容 /audio/transcriptions 的服务。",
      defaults: { endpoint: "", apiKey: "", model: "", language: "", prompt: "" },
      fields: ["endpoint", "apiKey", "model", "language", "prompt"]
    },
    magpie: {
      label: "Magpie 本机网关",
      group: "本地服务",
      description:
        "连接本机 Magpie 网关（默认 http://127.0.0.1:3425/v1），使用 Magpie 中已登录的语音转写模型，无需单独填写 API Key。",
      defaults: {
        baseUrl: "http://127.0.0.1:3425/v1",
        apiKey: "",
        model: "workbuddy/workbuddy-transcribe",
        language: "",
        prompt: ""
      },
      fields: ["baseUrl", "apiKey", "model", "language", "prompt"]
    },
    mimoAsr: {
      label: "小米 MiMo 语音识别",
      group: "专用云服务",
      description: "使用 MiMo 的音频理解接口，插件会先把录音转换为 16 kHz 单声道 WAV。",
      defaults: {
        billingMode: "tokenPlan",
        baseUrl: "https://token-plan-cn.xiaomimimo.com/v1",
        apiKey: "",
        model: "mimo-v2.5-asr",
        language: "auto"
      },
      fields: ["billingMode", "baseUrl", "apiKey", "model", "language"],
      forceWav: true,
      maxSeconds: 200
    },
    cloudflareWorkersAi: {
      label: "Cloudflare Workers AI",
      group: "专用云服务",
      description: "调用 Workers AI 上的 Whisper 模型，需要 Account ID 和 Workers AI API Token。",
      defaults: {
        accountId: "",
        apiKey: "",
        model: "@cf/openai/whisper-large-v3-turbo",
        language: "",
        prompt: ""
      },
      fields: ["accountId", "apiKey", "model", "language", "prompt"],
      forceWav: true,
      maxSeconds: 240
    },
    tencentAsr: {
      label: "腾讯云语音识别 ASR",
      group: "专用云服务",
      description: "使用 TC3-HMAC-SHA256 签名调用腾讯云一句话识别，长音频会自动按 55 秒以内切段。",
      defaults: {
        secretId: "",
        secretKey: "",
        region: "ap-shanghai",
        engineModelType: "16k_zh",
        channelNum: "1"
      },
      fields: ["secretId", "secretKey", "region", "engineModelType", "channelNum"],
      forceWav: true,
      maxSeconds: 55
    },
    aliyunDashScopeAsr: {
      label: "阿里云百炼语音识别",
      group: "专用云服务",
      description: "使用 DashScope 临时上传和异步语音识别任务，支持长音频。",
      defaults: {
        apiKey: "",
        model: "paraformer-v2",
        languageHints: "",
        vocabularyId: ""
      },
      fields: ["apiKey", "model", "languageHints", "vocabularyId"],
      forceWav: true
    },
    volcengineAsr: {
      label: "豆包语音识别（火山引擎）",
      group: "专用云服务",
      description: "使用火山引擎豆包语音识别 Flash 接口，默认资源为 volc.bigasr.auc_turbo。",
      defaults: {
        apiKey: "",
        modelName: "bigmodel",
        resourceId: "volc.bigasr.auc_turbo",
        language: "zh-CN"
      },
      fields: ["apiKey", "resourceId", "language", "modelName"],
      forceWav: true
    },
    azureSpeech: {
      label: "Microsoft Azure Speech",
      group: "专用云服务",
      description: "使用 Azure 语音 REST 接口；endpoint 可填写资源终结点或区域地址。",
      defaults: { endpoint: "", subscriptionKey: "", locales: "zh-CN" },
      fields: ["endpoint", "subscriptionKey", "locales"],
      forceWav: true,
      maxSeconds: 55
    },
    googleSpeechV1: {
      label: "Google Cloud Speech-to-Text",
      group: "专用云服务",
      description: "使用 Speech-to-Text v1 同步识别；可填写 Access Token 或 Service Account JSON 自动换取 Token。",
      defaults: {
        accessToken: "",
        serviceAccountJson: "",
        quotaProjectId: "",
        languageCode: "zh-CN",
        model: "default",
        enableAutomaticPunctuation: true,
        audioChannelCount: "1"
      },
      fields: [
        "accessToken",
        "serviceAccountJson",
        "quotaProjectId",
        "languageCode",
        "model",
        "enableAutomaticPunctuation",
        "audioChannelCount"
      ],
      forceWav: true,
      maxSeconds: 55
    },
    geminiAudio: {
      label: "Google Gemini 音频转写",
      group: "专用云服务",
      description: "把音频直接作为 inline_data 发送给 Gemini，并提取模型返回的转写文本。",
      defaults: { apiKey: "", model: "gemini-3.5-transcribe", language: "" },
      fields: ["apiKey", "model", "language"],
      forceWav: true,
      maxSeconds: 240
    },
    localNativeAsr: {
      label: "本地原生 ASR（whisper.cpp 命令行）",
      group: "本地服务",
      description: "调用本机 whisper.cpp 的可执行文件和 GGML 模型，不发送音频到网络。",
      defaults: {
        sidecarPath: "/opt/homebrew/bin/whisper-cli",
        modelId: "",
        language: "zh",
        prompt: ""
      },
      fields: ["sidecarPath", "modelId", "language", "prompt"],
      forceWav: true,
      maxSeconds: 600
    }
  });

  const BASE_DEFAULT_SETTINGS = Object.freeze({
    audioFolder: "附件/录音",
    noteFolder: "碎片/录音",
    autoTranscribe: true,
    provider: "openai-compatible",
    splitLongAudio: true,
    segmentSeconds: 270,
    overlapSeconds: 2,
    recordingBitrate: 128000,
    liveTranscription: false,
    liveChunkSeconds: 30,
    liveRefreshSeconds: 5,
    recordingStripLiveText: true,
    recordingStripLiveLines: 2,
    textAiPreset: "siliconflow",
    textAiBaseUrl: "https://api.siliconflow.cn/v1",
    textAiApiKey: "",
    textAiModel: "Qwen/Qwen2.5-7B-Instruct",
    textAiTemperature: 0.2,
    autoPolish: false,
    autoMeetingSummary: false,
    autoTitle: true,
    autoSpeaker: false,
    speakerCount: 0,
    speakerMax: 4,
    recordingSource: "microphone",
    microphoneInputDeviceId: "",
    microphoneVoiceFilter: true,
    systemAudioInputDeviceId: "",
    autoCollectTodos: false,
    todoNotePath: "声笺/待办.md",
    noteWriteMode: "daily",
    noteNamingTemplate: "{{date}}/{{title}}",
    audioNamingTemplate: "{{date}}/{{id}}-{{compactTime}}",
    noteTemplate: "",
    glossary: [],
    glossaryFilePath: "声笺/术语词典.md",
    ytdlpPath: "yt-dlp",
    ytdlpCookies: "",
    dictationTarget: "paste",
    dictationGlobalShortcut: "CommandOrControl+Alt+Space",
    recentListMode: "clips",
    recentClipTitleMode: "heading",
    recordingDisplay: "none",
    interfaceScale: 100,
    polishPrompt: "",
    summaryPrompt: "",
    titlePrompt: ""
  });

  const LEGACY_PROVIDER_KEYS = ["baseUrl", "endpoint", "apiKey", "model", "language", "prompt"];

  const TEXT_AI_SERVICE_LIMIT = 3;

  function cloneProviderConfigs() {
    return Object.fromEntries(
      Object.entries(PROVIDER_DEFINITIONS).map(([providerId, definition]) => [
        providerId,
        { ...definition.defaults }
      ])
    );
  }

  function defaultTextAiServices() {
    return [
      {
        enabled: true,
        preset: "siliconflow",
        baseUrl: "https://api.siliconflow.cn/v1",
        apiKey: "",
        model: "Qwen/Qwen2.5-7B-Instruct",
        temperature: 0.2
      },
      {
        enabled: false,
        preset: "magpie",
        baseUrl: "http://127.0.0.1:3425/v1",
        apiKey: "",
        model: "workbuddy/glm-5.3-flash",
        temperature: 0.2
      },
      {
        enabled: false,
        preset: "magpie",
        baseUrl: "http://127.0.0.1:3425/v1",
        apiKey: "",
        model: "workbuddy/glm-5.3-flash",
        temperature: 0.2
      }
    ];
  }

  function normalizeTextAiService(input, defaults, forceEnabled = false) {
    const raw = input && typeof input === "object" ? input : {};
    const pick = (key) => (raw[key] !== undefined ? raw[key] : defaults[key]);
    const temperature = Number(pick("temperature"));
    return {
      enabled: forceEnabled ? true : Boolean(pick("enabled")),
      preset: String(pick("preset") || defaults.preset || "siliconflow").trim() || "siliconflow",
      baseUrl: String(pick("baseUrl") || "").trim(),
      apiKey: String(pick("apiKey") || ""),
      model: String(pick("model") || "").trim(),
      temperature: Math.max(0, Math.min(1.5, Number.isFinite(temperature) ? temperature : 0.2))
    };
  }

  function textAiServices(settings) {
    const defaults = defaultTextAiServices();
    const saved = Array.isArray(settings?.textAiServices) ? settings.textAiServices : null;
    if (saved) {
      return defaults.map((fallback, index) =>
        normalizeTextAiService(saved[index], fallback, index === 0)
      );
    }
    const legacy = {
      preset: settings?.textAiPreset,
      baseUrl: settings?.textAiBaseUrl,
      apiKey: settings?.textAiApiKey,
      model: settings?.textAiModel,
      temperature: settings?.textAiTemperature
    };
    return [normalizeTextAiService(legacy, defaults[0], true)];
  }

  function syncPrimaryTextAiFields(settings) {
    const primary = textAiServices(settings)[0] || defaultTextAiServices()[0];
    settings.textAiPreset = primary.preset;
    settings.textAiBaseUrl = primary.baseUrl;
    settings.textAiApiKey = primary.apiKey;
    settings.textAiModel = primary.model;
    settings.textAiTemperature = primary.temperature;
    return settings;
  }

  function transcriptionServiceIds(settings) {
    const providerId = typeof settings === "string" ? settings : settings?.provider;
    const fallbacks =
      typeof settings === "object" && Array.isArray(settings?.fallbackProviders)
        ? settings.fallbackProviders
        : [];
    return [providerId, ...fallbacks]
      .map((id) => String(id || "").trim())
      .filter((id, index, all) => id && providerDefinition(id) && all.indexOf(id) === index);
  }

  function defaultSettings() {
    return {
      ...BASE_DEFAULT_SETTINGS,
      fallbackProviders: [],
      providerConfigs: cloneProviderConfigs(),
      textAiServices: defaultTextAiServices()
    };
  }

  function providerDefinition(providerId) {
    return PROVIDER_DEFINITIONS[providerId] || null;
  }

  function providerConfig(settings, providerId = settings?.provider) {
    const definition = providerDefinition(providerId);
    const saved =
      settings && typeof settings === "object" && settings.providerConfigs?.[providerId]
        ? settings.providerConfigs[providerId]
        : {};
    return { ...(definition?.defaults || {}), ...saved };
  }

  function migrateSettings(saved) {
    const raw = saved?.settings && typeof saved.settings === "object" ? saved.settings : saved || {};
    const settings = defaultSettings();
    for (const key of Object.keys(BASE_DEFAULT_SETTINGS)) {
      if (key !== "provider" && raw[key] !== undefined) settings[key] = raw[key];
    }
    const stripLiveLines = Number(settings.recordingStripLiveLines);
    settings.recordingStripLiveText = settings.recordingStripLiveText !== false;
    settings.recordingStripLiveLines = Number.isFinite(stripLiveLines)
      ? Math.max(2, Math.min(12, Math.round(stripLiveLines)))
      : 2;
    settings.glossary = normalizeGlossary(settings.glossary ?? raw.glossaryText ?? "");
    settings.autoSpeaker = Boolean(settings.autoSpeaker);
    settings.speakerCount = clampInteger(Number(settings.speakerCount), 0, 6, 0);
    settings.speakerMax = clampInteger(Number(settings.speakerMax), 2, 8, 4);
    if (settings.speakerCount > settings.speakerMax) settings.speakerMax = settings.speakerCount;
    settings.recordingSource = normalizeRecordingSource(settings.recordingSource);
    settings.microphoneInputDeviceId = String(settings.microphoneInputDeviceId || "").trim();
    settings.microphoneVoiceFilter = settings.microphoneVoiceFilter !== false;
    settings.systemAudioInputDeviceId = String(settings.systemAudioInputDeviceId || "").trim();
    settings.autoCollectTodos = Boolean(settings.autoCollectTodos);
    settings.todoNotePath =
      normalizeFolder(String(settings.todoNotePath || "")) || BASE_DEFAULT_SETTINGS.todoNotePath;
    settings.noteWriteMode =
      String(settings.noteWriteMode || "") === "perRecording" ? "perRecording" : "daily";
    settings.noteNamingTemplate =
      String(settings.noteNamingTemplate || "").trim() || BASE_DEFAULT_SETTINGS.noteNamingTemplate;
    settings.audioNamingTemplate =
      String(settings.audioNamingTemplate || "").trim() || BASE_DEFAULT_SETTINGS.audioNamingTemplate;
    settings.noteTemplate = String(settings.noteTemplate || "");
    settings.glossaryFilePath =
      normalizeFolder(String(settings.glossaryFilePath || "")) ||
      BASE_DEFAULT_SETTINGS.glossaryFilePath;
    settings.ytdlpPath = String(settings.ytdlpPath || "").trim() || "yt-dlp";
    settings.ytdlpCookies = String(settings.ytdlpCookies || "").trim();
    settings.dictationTarget = ["paste", "editor", "clipboard"].includes(settings.dictationTarget)
      ? settings.dictationTarget
      : "paste";
    settings.dictationGlobalShortcut = String(settings.dictationGlobalShortcut || "").trim();

    let providerId = typeof raw.provider === "string" ? raw.provider : settings.provider;
    if (!providerDefinition(providerId)) providerId = "openai-compatible";
    settings.provider = providerId;

    if (raw.providerConfigs && typeof raw.providerConfigs === "object") {
      for (const [id, definition] of Object.entries(PROVIDER_DEFINITIONS)) {
        const savedConfig = raw.providerConfigs[id];
        if (savedConfig && typeof savedConfig === "object") {
          settings.providerConfigs[id] = { ...definition.defaults, ...savedConfig };
        }
      }
    }

    const legacyPatch = {};
    for (const key of LEGACY_PROVIDER_KEYS) {
      if (raw[key] !== undefined) legacyPatch[key] = raw[key];
    }
    if (Object.keys(legacyPatch).length > 0) {
      settings.providerConfigs[providerId] = {
        ...providerConfig(settings, providerId),
        ...legacyPatch
      };
    }
    const seenFallbackProviders = new Set([settings.provider]);
    const savedFallbacks = Array.isArray(raw.fallbackProviders) ? raw.fallbackProviders : [];
    settings.fallbackProviders = [0, 1].map((index) => {
      const id = String(savedFallbacks[index] || "").trim();
      if (!id || !providerDefinition(id) || seenFallbackProviders.has(id)) return "";
      seenFallbackProviders.add(id);
      return id;
    });
    const textAiDefaults = defaultTextAiServices();
    const savedTextAiServices = Array.isArray(raw.textAiServices) ? raw.textAiServices : null;
    const legacyPrimary = {
      preset: raw.textAiPreset !== undefined ? raw.textAiPreset : settings.textAiPreset,
      baseUrl: raw.textAiBaseUrl !== undefined ? raw.textAiBaseUrl : settings.textAiBaseUrl,
      apiKey: raw.textAiApiKey !== undefined ? raw.textAiApiKey : settings.textAiApiKey,
      model: raw.textAiModel !== undefined ? raw.textAiModel : settings.textAiModel,
      temperature: raw.textAiTemperature !== undefined ? raw.textAiTemperature : settings.textAiTemperature
    };
    settings.textAiServices = textAiDefaults.map((fallback, index) => {
      if (index === 0) {
        return normalizeTextAiService(
          savedTextAiServices ? savedTextAiServices[0] : legacyPrimary,
          fallback,
          true
        );
      }
      return normalizeTextAiService(
        savedTextAiServices ? savedTextAiServices[index] : undefined,
        fallback,
        false
      );
    });
    syncPrimaryTextAiFields(settings);
    return settings;
  }

  function providerSignature(settings) {
    const publicFields = {
      openaiOfficial: ["model", "language", "prompt"],
      mimoAsr: ["billingMode", "baseUrl", "model", "language"],
      localNativeAsr: ["sidecarPath", "modelId", "language", "prompt"]
    };
    const ids = transcriptionServiceIds(settings);
    return JSON.stringify(
      ids.map((providerId) => {
        const config = providerConfig(settings, providerId);
        const keys =
          publicFields[providerId] ||
          Object.keys(config).filter((key) => !/key|secret|token|json/i.test(key));
        return [providerId, ...keys.map((key) => [key, config[key]])];
      })
    );
  }

  function clampInteger(value, minimum, maximum, fallback) {
    if (!Number.isFinite(value)) return fallback;
    return Math.max(minimum, Math.min(maximum, Math.round(value)));
  }

  function normalizeRecordingSource(value) {
    return value === "system" || value === "mixed" ? value : "microphone";
  }

  const ACCELERATOR_CODE_MAP = {
    Space: "Space",
    Enter: "Enter",
    NumpadEnter: "Enter",
    Tab: "Tab",
    Backspace: "Backspace",
    Delete: "Delete",
    Escape: "Escape",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    Home: "Home",
    End: "End",
    PageUp: "PageUp",
    PageDown: "PageDown",
    Insert: "Insert"
  };

  function acceleratorKeyFromCode(code) {
    const value = String(code || "");
    if (/^Key[A-Z]$/.test(value)) return value.slice(3);
    if (/^Digit[0-9]$/.test(value)) return value.slice(5);
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(value)) return value;
    if (ACCELERATOR_CODE_MAP[value]) return ACCELERATOR_CODE_MAP[value];
    const numpad = /^Numpad([0-9])$/.exec(value);
    if (numpad) return `num${numpad[1]}`;
    return "";
  }

  function acceleratorFromKeyboardEvent(event, platform = typeof process !== "undefined" ? process.platform : "") {
    if (!event) return "";
    const key =
      acceleratorKeyFromCode(event.code) ||
      (/^[a-zA-Z0-9]$/.test(String(event.key || "")) ? String(event.key).toUpperCase() : "");
    if (!key) return "";
    const modifiers = [];
    if (event.metaKey) modifiers.push(platform === "darwin" ? "Command" : "Super");
    if (event.ctrlKey) modifiers.push("Control");
    if (event.altKey) modifiers.push("Alt");
    if (event.shiftKey) modifiers.push("Shift");
    if (!modifiers.length && !/^F\d+$/.test(key)) return "";
    return [...modifiers, key].join("+");
  }

  function formatAcceleratorDisplay(accelerator, platform = typeof process !== "undefined" ? process.platform : "") {
    const parts = String(accelerator || "")
      .split("+")
      .map((part) => part.trim())
      .filter(Boolean);
    if (!parts.length) return "";
    const key = parts.pop();
    const keyLabel = /^num[0-9]$/i.test(key)
      ? `Num${key.slice(3)}`
      : key.length === 1
        ? key.toUpperCase()
        : key;
    const tokens = new Set(parts.map((part) => part.toLowerCase()));
    if (platform === "darwin") {
      let symbols = "";
      if (tokens.has("control") || tokens.has("ctrl")) symbols += "⌃";
      if (tokens.has("alt") || tokens.has("option")) symbols += "⌥";
      if (tokens.has("shift")) symbols += "⇧";
      if (
        tokens.has("command") ||
        tokens.has("cmd") ||
        tokens.has("commandorcontrol") ||
        tokens.has("cmdorctrl") ||
        tokens.has("super") ||
        tokens.has("meta")
      ) {
        symbols += "⌘";
      }
      return `${symbols}${keyLabel}`;
    }
    const labels = [];
    if (
      tokens.has("commandorcontrol") ||
      tokens.has("cmdorctrl") ||
      tokens.has("control") ||
      tokens.has("ctrl")
    ) {
      labels.push("Ctrl");
    }
    if (tokens.has("alt") || tokens.has("option")) labels.push("Alt");
    if (tokens.has("shift")) labels.push("Shift");
    if (
      tokens.has("command") ||
      tokens.has("cmd") ||
      tokens.has("super") ||
      tokens.has("meta")
    ) {
      labels.push("Win");
    }
    labels.push(keyLabel);
    return labels.join("+");
  }

  function normalizeGlossaryRule(from, to) {
    const wrong = String(from ?? "")
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, 160);
    const right = String(to ?? "")
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, 160);
    if (!wrong || !right || wrong === right) return null;
    return { from: wrong, to: right };
  }

  function normalizeGlossary(input) {
    const rows = Array.isArray(input)
      ? input
      : String(input ?? "")
          .replace(/\r\n?/g, "\n")
          .split("\n")
          .map((line) =>
            line
              .replace(/^\s*(?:[-*+]|\d+[.)])\s*/, "")
              .replace(/^\|?\s*|\s*\|?$/g, "")
          );
    const seen = new Set();
    const rules = [];
    for (const row of rows) {
      let rule = null;
      if (row && typeof row === "object") {
        rule = normalizeGlossaryRule(row.from, row.to);
      } else {
        const line = String(row || "").trim();
        if (!line || /^(?:错误|原词|from)\s*(?:=>|->|\t|\|)\s*(?:正确|替换|to)/i.test(line)) {
          continue;
        }
        const parts = line.split(/\s*(?:=>|->|\t|\|)\s*/);
        if (parts.length >= 2) rule = normalizeGlossaryRule(parts[0], parts[1]);
      }
      if (!rule) continue;
      const key = rule.from.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      rules.push(rule);
      if (rules.length >= 500) break;
    }
    return rules;
  }

  function formatGlossary(rules) {
    return normalizeGlossary(rules)
      .map((rule) => `${rule.from} => ${rule.to}`)
      .join("\n");
  }

  function glossaryToMarkdown(rules) {
    const rows = normalizeGlossary(rules);
    return [
      "# 声笺术语词典",
      "",
      "每行一条术语替换规则，箭头左侧写原词，右侧写正确写法。",
      "",
      ...rows.map((rule) => `- ${rule.from} => ${rule.to}`),
      ""
    ].join("\n");
  }

  function applyGlossary(text, glossary) {
    const source = String(text ?? "");
    const rules = normalizeGlossary(glossary).sort((left, right) => right.from.length - left.from.length);
    if (!source || !rules.length) return source;
    const replacements = new Map(rules.map((rule) => [rule.from, rule.to]));
    const pattern = new RegExp(
      [...replacements.keys()]
        .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|"),
      "g"
    );
    return source.replace(pattern, (match) => replacements.get(match) ?? match);
  }

  function sanitizePathPart(value, fallback = "未命名") {
    const sanitized = sanitizeFileName(String(value ?? "").replace(/[/\\]+/g, " "), fallback);
    return sanitized || fallback;
  }

  function renderNamingTemplate(template, context = {}) {
    const date = context.date instanceof Date ? context.date : new Date(context.date || Date.now());
    const title = sanitizePathPart(context.title, "录音");
    const id = sanitizePathPart(context.id, makeRecordingId(date));
    const source = sanitizePathPart(context.source || "microphone", "microphone");
    const values = {
      date: formatDateYmd(date),
      time: formatTimeHms(date),
      compactTime: `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`,
      title,
      id,
      source
    };
    const templateText = String(template || "")
      .replace(/\\/g, "/")
      .replace(/\{\{\s*(date|time|compactTime|title|id|source)\s*\}\}/gi, (_, key) => {
        const found = Object.keys(values).find((name) => name.toLowerCase() === key.toLowerCase());
        return found ? values[found] : "";
      });
    const parts = templateText
      .split("/")
      .map((part) => sanitizePathPart(part, ""))
      .filter(Boolean);
    return parts.join("/");
  }

  function recordingAudioPathForSettings(settings, date, id, extension, title = "", source = "") {
    const normalizedExtension = String(extension || "webm").replace(/^\./, "").toLowerCase();
    const template =
      String(settings?.audioNamingTemplate || "").trim() ||
      BASE_DEFAULT_SETTINGS.audioNamingTemplate;
    const relative = renderNamingTemplate(template, { date, id, title, source });
    const withExtension = `${relative.replace(/\.(?:mp3|m4a|wav|webm|ogg|oga|flac|aac|mp4|mov|m4v|mkv|avi|wmv)$/i, "")}.${normalizedExtension}`;
    return joinVaultPath(settings?.audioFolder || BASE_DEFAULT_SETTINGS.audioFolder, withExtension);
  }

  function recordingNotePathForSettings(settings, date, title = "", id = "") {
    if (String(settings?.noteWriteMode || "daily") !== "perRecording") {
      return recordingNotePath(
        settings?.noteFolder || BASE_DEFAULT_SETTINGS.noteFolder,
        date
      );
    }
    const template =
      String(settings?.noteNamingTemplate || "").trim() ||
      BASE_DEFAULT_SETTINGS.noteNamingTemplate;
    const relative = renderNamingTemplate(template, { date, title, id }).replace(/\.md$/i, "");
    return joinVaultPath(
      settings?.noteFolder || BASE_DEFAULT_SETTINGS.noteFolder,
      `${relative || sanitizePathPart(title, "录音")}.md`
    );
  }

  function parseTodoItems(text) {
    const seen = new Set();
    const todos = [];
    for (const line of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
      const match = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
      if (!match) continue;
      const textValue = match[2].replace(/\s+/g, " ").trim();
      if (!textValue) continue;
      const key = textValue.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      todos.push({ text: textValue, checked: match[1].toLowerCase() === "x" });
    }
    return todos;
  }

  function extractLooseTodoItems(text) {
    const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
    const candidates = [];
    let inTodoSection = false;
    for (const original of lines) {
      const line = original.trim();
      if (/^#{1,6}\s+/.test(line)) {
        inTodoSection = /待办|行动项|下一步|todo|action item/i.test(line);
        continue;
      }
      const explicit = /^(?:待办|TODO|行动项|下一步)[:：]\s*(.+)$/i.exec(line);
      if (explicit) {
        candidates.push(parseTodoItems(explicit[1])[0] || explicit[1]);
        continue;
      }
      if (!inTodoSection) continue;
      if (!line || /^\|/.test(line) || /^[-*_]{3,}$/.test(line)) continue;
      const checkbox = parseTodoItems(line)[0];
      if (checkbox) {
        candidates.push(checkbox);
        continue;
      }
      const cleaned = line.replace(/^(?:[-*+]|\d+[.)])\s*/, "").trim();
      if (cleaned) candidates.push(cleaned);
    }
    return normalizeTodoItems(candidates);
  }

  function normalizeTodoItems(items) {
    return parseTodoItems(
      (Array.isArray(items) ? items : [])
        .map((item) =>
          typeof item === "string"
            ? `- [ ] ${item}`
            : `- [${item?.checked ? "x" : " "}] ${item?.text || item?.content || ""}`
        )
        .join("\n")
    );
  }

  function renderTodoItems(items) {
    return normalizeTodoItems(items)
      .map((item) => `- [${item.checked ? "x" : " "}] ${item.text}`)
      .join("\n");
  }

  function todoBlockForItem(item) {
    if (!item?.id || item.summaryOwner === false) return "";
    const todos = normalizeTodoItems(item.todos);
    if (!todos.length) return "";
    return [
      `<!-- voice-inbox-todo:${item.id}:start -->`,
      `## ${sanitizeFileName(item.title, "录音")}`,
      "",
      renderTodoItems(todos),
      `<!-- voice-inbox-todo:${item.id}:end -->`
    ].join("\n");
  }

  function replaceTodoBlock(noteText, item) {
    const source = String(noteText || "");
    const block = todoBlockForItem(item);
    const start = `<!-- voice-inbox-todo:${item.id}:start -->`;
    const end = `<!-- voice-inbox-todo:${item.id}:end -->`;
    const startIndex = source.indexOf(start);
    const endIndex = source.indexOf(end, Math.max(0, startIndex));
    if (!block) {
      return removeMarkedBlock(source, start, end);
    }
    if (startIndex >= 0 && endIndex >= startIndex) {
      return `${source.slice(0, startIndex)}${block}${source.slice(endIndex + end.length)}`;
    }
    const prefix = source.trimEnd();
    return prefix ? `${prefix}\n\n${block}\n` : `${block}\n`;
  }

  function removeMarkedBlock(source, start, end) {
    const text = String(source || "");
    const startIndex = text.indexOf(start);
    if (startIndex < 0) return text;
    const endIndex = text.indexOf(end, startIndex);
    if (endIndex < 0) return text;
    const before = text.slice(0, startIndex).replace(/\n+$/g, "");
    const after = text.slice(endIndex + end.length).replace(/^\n+/g, "");
    if (before && after) return `${before}\n\n${after}`;
    if (before) return `${before}\n`;
    return after;
  }

  function removeTodoBlock(noteText, itemId) {
    return removeMarkedBlock(
      noteText,
      `<!-- voice-inbox-todo:${itemId}:start -->`,
      `<!-- voice-inbox-todo:${itemId}:end -->`
    );
  }

  function initialTodoNote() {
    return ["# 声笺待办", "", "由声笺从会议纪要中自动汇集。", ""].join("\n");
  }

  function queueItemTemplateValues(item) {
    const date = new Date(item.createdAt || Date.now());
    const rawTranscript = itemTranscript(item);
    const rawPolished = normalizeTranscriptText(item.polishedText || "");
    const summary =
      item.summaryOwner === false ? "" : normalizeTranscriptText(item.meetingSummary || "");
    const speakers = normalizeTranscriptText(item.speakerTranscript || "");
    const todos = renderTodoItems(item.todos);
    const audio = item.audioDeleted ? "_录音文件已删除。_" : `![[${item.audioPath}]]`;
    return {
      title: sanitizeFileName(item.title, "录音").replace(/\n/g, " "),
      date: formatDateYmd(date),
      time: formatTimeHms(date),
      datetime: formatDisplayDateTime(date),
      audio,
      audioPath: item.audioPath || "",
      transcript: rawTranscript,
      polished: rawPolished,
      summary,
      speakers,
      todos,
      tags: Array.isArray(item.tags) ? item.tags.join("、") : "",
      duration: Number(item.durationMs) > 0 ? formatDurationMs(item.durationMs) : "",
      source: item.source || "",
      status: item.textDeleted ? "文本已删除" : statusLabel(item.status)
    };
  }

  function renderRecordingNoteTemplate(template, item) {
    const values = queueItemTemplateValues(item);
    return String(template || "").replace(
      /\{\{\s*(title|date|time|datetime|audio|audioPath|transcript|polished|summary|speakers|todos|tags|duration|source|status)\s*\}\}/gi,
      (_, key) => {
        const found = Object.keys(values).find((name) => name.toLowerCase() === key.toLowerCase());
        return found ? String(values[found] ?? "") : "";
      }
    );
  }

  function pad(value, length = 2) {
    return String(value).padStart(length, "0");
  }

  function formatDateYmd(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function formatTimeHms(date = new Date()) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function formatCompactTime(date = new Date()) {
    return `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  }

  function formatDisplayDateTime(date = new Date()) {
    return `${formatDateYmd(date)} ${formatTimeHms(date)}`;
  }

  function formatDurationMs(durationMs) {
    const value = Number(durationMs);
    if (!Number.isFinite(value) || value <= 0) return "";
    const totalSeconds = Math.max(1, Math.round(value / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
      ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;
  }

  const RECORDING_TAG_SUGGESTIONS = Object.freeze([
    "周会",
    "日会",
    "月会",
    "需求会",
    "项目会",
    "评审会",
    "复盘会",
    "临时会"
  ]);

  function normalizeRecordingTags(input) {
    const list = Array.isArray(input)
      ? input
      : typeof input === "string"
        ? input.split(/[,，、;；\n]+/)
        : [];
    const seen = new Set();
    const tags = [];
    for (const raw of list) {
      const tag = String(raw || "")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^#+/, "")
        .trim()
        .slice(0, 30);
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
      if (tags.length >= 20) break;
    }
    return tags;
  }

  function matchesRecordingTags(itemTags, selectedTags) {
    const selected = normalizeRecordingTags(selectedTags);
    if (!selected.length) return true;
    const itemSet = new Set(normalizeRecordingTags(itemTags).map((tag) => tag.toLowerCase()));
    return selected.every((tag) => itemSet.has(tag.toLowerCase()));
  }

  function parseLocalDate(value) {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value || "").trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  function dateRangeForPreset(preset, now = new Date(), customStart = "", customEnd = "") {
    const current = now instanceof Date ? now : new Date(now);
    const year = current.getFullYear();
    const month = current.getMonth();
    const day = current.getDate();
    if (preset === "today") {
      return {
        start: new Date(year, month, day).getTime(),
        end: new Date(year, month, day + 1).getTime()
      };
    }
    if (preset === "week") {
      const offset = (current.getDay() + 6) % 7;
      return {
        start: new Date(year, month, day - offset).getTime(),
        end: new Date(year, month, day - offset + 7).getTime()
      };
    }
    if (preset === "month") {
      return {
        start: new Date(year, month, 1).getTime(),
        end: new Date(year, month + 1, 1).getTime()
      };
    }
    if (preset === "custom") {
      const startDate = parseLocalDate(customStart);
      const endDate = parseLocalDate(customEnd);
      if (!startDate && !endDate) return null;
      return {
        start: startDate ? startDate.getTime() : -Infinity,
        end: endDate
          ? new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + 1).getTime()
          : Infinity
      };
    }
    return null;
  }

  function isTimestampInDateRange(timestamp, range) {
    if (!range) return true;
    const value = Number(timestamp);
    if (!Number.isFinite(value)) return false;
    return value >= range.start && value < range.end;
  }

  function isAutoRecordingTitle(title) {
    const value = String(title || "").trim();
    return /^录音 \d{4}-\d{2}-\d{2} \d{2}[: ]\d{2}[: ]\d{2}( · 第 \d+ 段)?$/.test(value);
  }

  function deriveTitleFromText(text, maxLength = 20) {
    const normalized = normalizeTranscriptText(text || "");
    if (!normalized) return "";
    const firstSentence = normalized.split(/[。！？!?；;\n]/)[0] || normalized;
    const compact = firstSentence
      .replace(/[，,、：:,.．]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!compact) return "";
    const limit = Math.max(4, Number(maxLength) || 20);
    if (compact.length <= limit) return compact;
    return `${compact.slice(0, limit).trim()}…`;
  }

  function sanitizeFileName(input, fallback = "录音") {
    const cleaned = String(input || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/[\\/:*?"<>|#^[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[. ]+$/g, "");
    return cleaned || fallback;
  }

  function normalizeFolder(value) {
    return String(value || "")
      .replace(/\\/g, "/")
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .join("/");
  }

  function joinVaultPath(...parts) {
    return parts
      .map((part) => normalizeFolder(part).replace(/^\/+|\/+$/g, ""))
      .filter(Boolean)
      .join("/");
  }

  function mimeToExtension(mime) {
    const value = String(mime || "").toLowerCase();
    if (value.includes("webm")) return "webm";
    if (value.includes("mp4") || value.includes("m4a")) return "m4a";
    if (value.includes("ogg")) return "ogg";
    if (value.includes("wav")) return "wav";
    return "webm";
  }

  function makeRecordingId(date = new Date()) {
    const suffix = Math.random().toString(36).slice(2, 8);
    return `vi-${date.getTime().toString(36)}-${suffix}`;
  }

  function recordingAudioPath(baseFolder, date, id, extension) {
    return joinVaultPath(
      baseFolder,
      formatDateYmd(date),
      `${id}-${formatCompactTime(date)}.${extension || "webm"}`
    );
  }

  function recordingNotePath(baseFolder, date) {
    return joinVaultPath(baseFolder, `${formatDateYmd(date)}.md`);
  }

  function normalizeOpenAIEndpoint(baseUrl) {
    const value = String(baseUrl || "").trim().replace(/\/+$/g, "");
    if (!value) return "";
    if (/\/audio\/transcriptions$/i.test(value)) return value;
    if (/\/v1$/i.test(value)) return `${value}/audio/transcriptions`;
    return `${value}/v1/audio/transcriptions`;
  }

  function normalizeChatEndpoint(baseUrl) {
    const value = String(baseUrl || "").trim().replace(/\/+$/g, "");
    if (!value) return "";
    if (/\/chat\/completions$/i.test(value)) return value;
    if (/\/compatible-mode\/v\d+$/i.test(value) || /\/api\/v\d+$/i.test(value) || /\/v\d+$/i.test(value)) {
      return `${value}/chat/completions`;
    }
    return `${value}/v1/chat/completions`;
  }

  function normalizeTranscriptionEndpoint(settings) {
    const providerId = typeof settings === "string" ? settings : settings?.provider;
    const config =
      settings && typeof settings === "object" && settings.providerConfigs
        ? providerConfig(settings, providerId)
        : settings || {};
    if (providerId === "whisper-cpp") return String(config.baseUrl || "").trim();
    if (providerId === "openaiOfficial") return "https://api.openai.com/v1/audio/transcriptions";
    if (providerId === "localOpenAiCompatible") return normalizeOpenAIEndpoint(config.endpoint);
    if (providerId === "mimoAsr") {
      return `${String(config.baseUrl || "").trim().replace(/\/+$/g, "")}/chat/completions`;
    }
    return normalizeOpenAIEndpoint(config.baseUrl);
  }

  function isHttpUrl(value) {
    return /^https?:\/\/\S+$/i.test(String(value || "").trim());
  }

  function validateProviderConfig(providerId, config) {
    if (!providerDefinition(providerId)) return "请选择有效的转写服务类型。";
    const value = (key) => String(config?.[key] || "").trim();
    if (
      ["openai-compatible", "whisper-cpp", "siliconFlow", "localOpenAiCompatible", "magpie", "mimoAsr"].includes(
        providerId
      )
    ) {
      const url = providerId === "localOpenAiCompatible" ? value("endpoint") : value("baseUrl");
      if (!url) return "请填写转写服务的 URL。";
      if (!isHttpUrl(url)) return "转写服务 URL 必须以 http:// 或 https:// 开头。";
    }
    if (
      ["siliconFlow", "openaiOfficial", "mimoAsr", "cloudflareWorkersAi", "geminiAudio", "aliyunDashScopeAsr", "volcengineAsr"].includes(
        providerId
      ) &&
      !value("apiKey")
    ) {
      return "请填写 API Key。";
    }
    if (providerId === "cloudflareWorkersAi" && !value("accountId")) {
      return "请填写 Cloudflare Account ID。";
    }
    if (["siliconFlow", "openaiOfficial", "mimoAsr", "cloudflareWorkersAi", "geminiAudio", "aliyunDashScopeAsr"].includes(providerId) && !value("model")) {
      return "请填写转写模型名称。";
    }
    if (providerId === "tencentAsr") {
      if (!value("secretId") || !value("secretKey")) return "请填写腾讯云 SecretId 和 SecretKey。";
      if (!value("region")) return "请填写腾讯云地域。";
      if (!value("engineModelType")) return "请填写腾讯云 EngineModelType。";
      if (!["1", "2"].includes(value("channelNum"))) return "腾讯云 ChannelNum 只能是 1 或 2。";
    }
    if (providerId === "aliyunDashScopeAsr" && !value("model")) return "请填写阿里云百炼模型名称。";
    if (providerId === "volcengineAsr" && !value("resourceId")) return "请填写豆包语音识别资源 ID。";
    if (providerId === "azureSpeech") {
      if (!value("endpoint")) return "请填写 Azure Speech endpoint。";
      if (!isHttpUrl(value("endpoint"))) return "Azure Speech endpoint 必须以 http:// 或 https:// 开头。";
      if (!value("subscriptionKey")) return "请填写 Azure Speech subscription key。";
      if (!value("locales")) return "请填写识别语言，例如 zh-CN。";
    }
    if (providerId === "googleSpeechV1") {
      if (!value("accessToken") && !value("serviceAccountJson")) {
        return "请填写 Google Access Token 或 Service Account JSON。";
      }
      if (value("serviceAccountJson")) {
        try {
          const account = JSON.parse(value("serviceAccountJson"));
          if (!account.client_email || !account.private_key) {
            return "Google Service Account JSON 缺少 client_email 或 private_key。";
          }
        } catch {
          return "Google Service Account JSON 不是有效的 JSON。";
        }
      }
      if (!value("languageCode")) return "请填写 Google 识别语言代码，例如 zh-CN。";
      if (!value("model")) return "请填写 Google Speech-to-Text 模型。";
    }
    if (providerId === "localNativeAsr") {
      if (!value("sidecarPath")) return "请填写 whisper.cpp 可执行文件路径。";
      if (!value("modelId")) return "请填写本地 GGML 模型文件路径。";
    }
    if (
      ["openai-compatible", "localOpenAiCompatible", "magpie"].includes(providerId) &&
      !value("model")
    ) {
      return "请填写转写模型名称。";
    }
    return "";
  }

  function validateTranscriptionSettings(settings) {
    if (typeof settings === "string") return validateProviderConfig(settings, {});
    const ids = transcriptionServiceIds(settings);
    if (!ids.length) return "请选择有效的转写服务。";
    const hasProviderConfigs = Boolean(
      settings && typeof settings === "object" && settings.providerConfigs
    );
    const errors = ids.map((providerId) => {
      const config = hasProviderConfigs
        ? providerConfig(settings, providerId)
        : providerId === settings?.provider
          ? settings || {}
          : providerConfig(settings, providerId);
      return validateProviderConfig(providerId, config);
    });
    return errors.some((error) => error === "") ? "" : errors[0];
  }

  function validateTextAiService(config) {
    if (!String(config?.baseUrl || "").trim()) return "请填写 AI 文本服务的 URL。";
    if (!isHttpUrl(config.baseUrl)) return "AI 文本服务 URL 必须以 http:// 或 https:// 开头。";
    if (!String(config.model || "").trim()) return "请填写 AI 润色/纪要模型名称。";
    return "";
  }

  function validateTextAiSettings(settings) {
    const services = textAiServices(settings).filter((service) => service.enabled);
    if (!services.length) return "请至少启用一个 AI 文本服务。";
    const errors = services.map(validateTextAiService);
    return errors.some((error) => error === "") ? "" : errors[0];
  }

  function magpieModelsEndpoint(baseUrl, kind = "chat") {
    const value = String(baseUrl || "").trim().replace(/\/+$/g, "");
    if (!value) return "";
    const root = value
      .replace(/\/chat\/completions$/i, "")
      .replace(/\/audio\/transcriptions$/i, "")
      .replace(/\/v1$/i, "");
    const normalizedKind = kind === "transcription" ? "transcription" : "chat";
    return `${root}/v1/models?kind=${normalizedKind}`;
  }

  function isLocalMagpieUrl(baseUrl) {
    const match = String(baseUrl || "").trim().match(/^https?:\/\/(\[[^\]]+\]|[^/:?#]+)(?::\d+)?/i);
    if (!match) return false;
    const host = match[1].toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  }

  function segmentRanges(duration, segmentSeconds, overlapSeconds) {
    const segment = Math.max(30, Math.min(900, Number(segmentSeconds) || 270));
    const overlap = Math.max(0, Math.min(Math.min(15, segment - 10), Number(overlapSeconds) || 0));
    if (!Number.isFinite(duration) || duration <= segment) {
      return [{ start: 0, end: Math.max(0, duration || 0) }];
    }
    const stride = Math.max(10, segment - overlap);
    const ranges = [];
    let start = 0;
    while (start < duration - 0.05) {
      const end = Math.min(duration, start + segment);
      ranges.push({ start, end });
      if (end >= duration - 0.05) break;
      start += stride;
    }
    return ranges;
  }

  function normalizeTranscriptText(text) {
    return String(text || "")
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function findTextOverlap(previous, next, maxChars = 160) {
    const left = String(previous || "");
    const right = String(next || "");
    const maximum = Math.min(maxChars, left.length);
    const window = right.slice(0, Math.min(right.length, maxChars * 3));
    for (let size = maximum; size >= 4; size -= 1) {
      const suffix = left.slice(-size);
      const position = window.indexOf(suffix);
      if (position >= 0) return position + size;
    }
    return 0;
  }

  function needsWordSpace(left, right) {
    if (!left || !right) return false;
    return /[A-Za-z0-9]$/.test(left) && /^[A-Za-z0-9]/.test(right);
  }

  function appendTranscriptPart(previous, nextPart) {
    const left = normalizeTranscriptText(previous);
    const right = normalizeTranscriptText(nextPart);
    if (!right) return { transcript: left, appended: "" };
    if (!left) return { transcript: right, appended: right };
    const consumed = findTextOverlap(left, right);
    const remainder = right.slice(consumed);
    if (!remainder) return { transcript: left, appended: "" };
    const appended = `${needsWordSpace(left, remainder) ? " " : ""}${remainder}`;
    return { transcript: `${left}${appended}`, appended };
  }

  function mergeTranscriptParts(parts) {
    let output = "";
    for (const rawPart of Array.isArray(parts) ? parts : []) {
      output = appendTranscriptPart(output, rawPart).transcript;
    }
    return normalizeTranscriptText(output);
  }

  function statusLabel(status) {
    switch (status) {
      case "processing":
        return "正在转写";
      case "done":
        return "已完成";
      case "failed":
        return "转写失败";
      default:
        return "等待转写";
    }
  }

  function itemTranscript(item) {
    if (item.transcript) return normalizeTranscriptText(item.transcript);
    return mergeTranscriptParts(item.segmentTexts || []);
  }

  function clearQueueItemTranscript(item) {
    if (!item || typeof item !== "object") return item;
    item.segmentTexts = [];
    item.transcript = "";
    item.progress = { done: 0, total: 0 };
    item.polishedText = "";
    item.customSpeakerNames = [];
    item.liveDraft = "";
    item.polishStatus = "idle";
    item.polishError = "";
    item.titleStatus = "idle";
    item.titleError = "";
    item.meetingSummary = "";
    item.summaryStatus = "idle";
    item.summaryError = "";
    item.speakerTranscript = "";
    item.speakerSegments = [];
    item.speakerStatus = "idle";
    item.speakerError = "";
    item.speakerCount = 0;
    item.todos = [];
    item.status = "done";
    item.error = "";
    item.textDeleted = true;
    return item;
  }

  function markQueueItemAudioDeleted(item) {
    if (!item || typeof item !== "object") return item;
    item.audioDeleted = true;
    return item;
  }

  function normalizeFeatureVector(features) {
    const vector = Array.isArray(features) ? features.map(Number) : [];
    if (!vector.length || vector.some((value) => !Number.isFinite(value))) return null;
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    return magnitude > 0 ? vector.map((value) => value / magnitude) : null;
  }

  function standardizeFeatureVectors(frames) {
    const vectors = frames.map((frame) => frame.features);
    if (!vectors.length) return [];
    const dimension = vectors[0].length;
    const means = Array(dimension).fill(0);
    const deviations = Array(dimension).fill(0);
    for (const vector of vectors) {
      for (let index = 0; index < dimension; index += 1) means[index] += vector[index];
    }
    for (let index = 0; index < dimension; index += 1) means[index] /= vectors.length;
    for (const vector of vectors) {
      for (let index = 0; index < dimension; index += 1) {
        const delta = vector[index] - means[index];
        deviations[index] += delta * delta;
      }
    }
    for (let index = 0; index < dimension; index += 1) {
      deviations[index] = Math.sqrt(deviations[index] / Math.max(1, vectors.length)) || 1;
    }
    return vectors.map((vector) => {
      const normalized = normalizeFeatureVector(
        vector.map((value, index) => (value - means[index]) / deviations[index])
      );
      return normalized || Array(dimension).fill(0);
    });
  }

  function cosineDistance(left, right) {
    let dot = 0;
    for (let index = 0; index < left.length; index += 1) dot += left[index] * right[index];
    return Math.max(0, 1 - dot);
  }

  function kMeansSpeakerClusters(vectors, count) {
    if (!vectors.length || count <= 0) return [];
    if (count === 1) return vectors.map(() => 0);
    const centers = [vectors[0]];
    while (centers.length < Math.min(count, vectors.length)) {
      let next = vectors[0];
      let nextDistance = -1;
      for (const vector of vectors) {
        const distance = Math.min(...centers.map((center) => cosineDistance(vector, center)));
        if (distance > nextDistance) {
          nextDistance = distance;
          next = vector;
        }
      }
      centers.push(next);
    }
    let labels = vectors.map(() => 0);
    for (let iteration = 0; iteration < 12; iteration += 1) {
      const nextLabels = vectors.map((vector) => {
        let nearest = 0;
        let nearestDistance = Number.POSITIVE_INFINITY;
        centers.forEach((center, index) => {
          const distance = cosineDistance(vector, center);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = index;
          }
        });
        return nearest;
      });
      if (nextLabels.every((label, index) => label === labels[index])) break;
      labels = nextLabels;
      for (let cluster = 0; cluster < centers.length; cluster += 1) {
        const members = vectors.filter((_, index) => labels[index] === cluster);
        if (!members.length) continue;
        const summed = Array(vectors[0].length).fill(0);
        for (const member of members) {
          for (let index = 0; index < summed.length; index += 1) summed[index] += member[index];
        }
        centers[cluster] = normalizeFeatureVector(summed) || centers[cluster];
      }
    }
    return labels;
  }

  function silhouetteForLabels(vectors, labels) {
    if (!vectors.length) return 0;
    const clusters = new Set(labels);
    if (clusters.size < 2) return 0;
    const step = Math.max(1, Math.ceil(vectors.length / 240));
    let total = 0;
    let samples = 0;
    for (let index = 0; index < vectors.length; index += step) {
      const own = labels[index];
      const sums = new Map();
      const counts = new Map();
      for (let other = 0; other < vectors.length; other += 1) {
        if (other === index) continue;
        const label = labels[other];
        sums.set(label, (sums.get(label) || 0) + cosineDistance(vectors[index], vectors[other]));
        counts.set(label, (counts.get(label) || 0) + 1);
      }
      const ownCount = counts.get(own) || 0;
      const a = ownCount ? sums.get(own) / ownCount : 0;
      let b = Number.POSITIVE_INFINITY;
      for (const label of clusters) {
        if (label === own) continue;
        const count = counts.get(label) || 0;
        if (count) b = Math.min(b, sums.get(label) / count);
      }
      if (!Number.isFinite(b)) continue;
      total += (b - a) / Math.max(a, b, 1e-9);
      samples += 1;
    }
    return samples ? total / samples : 0;
  }

  function clusterSpeakerFrames(frames, options = {}) {
    const input = (Array.isArray(frames) ? frames : [])
      .filter(
        (frame) =>
          frame &&
          Number.isFinite(Number(frame.start)) &&
          Number.isFinite(Number(frame.end)) &&
          normalizeFeatureVector(frame.features)
      )
      .map((frame) => ({
        start: Number(frame.start),
        end: Number(frame.end),
        features: normalizeFeatureVector(frame.features)
      }));
    if (!input.length) return [];
    const maximum = clampInteger(Number(options.maxSpeakers), 2, 8, 4);
    const fixed = clampInteger(Number(options.speakerCount), 0, maximum, 0);
    const vectors = standardizeFeatureVectors(input);
    if (fixed === 1 || vectors.length < 2) {
      return input.map((frame) => ({ start: frame.start, end: frame.end, speaker: 1 }));
    }
    let bestLabels = vectors.map(() => 0);
    let bestCount = 1;
    let bestScore = 0;
    if (fixed >= 2) {
      bestLabels = kMeansSpeakerClusters(vectors, Math.min(fixed, vectors.length));
      bestCount = Math.max(...bestLabels) + 1;
    } else {
      for (let count = 2; count <= Math.min(maximum, vectors.length); count += 1) {
        const labels = kMeansSpeakerClusters(vectors, count);
        const score = silhouetteForLabels(vectors, labels) - count * 0.008;
        if (score > bestScore) {
          bestScore = score;
          bestLabels = labels;
          bestCount = Math.max(...labels) + 1;
        }
      }
      if (bestScore < 0.12) {
        bestLabels = vectors.map(() => 0);
        bestCount = 1;
      }
    }
    const firstAppearance = new Map();
    let nextSpeaker = 1;
    const labeled = input.map((frame, index) => {
      const cluster = bestLabels[index] ?? 0;
      if (!firstAppearance.has(cluster)) firstAppearance.set(cluster, nextSpeaker++);
      return { start: frame.start, end: frame.end, speaker: firstAppearance.get(cluster) };
    });
    const turns = [];
    for (const frame of labeled) {
      const previous = turns[turns.length - 1];
      if (previous && previous.speaker === frame.speaker && frame.start - previous.end <= 1.8) {
        previous.end = Math.max(previous.end, frame.end);
      } else {
        turns.push({ ...frame });
      }
    }
    return turns;
  }

  function splitTranscriptForTurns(text) {
    const source = String(text ?? "").replace(/\r\n?/g, "\n").trim();
    if (!source) return [];
    const chunks = source.match(/[^。！？!?；;,\n]+[。！？!?；;,\n]?/g) || [];
    const units = chunks.map((chunk) => chunk.trim()).filter(Boolean);
    if (units.length > 1) return units;
    const raw = units[0] || source;
    const maximum = 220;
    const pieces = [];
    for (let index = 0; index < raw.length; index += maximum) {
      pieces.push(raw.slice(index, index + maximum));
    }
    return pieces;
  }

  function buildSpeakerTranscript(text, turns) {
    const source = normalizeTranscriptText(text || "");
    if (!source) return "";
    const segments = (Array.isArray(turns) ? turns : []).filter(
      (turn) =>
        turn &&
        Number.isFinite(Number(turn.start)) &&
        Number.isFinite(Number(turn.end)) &&
        Number(turn.end) > Number(turn.start)
    );
    if (!segments.length) return source;
    const units = splitTranscriptForTurns(source);
    if (!units.length) return source;
    const totalDuration = segments.reduce(
      (sum, segment) => sum + Math.max(0.1, Number(segment.end) - Number(segment.start)),
      0
    );
    const totalChars = units.reduce((sum, unit) => sum + unit.length, 0);
    let characterCursor = 0;
    const grouped = [];
    for (const segment of segments) {
      const ratio = Math.max(0.1, Number(segment.end) - Number(segment.start)) / totalDuration;
      const targetChars = Math.max(1, Math.round(totalChars * ratio));
      const parts = [];
      let consumed = 0;
      while (characterCursor < units.length) {
        const unit = units[characterCursor++];
        if (
          parts.length &&
          Math.abs(consumed + unit.length - targetChars) > Math.abs(consumed - targetChars)
        ) {
          characterCursor -= 1;
          break;
        }
        parts.push(unit);
        consumed += unit.length;
      }
      if (!parts.length) continue;
      const speaker = Math.max(1, Math.round(Number(segment.speaker) || 1));
      const content = parts.join(" ").replace(/\s+([。！？!?；;，,])/g, "$1");
      const previous = grouped[grouped.length - 1];
      if (previous && previous.speaker === speaker) {
        previous.content += content;
        previous.end = Math.max(previous.end, segment.end);
      } else {
      grouped.push({ speaker, content, start: segment.start, end: segment.end });
      }
    }
    if (characterCursor < units.length && grouped.length) {
      grouped[grouped.length - 1].content += units.slice(characterCursor).join(" ");
    }
    return grouped
      .filter((entry) => entry.content.trim())
      .map((entry) => {
        const startTime = formatDurationMs(Math.max(0, Math.round(Number(entry.start) * 1000))) || "00:00";
        const endTime =
          formatDurationMs(Math.max(0, Math.round(Number(entry.end) * 1000))) || startTime;
        return `[${startTime}–${endTime}] 说话人 ${entry.speaker}：${entry.content.trim()}`;
      })
      .join("\n\n");
  }

  const STANDARD_SPEAKER_LABEL_RE = /^(?:说话人|speaker)\s*\d+$/i;

  function normalizeSpeakerName(value) {
    return String(value ?? "")
      .replace(/[\r\n]+/g, " ")
      .trim()
      .replace(/[：:]\s*$/u, "")
      .replace(/[：:]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 30);
  }

  function normalizedSpeakerLabelSet(knownLabels) {
    const values =
      knownLabels instanceof Set ? [...knownLabels] : Array.isArray(knownLabels) ? knownLabels : [];
    return new Set(values.map(normalizeSpeakerName).filter(Boolean));
  }

  function parseSpeakerLabelLine(line, knownLabels) {
    const match = /^(\s*)([^：:\n]{1,40}?)([：:])(.*)$/.exec(String(line ?? ""));
    if (!match) return null;
    const label = normalizeSpeakerName(match[2]);
    if (!label) return null;
    const known = normalizedSpeakerLabelSet(knownLabels);
    if (!STANDARD_SPEAKER_LABEL_RE.test(label) && !known.has(label)) return null;
    return {
      indent: match[1],
      label,
      separator: match[3],
      content: match[4]
    };
  }

  function polishedSpeakerLines(text, knownLabels = []) {
    let occurrence = 0;
    return String(text ?? "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => {
        const speaker = parseSpeakerLabelLine(line, knownLabels);
        if (!speaker) return { kind: "text", text: line };
        const result = { kind: "speaker", ...speaker, occurrence };
        occurrence += 1;
        return result;
      });
  }

  function polishedSpeakerNames(text, knownLabels = []) {
    const counts = new Map();
    for (const line of polishedSpeakerLines(text, knownLabels)) {
      if (line.kind !== "speaker") continue;
      counts.set(line.label, (counts.get(line.label) || 0) + 1);
    }
    return [...counts].map(([label, count]) => ({ label, count }));
  }

  function renameSpeakerEverywhere(text, fromLabel, toLabel, knownLabels = []) {
    const from = normalizeSpeakerName(fromLabel);
    const to = normalizeSpeakerName(toLabel);
    const source = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!from || !to || from === to) return { text: source, changed: 0, fromLabel: from };
    const accepted = normalizedSpeakerLabelSet(knownLabels);
    accepted.add(from);
    let changed = 0;
    const next = source
      .split("\n")
      .map((line) => {
        const speaker = parseSpeakerLabelLine(line, accepted);
        if (!speaker || speaker.label !== from) return line;
        changed += 1;
        return `${speaker.indent}${to}${speaker.separator}${speaker.content}`;
      })
      .join("\n");
    return { text: changed ? next : source, changed, fromLabel: from };
  }

  function renameSpeakerLabelAt(text, occurrenceIndex, toLabel, knownLabels = []) {
    const targetIndex = Number(occurrenceIndex);
    const to = normalizeSpeakerName(toLabel);
    const source = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || !to) {
      return { text: source, changed: 0, fromLabel: "" };
    }
    let occurrence = 0;
    let changed = 0;
    let previousLabel = "";
    const next = source
      .split("\n")
      .map((line) => {
        const speaker = parseSpeakerLabelLine(line, knownLabels);
        if (!speaker) return line;
        const currentIndex = occurrence;
        occurrence += 1;
        if (currentIndex !== targetIndex || speaker.label === to) return line;
        changed = 1;
        previousLabel = speaker.label;
        return `${speaker.indent}${to}${speaker.separator}${speaker.content}`;
      })
      .join("\n");
    return { text: changed ? next : source, changed, fromLabel: previousLabel };
  }

  function markdownForQueueItem(item, options = {}) {
    const markerStart = `<!-- voice-inbox:${item.id}:start -->`;
    const markerEnd = `<!-- voice-inbox:${item.id}:end -->`;
    const customTemplate = String(options.template || "").trim();
    if (customTemplate) {
      return [
        markerStart,
        renderRecordingNoteTemplate(customTemplate, item).trim(),
        markerEnd
      ].join("\n");
    }
    const title = sanitizeFileName(item.title, "录音").replace(/\n/g, " ");
    const lines = [
      markerStart,
      `## ${title}`,
      ""
    ];
    lines.push(item.audioDeleted ? "_录音文件已删除。_" : `![[${item.audioPath}]]`, "");
    lines.push(`**录音时间：** ${item.createdAtLabel || item.createdAt || ""}`);
    if (Number.isFinite(Number(item.durationMs)) && Number(item.durationMs) > 0) {
      lines.push(`**音频时长：** ${formatDurationMs(item.durationMs)}`);
    }
    if (Number.isFinite(item.progress?.total) && item.progress.total > 1) {
      const done = Number(item.progress?.done || 0);
      lines.push(`**分段进度：** ${done} / ${item.progress.total}`);
    }
    lines.push(
      `**转写状态：** ${item.textDeleted ? "文本已删除" : statusLabel(item.status)}`
    );
    lines.push("");
    if (item.textDeleted) {
      lines.push(
        item.audioDeleted
          ? "_录音文件和转写文本均已删除。_"
          : "_转写文本已删除，录音文件仍已保留。_"
      );
    } else if (item.status === "done") {
      const rawTranscript = itemTranscript(item);
      const polishedText = normalizeTranscriptText(item.polishedText || "");
      lines.push("### 转写内容", "", rawTranscript || "_（服务返回了空文本）_");
      if (item.speakerTranscript) {
        lines.push(
          "",
          "### 话者识别",
          "",
          normalizeTranscriptText(item.speakerTranscript)
        );
      }
      if (polishedText) {
        lines.push("", "### AI 润色", "", polishedText);
      }
      if (item.polishStatus === "failed" && item.polishError) {
        lines.push(
          "",
          `> [!warning] AI 润色失败`,
          `> ${String(item.polishError).replace(/\n/g, "\n> ")}`
        );
      }
      if (item.meetingSummary && item.summaryOwner !== false) {
        lines.push("", "### 会议纪要", "", normalizeTranscriptText(item.meetingSummary));
      }
      if (item.summaryOwner !== false && normalizeTodoItems(item.todos).length) {
        lines.push("", "### 待办事项", "", renderTodoItems(item.todos));
      }
      if (item.summaryStatus === "failed" && item.summaryError && item.summaryOwner !== false) {
        lines.push(
          "",
          `> [!warning] 会议纪要生成失败`,
          `> ${String(item.summaryError).replace(/\n/g, "\n> ")}`
        );
      }
    } else if (item.status === "processing") {
      lines.push("_正在转写，请稍候…_");
    } else if (item.status === "failed") {
      lines.push(`> [!warning] 转写失败\n> ${String(item.error || "未知错误").replace(/\n/g, "\n> ")}`);
    } else {
      lines.push("_已加入转写队列。_");
    }
    lines.push(markerEnd);
    return lines.join("\n");
  }

  function replaceQueueItemMarkdown(noteText, item, options = {}) {
    const block = markdownForQueueItem(item, options);
    const start = `<!-- voice-inbox:${item.id}:start -->`;
    const end = `<!-- voice-inbox:${item.id}:end -->`;
    const source = String(noteText || "");
    const startIndex = source.indexOf(start);
    const endIndex = source.indexOf(end);
    if (startIndex >= 0 && endIndex > startIndex) {
      const afterEnd = endIndex + end.length;
      return `${source.slice(0, startIndex)}${block}${source.slice(afterEnd)}`;
    }
    const prefix = source.trimEnd();
    return prefix ? `${prefix}\n\n${block}\n` : `${block}\n`;
  }

  function removeQueueItemMarkdown(noteText, itemId) {
    const start = `<!-- voice-inbox:${itemId}:start -->`;
    const end = `<!-- voice-inbox:${itemId}:end -->`;
    const source = String(noteText || "");
    const startIndex = source.indexOf(start);
    if (startIndex < 0) return source;
    const endIndex = source.indexOf(end, startIndex);
    if (endIndex < 0) return source;
    const before = source.slice(0, startIndex).replace(/\n+$/g, "");
    const after = source.slice(endIndex + end.length).replace(/^\n+/g, "");
    if (before && after) return `${before}\n\n${after}`;
    if (before) return `${before}\n`;
    return after;
  }

  function initialDailyNote(date = new Date()) {
    const ymd = formatDateYmd(date);
    return [
      "---",
      "tags:",
      "  - 录音",
      "---",
      "",
      `# ${ymd} 录音`,
      ""
    ].join("\n");
  }

  function audioExtensions() {
    return new Set([
      "mp3",
      "m4a",
      "wav",
      "webm",
      "ogg",
      "oga",
      "flac",
      "aac",
      "mp4",
      "mov",
      "m4v",
      "mkv",
      "avi",
      "wmv"
    ]);
  }

  function isAudioPath(path) {
    const match = /\.([a-z0-9]+)$/i.exec(String(path || ""));
    return Boolean(match && audioExtensions().has(match[1].toLowerCase()));
  }

  module.exports = {
    DEFAULT_SETTINGS: BASE_DEFAULT_SETTINGS,
    PROVIDER_DEFINITIONS,
    defaultSettings,
    defaultTextAiServices,
    textAiServices,
    syncPrimaryTextAiFields,
    transcriptionServiceIds,
    providerDefinition,
    providerConfig,
    migrateSettings,
    providerSignature,
    clampInteger,
    normalizeRecordingSource,
    acceleratorFromKeyboardEvent,
    formatAcceleratorDisplay,
    formatDateYmd,
    formatTimeHms,
    formatCompactTime,
    formatDisplayDateTime,
    formatDurationMs,
    RECORDING_TAG_SUGGESTIONS,
    normalizeRecordingTags,
    matchesRecordingTags,
    parseLocalDate,
    dateRangeForPreset,
    isTimestampInDateRange,
    isAutoRecordingTitle,
    deriveTitleFromText,
    sanitizeFileName,
    normalizeFolder,
    joinVaultPath,
    mimeToExtension,
    makeRecordingId,
    recordingAudioPath,
    recordingNotePath,
    recordingAudioPathForSettings,
    recordingNotePathForSettings,
    normalizeGlossary,
    formatGlossary,
    glossaryToMarkdown,
    applyGlossary,
    renderNamingTemplate,
    parseTodoItems,
    extractLooseTodoItems,
    normalizeTodoItems,
    renderTodoItems,
    todoBlockForItem,
    replaceTodoBlock,
    removeTodoBlock,
    initialTodoNote,
    queueItemTemplateValues,
    renderRecordingNoteTemplate,
    normalizeOpenAIEndpoint,
    normalizeChatEndpoint,
    normalizeTranscriptionEndpoint,
    magpieModelsEndpoint,
    isLocalMagpieUrl,
    validateProviderConfig,
    validateTranscriptionSettings,
    validateTextAiService,
    validateTextAiSettings,
    segmentRanges,
    appendTranscriptPart,
    mergeTranscriptParts,
    findTextOverlap,
    statusLabel,
    itemTranscript,
    clearQueueItemTranscript,
    markQueueItemAudioDeleted,
    normalizeSpeakerName,
    polishedSpeakerLines,
    polishedSpeakerNames,
    renameSpeakerEverywhere,
    renameSpeakerLabelAt,
    clusterSpeakerFrames,
    buildSpeakerTranscript,
    markdownForQueueItem,
    replaceQueueItemMarkdown,
    removeQueueItemMarkdown,
    initialDailyNote,
    isAudioPath
  };

  return module.exports;
})();

const VIEW_TYPE = "voice-inbox-view";
const LIST_VIEW_TYPE = "voice-inbox-list-view";
const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "m4a",
  "wav",
  "webm",
  "ogg",
  "oga",
  "flac",
  "aac",
  "mp4",
  "mov",
  "m4v",
  "mkv",
  "avi",
  "wmv"
]);
const MIME_BY_EXTENSION = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  webm: "audio/webm",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  flac: "audio/flac",
  aac: "audio/aac",
  mp4: "audio/mp4",
  mov: "audio/quicktime",
  m4v: "video/mp4",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
  wmv: "video/x-ms-wmv"
};

const SYSTEM_AUDIO_DEVICE_PATTERN =
  /BlackHole|Loopback Audio|Soundflower|SoundWire|VB-Audio|CABLE Output|VoiceMeeter|Stereo Mix|立体声混音|虚拟声卡|Virtual\s*(?:Audio|Sound)/i;

const PROVIDER_FIELD_META = {
  baseUrl: {
    label: "服务 URL",
    description: "填写服务根地址、/v1 地址或完整转写接口地址。",
    placeholder: "https://api.example.com/v1"
  },
  endpoint: {
    label: "服务 Endpoint",
    description: "可填服务根地址、/v1 地址或完整 /audio/transcriptions 地址。",
    placeholder: "http://127.0.0.1:8000/v1"
  },
  apiKey: {
    label: "API Key",
    description: "仅保存在本机插件配置中。",
    placeholder: "填写服务商 API Key",
    secret: true
  },
  model: {
    label: "模型",
    description: "填写服务商控制台中开通的转写模型名称。",
    placeholder: "填写模型名称"
  },
  language: {
    label: "识别语言",
    description: "可填 zh、zh-CN、en 或 auto；留空时由服务自动判断。",
    placeholder: "zh"
  },
  prompt: {
    label: "提示词",
    description: "可选，用于补充人名、术语或上下文。",
    placeholder: "例如：Obsidian、TaskNotes、Carrot Home",
    multiline: true
  },
  billingMode: {
    label: "计费方式",
    description: "选择 Token Plan 或按量付费地址；仍可在下方手动修改 Base URL。",
    type: "select",
    options: [
      ["tokenPlan", "订阅 Token Plan"],
      ["payg", "按量付费（Zen）"]
    ]
  },
  accountId: {
    label: "Cloudflare Account ID",
    description: "在 Cloudflare 控制台右侧栏可找到 32 位 Account ID。",
    placeholder: "32 位 Account ID"
  },
  secretId: {
    label: "SecretId",
    description: "腾讯云访问管理中的 API 密钥 SecretId。",
    placeholder: "AKID..."
  },
  secretKey: {
    label: "SecretKey",
    description: "腾讯云访问管理中的 API 密钥 SecretKey。",
    placeholder: "填写 SecretKey",
    secret: true
  },
  region: {
    label: "地域",
    description: "腾讯云 ASR 地域，例如 ap-shanghai、ap-beijing、ap-guangzhou。",
    placeholder: "ap-shanghai"
  },
  engineModelType: {
    label: "EngineModelType",
    description: "腾讯云识别引擎，例如 16k_zh、16k_zh_en_meeting、16k_en。",
    placeholder: "16k_zh"
  },
  channelNum: {
    label: "声道数",
    description: "单声道填 1，双声道填 2；双声道需使用匹配的引擎。",
    type: "select",
    options: [
      ["1", "1（单声道）"],
      ["2", "2（双声道）"]
    ]
  },
  languageHints: {
    label: "Language Hints",
    description: "可选，用逗号分隔语言提示，例如 zh,en。",
    placeholder: "zh,en"
  },
  vocabularyId: {
    label: "Vocabulary ID",
    description: "可选，填写阿里云百炼热词词表的 ID。",
    placeholder: "vocab-..."
  },
  resourceId: {
    label: "Resource ID",
    description: "豆包语音识别 Flash 常用的资源 ID 为 volc.bigasr.auc_turbo。",
    placeholder: "volc.bigasr.auc_turbo"
  },
  modelName: {
    label: "模型标识",
    description: "可选，记录豆包接口的模型标识；默认 bigmodel。",
    placeholder: "bigmodel"
  },
  subscriptionKey: {
    label: "Subscription Key",
    description: "Azure 语音资源的订阅密钥。",
    placeholder: "粘贴 Azure 订阅密钥",
    secret: true
  },
  locales: {
    label: "识别语言",
    description: "填写一个 Azure locale，例如 zh-CN、en-US。",
    placeholder: "zh-CN"
  },
  accessToken: {
    label: "Access Token",
    description: "可与 Service Account JSON 二选一；临时令牌过期后需更新。",
    placeholder: "ya29....",
    secret: true
  },
  serviceAccountJson: {
    label: "Service Account JSON",
    description: "可选。粘贴服务账号 JSON，插件会本地签名并自动换取短期 Token。",
    placeholder: "{\"type\":\"service_account\", ...}",
    multiline: true
  },
  quotaProjectId: {
    label: "Quota Project ID",
    description: "可选，部分 Google Cloud 项目需要作为配额项目传入。",
    placeholder: "my-project-id"
  },
  languageCode: {
    label: "语言代码",
    description: "Google Speech-to-Text 的 BCP-47 语言代码。",
    placeholder: "zh-CN"
  },
  enableAutomaticPunctuation: {
    label: "自动标点",
    description: "启用 Cloud Speech-to-Text 自动标点。",
    type: "toggle"
  },
  audioChannelCount: {
    label: "音频声道数",
    description: "与发送音频的声道数量保持一致。",
    type: "select",
    options: [
      ["1", "1（单声道）"],
      ["2", "2（双声道）"]
    ]
  },
  sidecarPath: {
    label: "whisper.cpp 可执行文件",
    description: "本机 whisper-cli 或 whisper.cpp 可执行文件的绝对路径。",
    placeholder: "/opt/homebrew/bin/whisper-cli"
  },
  modelId: {
    label: "GGML 模型文件",
    description: "本机 whisper.cpp 模型文件的绝对路径，例如 ggml-large-v3-turbo.bin。",
    placeholder: "/Users/.../ggml-large-v3-turbo.bin"
  }
};

const XIAOMI_BASE_URLS = {
  tokenPlan: "https://token-plan-cn.xiaomimimo.com/v1",
  payg: "https://api.xiaomimimo.com/v1"
};

const MAGPIE_DEFAULT_BASE_URL = "http://127.0.0.1:3425/v1";

const TEXT_AI_PRESETS = {
  magpie: {
    label: "Magpie（本机网关）",
    baseUrl: MAGPIE_DEFAULT_BASE_URL,
    model: "workbuddy/glm-5.3-flash"
  },
  siliconflow: {
    label: "硅基流动",
    baseUrl: "https://api.siliconflow.cn/v1",
    model: "Qwen/Qwen2.5-7B-Instruct"
  },
  openai: {
    label: "OpenAI 官方",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4.1-mini"
  },
  qwen: {
    label: "阿里云百炼（OpenAI 兼容）",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus"
  },
  deepseek: {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat"
  },
  doubao: {
    label: "豆包（火山方舟）",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    model: ""
  },
  ollama: {
    label: "本地 Ollama",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "qwen2.5"
  },
  custom: {
    label: "自定义 OpenAI 兼容服务",
    baseUrl: "",
    model: ""
  }
};

const POLISH_SYSTEM_PROMPT = [
  "你是一名忠实的语音转写编辑。",
  "请整理用户提供的原始转写文本：修正标点和断句，删除明显口头禅、重复和无效停顿，按语义合理分段。",
  "必须保留原意、事实、数字、时间、人名、机构名和说话顺序；不得总结成纪要，不得补充原文没有的信息。",
  "润色时同时区分说话人：根据上下文和对话轮次推断不同发言人，用「说话人 1：」「说话人 2：」这样的标签标注，每段发言另起一行。同一说话人保持编号稳定。",
  "如果输入中包含“话者识别”时间轴结果，必须沿用其中的说话人编号，不要重新猜测或改动对应关系。",
  "如果原文已经带有说话人标签，请沿用原有标签；无法判断时按原有顺序整理，不要臆造发言人。",
  "保持原文语言。只输出整理后的正文，不要添加解释、标题或代码围栏。"
].join("\n");

const TITLE_SYSTEM_PROMPT = [
  "你是一名录音标题编辑。",
  "请根据用户提供的录音转写内容生成一个简洁、具体的标题，准确概括主题。",
  "标题尽量控制在 6 到 18 个汉字（英文内容不超过 8 个单词），不要使用引号、书名号或结尾标点。",
  "只输出标题本身，不要解释，不要添加“标题：”等前缀。"
].join("\n");

const MEETING_SUMMARY_SYSTEM_PROMPT = [
  "你是一名会议纪要助手。",
  "请仅根据用户提供的会议转写内容生成结构化 Markdown 纪要，不得编造未出现的事实。",
  "固定包含以下部分：",
  "## 会议概览",
  "## 核心讨论",
  "## 结论与决定",
  "## 待办事项",
  "## 风险与待确认",
  "待办事项必须使用 Markdown 复选框列表，每项以“- [ ] ”开头；负责人、截止时间或依据可写在事项后的括号中，原文未明确时不要臆造。",
  "保持原文语言。只输出最终 Markdown 正文，不要添加解释或代码围栏。"
].join("\n");

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function recordingSourceLabel(source) {
  if (source === "system") return "系统声音";
  if (source === "mixed") return "麦克风 + 系统声音";
  return "麦克风";
}

function extensionOf(path) {
  const match = /\.([a-z0-9]+)$/i.exec(String(path || ""));
  return match ? match[1].toLowerCase() : "";
}

function basenameOf(path) {
  return String(path || "").split("/").pop() || "audio";
}

function filenameWithoutExtension(path) {
  return basenameOf(path).replace(/\.[^.]+$/, "");
}

function mimeOfPath(path) {
  return MIME_BY_EXTENSION[extensionOf(path)] || "application/octet-stream";
}

function readableError(error) {
  if (!error) return "未知错误";
  if (typeof error === "string") return error;
  return String(error.message || error);
}

function cleanGeneratedTitle(raw) {
  let title = String(raw || "").trim().split(/\r?\n/)[0] || "";
  title = title.replace(/^#+\s*/, "").trim();
  title = title.replace(/^(标题|录音标题|title)\s*[:：]\s*/i, "").trim();
  title = title.replace(/^["'“”‘’「」『』《》]+|["'“”‘’「」『』《》]+$/g, "").trim();
  title = title.replace(/[。.!！?？]+$/g, "").trim();
  if (title.length > 40) title = `${title.slice(0, 40)}…`;
  return title;
}

function concatBytes(chunks) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

function arrayBufferToBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function base64UrlFromBytes(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlFromText(value) {
  return base64UrlFromBytes(new TextEncoder().encode(String(value)));
}

function bytesFromBase64(value) {
  const binary = atob(String(value || "").replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function responseBodyText(response) {
  if (typeof response.text === "string") return response.text;
  if (response.arrayBuffer) return new TextDecoder().decode(response.arrayBuffer);
  return "";
}

function parseJsonText(text) {
  try {
    return JSON.parse(String(text || ""));
  } catch {
    return null;
  }
}

function compactErrorDetail(text, maximum = 600) {
  const source = String(text || "");
  const parsed = parseJsonText(source);
  if (parsed && typeof parsed === "object") {
    const candidates = [
      parsed.message,
      parsed.error?.message,
      parsed.Response?.Error?.Message,
      parsed.error_msg,
      parsed.msg
    ];
    const detail = candidates.find((value) => typeof value === "string" && value.trim());
    if (detail) return detail.trim().slice(0, maximum);
  }
  return source.replace(/\s+/g, " ").trim().slice(0, maximum);
}

function extractTextDeep(value, depth = 0) {
  if (depth > 8 || value == null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((entry) => extractTextDeep(entry, depth + 1))
      .filter(Boolean)
      .join("\n")
      .trim();
  }
  if (typeof value !== "object") return "";
  for (const key of [
    "text",
    "transcript",
    "transcript_text",
    "result_text",
    "output_text",
    "content",
    "result",
    "results",
    "transcripts",
    "sentences",
    "utterances",
    "candidates"
  ]) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      const text = extractTextDeep(value[key], depth + 1);
      if (text) return text;
    }
  }
  if (Array.isArray(value.parts)) return extractTextDeep(value.parts, depth + 1);
  return "";
}

async function sha256Hex(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256(keyBytes, value) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

function pemToArrayBuffer(pem) {
  const base64 = String(pem || "")
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  return bytesFromBase64(base64).buffer;
}

async function createMultipartBody(fields, boundary) {
  const encoder = new TextEncoder();
  const chunks = [];
  for (const field of fields) {
    chunks.push(encoder.encode(`--${boundary}\r\n`));
    if (field.blob) {
      const filename = String(field.filename || "audio.wav").replace(/["\r\n]/g, "_");
      const contentType = field.contentType || field.blob.type || "application/octet-stream";
      chunks.push(
        encoder.encode(
          `Content-Disposition: form-data; name="${field.name}"; filename="${filename}"\r\n` +
            `Content-Type: ${contentType}\r\n\r\n`
        )
      );
      chunks.push(new Uint8Array(await field.blob.arrayBuffer()));
      chunks.push(encoder.encode("\r\n"));
    } else {
      chunks.push(
        encoder.encode(
          `Content-Disposition: form-data; name="${field.name}"\r\n\r\n${String(field.value ?? "")}\r\n`
        )
      );
    }
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));
  return concatBytes(chunks);
}

function parseTranscriptionResponse(bodyText) {
  const text = String(bodyText || "").trim();
  if (!text) return "";
  try {
    const data = JSON.parse(text);
    if (typeof data === "string") return data;
    if (typeof data.text === "string") return data.text;
    if (typeof data.result === "string") return data.result;
    if (typeof data.transcript === "string") return data.transcript;
    if (Array.isArray(data.segments)) {
      return data.segments
        .map((segment) => (typeof segment === "string" ? segment : segment.text || ""))
        .filter(Boolean)
        .join(" ");
    }
  } catch {
    return text;
  }
  return text;
}

async function decodeAudio(arrayBuffer) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("当前环境不支持 Web Audio。");
  const context = new AudioContextClass();
  try {
    return await context.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    try {
      await context.close();
    } catch {
      // The decoder may already be closed after a failed decode.
    }
  }
}

async function measureAudioDuration(arrayBuffer) {
  try {
    const decoded = await decodeAudio(arrayBuffer);
    if (Number.isFinite(decoded?.duration) && decoded.duration > 0) {
      return Math.round(decoded.duration * 1000);
    }
  } catch (error) {
    console.warn("Voice Inbox could not measure audio duration", error);
  }
  return 0;
}

function encodeMonoWav16k(audioBuffer, startSeconds, endSeconds, targetRate = 16000) {
  const start = Math.max(0, Math.min(audioBuffer.duration, startSeconds));
  const end = Math.max(start, Math.min(audioBuffer.duration, endSeconds));
  const frameCount = Math.max(1, Math.ceil((end - start) * targetRate));
  const channels = [];
  for (let channel = 0; channel < audioBuffer.numberOfChannels; channel += 1) {
    channels.push(audioBuffer.getChannelData(channel));
  }
  const buffer = new ArrayBuffer(44 + frameCount * 2);
  const view = new DataView(buffer);
  const writeText = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + frameCount * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, frameCount * 2, true);

  const sourceLength = audioBuffer.length;
  const sourceRate = audioBuffer.sampleRate;
  for (let index = 0; index < frameCount; index += 1) {
    const time = start + index / targetRate;
    const position = time * sourceRate;
    const leftIndex = Math.max(0, Math.min(sourceLength - 1, Math.floor(position)));
    const rightIndex = Math.max(0, Math.min(sourceLength - 1, leftIndex + 1));
    const fraction = position - Math.floor(position);
    let sample = 0;
    for (const channel of channels) {
      sample += channel[leftIndex] * (1 - fraction) + channel[rightIndex] * fraction;
    }
    sample /= Math.max(1, channels.length);
    sample = clamp(sample, -1, 1);
    view.setInt16(44 + index * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  return buffer;
}

function sampleMonoAtRate(audioBuffer, startSeconds, durationSeconds, targetRate = 8000) {
  const length = Math.max(1, Math.round(durationSeconds * targetRate));
  const samples = new Float32Array(length);
  const channelCount = Math.max(1, audioBuffer.numberOfChannels);
  const channels = [];
  for (let channel = 0; channel < channelCount; channel += 1) {
    channels.push(audioBuffer.getChannelData(channel));
  }
  for (let index = 0; index < length; index += 1) {
    const position = (startSeconds + index / targetRate) * audioBuffer.sampleRate;
    const left = Math.max(0, Math.min(audioBuffer.length - 1, Math.floor(position)));
    const right = Math.max(0, Math.min(audioBuffer.length - 1, left + 1));
    const fraction = position - Math.floor(position);
    let value = 0;
    for (const channel of channels) {
      value += channel[left] * (1 - fraction) + channel[right] * fraction;
    }
    samples[index] = value / channelCount;
  }
  return samples;
}

function rootMeanSquare(samples) {
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) {
    sum += samples[index] * samples[index];
  }
  return Math.sqrt(sum / Math.max(1, samples.length));
}

function speakerFrameFeatures(samples, sampleRate = 8000) {
  const length = Math.min(1024, samples.length);
  const start = Math.max(0, Math.floor((samples.length - length) / 2));
  const window = samples.subarray(start, start + length);
  let zeroCrossings = 0;
  for (let index = 1; index < window.length; index += 1) {
    if ((window[index - 1] < 0 && window[index] >= 0) || (window[index - 1] >= 0 && window[index] < 0)) {
      zeroCrossings += 1;
    }
  }
  const frequencies = [110, 220, 440, 880, 1500, 2300, 3200, 3900];
  const energies = frequencies.map((frequency) => {
    const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
    let previous = 0;
    let previousTwo = 0;
    for (let index = 0; index < window.length; index += 1) {
      const current = window[index] + coefficient * previous - previousTwo;
      previousTwo = previous;
      previous = current;
    }
    return Math.max(1e-12, previousTwo * previousTwo + previous * previous - coefficient * previous * previousTwo);
  });
  const total = energies.reduce((sum, value) => sum + value, 0) || 1;
  const spectral = energies.map((value) => Math.log10(1e-6 + value / total));
  let pitch = 0;
  let pitchConfidence = 0;
  const minimumLag = Math.floor(sampleRate / 420);
  const maximumLag = Math.min(Math.floor(sampleRate / 65), Math.floor(window.length / 2));
  const energy = window.reduce((sum, value) => sum + value * value, 0) || 1;
  for (let lag = minimumLag; lag <= maximumLag; lag += 1) {
    let correlation = 0;
    for (let index = 0; index + lag < window.length; index += 1) {
      correlation += window[index] * window[index + lag];
    }
    const normalized = correlation / energy;
    if (normalized > pitchConfidence) {
      pitchConfidence = normalized;
      pitch = sampleRate / lag;
    }
  }
  return [
    Math.log10(Math.max(1e-8, rootMeanSquare(window))),
    zeroCrossings / Math.max(1, window.length),
    ...spectral,
    pitch / 420,
    Math.max(0, pitchConfidence)
  ];
}

function extractSpeakerFrames(audioBuffer) {
  const duration = Number(audioBuffer?.duration) || 0;
  if (!(duration > 1.2)) return [];
  const frameSeconds = Math.max(2.4, duration / 1800);
  const hopSeconds = Math.max(1.8, frameSeconds * 0.75);
  const frames = [];
  for (let start = 0; start < duration; start += hopSeconds) {
    const end = Math.min(duration, start + frameSeconds);
    if (end - start < 0.8) break;
    const samples = sampleMonoAtRate(audioBuffer, start, end - start);
    frames.push({ start, end, rms: rootMeanSquare(samples) });
  }
  const maximum = Math.max(0, ...frames.map((frame) => frame.rms));
  if (maximum < 0.002) return [];
  const threshold = Math.max(0.006, maximum * 0.08);
  const speechFrames = [];
  for (const frame of frames) {
    if (frame.rms < threshold) continue;
    const samples = sampleMonoAtRate(audioBuffer, frame.start, frame.end - frame.start);
    speechFrames.push({
      start: frame.start,
      end: frame.end,
      features: speakerFrameFeatures(samples)
    });
  }
  return speechFrames;
}

function createButton(label, onClick, options = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `mod-cta voice-inbox-button ${options.secondary ? "voice-inbox-button-secondary" : ""}`.trim();
  if (options.icon) {
    const icon = document.createElement("span");
    icon.className = "voice-inbox-button-icon";
    setIcon(icon, options.icon);
    button.appendChild(icon);
  }
  const text = document.createElement("span");
  text.textContent = label;
  button.appendChild(text);
  if (options.title) button.title = options.title;
  if (options.disabled) button.disabled = true;
  button.addEventListener("click", onClick);
  return button;
}

function setStyleProperty(element, name, value) {
  if (!element?.style) return;
  if (typeof element.style.setProperty === "function") {
    element.style.setProperty(name, String(value));
  } else {
    element.style[name] = String(value);
  }
}

function recordingLivePreviewText(recording) {
  if (recording?.liveTranscript) return String(recording.liveTranscript);
  if (recording?.liveTapBlocked) return "实时转写已暂停，主录音仍在继续。";
  if (recording?.liveError) return String(recording.liveError);
  if (recording?.livePending > 0) return "正在识别最近的语音…";
  return "录音开始后，实时文字会每隔几秒显示在这里。";
}

function recordingLivePreviewState(recording) {
  if (recording?.liveTapBlocked) return "实时转写已暂停";
  if (recording?.livePending > 0) return "转写中…";
  if (recording?.liveTranscript) return "实时更新";
  return "等待文字";
}

class VoiceInboxPlugin extends Plugin {
  async onload() {
    const saved = (await this.loadData()) || {};
    this.settings = core.migrateSettings(saved);
    this.settings.audioFolder = core.normalizeFolder(this.settings.audioFolder) || core.DEFAULT_SETTINGS.audioFolder;
    this.settings.noteFolder = core.normalizeFolder(this.settings.noteFolder) || core.DEFAULT_SETTINGS.noteFolder;
    this.settings.todoNotePath =
      core.normalizeFolder(this.settings.todoNotePath) || core.DEFAULT_SETTINGS.todoNotePath;
    this.settings.glossaryFilePath =
      core.normalizeFolder(this.settings.glossaryFilePath) ||
      core.DEFAULT_SETTINGS.glossaryFilePath;
    this.settings.segmentSeconds = clamp(Number(this.settings.segmentSeconds) || 270, 60, 900);
    this.settings.overlapSeconds = clamp(Number(this.settings.overlapSeconds) || 0, 0, 15);
    this.settings.recordingBitrate = clamp(Number(this.settings.recordingBitrate) || 128000, 48000, 320000);
    this.settings.recentListMode = ["clips", "notes"].includes(this.settings.recentListMode)
      ? this.settings.recentListMode
      : "clips";
    this.settings.recentClipTitleMode = ["heading", "filename"].includes(this.settings.recentClipTitleMode)
      ? this.settings.recentClipTitleMode
      : "heading";
    this.settings.recordingDisplay = ["none", "strip", "fullscreen"].includes(this.settings.recordingDisplay)
      ? this.settings.recordingDisplay
      : "none";
    this.settings.interfaceScale = clamp(Number(this.settings.interfaceScale) || 100, 80, 140);
    this.queue = Array.isArray(saved.queue) ? saved.queue : [];
    for (const item of this.queue) {
      if (!item || !item.id || !item.audioPath || !item.notePath) continue;
      if (item.status === "processing") {
        item.status = "pending";
        item.error = "";
      }
      item.segmentTexts = Array.isArray(item.segmentTexts) ? item.segmentTexts : [];
      item.progress =
        item.progress && typeof item.progress === "object"
          ? { done: Number(item.progress.done) || 0, total: Number(item.progress.total) || 0 }
          : { done: 0, total: 0 };
      item.polishedText = typeof item.polishedText === "string" ? item.polishedText : "";
      item.customSpeakerNames = Array.isArray(item.customSpeakerNames)
        ? [...new Set(item.customSpeakerNames.map(core.normalizeSpeakerName).filter(Boolean))]
        : [];
      item.tags = core.normalizeRecordingTags(item.tags);
      item.liveDraft = typeof item.liveDraft === "string" ? item.liveDraft : "";
      item.audioDeleted = Boolean(item.audioDeleted);
      item.textDeleted = Boolean(item.textDeleted);
      item.polishStatus = item.polishStatus || "idle";
      item.polishError = item.polishError || "";
      item.meetingSummary = typeof item.meetingSummary === "string" ? item.meetingSummary : "";
      item.summaryStatus = item.summaryStatus || "idle";
      item.summaryError = item.summaryError || "";
      if (item.summaryOwner === undefined) item.summaryOwner = true;
      item.speakerTranscript =
        typeof item.speakerTranscript === "string" ? item.speakerTranscript : "";
      item.speakerSegments = Array.isArray(item.speakerSegments) ? item.speakerSegments : [];
      item.speakerStatus = item.speakerStatus || "idle";
      item.speakerError = item.speakerError || "";
      item.speakerCount = Number(item.speakerCount) || 0;
      item.todos = core.normalizeTodoItems(item.todos);
      item.source = String(item.source || "microphone");
      item.originalSourceUrl = String(item.originalSourceUrl || "");
      delete item.speakerText;
      item.titleStatus = item.titleStatus || "idle";
      item.titleError = item.titleError || "";
      for (const statusKey of [
        "polishStatus",
        "summaryStatus",
        "titleStatus",
        "speakerStatus"
      ]) {
        if (item[statusKey] === "processing") item[statusKey] = "idle";
      }
      const durationMs = Number(item.durationMs);
      item.durationMs = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
    }
    this.recording = null;
    this.recordingDisplayEl = null;
    this.recordingDisplayMode = "";
    this.processing = false;
    this.dictation = null;
    this.globalDictationRegistry = null;
    this.dictationShortcutRegistered = false;
    this.googleTokenCache = null;
    this.applyInterfaceScale();
    this.durationProbed = new Set();
    this.durationProbing = false;

    this.registerView(VIEW_TYPE, (leaf) => new VoiceInboxView(leaf, this));
    this.registerView(LIST_VIEW_TYPE, (leaf) => new VoiceInboxListView(leaf, this));
    this.addRibbonIcon("mic", "打开声笺录音台", () => this.activateView());
    this.addRibbonIcon("list", "打开声笺录音列表", () => this.activateListView());
    this.addSettingTab(new VoiceInboxSettingTab(this.app, this));

    this.addCommand({
      id: "open-panel",
      name: "打开声笺录音台",
      callback: () => this.activateView()
    });
    this.addCommand({
      id: "open-list",
      name: "打开声笺录音列表",
      callback: () => this.activateListView()
    });
    this.addCommand({
      id: "start-recording",
      name: "开始录音",
      callback: () => this.startRecording()
    });
    this.addCommand({
      id: "start-system-recording",
      name: "开始录制系统声音",
      callback: () => this.startSystemRecording()
    });
    this.addCommand({
      id: "stop-recording",
      name: "停止录音并加入转写队列",
      callback: () => this.stopRecording()
    });
    this.addCommand({
      id: "toggle-recording-display",
      name: "显示或隐藏录音状态提示",
      callback: () => this.toggleRecordingDisplay()
    });
    this.addCommand({
      id: "queue-active-audio",
      name: "将当前音频文件加入转写队列",
      callback: () => this.queueActiveAudio()
    });
    this.addCommand({
      id: "retry-failed",
      name: "重试失败的转写任务",
      callback: () => this.retryFailed()
    });
    this.addCommand({
      id: "process-queue",
      name: "立即处理转写队列",
      callback: () => this.confirmAndProcessQueue()
    });
    this.addCommand({
      id: "polish-latest",
      name: "AI 润色最近一条完成的转写",
      callback: () => {
        const item = [...this.queue]
          .filter((candidate) => candidate.status === "done" && candidate.transcript)
          .sort((left, right) => (right.completedAt || 0) - (left.completedAt || 0))[0];
        if (item) void this.polishItem(item);
        else new Notice("声笺：还没有可润色的转写。");
      }
    });
    this.addCommand({
      id: "summarize-latest",
      name: "为最近一场录音生成会议纪要",
      callback: () => {
        const item = [...this.queue]
          .filter((candidate) => candidate.status === "done" && candidate.transcript)
          .sort((left, right) => (right.completedAt || 0) - (left.completedAt || 0))[0];
        if (item) void this.summarizeItem(item);
        else new Notice("声笺：还没有可用于生成纪要的转写。");
      }
    });
    this.addCommand({
      id: "title-latest",
      name: "为最近一条完成的转写生成标题",
      callback: () => {
        const item = [...this.queue]
          .filter((candidate) => candidate.status === "done" && candidate.transcript)
          .sort((left, right) => (right.completedAt || 0) - (left.completedAt || 0))[0];
        if (item) void this.generateTitle(item);
        else new Notice("声笺：还没有可用于生成标题的转写。");
      }
    });
    this.addCommand({
      id: "speaker-latest",
      name: "识别最近一条录音的说话人",
      callback: () => {
        const item = this.latestCompletedItem();
        if (item) void this.diarizeItem(item);
        else new Notice("声笺：还没有可用于话者识别的录音。");
      }
    });
    this.addCommand({
      id: "todos-latest",
      name: "提取最近一条录音的待办并汇总",
      callback: () => {
        const item = this.latestCompletedItem();
        if (item) void this.extractTodos(item);
        else new Notice("声笺：还没有可提取待办的录音。");
      }
    });
    this.addCommand({
      id: "import-audio-files",
      name: "导入音频或视频文件",
      callback: () => this.openAudioImportPicker()
    });
    this.addCommand({
      id: "import-video-url",
      name: "从视频或 B 站链接导入",
      callback: () => this.openVideoUrlDialog()
    });
    this.addCommand({
      id: "toggle-dictation",
      name: "开始或结束桌面听写",
      callback: () => void this.toggleDictation()
    });

    this.registerDictationShortcut();

    this.app.workspace.onLayoutReady(() => {
      this.refreshViews();
      void this.syncQueueNoteBlocks();
      if (this.queue.some((item) => item.status === "pending")) void this.processQueue();
    });
  }

  onunload() {
    this.unregisterDictationShortcut();
    if (this.dictation) {
      this.disposeDictation(this.dictation);
    }
    if (this.recording) {
      this.recording.finishAfterStop = true;
      this.recording.unloading = true;
      try {
        if (this.recording.currentPart?.mediaRecorder?.state !== "inactive") {
          this.recording.currentPart.mediaRecorder.stop();
        }
      } catch {
        // Ignore cleanup errors.
      }
      for (const track of this.recording.stream.getTracks()) track.stop();
      if (this.recording.sourceStreams) {
        for (const sourceStream of this.recording.sourceStreams.values()) {
          for (const track of sourceStream.getTracks()) track.stop();
        }
      }
      if (this.recording.audioContext) {
        void this.recording.audioContext.close().catch(() => {});
      }
      if (this.recording.timerId) window.clearInterval(this.recording.timerId);
      if (this.recording.rotationTimerId) window.clearInterval(this.recording.rotationTimerId);
      this.recording = null;
    }
    if (this.recordingDisplayEl) this.recordingDisplayEl.remove();
    this.recordingDisplayEl = null;
    this.recordingDisplayMode = "";
  }

  getElectronApi() {
    let electron = null;
    let remoteModule = null;
    try {
      electron = require("electron");
    } catch {
      electron = null;
    }
    try {
      remoteModule = require("@electron/remote");
    } catch {
      remoteModule = null;
    }
    const windowElectron = typeof window !== "undefined" ? window.electron : null;
    const candidates = [
      electron,
      electron?.remote,
      remoteModule,
      windowElectron,
      windowElectron?.remote
    ];
    for (const candidate of candidates) {
      if (candidate?.globalShortcut) return candidate;
    }
    for (const candidate of candidates) {
      if (candidate?.clipboard) return candidate;
    }
    return null;
  }

  unregisterDictationShortcut() {
    if (!this.dictationShortcutRegistered) return;
    try {
      if (this.dictationShortcut && this.globalDictationRegistry?.unregister) {
        this.globalDictationRegistry.unregister(this.dictationShortcut);
      }
    } catch (error) {
      console.warn("Voice Inbox could not unregister dictation shortcut", error);
    }
    this.dictationShortcutRegistered = false;
  }

  registerDictationShortcut(showNotice = false) {
    this.unregisterDictationShortcut();
    const shortcut = String(this.settings.dictationGlobalShortcut || "").trim();
    if (!shortcut) return false;
    const electron = this.getElectronApi();
    const registry = electron?.globalShortcut;
    if (!registry?.register) {
      if (showNotice) {
        new Notice("声笺：当前 Obsidian 环境未开放全局快捷键，请在 Obsidian 中为“开始或结束桌面听写”设置快捷键。");
      }
      return false;
    }
    try {
      const registered = registry.register(shortcut, () => void this.toggleDictation());
      this.dictationShortcutRegistered = Boolean(registered);
      if (registered) {
        this.globalDictationRegistry = registry;
        this.dictationShortcut = shortcut;
      }
      if (showNotice) {
        new Notice(
          registered
            ? `声笺：桌面听写全局快捷键已注册为 ${shortcut}。`
            : `声笺：全局快捷键 ${shortcut} 注册失败，可能已被其他应用占用。`
        );
      }
      return Boolean(registered);
    } catch (error) {
      console.warn("Voice Inbox could not register dictation shortcut", error);
      if (showNotice) new Notice(`声笺：全局快捷键注册失败。${readableError(error)}`);
      return false;
    }
  }

  applyInterfaceScale() {
    if (typeof document === "undefined" || !document.body) return;
    const scale = clamp(Number(this.settings.interfaceScale) || 100, 80, 140) / 100;
    document.body.style.setProperty("--voice-inbox-interface-scale", String(scale));
  }

  setRecordingDisplayDismissed(dismissed) {
    const recording = this.recording;
    if (!recording) return;
    recording.displayDismissed = Boolean(dismissed);
    this.updateRecordingDisplay();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxView) view.refresh();
    }
  }

  toggleRecordingDisplay() {
    const recording = this.recording;
    if (!recording) {
      new Notice("声笺：当前没有正在进行的录音。");
      return;
    }
    if (this.settings.recordingDisplay === "none") {
      new Notice("声笺：请先在设置中启用顶部横条或全屏浮窗。");
      return;
    }
    this.setRecordingDisplayDismissed(!recording.displayDismissed);
  }

  applyRecordingDisplayPosition(recording) {
    const root = this.recordingDisplayEl;
    const position = recording?.displayPosition;
    if (!root || !position || !root.classList.contains("is-strip")) return;
    const panel = root.querySelector(".voice-inbox-recording-display-panel");
    const margin = 8;
    const width = panel?.offsetWidth || 0;
    const height = panel?.offsetHeight || 0;
    const left = clamp(
      Number(position.left) || 0,
      margin,
      Math.max(margin, window.innerWidth - width - margin)
    );
    const top = clamp(
      Number(position.top) || 0,
      margin,
      Math.max(margin, window.innerHeight - height - margin)
    );
    root.classList.add("is-positioned");
    root.style.left = `${left}px`;
    root.style.top = `${top}px`;
    recording.displayPosition = { left, top };
  }

  buildRecordingDisplay(mode, recording) {
    const root = document.createElement("div");
    root.className = `voice-inbox-recording-display is-${mode}`;

    const panel = document.createElement("div");
    panel.className = "voice-inbox-recording-display-panel";

    let dragHandle = null;
    if (mode === "strip") {
      dragHandle = document.createElement("button");
      dragHandle.type = "button";
      dragHandle.className = "voice-inbox-recording-display-grip";
      dragHandle.dataset.action = "drag";
      dragHandle.setAttribute("aria-label", "拖动录音状态条");
      dragHandle.title = "拖动状态条；双击恢复顶部居中";
      setIcon(dragHandle, "grip-vertical");
      dragHandle.addEventListener("dblclick", (event) => {
        event.preventDefault();
        delete recording.displayPosition;
        root.classList.remove("is-positioned");
        root.style.removeProperty("left");
        root.style.removeProperty("top");
      });
      dragHandle.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.preventDefault();
        const rect = panel.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const offsetY = event.clientY - rect.top;
        const margin = 8;
        root.classList.add("is-dragging");
        const move = (moveEvent) => {
          const left = clamp(
            moveEvent.clientX - offsetX,
            margin,
            Math.max(margin, window.innerWidth - rect.width - margin)
          );
          const top = clamp(
            moveEvent.clientY - offsetY,
            margin,
            Math.max(margin, window.innerHeight - rect.height - margin)
          );
          root.classList.add("is-positioned");
          root.style.left = `${left}px`;
          root.style.top = `${top}px`;
          recording.displayPosition = { left, top };
        };
        const finish = () => {
          root.classList.remove("is-dragging");
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", finish);
          window.removeEventListener("pointercancel", finish);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", finish);
        window.addEventListener("pointercancel", finish);
      });
    }

    const info = document.createElement("div");
    info.className = "voice-inbox-recording-display-info";
    info.setAttribute("role", "button");
    info.tabIndex = 0;
    info.title = "打开声笺录音台";
    const dot = document.createElement("span");
    dot.className = "voice-inbox-recording-display-dot";
    const label = document.createElement("span");
    label.className = "voice-inbox-recording-display-label";
    label.textContent = "正在录音";
    const timer = document.createElement("span");
    timer.className = "voice-inbox-recording-display-timer";
    timer.textContent = this.formatElapsed(this.recordingElapsedMs());
    const title = document.createElement("span");
    title.className = "voice-inbox-recording-display-title";
    title.textContent = recording.displayTitle || "未命名录音";
    title.title = title.textContent;
    info.append(dot, label, timer, title);
    const openWorkbench = () => {
      void this.activateView();
      if (mode === "fullscreen" && this.recording === recording) {
        this.setRecordingDisplayDismissed(true);
      }
    };
    info.addEventListener("click", openWorkbench);
    info.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openWorkbench();
      }
    });

    const actions = document.createElement("div");
    actions.className = "voice-inbox-recording-display-actions";

    const sourceSelect = document.createElement("select");
    sourceSelect.className = "voice-inbox-recording-display-source";
    sourceSelect.dataset.action = "source";
    sourceSelect.setAttribute("aria-label", "录音来源");
    sourceSelect.title = "切换录音来源，不会中断当前录音";
    for (const [value, text] of [
      ["microphone", "麦克风"],
      ["system", "系统声音"],
      ["mixed", "麦克风 + 系统声音"]
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      sourceSelect.appendChild(option);
    }
    sourceSelect.value = core.normalizeRecordingSource(recording.source);
    sourceSelect.disabled = Boolean(recording.sourceSwitching);
    sourceSelect.addEventListener("change", () => {
      void this.changeRecordingSource(sourceSelect.value);
    });
    actions.appendChild(sourceSelect);

    const pause = document.createElement("button");
    pause.type = "button";
    pause.className = "voice-inbox-recording-display-button";
    pause.dataset.action = "pause";
    pause.textContent = "暂停";
    pause.addEventListener("click", () => {
      const current = this.recording;
      const state = current?.currentPart?.mediaRecorder?.state;
      if (state === "paused") this.resumeRecording();
      else this.pauseRecording();
      this.updateRecordingDisplay();
    });

    const stop = document.createElement("button");
    stop.type = "button";
    stop.className = "voice-inbox-recording-display-button is-danger";
    stop.dataset.action = "stop";
    stop.textContent = "停止录音";
    stop.addEventListener("click", () => {
      this.stopRecording();
    });

    actions.append(pause, stop);

    if (mode === "strip") {
      const open = document.createElement("button");
      open.type = "button";
      open.className = "voice-inbox-recording-display-button";
      open.dataset.action = "open";
      open.textContent = "工作台";
      open.addEventListener("click", openWorkbench);
      actions.appendChild(open);
      const toggleLiveTranscription = document.createElement("button");
      toggleLiveTranscription.type = "button";
      toggleLiveTranscription.className = "voice-inbox-recording-display-button";
      toggleLiveTranscription.dataset.action = "toggle-live-transcription";
      toggleLiveTranscription.textContent = recording.liveEnabled ? "关闭转写" : "开启转写";
      toggleLiveTranscription.title = recording.liveEnabled
        ? "关闭实时转写，主录音仍会继续"
        : "在不中断主录音的情况下开启实时转写";
      toggleLiveTranscription.addEventListener("click", () => {
        const activeRecording = this.recording;
        if (!activeRecording) return;
        void this.setRecordingLiveTranscription(!activeRecording.liveEnabled);
      });
      actions.appendChild(toggleLiveTranscription);
      const toggleLiveText = document.createElement("button");
      toggleLiveText.type = "button";
      toggleLiveText.className = "voice-inbox-recording-display-button";
      toggleLiveText.dataset.action = "toggle-live-text";
      toggleLiveText.textContent = this.settings.recordingStripLiveText ? "隐藏文字" : "显示文字";
      toggleLiveText.title = "显示或隐藏顶部横条下方的实时文字";
      toggleLiveText.hidden = !recording.liveEnabled;
      toggleLiveText.addEventListener("click", () => {
        this.settings.recordingStripLiveText = !this.settings.recordingStripLiveText;
        void this.saveState();
        this.updateRecordingDisplay();
      });
      actions.appendChild(toggleLiveText);
      const hide = document.createElement("button");
      hide.type = "button";
      hide.className = "voice-inbox-recording-display-button";
      hide.dataset.action = "hide";
      hide.textContent = "隐藏";
      hide.title = "隐藏录音状态提示，可从声笺录音台重新显示";
      hide.addEventListener("click", () => {
        this.setRecordingDisplayDismissed(true);
      });
      actions.appendChild(hide);
    } else {
      const dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "voice-inbox-recording-display-button";
      dismiss.dataset.action = "dismiss";
      dismiss.textContent = "收起";
      dismiss.addEventListener("click", () => {
        this.setRecordingDisplayDismissed(true);
      });
      actions.appendChild(dismiss);
    }

    if (mode === "strip") {
      const mainRow = document.createElement("div");
      mainRow.className = "voice-inbox-recording-display-main";
      mainRow.append(dragHandle, info, actions);
      panel.append(mainRow, this.buildRecordingStripLivePreview(recording));
    } else {
      panel.append(info, actions);
    }
    root.appendChild(panel);
    return root;
  }

  buildRecordingStripLivePreview(recording) {
    const preview = document.createElement("div");
    preview.className = "voice-inbox-recording-strip-live";
    preview.hidden = !recording.liveEnabled || !this.settings.recordingStripLiveText;

    const text = document.createElement("div");
    text.className = "voice-inbox-recording-strip-live-text";
    text.textContent = recordingLivePreviewText(recording);
    setStyleProperty(
      text,
      "--voice-inbox-strip-live-lines",
      String(this.recordingStripLiveLines())
    );

    const resize = document.createElement("button");
    resize.type = "button";
    resize.className = "voice-inbox-recording-strip-live-resize";
    resize.dataset.action = "resize-live";
    resize.setAttribute("aria-label", "拖动调整实时文字显示行数");
    resize.title = "拖动调整实时文字显示行数（2–12 行），也可用方向键逐行调整";
    resize.setAttribute("aria-valuemin", "2");
    resize.setAttribute("aria-valuemax", "12");
    resize.setAttribute("aria-valuenow", String(this.recordingStripLiveLines()));
    const grip = document.createElement("span");
    grip.className = "voice-inbox-recording-strip-live-resize-grip";
    resize.appendChild(grip);
    resize.addEventListener("pointerdown", (event) => {
      this.beginRecordingStripLiveResize(event, text, resize, recording);
    });
    resize.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const current = this.recordingStripLiveLines();
      const next = clamp(current + (event.key === "ArrowUp" ? 1 : -1), 2, 12);
      if (next === current) return;
      this.settings.recordingStripLiveLines = next;
      void this.saveState();
      this.updateRecordingDisplay();
    });

    preview.append(text, resize);
    return preview;
  }

  recordingStripLiveLines() {
    return clamp(Math.round(Number(this.settings.recordingStripLiveLines) || 2), 2, 12);
  }

  beginRecordingStripLiveResize(event, text, resize, recording) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const root = this.recordingDisplayEl;
    if (!root) return;
    const startY = event.clientY;
    const startLines = this.recordingStripLiveLines();
    const style =
      typeof window.getComputedStyle === "function" ? window.getComputedStyle(text) : null;
    const fontSize = parseFloat(style?.fontSize || "") || 14;
    const lineHeight = parseFloat(style?.lineHeight || "") || fontSize * 1.55;
    let nextLines = startLines;
    root.classList.add("is-resizing-live");

    const applyLines = (lines) => {
      nextLines = clamp(lines, 2, 12);
      setStyleProperty(text, "--voice-inbox-strip-live-lines", nextLines);
      resize.setAttribute("aria-valuenow", String(nextLines));
      text.scrollTop = text.scrollHeight;
      this.applyRecordingDisplayPosition(recording);
    };
    const move = (moveEvent) => {
      const delta = Math.round((moveEvent.clientY - startY) / lineHeight);
      applyLines(startLines + delta);
    };
    const finish = () => {
      root.classList.remove("is-resizing-live");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (nextLines !== startLines) {
        this.settings.recordingStripLiveLines = nextLines;
        void this.saveState();
      }
      this.updateRecordingDisplay();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  updateRecordingStripLiveText(recording) {
    const root = this.recordingDisplayEl;
    if (!root || this.recordingDisplayMode !== "strip") return;
    const preview = root.querySelector(".voice-inbox-recording-strip-live");
    const panel = root.querySelector(".voice-inbox-recording-display-panel");
    const toggle = root.querySelector('[data-action="toggle-live-text"]');
    const transcriptionToggle = root.querySelector(
      '[data-action="toggle-live-transcription"]'
    );
    const enabled = Boolean(recording.liveEnabled);
    const visible = enabled && this.settings.recordingStripLiveText !== false;
    if (preview) {
      preview.hidden = !visible;
      preview.classList.toggle("is-processing", recording.livePending > 0);
      preview.title = recording.liveError || "";
    }
    if (panel) panel.classList.toggle("has-strip-live-text", visible);
    if (toggle) {
      toggle.hidden = !enabled;
      toggle.disabled = !enabled;
      toggle.textContent = visible ? "隐藏文字" : "显示文字";
      toggle.title = visible ? "隐藏顶部横条下方的实时文字" : "显示顶部横条下方的实时文字";
    }
    if (transcriptionToggle) {
      transcriptionToggle.textContent = enabled ? "关闭转写" : "开启转写";
      transcriptionToggle.title = enabled
        ? "关闭实时转写，主录音仍会继续"
        : "在不中断主录音的情况下开启实时转写";
    }
    if (!preview || !visible) return;
    const text = preview.querySelector(".voice-inbox-recording-strip-live-text");
    const resize = preview.querySelector(".voice-inbox-recording-strip-live-resize");
    if (text) {
      const content = recordingLivePreviewText(recording);
      if (text.textContent !== content) {
        text.textContent = content;
      }
      text.scrollTop = text.scrollHeight;
      setStyleProperty(
        text,
        "--voice-inbox-strip-live-lines",
        String(this.recordingStripLiveLines())
      );
    }
    if (resize) resize.setAttribute("aria-valuenow", String(this.recordingStripLiveLines()));
  }

  updateRecordingDisplay() {
    if (typeof document === "undefined" || !document.body || typeof document.createElement !== "function") {
      return;
    }
    const recording = this.recording;
    const configured = String(this.settings.recordingDisplay || "none");
    const mode =
      recording && configured !== "none" && !recording.displayDismissed
        ? configured
        : "none";
    if (mode === "none") {
      if (this.recordingDisplayEl) this.recordingDisplayEl.remove();
      this.recordingDisplayEl = null;
      this.recordingDisplayMode = "";
      return;
    }
    if (
      !this.recordingDisplayEl ||
      !document.body.contains(this.recordingDisplayEl) ||
      this.recordingDisplayMode !== mode ||
      this.recordingDisplayEl.dataset.recordingSession !== String(recording.sessionId || "")
    ) {
      if (this.recordingDisplayEl) this.recordingDisplayEl.remove();
      this.recordingDisplayEl = this.buildRecordingDisplay(mode, recording);
      this.recordingDisplayEl.dataset.recordingSession = String(recording.sessionId || "");
      document.body.appendChild(this.recordingDisplayEl);
      this.recordingDisplayMode = mode;
      this.applyRecordingDisplayPosition(recording);
    }
    const timer = this.recordingDisplayEl.querySelector(".voice-inbox-recording-display-timer");
    if (timer) timer.textContent = this.formatElapsed(this.recordingElapsedMs());
    const title = this.recordingDisplayEl.querySelector(".voice-inbox-recording-display-title");
    if (title && recording.displayTitle) {
      title.textContent = recording.displayTitle;
      title.title = recording.displayTitle;
    }
    const state = recording.currentPart?.mediaRecorder?.state;
    const paused = state === "paused";
    const pause = this.recordingDisplayEl.querySelector('[data-action="pause"]');
    if (pause) pause.textContent = paused ? "继续" : "暂停";
    const sourceSelect = this.recordingDisplayEl.querySelector('[data-action="source"]');
    if (sourceSelect) {
      const source = core.normalizeRecordingSource(recording.source);
      if (sourceSelect.value !== source) sourceSelect.value = source;
      sourceSelect.disabled = Boolean(recording.sourceSwitching);
    }
    this.recordingDisplayEl.classList.toggle("is-paused", paused);
    this.updateRecordingStripLiveText(recording);
  }

  async saveState() {
    await this.saveData({ settings: this.settings, queue: this.queue });
  }

  noteTemplateOptions() {
    return { template: String(this.settings.noteTemplate || "") };
  }

  allocateUniquePath(path, id, extension = "") {
    let candidate = normalizePath(path);
    const suffix = String(id || Date.now()).replace(/[^a-z0-9]/gi, "").slice(-6) || "copy";
    const insertSuffix = (value, index) => {
      const pattern = new RegExp(`\\.${extension.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
      if (pattern.test(value)) return value.replace(pattern, `-${suffix}${index || ""}.${extension}`);
      return `${value}-${suffix}${index || ""}`;
    };
    let counter = 0;
    while (
      this.app.vault.getAbstractFileByPath(candidate) ||
      this.queue.some((item) => item.notePath === candidate || item.audioPath === candidate)
    ) {
      counter += 1;
      candidate = normalizePath(insertSuffix(path, counter));
    }
    return candidate;
  }

  async activateView() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (existing) {
      await this.app.workspace.revealLeaf(existing);
      return;
    }
    const leaf = this.app.workspace.getRightLeaf(false) || this.app.workspace.getLeaf(true);
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  async activateListView() {
    const existing = this.app.workspace.getLeavesOfType(LIST_VIEW_TYPE)[0];
    if (existing) {
      await this.app.workspace.revealLeaf(existing);
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: LIST_VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  refreshViews() {
    this.updateRecordingDisplay();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxView) view.refresh();
    }
    for (const leaf of this.app.workspace.getLeavesOfType(LIST_VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxListView) view.refresh();
    }
    void this.probeMissingDurations();
  }

  async probeMissingDurations() {
    if (this.durationProbing) return;
    this.durationProbing = true;
    try {
      while (true) {
        const item = this.queue.find(
          (candidate) => !(Number(candidate.durationMs) > 0) && !this.durationProbed.has(candidate.id)
        );
        if (!item) break;
        await this.probeItemDuration(item);
      }
    } finally {
      this.durationProbing = false;
    }
  }

  async probeItemDuration(item) {
    if (!item || Number(item.durationMs) > 0) return;
    if (this.durationProbed.has(item.id)) return;
    this.durationProbed.add(item.id);
    const audioFile = this.app.vault.getAbstractFileByPath(normalizePath(item.audioPath));
    if (!(audioFile instanceof TFile)) return;
    try {
      const bytes = await this.app.vault.readBinary(audioFile);
      const durationMs = await measureAudioDuration(bytes);
      if (!(durationMs > 0)) return;
      const current = this.queue.find((candidate) => candidate.id === item.id);
      if (!current) return;
      current.durationMs = durationMs;
      await this.saveState();
      await this.writeItemToNote(current);
      this.refreshViews();
    } catch (error) {
      console.warn("Voice Inbox could not probe audio duration", error);
    }
  }

  async syncQueueNoteBlocks() {
    const byNote = new Map();
    for (const item of this.queue) {
      if (!item?.id || !item.notePath) continue;
      const notePath = normalizePath(item.notePath);
      if (!byNote.has(notePath)) byNote.set(notePath, []);
      byNote.get(notePath).push(item);
    }
    for (const [notePath, items] of byNote) {
      const noteFile = this.app.vault.getAbstractFileByPath(notePath);
      if (!(noteFile instanceof TFile)) continue;
      try {
        const original = await this.app.vault.read(noteFile);
        let next = original;
        for (const item of items) {
          const start = `<!-- voice-inbox:${item.id}:start -->`;
          if (!next.includes(start)) continue;
          next = core.replaceQueueItemMarkdown(next, item, this.noteTemplateOptions());
        }
        if (next !== original) await this.app.vault.modify(noteFile, next);
      } catch (error) {
        console.warn("Voice Inbox could not sync queue note blocks", error);
      }
    }
  }

  async ensureFolder(folder) {
    const normalized = core.normalizeFolder(folder);
    if (!normalized) return;
    let current = "";
    for (const part of normalized.split("/")) {
      current = current ? `${current}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(current)) {
        try {
          await this.app.vault.createFolder(current);
        } catch (error) {
          if (!this.app.vault.getAbstractFileByPath(current)) throw error;
        }
      }
    }
  }

  chooseRecorderMimeType() {
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus"
    ];
    if (typeof MediaRecorder === "undefined") return "";
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return "";
  }

  recordingElapsedMs() {
    if (!this.recording) return 0;
    const now = Date.now();
    let elapsed = now - this.recording.startedAt.getTime() - this.recording.pausedTotalMs;
    if (this.recording.pauseStartedAt) elapsed -= now - this.recording.pauseStartedAt;
    return Math.max(0, elapsed);
  }

  formatElapsed(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
      ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  recordingAudioConstraints() {
    const deviceId = String(this.settings.microphoneInputDeviceId || "").trim();
    return {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    };
  }

  async acquireMicrophoneStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("当前环境不支持麦克风录音。");
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: this.recordingAudioConstraints()
      });
    } catch (error) {
      if (String(this.settings.microphoneInputDeviceId || "").trim()) {
        throw new Error(
          `无法打开已配置的麦克风输入设备，请在“设置 → 声笺 → 音频来源与桌面听写”重新选择。${readableError(
            error
          )}`
        );
      }
      throw error;
    }
  }

  systemAudioSetupHint() {
    return "请安装 BlackHole 2ch 等虚拟声卡，在系统“音频 MIDI 设置”中创建多输出设备：只保留扬声器/耳机和 BlackHole 2ch 两项，把扬声器/耳机放在第一位作为主设备，并勾选 BlackHole 2ch 的“漂移校正”。把系统输出切换到该多输出设备后，再到“设置 → 声笺 → 音频来源与桌面听写”选择该虚拟输入设备。如果录音状态显示的不是“系统声音”或设备不是 BlackHole，实际录到的是麦克风，会带入房间和外放噪声。";
  }

  recordingAudioContextOptions(streams) {
    let sampleRate = 0;
    for (const kind of ["system", "microphone"]) {
      const track = streams?.get(kind)?.getAudioTracks?.()[0];
      const rate = Number(track?.getSettings?.().sampleRate);
      if (Number.isFinite(rate) && rate >= 8000 && rate <= 96000) {
        sampleRate = Math.round(rate);
        break;
      }
    }
    const options = { latencyHint: "playback" };
    if (sampleRate) options.sampleRate = sampleRate;
    return options;
  }

  createRecordingAudioContext(AudioContextClass, options) {
    try {
      return new AudioContextClass(options);
    } catch (error) {
      console.warn("Voice Inbox could not create AudioContext with source sample rate", error);
      return new AudioContextClass({ latencyHint: "playback" });
    }
  }

  async resumeRecordingAudioContext(audioContext) {
    if (!audioContext || audioContext.state !== "suspended") return;
    try {
      await audioContext.resume();
    } catch (error) {
      console.warn("Voice Inbox could not resume recording AudioContext", error);
    }
  }

  recordingSourceDeviceLabel(recording) {
    if (!recording?.sourceStreams) return "";
    const kind =
      recording.source === "system"
        ? "system"
        : recording.source === "microphone"
          ? "microphone"
          : "";
    const stream = kind ? recording.sourceStreams.get(kind) : null;
    return String(stream?.getAudioTracks?.()[0]?.label || "").trim();
  }

  isVirtualAudioInput(device) {
    return SYSTEM_AUDIO_DEVICE_PATTERN.test(String(device?.label || ""));
  }

  findVirtualAudioInput(devices) {
    return (devices || []).find((device) => this.isVirtualAudioInput(device)) || null;
  }

  async listSystemAudioInputDevices({ requestPermission = false } = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    const read = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        return devices
          .filter((device) => device.kind === "audioinput")
          .map((device, index) => ({
            deviceId: String(device.deviceId || ""),
            label: String(device.label || "").trim(),
            fallbackLabel: `音频输入 ${index + 1}`
          }));
      } catch (error) {
        console.warn("Voice Inbox failed to list audio input devices", error);
        return [];
      }
    };
    let devices = await read();
    if (requestPermission && devices.length && devices.every((device) => !device.label)) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        for (const track of stream.getTracks()) track.stop();
      } catch (error) {
        console.warn("Voice Inbox could not request audio permission for device labels", error);
      }
      devices = await read();
    }
    return devices.map(({ deviceId, label, fallbackLabel }) => ({
      deviceId,
      label: label || fallbackLabel
    }));
  }

  async refreshSystemAudioDeviceOptions(dropdown, options = {}) {
    if (!dropdown || !dropdown.selectEl || typeof document === "undefined") return;
    const devices = await this.listSystemAudioInputDevices({
      requestPermission: Boolean(options.requestPermission)
    });
    const currentValue = String(this.settings.systemAudioInputDeviceId || "").trim();
    const selectEl = dropdown.selectEl;
    selectEl.replaceChildren();
    const add = (value, text) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      selectEl.appendChild(option);
    };
    add("", "自动检测虚拟声卡");
    for (const device of devices) {
      add(
        device.deviceId,
        `${device.label}${this.isVirtualAudioInput(device) ? "（虚拟声卡）" : ""}`
      );
    }
    if (currentValue && !devices.some((device) => device.deviceId === currentValue)) {
      add(currentValue, "已保存的设备（当前不可用）");
    }
    selectEl.value = currentValue;
    dropdown.setValue(currentValue);
  }

  async refreshMicrophoneDeviceOptions(dropdown, options = {}) {
    if (!dropdown || !dropdown.selectEl || typeof document === "undefined") return;
    const devices = await this.listSystemAudioInputDevices({
      requestPermission: Boolean(options.requestPermission)
    });
    const currentValue = String(this.settings.microphoneInputDeviceId || "").trim();
    const selectEl = dropdown.selectEl;
    selectEl.replaceChildren();
    const add = (value, text) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      selectEl.appendChild(option);
    };
    add("", "系统默认输入");
    for (const device of devices) {
      add(
        device.deviceId,
        `${device.label}${this.isVirtualAudioInput(device) ? "（虚拟声卡）" : ""}`
      );
    }
    if (currentValue && !devices.some((device) => device.deviceId === currentValue)) {
      add(currentValue, "已保存的设备（当前不可用）");
    }
    selectEl.value = currentValue;
    dropdown.setValue(currentValue);
  }

  async acquireSystemAudioStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("当前环境不支持录音。");
    }
    const savedId = String(this.settings.systemAudioInputDeviceId || "").trim();
    let device = null;
    if (savedId) {
      device = { deviceId: savedId, label: "已配置的系统声音输入", configured: true };
    } else {
      const devices = await this.listSystemAudioInputDevices({ requestPermission: true });
      device = this.findVirtualAudioInput(devices);
    }
    if (device) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(device.deviceId ? { deviceId: { exact: device.deviceId } } : {}),
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          }
        });
      } catch (error) {
        if (device.configured) {
          throw new Error(
            `无法打开已配置的系统声音输入设备，请在“设置 → 声笺 → 音频来源与桌面听写”重新选择。${readableError(
              error
            )}`
          );
        }
        throw new Error(
          `无法打开系统声音输入设备“${device.label}”。${readableError(error)}`
        );
      }
    }
    const isMac = typeof process !== "undefined" && process.platform === "darwin";
    if (!isMac && navigator.mediaDevices.getDisplayMedia) {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
        for (const track of displayStream.getVideoTracks()) track.enabled = false;
        if (!displayStream.getAudioTracks().length) {
          for (const track of displayStream.getTracks()) track.stop();
          throw new Error("所选内容没有可用的系统音频，请选择“共享系统音频”。");
        }
        return displayStream;
      } catch (error) {
        console.warn("Voice Inbox display audio capture failed", error);
      }
    }
    throw new Error(`未检测到可用的系统声音输入设备。${this.systemAudioSetupHint()}`);
  }

  async acquireRecordingSourceStreams(source) {
    const acquired = new Map();
    let actualSource = source;
    let warning = "";
    try {
      if (source === "microphone" || source === "mixed") {
        acquired.set("microphone", await this.acquireMicrophoneStream());
      }
      if (source === "system" || source === "mixed") {
        try {
          acquired.set("system", await this.acquireSystemAudioStream());
        } catch (error) {
          if (source === "mixed") {
            actualSource = "microphone";
            warning =
              "无法录制系统声音，已改为仅麦克风录音。可在“设置 → 声笺 → 音频来源与桌面听写”配置系统声音输入设备。";
            console.warn("Voice Inbox could not acquire system audio", error);
          } else {
            throw error;
          }
        }
      }
      return { acquired, actualSource, warning };
    } catch (error) {
      this.stopSourceStreams(acquired.values());
      throw error;
    }
  }

  stopSourceStreams(streams) {
    for (const stream of streams || []) {
      for (const track of stream?.getTracks?.() || []) track.stop();
    }
  }

  attachRecordingSource(recording, kind, sourceStream) {
    const audioOnlyStream = new MediaStream(sourceStream.getAudioTracks());
    const sourceNode = recording.audioContext.createMediaStreamSource(audioOnlyStream);
    const chain = [sourceNode];
    if (kind === "microphone" && this.settings.microphoneVoiceFilter !== false) {
      const highpass = recording.audioContext.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 80;
      highpass.Q.value = 0.707;
      const lowpassOne = recording.audioContext.createBiquadFilter();
      lowpassOne.type = "lowpass";
      lowpassOne.frequency.value = 7800;
      lowpassOne.Q.value = 0.707;
      const lowpassTwo = recording.audioContext.createBiquadFilter();
      lowpassTwo.type = "lowpass";
      lowpassTwo.frequency.value = 7800;
      lowpassTwo.Q.value = 0.707;
      chain.push(highpass, lowpassOne, lowpassTwo);
    }
    for (let index = 0; index < chain.length - 1; index += 1) {
      chain[index].connect(chain[index + 1]);
    }
    chain[chain.length - 1].connect(recording.audioDestination);
    recording.sourceStreams.set(kind, sourceStream);
    recording.sourceNodes.set(kind, chain);
    for (const track of sourceStream.getAudioTracks()) {
      track.addEventListener("ended", () => {
        if (recording.sourceStreams.get(kind) !== sourceStream) return;
        this.handleRecordingSourceEnded(recording, kind);
      });
    }
  }

  detachRecordingSource(recording, kind) {
    const chain = recording.sourceNodes.get(kind);
    recording.sourceNodes.delete(kind);
    for (const node of chain || []) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch (error) {
        console.warn("Voice Inbox failed to disconnect recording source", error);
      }
    }
    const sourceStream = recording.sourceStreams.get(kind);
    recording.sourceStreams.delete(kind);
    if (sourceStream) {
      for (const track of sourceStream.getTracks()) track.stop();
    }
  }

  handleRecordingSourceEnded(recording, kind) {
    if (this.recording !== recording || recording.stopping) return;
    if (!recording.sourceStreams.has(kind)) return;
    this.detachRecordingSource(recording, kind);
    const sourceIncludesKind =
      kind === "microphone" ? recording.source !== "system" : recording.source !== "microphone";
    if (sourceIncludesKind) {
      const fallback =
        recording.source !== "mixed" ? "" : kind === "system" ? "microphone" : "system";
      if (fallback && recording.sourceStreams.has(fallback)) {
        recording.source = fallback;
        new Notice(
          `声笺：${recordingSourceLabel(kind)}已结束，已切换为${recordingSourceLabel(fallback)}。`
        );
      } else {
        new Notice(
          `声笺：${recordingSourceLabel(kind)}已结束，当前没有可用的录音来源，录音将停止并保存。`
        );
        void this.stopRecording({ confirmed: true });
        return;
      }
    }
    this.refreshViews();
  }

  async changeRecordingSource(value) {
    const recording = this.recording;
    if (!recording || recording.stopping) return false;
    if (recording.sourceSwitching) {
      this.updateRecordingDisplay();
      return false;
    }
    const nextSource = core.normalizeRecordingSource(value);
    const previousSource = core.normalizeRecordingSource(recording.source);
    if (nextSource === previousSource) return true;
    const needSystem = nextSource === "system" || nextSource === "mixed";
    const needMicrophone = nextSource === "microphone" || nextSource === "mixed";
    const acquired = new Map();
    recording.sourceSwitching = true;
    this.updateRecordingDisplay();
    try {
      if (needMicrophone && !recording.sourceStreams.has("microphone")) {
        acquired.set("microphone", await this.acquireMicrophoneStream());
      }
      if (needSystem && !recording.sourceStreams.has("system")) {
        acquired.set("system", await this.acquireSystemAudioStream());
      }
    } catch (error) {
      this.stopSourceStreams(acquired.values());
      recording.sourceSwitching = false;
      if (this.recording === recording) {
        recording.sourceWarning = `无法切换为${recordingSourceLabel(nextSource)}，当前仍为${recordingSourceLabel(
          previousSource
        )}。${readableError(error)}`;
        new Notice(
          `声笺：无法切换为${recordingSourceLabel(nextSource)}，已保留${recordingSourceLabel(
            previousSource
          )}录音。${readableError(error)}`
        );
        this.refreshViews();
      }
      return false;
    }
    if (this.recording !== recording || recording.stopping) {
      this.stopSourceStreams(acquired.values());
      recording.sourceSwitching = false;
      return false;
    }
    const attachedKinds = [];
    try {
      for (const [kind, sourceStream] of acquired) {
        this.attachRecordingSource(recording, kind, sourceStream);
        attachedKinds.push(kind);
      }
    } catch (error) {
      for (const kind of attachedKinds) this.detachRecordingSource(recording, kind);
      this.stopSourceStreams(acquired.values());
      recording.sourceSwitching = false;
      if (this.recording === recording) {
        recording.sourceWarning = `无法切换为${recordingSourceLabel(nextSource)}，当前仍为${recordingSourceLabel(
          previousSource
        )}。${readableError(error)}`;
        new Notice(
          `声笺：无法切换为${recordingSourceLabel(nextSource)}，已保留${recordingSourceLabel(
            previousSource
          )}录音。${readableError(error)}`
        );
        this.refreshViews();
      }
      return false;
    }
    if (!needSystem) this.detachRecordingSource(recording, "system");
    if (!needMicrophone) this.detachRecordingSource(recording, "microphone");
    recording.source = nextSource;
    recording.sourceWarning = "";
    recording.sourceSwitching = false;
    if (recording.audioContext?.state === "suspended") {
      void recording.audioContext.resume().catch(() => {});
    }
    new Notice(`声笺：录音来源已切换为${recordingSourceLabel(nextSource)}。`);
    this.refreshViews();
    return true;
  }

  async startRecording(title = "", recordingOptions = {}) {
    if (this.recording) {
      new Notice("声笺：已经在录音。");
      return;
    }
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      new Notice("声笺：当前环境不支持录音。");
      return;
    }
    const requestedSource = core.normalizeRecordingSource(
      recordingOptions.source !== undefined
        ? recordingOptions.source
        : this.settings.recordingSource
    );
    const mimeType = this.chooseRecorderMimeType();
    let source = requestedSource;
    let sourceWarning = "";
    let audioContext = null;
    let acquiredStreams = null;
    let recording = null;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("当前环境不支持音频混合。");
      const acquired = await this.acquireRecordingSourceStreams(requestedSource);
      acquiredStreams = acquired.acquired;
      source = acquired.actualSource;
      sourceWarning = acquired.warning;
      audioContext = this.createRecordingAudioContext(
        AudioContextClass,
        this.recordingAudioContextOptions(acquiredStreams)
      );
      const audioDestination = audioContext.createMediaStreamDestination();
      await this.resumeRecordingAudioContext(audioContext);
      const options = { audioBitsPerSecond: this.settings.recordingBitrate };
      if (mimeType) options.mimeType = mimeType;
      const startedAt = new Date();
      const liveEnabled = Boolean(this.settings.liveTranscription);
      const sessionId = core.makeRecordingId(startedAt);
      const displayTitle =
        String(title || "").trim() || `录音 ${core.formatDisplayDateTime(startedAt)}`;
      recording = {
        stream: audioDestination.stream,
        source,
        sourceWarning,
        audioContext,
        audioDestination,
        sourceStreams: new Map(),
        sourceNodes: new Map(),
        sourceSwitching: false,
        mediaRecorder: null,
        currentPart: null,
        recorderOptions: options,
        startedAt,
        mimeType: mimeType || "audio/webm",
        title: String(title || "").trim(),
        displayTitle,
        liveEnabled,
        liveEpoch: 0,
        liveRefreshMs:
          clamp(Number(this.settings.liveRefreshSeconds) || 5, 3, 30) * 1000,
        liveTap: null,
        liveTapTimerId: 0,
        liveTapCount: 0,
        liveTapBlocked: false,
        liveChain: Promise.resolve(),
        liveSegments: [],
        liveTranscript: "",
        livePending: 0,
        liveError: "",
        liveFailedProviders: new Set(),
        sessionId,
        nextPartIndex: 1,
        savedParts: 0,
        saveChain: Promise.resolve(),
        pausedTotalMs: 0,
        pauseStartedAt: 0,
        stopping: false,
        finishAfterStop: false,
        unloading: false,
        timerId: 0
      };
      for (const [kind, sourceStream] of acquiredStreams) {
        this.attachRecordingSource(recording, kind, sourceStream);
      }
      acquiredStreams = null;
      this.recording = recording;
      this.startRecorderPart(recording);
      recording.timerId = window.setInterval(() => this.refreshRecordingUi(), 250);
      if (liveEnabled) this.startLiveTap(recording);
      this.refreshViews();
      if (sourceWarning) new Notice(`声笺：${sourceWarning}`);
    } catch (error) {
      if (acquiredStreams) this.stopSourceStreams(acquiredStreams.values());
      if (recording) this.cleanupRecorder(recording);
      else if (audioContext) void audioContext.close().catch(() => {});
      new Notice(`声笺：无法开始录音（${recordingSourceLabel(source)}）。${readableError(error)}`);
    }
  }

  startSystemRecording(title = "") {
    return this.startRecording(title, { source: "system" });
  }

  async setRecordingLiveTranscription(enabled) {
    const next = Boolean(enabled);
    const recording = this.recording;
    this.settings.liveTranscription = next;
    if (recording) {
      recording.liveEnabled = next;
      recording.liveEpoch = (Number(recording.liveEpoch) || 0) + 1;
      if (!next) {
        this.stopLiveTap(recording, true);
        recording.liveError = "";
      } else {
        recording.liveTapBlocked = false;
        recording.liveError = "";
        if (!recording.liveTap) this.startLiveTap(recording);
      }
      this.refreshViews();
    }
    await this.saveState();
  }

  stopLiveTap(recording, cancelled = false) {
    if (recording.liveTapTimerId) {
      window.clearTimeout(recording.liveTapTimerId);
      recording.liveTapTimerId = 0;
    }
    const tap = recording.liveTap;
    if (!tap) return;
    recording.liveTap = null;
    if (cancelled) tap.cancelled = true;
    const mediaRecorder = tap.mediaRecorder;
    if (!mediaRecorder || mediaRecorder.state === "inactive") return;
    try {
      mediaRecorder.stop();
    } catch (error) {
      console.warn("Voice Inbox failed to stop live audio tap while switching", error);
    }
  }

  startRecorderPart(recording) {
    const mediaRecorder = new MediaRecorder(recording.stream, recording.recorderOptions);
    const part = {
      index: recording.nextPartIndex,
      mediaRecorder,
      startedAt: new Date(),
      chunks: []
    };
    recording.nextPartIndex += 1;
    recording.mediaRecorder = mediaRecorder;
    recording.currentPart = part;
    recording.mimeType = mediaRecorder.mimeType || recording.mimeType;
    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data && event.data.size > 0) part.chunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      this.handleRecorderPartStop(recording, part);
    });
    mediaRecorder.addEventListener("error", (event) => {
      const error = event.error || new Error("MediaRecorder 错误");
      new Notice(`声笺：录音失败。${readableError(error)}`);
      recording.finishAfterStop = true;
      this.cleanupRecorder(recording);
    });
    mediaRecorder.start(1000);
    return mediaRecorder;
  }

  startLiveTap(recording) {
    if (
      !recording.liveEnabled ||
      recording.liveTapBlocked ||
      recording.stopping ||
      recording.finishAfterStop ||
      this.recording !== recording ||
      recording.liveTap
    ) {
      return;
    }
    let mediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(recording.stream, recording.recorderOptions);
    } catch (error) {
      recording.liveTapBlocked = true;
      recording.liveError = `无法开始实时转写音频：${readableError(error)}`;
      if (recording.liveTapTimerId) {
        window.clearTimeout(recording.liveTapTimerId);
        recording.liveTapTimerId = 0;
      }
      this.refreshViews();
      return;
    }
    const tap = {
      index: recording.liveTapCount + 1,
      startedAt: new Date(),
      chunks: [],
      mediaRecorder
    };
    recording.liveTapCount = tap.index;
    recording.liveTap = tap;
    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data && event.data.size > 0) tap.chunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      this.handleLiveTapStop(recording, tap);
    });
    mediaRecorder.addEventListener("error", (event) => {
      if (tap.cancelled || this.recording !== recording) return;
      recording.liveTapBlocked = true;
      recording.liveError = `实时转写音频失败，主录音继续：${readableError(
        event.error || new Error("MediaRecorder 错误")
      )}`;
      if (recording.liveTapTimerId) {
        window.clearTimeout(recording.liveTapTimerId);
        recording.liveTapTimerId = 0;
      }
      this.refreshViews();
    });
    try {
      mediaRecorder.start(1000);
    } catch (error) {
      recording.liveTapBlocked = true;
      recording.liveError = `无法开始实时转写音频：${readableError(error)}`;
      this.refreshViews();
      return;
    }
    if (recording.pauseStartedAt) mediaRecorder.pause();
    else this.scheduleLiveTapRotation(recording);
  }

  scheduleLiveTapRotation(recording, delayMs = recording.liveRefreshMs) {
    if (recording.liveTapTimerId) {
      window.clearTimeout(recording.liveTapTimerId);
      recording.liveTapTimerId = 0;
    }
    recording.liveTapTimerId = window.setTimeout(() => {
      recording.liveTapTimerId = 0;
      if (
        this.recording !== recording ||
        !recording.liveEnabled ||
        recording.stopping ||
        recording.finishAfterStop ||
        recording.liveTapBlocked ||
        recording.pauseStartedAt
      ) {
        return;
      }
      const mediaRecorder = recording.liveTap?.mediaRecorder;
      if (!mediaRecorder || mediaRecorder.state !== "recording") return;
      try {
        mediaRecorder.stop();
      } catch (error) {
        recording.liveTapBlocked = true;
        recording.liveError = `实时文字刷新失败，主录音继续：${readableError(error)}`;
        this.refreshViews();
      }
    }, Math.max(1000, Number(delayMs) || 1000));
  }

  handleLiveTapStop(recording, tap) {
    if (tap.cancelled) return;
    if (recording.liveTap === tap) recording.liveTap = null;
    if (recording.liveTapTimerId) {
      window.clearTimeout(recording.liveTapTimerId);
      recording.liveTapTimerId = 0;
    }
    const shouldContinue =
      this.recording === recording &&
      recording.liveEnabled &&
      !recording.liveTapBlocked &&
      !recording.stopping &&
      !recording.finishAfterStop;
    if (!shouldContinue) return;
    this.startLiveTap(recording);
    const blob = new Blob(tap.chunks, { type: recording.mimeType });
    if (blob.size < 64) return;
    this.enqueueLiveTranscription(recording, blob, tap.index);
  }

  enqueueLiveTranscription(recording, blob, index) {
    const providerIds = this.usableTranscriptionProviderIds();
    if (!providerIds.length) {
      recording.liveError = "未配置可用的转写服务，实时文字暂不可用；录音仍会完整保存。";
      this.refreshLiveText();
      return;
    }
    if (recording.livePending >= 4) {
      recording.liveError =
        "实时转写处理较慢，已跳过部分实时预览；完整录音仍会保存并在停止后转写全文。";
      this.refreshLiveText();
      return;
    }
    recording.livePending += 1;
    this.refreshLiveText();
    const liveEpoch = Number(recording.liveEpoch) || 0;
    const isCurrentLiveStream = () =>
      this.recording === recording &&
      recording.liveEnabled &&
      (Number(recording.liveEpoch) || 0) === liveEpoch &&
      !recording.stopping &&
      !recording.finishAfterStop;
    const task = recording.liveChain.then(async () => {
      if (!isCurrentLiveStream()) return;
      try {
        const definitions = providerIds
          .map((providerId) => core.providerDefinition(providerId))
          .filter(Boolean);
        const needsWav = definitions.some((definition) => Boolean(definition.forceWav));
        const extension = core.mimeToExtension(recording.mimeType);
        let sendBlob = blob;
        let filename = `live-${recording.sessionId}-${String(index).padStart(3, "0")}.${extension}`;
        if (needsWav) {
          try {
            const decoded = await decodeAudio(await blob.arrayBuffer());
            if (Number.isFinite(decoded?.duration) && decoded.duration > 0) {
              const wav = encodeMonoWav16k(decoded, 0, decoded.duration, 16000);
              sendBlob = new Blob([wav], { type: "audio/wav" });
              filename = `live-${recording.sessionId}-${String(index).padStart(3, "0")}.wav`;
            }
          } catch (error) {
            console.warn("Voice Inbox could not decode live audio chunk for WAV provider", error);
          }
        }
        const { text } = await this.requestTranscriptionWithFallback(
          sendBlob,
          filename,
          providerIds,
          recording.liveFailedProviders
        );
        if (!isCurrentLiveStream()) return;
        const cleaned = core.mergeTranscriptParts([String(text || "")]);
        if (cleaned) {
          recording.liveSegments[index - 1] = cleaned;
          recording.liveTranscript = core.mergeTranscriptParts(
            recording.liveSegments.filter(Boolean)
          );
          recording.liveError = "";
        }
      } catch (error) {
        if (isCurrentLiveStream()) recording.liveError = readableError(error);
        console.warn("Voice Inbox live transcription chunk failed", error);
      } finally {
        recording.livePending = Math.max(0, recording.livePending - 1);
        if (this.recording === recording) this.refreshLiveText();
      }
    });
    recording.liveChain = task.catch((error) => {
      console.error("Voice Inbox live transcription chain failed", error);
      recording.livePending = Math.max(0, recording.livePending - 1);
    });
  }

  handleRecorderPartStop(recording, part) {
    part.stoppedAt = new Date();
    const saveTask = recording.saveChain.then(() =>
      this.finalizeRecordingPart(recording, part, true)
    );
    recording.saveChain = saveTask.catch((error) => {
      console.error("Voice Inbox recording save failed", error);
    });
  }

  pauseRecording() {
    const recording = this.recording;
    const mediaRecorder = recording?.currentPart?.mediaRecorder;
    if (!mediaRecorder || mediaRecorder.state !== "recording") return;
    mediaRecorder.pause();
    const liveRecorder = recording.liveTap?.mediaRecorder;
    if (liveRecorder && liveRecorder.state === "recording") liveRecorder.pause();
    if (recording.liveTapTimerId) {
      window.clearTimeout(recording.liveTapTimerId);
      recording.liveTapTimerId = 0;
    }
    recording.pauseStartedAt = Date.now();
    this.refreshViews();
  }

  resumeRecording() {
    const recording = this.recording;
    const mediaRecorder = recording?.currentPart?.mediaRecorder;
    if (!mediaRecorder || mediaRecorder.state !== "paused") return;
    mediaRecorder.resume();
    const liveRecorder = recording.liveTap?.mediaRecorder;
    if (liveRecorder && liveRecorder.state === "paused") liveRecorder.resume();
    if (recording.pauseStartedAt) recording.pausedTotalMs += Date.now() - recording.pauseStartedAt;
    recording.pauseStartedAt = 0;
    if (
      recording.liveEnabled &&
      !recording.liveTapBlocked &&
      recording.liveTap?.mediaRecorder?.state === "recording"
    ) {
      this.scheduleLiveTapRotation(recording);
    }
    this.refreshViews();
  }

  async stopRecording(options = {}) {
    const recording = this.recording;
    if (!recording || recording.stopping) {
      new Notice("声笺：当前没有正在进行的录音。");
      return;
    }
    if (!options.confirmed) {
      const confirmed = await this.confirmAction({
        title: "确认停止录音？",
        description: "停止后，当前录音会保存并加入转写队列，不能继续在同一段录音中追加内容。",
        details: [
          "已录制的音频不会丢失。",
          "如果需要分段记录同一场会议，请先确认当前内容已经录入完整。",
          ...(this.settings.autoTranscribe
            ? ["当前已开启自动转写，保存后可能会调用转写服务并产生费用。"]
            : [])
        ],
        confirmLabel: "停止并保存",
        cancelLabel: "继续录音",
        dangerous: true
      });
      if (!confirmed) return;
    }
    if (
      this.recording !== recording ||
      recording.stopping ||
      recording.finishAfterStop
    ) {
      return;
    }
    recording.stopping = true;
    recording.finishAfterStop = true;
    if (recording.liveTapTimerId) {
      window.clearTimeout(recording.liveTapTimerId);
      recording.liveTapTimerId = 0;
    }
    const liveRecorder = recording.liveTap?.mediaRecorder;
    if (liveRecorder && liveRecorder.state !== "inactive") {
      try {
        liveRecorder.stop();
      } catch (error) {
        console.warn("Voice Inbox failed to stop live audio tap", error);
      }
    }
    const mediaRecorder = recording.currentPart?.mediaRecorder || recording.mediaRecorder;
    if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  }

  refreshRecordingUi() {
    this.updateRecordingDisplay();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxView) view.updateRecordingStatus();
    }
  }

  refreshLiveText() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxView) view.updateLiveSession();
    }
    for (const leaf of this.app.workspace.getLeavesOfType(LIST_VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof VoiceInboxListView) view.updateLiveSession();
    }
  }

  cleanupRecorder(recording) {
    if (recording.timerId) window.clearInterval(recording.timerId);
    if (recording.liveTapTimerId) window.clearTimeout(recording.liveTapTimerId);
    recording.timerId = 0;
    recording.liveTapTimerId = 0;
    recording.stopping = true;
    const liveTap = recording.liveTap;
    recording.liveTap = null;
    if (liveTap?.mediaRecorder && liveTap.mediaRecorder.state !== "inactive") {
      try {
        liveTap.mediaRecorder.stop();
      } catch (error) {
        console.warn("Voice Inbox failed to stop live audio tap during cleanup", error);
      }
    }
    for (const track of recording.stream.getTracks()) track.stop();
    if (recording.sourceStreams) {
      for (const sourceStream of recording.sourceStreams.values()) {
        for (const track of sourceStream.getTracks()) track.stop();
      }
      recording.sourceStreams.clear();
    }
    if (recording.sourceNodes) {
      for (const chain of recording.sourceNodes.values()) {
        for (const node of chain || []) {
          if (!node) continue;
          try {
            node.disconnect();
          } catch (error) {
            console.warn("Voice Inbox failed to disconnect recording source during cleanup", error);
          }
        }
      }
      recording.sourceNodes.clear();
    }
    if (recording.audioContext) {
      void recording.audioContext.close().catch(() => {});
      recording.audioContext = null;
    }
    if (this.recording === recording) this.recording = null;
    this.refreshViews();
  }

  async finalizeRecordingPart(recording, part, finalPart) {
    try {
      const blob = new Blob(part.chunks, { type: recording.mimeType });
      const arrayBuffer = await blob.arrayBuffer();
      if (arrayBuffer.byteLength < 64) {
        if (finalPart) {
          if (recording.savedParts === 0) throw new Error("录音数据为空。");
          this.cleanupRecorder(recording);
          new Notice("声笺：录音已保存并加入转写队列。");
        }
        return;
      }
      const extension = core.mimeToExtension(recording.mimeType);
      const id = recording.sessionId;
      let durationMs = await measureAudioDuration(arrayBuffer);
      if (!durationMs && part.stoppedAt instanceof Date) {
        durationMs = Math.max(0, part.stoppedAt.getTime() - part.startedAt.getTime());
      }
      const requestedAudioPath = core.recordingAudioPathForSettings(
        this.settings,
        part.startedAt,
        id,
        extension,
        recording.displayTitle,
        recording.source
      );
      const audioPath = this.allocateUniquePath(requestedAudioPath, id, extension);
      const folder = audioPath.split("/").slice(0, -1).join("/");
      await this.ensureFolder(folder);
      await this.app.vault.createBinary(normalizePath(audioPath), arrayBuffer);
      const item = this.makeQueueItem({
        id,
        title: recording.displayTitle,
        audioPath,
        createdAt: part.startedAt,
        mimeType: recording.mimeType,
        source: recording.source
      });
      item.durationMs = durationMs;
      if (recording.liveEnabled) {
        item.liveDraft = String(recording.liveTranscript || "");
      }
      this.queue.push(item);
      recording.savedParts += 1;
      await this.writeItemToNote(item);
      await this.saveState();
      this.refreshViews();
      if (this.settings.autoTranscribe) void this.processQueue();
      if (finalPart) {
        this.cleanupRecorder(recording);
        new Notice("声笺：录音已保存并加入转写队列。");
      }
    } catch (error) {
      if (finalPart) {
        this.cleanupRecorder(recording);
        new Notice(`声笺：保存录音失败。${readableError(error)}`);
      } else {
        new Notice(`声笺：第 ${part.index} 段保存失败。${readableError(error)}`);
      }
    }
  }

  makeQueueItem({ id, title, audioPath, createdAt, mimeType, source = "microphone", originalSourceUrl = "" }) {
    const date = createdAt instanceof Date ? createdAt : new Date(createdAt || Date.now());
    const itemId = id || core.makeRecordingId(date);
    const safeTitle = core.sanitizeFileName(title, `录音 ${core.formatDisplayDateTime(date)}`);
    const requestedNotePath = core.recordingNotePathForSettings(
      this.settings,
      date,
      safeTitle,
      itemId
    );
    const notePath =
      this.settings.noteWriteMode === "perRecording"
        ? this.allocateUniquePath(requestedNotePath, itemId, "md")
        : normalizePath(requestedNotePath);
    return {
      id: itemId,
      title: safeTitle,
      audioPath: normalizePath(audioPath),
      notePath,
      createdAt: date.getTime(),
      createdAtLabel: core.formatDisplayDateTime(date),
      durationMs: 0,
      mimeType: mimeType || mimeOfPath(audioPath),
      status: "pending",
      error: "",
      segmentTexts: [],
      transcript: "",
      progress: { done: 0, total: 0 },
      polishedText: "",
      customSpeakerNames: [],
      tags: [],
      liveDraft: "",
      audioDeleted: false,
      textDeleted: false,
      polishStatus: "idle",
      polishError: "",
      titleStatus: "idle",
      titleError: "",
      meetingSummary: "",
      summaryStatus: "idle",
      summaryError: "",
      summaryOwner: true,
      source,
      originalSourceUrl,
      speakerTranscript: "",
      speakerSegments: [],
      speakerStatus: "idle",
      speakerError: "",
      speakerCount: 0,
      todos: []
    };
  }

  async queueActiveAudio() {
    const file = this.app.workspace.getActiveFile();
    if (!(file instanceof TFile) || !AUDIO_EXTENSIONS.has(extensionOf(file.path))) {
      new Notice("声笺：请先在编辑器或文件列表中选中一个音频文件。");
      return;
    }
    if (this.queue.some((item) => item.audioPath === file.path)) {
      new Notice("声笺：该音频已经在转写队列中。");
      return;
    }
    if (this.settings.autoTranscribe) {
      const confirmed = await this.confirmAction({
        title: "确认加入并立即转写？",
        description: `“${file.basename}”将加入转写队列，并立即调用已配置的转写服务。`,
        details: [
          "转写服务可能会产生额外费用。",
          "转写完成后可能会继续执行已开启的自动润色、标题或会议纪要功能。"
        ],
        confirmLabel: "加入并转写"
      });
      if (!confirmed) return;
    }
    const item = this.makeQueueItem({
      title: file.basename,
      audioPath: file.path,
      createdAt: new Date(),
      source: "existing-audio"
    });
    this.queue.push(item);
    await this.writeItemToNote(item);
    await this.saveState();
    this.refreshViews();
    new Notice("声笺：音频已加入转写队列。");
    if (this.settings.autoTranscribe) void this.processQueue();
  }

  openAudioImportPicker() {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "audio/*,video/*";
    input.style.display = "none";
    input.addEventListener("change", () => {
      const files = [...(input.files || [])];
      input.remove();
      if (files.length) void this.importFileObjects(files);
    });
    document.body.appendChild(input);
    input.click();
  }

  async importFileObjects(files, source = "audio-file") {
    const supported = [...files].filter((file) => {
      const extension = extensionOf(file.name);
      return AUDIO_EXTENSIONS.has(extension) || /^(?:audio|video)\//i.test(file.type || "");
    });
    if (!supported.length) {
      new Notice("声笺：请选择音频或视频文件。");
      return [];
    }
    if (this.settings.autoTranscribe && !this.importingFiles) {
      const confirmed = await this.confirmAction({
        title: `确认导入 ${supported.length} 个文件？`,
        description: "文件会复制到 Obsidian 仓库，并在开启自动转写时依次调用转写服务。",
        details: ["转写服务可能会产生额外费用。", "原始文件不会被修改。"],
        confirmLabel: "导入"
      });
      if (!confirmed) return [];
    }
    this.importingFiles = true;
    const imported = [];
    try {
      for (const file of supported) {
        try {
          const bytes = await file.arrayBuffer();
          imported.push(
            await this.importBinaryAudio({
              bytes,
              filename: file.name,
              mimeType: file.type,
              title: file.name.replace(/\.[^.]+$/, ""),
              source,
              originalSourceUrl: String(file.webkitRelativePath || "")
            })
          );
        } catch (error) {
          new Notice(`声笺：导入“${file.name}”失败。${readableError(error)}`);
        }
      }
    } finally {
      this.importingFiles = false;
    }
    if (imported.length) {
      new Notice(`声笺：已导入 ${imported.length} 个文件并加入转写队列。`);
      this.refreshViews();
      if (this.settings.autoTranscribe) void this.processQueue();
    }
    return imported;
  }

  async importBinaryAudio({
    bytes,
    filename,
    mimeType = "",
    title = "",
    source = "audio-file",
    originalSourceUrl = ""
  }) {
    const date = new Date();
    const id = core.makeRecordingId(date);
    let extension = extensionOf(filename);
    if (!AUDIO_EXTENSIONS.has(extension)) {
      extension = core.mimeToExtension(mimeType || "audio/webm");
    }
    if (!AUDIO_EXTENSIONS.has(extension)) {
      throw new Error("不支持该文件格式。");
    }
    const safeTitle =
      String(title || filename.replace(/\.[^.]+$/, "")).trim() ||
      `导入 ${core.formatDisplayDateTime(date)}`;
    const requestedPath = core.recordingAudioPathForSettings(
      this.settings,
      date,
      id,
      extension,
      safeTitle,
      source
    );
    const audioPath = this.allocateUniquePath(requestedPath, id, extension);
    await this.ensureFolder(audioPath.split("/").slice(0, -1).join("/"));
    await this.app.vault.createBinary(normalizePath(audioPath), bytes);
    const item = this.makeQueueItem({
      id,
      title: safeTitle,
      audioPath,
      createdAt: date,
      mimeType: mimeType || MIME_BY_EXTENSION[extension] || "application/octet-stream",
      source,
      originalSourceUrl
    });
    item.durationMs = await measureAudioDuration(bytes);
    this.queue.push(item);
    await this.writeItemToNote(item);
    await this.saveState();
    this.refreshViews();
    return item;
  }

  openVideoUrlDialog() {
    document.querySelector(".voice-inbox-video-dialog-overlay")?.remove();
    const overlay = document.createElement("div");
    overlay.className = "voice-inbox-speaker-dialog-overlay voice-inbox-video-dialog-overlay";
    const dialog = document.createElement("div");
    dialog.className = "voice-inbox-speaker-dialog";
    const title = document.createElement("h3");
    title.textContent = "从视频或 B 站链接导入";
    const hint = document.createElement("p");
    hint.className = "voice-inbox-hint";
    hint.textContent = `将调用本机 yt-dlp 下载音频。当前可执行文件：${this.settings.ytdlpPath || "yt-dlp"}`;
    const input = document.createElement("input");
    input.type = "url";
    input.className = "voice-inbox-speaker-dialog-input";
    input.placeholder = "https://www.bilibili.com/video/...";
    const error = document.createElement("p");
    error.className = "voice-inbox-speaker-dialog-error";
    error.hidden = true;
    const actions = document.createElement("div");
    actions.className = "voice-inbox-speaker-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "voice-inbox-speaker-dialog-cancel";
    cancel.textContent = "取消";
    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "voice-inbox-speaker-dialog-confirm";
    confirm.textContent = "下载并导入";
    actions.append(cancel, confirm);
    dialog.append(title, hint, input, error, actions);
    overlay.appendChild(dialog);
    const close = () => overlay.remove();
    cancel.addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });
    const submit = () => {
      const url = input.value.trim();
      try {
        const parsed = new URL(url);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("protocol");
      } catch {
        error.textContent = "请输入有效的 http 或 https 视频链接。";
        error.hidden = false;
        input.focus();
        return;
      }
      close();
      void this.importFromVideoUrl(url);
    };
    confirm.addEventListener("click", submit);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submit();
      }
    });
    document.body.appendChild(overlay);
    input.focus();
  }

  async importFromVideoUrl(url) {
    if (this.settings.autoTranscribe) {
      const confirmed = await this.confirmAction({
        title: "确认下载并导入视频音频？",
        description: "将调用本机 yt-dlp 下载音频、保存到仓库，并按当前设置自动转写。",
        details: [
          "下载过程会访问对应视频站点。",
          "转写服务可能会产生额外费用。"
        ],
        confirmLabel: "下载并导入"
      });
      if (!confirmed) return null;
    }
    const notice = new Notice("声笺：正在调用 yt-dlp 获取视频信息，请稍候…", 0);
    const fs = require("fs");
    const os = require("os");
    const path = require("path");
    const { execFile } = require("child_process");
    const { promisify } = require("util");
    const execFileAsync = promisify(execFile);
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "voice-inbox-"));
    try {
      const executable = String(this.settings.ytdlpPath || "yt-dlp").trim() || "yt-dlp";
      const outputTemplate = path.join(tempDir, "source.%(ext)s");
      const args = [
        "--no-playlist",
        "--no-warnings",
        "--no-simulate",
        "--no-progress",
        "-f",
        "bestaudio[ext=m4a]/bestaudio/best",
        "--print",
        "%(title)s",
        "-o",
        outputTemplate
      ];
      if (this.settings.ytdlpCookies) {
        args.push("--cookies", String(this.settings.ytdlpCookies));
      }
      args.push(url);
      const { stdout } = await execFileAsync(executable, args, {
        maxBuffer: 20 * 1024 * 1024,
        timeout: 15 * 60 * 1000
      });
      const files = (await fs.promises.readdir(tempDir)).filter((name) => !name.endsWith(".part"));
      if (!files.length) throw new Error("yt-dlp 没有生成音频文件。");
      const downloadedPath = path.join(tempDir, files[0]);
      const bytes = await fs.promises.readFile(downloadedPath);
      const extension = extensionOf(downloadedPath);
      const titleLine = String(stdout || "")
        .replace(/\r/g, "\n")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .pop();
      const host = new URL(url).hostname;
      const source = /bilibili|bilibili\.tv|b23\.tv/i.test(host) ? "bilibili" : "video-url";
      const item = await this.importBinaryAudio({
        bytes,
        filename: downloadedPath,
        mimeType: MIME_BY_EXTENSION[extension] || "audio/mpeg",
        title: titleLine || `视频导入 ${core.formatDisplayDateTime(new Date())}`,
        source,
        originalSourceUrl: url
      });
      notice.hide();
      new Notice(`声笺：已导入“${item.title}”并加入转写队列。`);
      if (this.settings.autoTranscribe) void this.processQueue();
      return item;
    } catch (error) {
      notice.hide();
      const message = readableError(error);
      if (/ENOENT/i.test(message)) {
        new Notice("声笺：找不到 yt-dlp。请先安装 yt-dlp，或在设置中填写其绝对路径。");
      } else {
        new Notice(`声笺：视频或 B 站链接导入失败。${message}`);
      }
      return null;
    } finally {
      void fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async toggleDictation() {
    if (this.dictation) {
      this.stopDictation();
      return;
    }
    await this.startDictation();
  }

  clearDictationTapTimer(dictation) {
    if (!dictation?.tapTimerId) return;
    window.clearTimeout(dictation.tapTimerId);
    dictation.tapTimerId = 0;
  }

  disposeDictation(dictation) {
    if (!dictation) return;
    dictation.cancelled = true;
    dictation.stopping = true;
    this.clearDictationTapTimer(dictation);
    const tap = dictation.tap;
    if (tap) {
      tap.cancelled = true;
      dictation.tap = null;
      try {
        if (tap.mediaRecorder?.state !== "inactive") tap.mediaRecorder.stop();
      } catch {
        // Ignore dictation cleanup errors.
      }
    }
    for (const track of dictation.stream?.getTracks?.() || []) track.stop();
    if (this.dictation === dictation) this.dictation = null;
  }

  async startDictation() {
    if (this.recording) {
      new Notice("声笺：正在录音，无法同时开始桌面听写。");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      new Notice("声笺：当前环境不支持桌面听写。");
      return;
    }
    const validation = core.validateTranscriptionSettings(this.settings);
    if (!this.usableTranscriptionProviderIds().length) {
      new Notice(`声笺：无法开始桌面听写。${validation || "请先配置转写服务。"}`);
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      const mimeType = this.chooseRecorderMimeType();
      const options = { audioBitsPerSecond: this.settings.recordingBitrate };
      if (mimeType) options.mimeType = mimeType;
      const startedAt = new Date();
      const dictation = {
        stream,
        recorderOptions: options,
        mimeType: mimeType || "audio/webm",
        tap: null,
        tapTimerId: 0,
        tapCount: 0,
        queuedSegments: 0,
        failedSegments: 0,
        transcript: "",
        transcriptionChain: Promise.resolve(),
        refreshMs: clamp(Number(this.settings.liveRefreshSeconds) || 5, 3, 30) * 1000,
        sessionId: core.makeRecordingId(startedAt),
        startedAt,
        stopping: false,
        cancelled: false,
        failed: false,
        finalizePromise: null
      };
      this.dictation = dictation;
      if (!this.startDictationTap(dictation)) return;
      this.refreshViews();
      const seconds = Math.round(dictation.refreshMs / 1000);
      new Notice(
        `声笺：桌面听写已开始，每约 ${seconds} 秒边说边写；再次触发快捷键或命令即可结束。`,
        4000
      );
    } catch (error) {
      for (const track of stream?.getTracks?.() || []) track.stop();
      new Notice(`声笺：无法开始桌面听写。${readableError(error)}`);
    }
  }

  startDictationTap(dictation) {
    if (
      !dictation ||
      dictation.cancelled ||
      dictation.stopping ||
      this.dictation !== dictation ||
      dictation.tap
    ) {
      return null;
    }
    let mediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(dictation.stream, dictation.recorderOptions);
    } catch (error) {
      this.failDictation(dictation, error);
      return null;
    }
    const tap = {
      index: dictation.tapCount + 1,
      mediaRecorder,
      mimeType: mediaRecorder.mimeType || dictation.mimeType,
      chunks: []
    };
    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data?.size) tap.chunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      this.handleDictationTapStop(dictation, tap);
    });
    mediaRecorder.addEventListener("error", (event) => {
      if (tap.cancelled || this.dictation !== dictation) return;
      this.failDictation(dictation, event.error || new Error("录音错误"));
    });
    dictation.tapCount = tap.index;
    dictation.tap = tap;
    try {
      mediaRecorder.start(250);
    } catch (error) {
      dictation.tap = null;
      tap.cancelled = true;
      this.failDictation(dictation, error);
      return null;
    }
    this.scheduleDictationTapRotation(dictation);
    return tap;
  }

  scheduleDictationTapRotation(dictation) {
    this.clearDictationTapTimer(dictation);
    dictation.tapTimerId = window.setTimeout(() => {
      dictation.tapTimerId = 0;
      if (
        this.dictation !== dictation ||
        dictation.cancelled ||
        dictation.stopping ||
        !dictation.tap
      ) {
        return;
      }
      const mediaRecorder = dictation.tap.mediaRecorder;
      if (!mediaRecorder || mediaRecorder.state !== "recording") return;
      try {
        mediaRecorder.stop();
      } catch (error) {
        this.failDictation(dictation, error);
      }
    }, dictation.refreshMs);
  }

  failDictation(dictation, error) {
    if (!dictation || dictation.cancelled || this.dictation !== dictation) return;
    dictation.failed = true;
    dictation.stopping = true;
    this.clearDictationTapTimer(dictation);
    const tap = dictation.tap;
    if (tap) {
      tap.cancelled = true;
      dictation.tap = null;
      try {
        if (tap.mediaRecorder?.state !== "inactive") tap.mediaRecorder.stop();
      } catch {
        // Ignore recorder cleanup errors.
      }
    }
    if (!dictation.failureNotified) {
      dictation.failureNotified = true;
      new Notice(`声笺：桌面听写录音失败。${readableError(error)}`);
    }
    void this.finishDictation(dictation);
  }

  handleDictationTapStop(dictation, tap) {
    if (tap.cancelled || this.dictation !== dictation) return;
    if (dictation.tap === tap) dictation.tap = null;
    this.clearDictationTapTimer(dictation);
    const blob = new Blob(tap.chunks, { type: tap.mimeType });
    if (blob.size >= 64) {
      this.enqueueDictationTranscription(dictation, blob, tap.index, tap.mimeType);
    }
    if (dictation.stopping) {
      void this.finishDictation(dictation);
      return;
    }
    this.startDictationTap(dictation);
  }

  enqueueDictationTranscription(dictation, blob, index, mimeType) {
    dictation.queuedSegments += 1;
    const task = dictation.transcriptionChain.then(() =>
      this.transcribeDictationSegment(dictation, blob, index, mimeType)
    );
    dictation.transcriptionChain = task.catch((error) => {
      if (!dictation.cancelled) {
        dictation.failedSegments += 1;
        if (!dictation.segmentFailureNotified) {
          dictation.segmentFailureNotified = true;
          new Notice("声笺：当前听写片段转写失败，后续片段会继续尝试。", 3000);
        }
      }
      console.warn("Voice Inbox dictation segment failed", error);
    });
  }

  async transcribeDictationSegment(dictation, blob, index, mimeType) {
    if (dictation.cancelled) return;
    const providerIds = this.usableTranscriptionProviderIds();
    if (!providerIds.length) {
      const validation = core.validateTranscriptionSettings(this.settings);
      throw new Error(validation || "未配置可用的转写服务。");
    }
    const definitions = providerIds
      .map((providerId) => core.providerDefinition(providerId))
      .filter(Boolean);
    const extension = core.mimeToExtension(mimeType);
    let sendBlob = blob;
    let filename = `dictation-${dictation.sessionId}-${String(index).padStart(3, "0")}.${extension}`;
    if (definitions.some((definition) => definition.forceWav)) {
      try {
        const decoded = await decodeAudio(await blob.arrayBuffer());
        if (Number.isFinite(decoded?.duration) && decoded.duration > 0) {
          const wav = encodeMonoWav16k(decoded, 0, decoded.duration, 16000);
          sendBlob = new Blob([wav], { type: "audio/wav" });
          filename = `dictation-${dictation.sessionId}-${String(index).padStart(3, "0")}.wav`;
        }
      } catch (error) {
        console.warn("Voice Inbox could not decode dictation chunk for WAV provider", error);
      }
    }
    const { text } = await this.requestTranscriptionWithFallback(
      sendBlob,
      filename,
      providerIds,
      new Set()
    );
    if (dictation.cancelled) return;
    const cleaned = core.mergeTranscriptParts([String(text || "")]);
    if (!cleaned) return;
    const corrected = core.applyGlossary(cleaned, this.settings.glossary);
    const { transcript, appended } = core.appendTranscriptPart(
      dictation.transcript,
      corrected
    );
    if (!appended) return;
    dictation.transcript = transcript;
    await this.deliverDictationText(appended, {
      preserveLeadingSpace: /^\s/.test(appended),
      clipboardText: transcript
    });
  }

  stopDictation() {
    const dictation = this.dictation;
    if (!dictation || dictation.stopping) return;
    dictation.stopping = true;
    this.clearDictationTapTimer(dictation);
    this.refreshViews();
    const tap = dictation.tap;
    if (!tap) {
      void this.finishDictation(dictation);
      return;
    }
    try {
      if (tap.mediaRecorder.state !== "inactive") tap.mediaRecorder.stop();
    } catch (error) {
      console.warn("Voice Inbox failed to stop dictation", error);
      this.failDictation(dictation, error);
    }
  }

  async finishDictation(dictation) {
    if (dictation.finalizePromise) return dictation.finalizePromise;
    dictation.finalizePromise = (async () => {
      this.clearDictationTapTimer(dictation);
      const tap = dictation.tap;
      if (tap) {
        tap.cancelled = true;
        dictation.tap = null;
        try {
          if (tap.mediaRecorder?.state !== "inactive") tap.mediaRecorder.stop();
        } catch {
          // Ignore recorder cleanup errors.
        }
      }
      for (const track of dictation.stream?.getTracks?.() || []) track.stop();
      if (this.dictation === dictation) this.dictation = null;
      this.refreshViews();
      await dictation.transcriptionChain;
      if (dictation.cancelled) return;
      if (!dictation.queuedSegments) {
        new Notice("声笺：听写录音数据为空。");
      } else if (dictation.failedSegments) {
        new Notice(
          `声笺：桌面听写已结束，${dictation.failedSegments} 个片段未能转写${
            dictation.transcript ? "，其余文字已写入。" : "。"
          }`
        );
      } else if (!dictation.transcript) {
        new Notice("声笺：未识别到可写入的文字。");
      }
    })();
    return dictation.finalizePromise;
  }

  async writeSystemClipboard(text) {
    const electron = this.getElectronApi();
    if (electron?.clipboard?.writeText) {
      electron.clipboard.writeText(text);
      return;
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // Fall back to Electron or the legacy DOM clipboard path.
      }
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand?.("copy");
    textarea.remove();
    if (copied) return;
    throw new Error("当前环境无法写入系统剪贴板。");
  }

  async simulateSystemPaste() {
    const { execFile } = require("child_process");
    const { promisify } = require("util");
    const execFileAsync = promisify(execFile);
    const platform = typeof process !== "undefined" ? process.platform : "";
    if (platform === "darwin") {
      await execFileAsync("osascript", [
        "-e",
        'tell application "System Events" to keystroke "v" using command down'
      ]);
    } else if (platform === "win32") {
      await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-Command",
        "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v')"
      ]);
    } else if (platform === "linux") {
      await execFileAsync("xdotool", ["key", "--clearmodifiers", "ctrl+v"]);
    } else {
      throw new Error(`暂不支持在 ${platform || "当前系统"} 自动粘贴。`);
    }
  }

  async deliverDictationText(text, options = {}) {
    const rawValue = String(text || "");
    const value = rawValue.trim();
    if (!value) return;
    const insertion =
      options.preserveLeadingSpace && /^\s/.test(rawValue) ? ` ${value}` : value;
    const clipboardText = String(options.clipboardText ?? value);
    const target = this.settings.dictationTarget;
    if (target === "editor") {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view?.editor) {
        const before = view.editor.getRange({ line: 0, ch: 0 }, view.editor.getCursor());
        const prefix =
          before && !/\s$/.test(before) && !/^\s/.test(insertion) ? " " : "";
        view.editor.replaceSelection(`${prefix}${insertion}`);
        return;
      }
    }
    try {
      await this.writeSystemClipboard(target === "clipboard" ? clipboardText : insertion);
    } catch (error) {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view?.editor) {
        view.editor.replaceSelection(insertion);
        return;
      }
      throw error;
    }
    if (target === "paste") {
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 120));
        await this.simulateSystemPaste();
        return;
      } catch (error) {
        console.warn("Voice Inbox system paste failed, falling back to clipboard", error);
      }
    }
    if (target === "paste") {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view?.editor) {
        view.editor.replaceSelection(insertion);
        return;
      }
    }
    new Notice("声笺：听写内容已复制到剪贴板。");
  }

  async writeItemToNote(item) {
    const notePath = normalizePath(item.notePath);
    const existing = this.app.vault.getAbstractFileByPath(notePath);
    let text;
    if (existing instanceof TFile) {
      text = await this.app.vault.read(existing);
    } else {
      const parent = notePath.split("/").slice(0, -1).join("/");
      await this.ensureFolder(parent);
      text =
        this.settings.noteWriteMode === "perRecording"
          ? `# ${core.sanitizeFileName(item.title, "录音")}\n`
          : core.initialDailyNote(new Date(item.createdAt));
    }
    const next = core.replaceQueueItemMarkdown(text, item, this.noteTemplateOptions());
    if (existing instanceof TFile) {
      if (next !== text) await this.app.vault.modify(existing, next);
    } else {
      await this.app.vault.create(notePath, next);
    }
    if (this.settings.autoCollectTodos && item.summaryOwner !== false) {
      await this.syncItemTodos(item);
    }
  }

  async syncItemTodos(item) {
    if (!item || item.summaryOwner === false) return;
    const todoPath = normalizePath(
      core.normalizeFolder(this.settings.todoNotePath) ||
        core.DEFAULT_SETTINGS.todoNotePath
    );
    const existing = this.app.vault.getAbstractFileByPath(todoPath);
    if (!(existing instanceof TFile) && !core.normalizeTodoItems(item.todos).length) return;
    let text = existing instanceof TFile ? await this.app.vault.read(existing) : core.initialTodoNote();
    const escapedId = String(item.id).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const previousPattern = new RegExp(
      `<!-- voice-inbox-todo:${escapedId}:start -->([\\s\\S]*?)<!-- voice-inbox-todo:${escapedId}:end -->`
    );
    const previous = previousPattern.exec(text)?.[1] || "";
    const checked = new Map(
      core
        .parseTodoItems(previous)
        .map((todo) => [todo.text.toLocaleLowerCase(), todo.checked])
    );
    const todos = core.normalizeTodoItems(item.todos).map((todo) => ({
      ...todo,
      checked: checked.has(todo.text.toLocaleLowerCase())
        ? checked.get(todo.text.toLocaleLowerCase())
        : todo.checked
    }));
    item.todos = todos;
    const next = core.replaceTodoBlock(text, item);
    if (next === text) return;
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, next);
    } else {
      const folder = todoPath.split("/").slice(0, -1).join("/");
      await this.ensureFolder(folder);
      await this.app.vault.create(todoPath, next);
    }
  }

  async removeItemTodoBlock(itemId) {
    const todoPath = normalizePath(
      core.normalizeFolder(this.settings.todoNotePath) ||
        core.DEFAULT_SETTINGS.todoNotePath
    );
    const file = this.app.vault.getAbstractFileByPath(todoPath);
    if (!(file instanceof TFile)) return;
    const text = await this.app.vault.read(file);
    const next = core.removeTodoBlock(text, itemId);
    if (next !== text) await this.app.vault.modify(file, next);
  }

  async exportGlossary() {
    const path = normalizePath(
      core.normalizeFolder(this.settings.glossaryFilePath) ||
        core.DEFAULT_SETTINGS.glossaryFilePath
    );
    const content = core.glossaryToMarkdown(this.settings.glossary);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
    } else {
      await this.ensureFolder(path.split("/").slice(0, -1).join("/"));
      await this.app.vault.create(path, content);
    }
    new Notice(`声笺：术语词典已导出到 ${path}。`);
  }

  async importGlossary() {
    const path = normalizePath(
      core.normalizeFolder(this.settings.glossaryFilePath) ||
        core.DEFAULT_SETTINGS.glossaryFilePath
    );
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice(`声笺：找不到词典文件 ${path}，请先创建或修改词典路径。`);
      return;
    }
    const rules = core.normalizeGlossary(await this.app.vault.read(file));
    if (!rules.length) {
      new Notice("声笺：词典文件中没有可导入的“错误 => 正确”规则。");
      return;
    }
    this.settings.glossary = rules;
    await this.saveState();
    new Notice(`声笺：已从 ${path} 导入 ${rules.length} 条术语规则。`);
  }

  async retryItem(id, options = {}) {
    const item = this.queue.find((candidate) => candidate.id === id);
    if (!item) return;
    if (item.audioDeleted) {
      new Notice("声笺：录音文件已删除，无法重新转写。");
      return;
    }
    if (item.status === "done" && !item.textDeleted) return;
    if (!options.confirmed && !options.silent) {
      const confirmed = await this.confirmAction({
        title: "确认重新转写？",
        description: item.textDeleted
          ? "将使用保留的音频重新调用转写服务，并生成新的转写文本。"
          : "将再次调用转写服务处理这段音频。",
        details: [
          "转写服务可能会产生额外费用。",
          "新的结果会替换该录音当前的转写状态。"
        ],
        confirmLabel: "开始转写"
      });
      if (!confirmed) return;
    }
    item.status = "pending";
    item.textDeleted = false;
    item.error = "";
    item.polishedText = "";
    item.customSpeakerNames = [];
    item.polishStatus = "idle";
    item.polishError = "";
    item.meetingSummary = "";
    item.summaryStatus = "idle";
    item.summaryError = "";
    item.speakerTranscript = "";
    item.speakerSegments = [];
    item.speakerStatus = "idle";
    item.speakerError = "";
    item.speakerCount = 0;
    item.todos = [];
    if (item.sessionId) item.summaryOwner = Boolean(item.isFinalPart);
    await this.saveState();
    await this.writeItemToNote(item);
    this.refreshViews();
    void this.processQueue();
  }

  async retryFailed(options = {}) {
    const failed = this.queue.filter(
      (item) => item.status === "failed" && !item.audioDeleted
    );
    if (!failed.length) {
      new Notice("声笺：没有可以重试的失败任务。");
      return;
    }
    if (!options.confirmed && !options.silent) {
      const confirmed = await this.confirmAction({
        title: `确认重试 ${failed.length} 个失败任务？`,
        description: "将依次重新调用转写服务处理这些失败任务。",
        details: ["可能产生额外的转写服务费用。"],
        confirmLabel: "重试全部"
      });
      if (!confirmed) return;
    }
    let count = 0;
    for (const item of this.queue) {
      if (item.status !== "failed" || item.audioDeleted) continue;
      item.status = "pending";
      item.textDeleted = false;
      item.error = "";
      item.polishedText = "";
      item.customSpeakerNames = [];
      item.polishStatus = "idle";
      item.polishError = "";
      item.meetingSummary = "";
      item.summaryStatus = "idle";
      item.summaryError = "";
      item.speakerTranscript = "";
      item.speakerSegments = [];
      item.speakerStatus = "idle";
      item.speakerError = "";
      item.speakerCount = 0;
      item.todos = [];
      if (item.sessionId) item.summaryOwner = Boolean(item.isFinalPart);
      await this.writeItemToNote(item);
      count += 1;
    }
    if (count > 0) {
      await this.saveState();
      this.refreshViews();
      new Notice(`声笺：已重新排队 ${count} 个任务。`);
      void this.processQueue();
    }
  }

  async requestChatCompletion(messages, label = "AI 文本服务") {
    const allServices = core.textAiServices(this.settings);
    const services = allServices.filter((service) => service.enabled);
    const candidates = services.filter(
      (service) => core.validateTextAiService(service) === ""
    );
    if (!candidates.length) {
      const validationError =
        services.map(core.validateTextAiService).find(Boolean) ||
        "请至少启用一个 AI 文本服务。";
      throw new Error(validationError);
    }
    const errors = [];
    for (let index = 0; index < candidates.length; index += 1) {
      try {
        return await this.requestChatCompletionOnce(candidates[index], messages, label);
      } catch (error) {
        const serviceNumber = allServices.indexOf(candidates[index]) + 1;
        errors.push(`服务 ${serviceNumber}：${readableError(error)}`);
        console.warn(`Voice Inbox AI service ${serviceNumber} failed`, error);
      }
    }
    throw new Error(
      errors.length === 1 ? errors[0] : `所有 AI 服务均失败。${errors.join("；")}`
    );
  }

  async requestChatCompletionOnce(service, messages, label = "AI 文本服务") {
    const endpoint = core.normalizeChatEndpoint(service.baseUrl);
    const headers = {};
    const localMagpie =
      service.preset === "magpie" && core.isLocalMagpieUrl(service.baseUrl);
    if (!localMagpie && String(service.apiKey || "").trim()) {
      headers.Authorization = `Bearer ${String(service.apiKey).trim()}`;
    }
    const { text, json } = await this.sendHttpRequest({
      url: endpoint,
      headers,
      contentType: "application/json",
      body: JSON.stringify({
        model: String(service.model || "").trim(),
        messages,
        temperature: clamp(Number(service.temperature) || 0, 0, 2),
        stream: false
      }),
      serviceName: label
    });
    if (json?.error) {
      throw new Error(`${label}返回错误：${json.error.message || JSON.stringify(json.error)}`);
    }
    let content = json?.choices?.[0]?.message?.content ?? json?.output_text ?? "";
    if (Array.isArray(content)) {
      content = content
        .map((part) => (typeof part === "string" ? part : part?.text || ""))
        .join("")
        .trim();
    }
    if (typeof content !== "string" || !content.trim()) {
      throw new Error(`${label}没有返回可用文本：${compactErrorDetail(text)}`);
    }
    return content.trim();
  }

  async fetchMagpieModels(kind = "chat", options = {}) {
    const baseUrl = String(options.baseUrl || MAGPIE_DEFAULT_BASE_URL).trim();
    const url = core.magpieModelsEndpoint(baseUrl, kind);
    if (!url) throw new Error("请先填写 Magpie 地址。");
    const headers = {};
    const apiKey = String(options.apiKey || "").trim();
    if (apiKey && !core.isLocalMagpieUrl(baseUrl)) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const { json } = await this.sendHttpRequest({
      url,
      method: "GET",
      headers,
      serviceName: "Magpie"
    });
    const normalizedKind = kind === "transcription" ? "transcription" : "chat";
    const models = (Array.isArray(json?.data) ? json.data : [])
      .filter((model) => model?.id && (!model.kind || model.kind === normalizedKind))
      .map((model) => ({
        id: String(model.id),
        label: String(model.display_name || model.name || model.id)
      }));
    if (!models.length) {
      throw new Error(
        `Magpie 没有返回可用的${normalizedKind === "transcription" ? "转写" : "对话"}模型。`
      );
    }
    return models;
  }

  itemForAction(input) {
    return typeof input === "string"
      ? this.queue.find((candidate) => candidate.id === input)
      : input;
  }

  latestCompletedItem() {
    return [...this.queue]
      .filter((candidate) => candidate.status === "done" && candidate.transcript)
      .sort((left, right) => (right.completedAt || right.createdAt || 0) - (left.completedAt || left.createdAt || 0))[0];
  }

  sessionItems(item) {
    if (!item?.sessionId) return item ? [item] : [];
    return this.queue
      .filter((candidate) => candidate.sessionId === item.sessionId)
      .sort((left, right) => (left.partIndex || 0) - (right.partIndex || 0));
  }

  async polishItem(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item) return false;
    if (item.status !== "done" || !item.transcript) {
      if (!options.silent) new Notice("声笺：这段录音还没有可润色的转写文本。");
      return false;
    }
    if (item.polishStatus === "processing") return false;
    if (!options.silent && !options.confirmed) {
      const hasExisting = Boolean(item.polishedText);
      const confirmed = await this.confirmAction({
        title: hasExisting ? "确认重新润色？" : "确认开始 AI 润色？",
        description: hasExisting
          ? "重新润色将覆盖当前的 AI 润色内容。"
          : "将把转写文本发送到已配置的 AI 服务进行处理。",
        details: [
          "AI 服务可能会产生额外费用。",
          hasExisting
            ? "原始转写内容不会被覆盖。"
            : "润色结果会单独显示，不会覆盖原始转写。"
        ],
        confirmLabel: hasExisting ? "重新润色" : "开始润色",
        dangerous: hasExisting
      });
      if (!confirmed) return false;
    }
    item.polishStatus = "processing";
    item.polishError = "";
    await this.saveState();
    this.refreshViews();
    try {
      const extra = String(this.settings.polishPrompt || "").trim();
      const glossaryText = core.formatGlossary(this.settings.glossary);
      const promptParts = [POLISH_SYSTEM_PROMPT];
      if (glossaryText) promptParts.push(`必须使用以下术语替换规则：\n${glossaryText}`);
      if (extra) promptParts.push(`用户补充要求：\n${extra}`);
      const speakerContext = String(item.speakerTranscript || "").trim();
      const polishInput = speakerContext
        ? `话者识别结果（说话人编号必须保持一致）：\n${speakerContext}\n\n原始转写：\n${item.transcript}`
        : item.transcript;
      const polishedText = core.applyGlossary(
        await this.requestChatCompletion(
        [
            { role: "system", content: promptParts.join("\n\n") },
            { role: "user", content: polishInput }
        ],
        "AI 润色服务"
        ),
        this.settings.glossary
      );
      item.polishedText = polishedText;
      item.customSpeakerNames = [];
      item.polishStatus = "done";
      item.polishError = "";
      delete item.speakerText;
      await this.writeItemToNote(item);
      await this.saveState();
      this.refreshViews();
      if (!options.silent) new Notice("声笺：AI 润色已完成。");
      return true;
    } catch (error) {
      item.polishStatus = "failed";
      item.polishError = readableError(error);
      await this.writeItemToNote(item);
      await this.saveState();
      this.refreshViews();
      if (!options.silent) new Notice(`声笺：AI 润色失败。${item.polishError}`);
      return false;
    }
  }

  async renamePolishedSpeaker(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item || !item.polishedText) {
      new Notice("声笺：当前没有可修改说话人的 AI 润色内容。");
      return false;
    }
    const toLabel = core.normalizeSpeakerName(options.toLabel);
    if (!toLabel) {
      new Notice("声笺：请输入有效的说话人名称。");
      return false;
    }
    const known = new Set(
      (Array.isArray(item.customSpeakerNames) ? item.customSpeakerNames : [])
        .map(core.normalizeSpeakerName)
        .filter(Boolean)
    );
    const fromLabel = core.normalizeSpeakerName(options.fromLabel);
    if (fromLabel) known.add(fromLabel);
    const individual = options.occurrenceIndex !== undefined && options.occurrenceIndex !== null;
    const result = individual
      ? core.renameSpeakerLabelAt(item.polishedText, options.occurrenceIndex, toLabel, known)
      : core.renameSpeakerEverywhere(item.polishedText, fromLabel, toLabel, known);
    if (!result.changed) {
      new Notice("声笺：说话人名称没有变化。");
      return false;
    }
    item.polishedText = result.text;
    known.add(toLabel);
    item.customSpeakerNames = [...known];
    await this.writeItemToNote(item);
    await this.saveState();
    this.refreshViews();
    const previous = result.fromLabel || fromLabel || "说话人";
    new Notice(
      individual
        ? `声笺：已将这一处“${previous}”改为“${toLabel}”。`
        : `声笺：已将全部“${previous}”改为“${toLabel}”。`
    );
    return true;
  }

  async renameRecordingTitle(input, value) {
    const item = this.itemForAction(input);
    if (!item) return false;
    const raw = String(value ?? "")
      .replace(/[\r\n]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const safeTitle = core.sanitizeFileName(raw, "");
    if (!safeTitle) {
      new Notice("声笺：请输入有效的录音标题。");
      return false;
    }
    const group = this.sessionItems(item);
    if (group.every((candidate) => candidate.title === safeTitle)) {
      new Notice("声笺：录音标题没有变化。");
      return false;
    }
    for (const candidate of group) {
      if (candidate.sessionId) {
        candidate.liveTitle = safeTitle;
        candidate.title = core.sanitizeFileName(
          `${safeTitle} · 第 ${candidate.partIndex || "?"} 段`,
          safeTitle
        );
      } else {
        candidate.title = safeTitle;
      }
      candidate.titleStatus = "done";
      candidate.titleError = "";
      await this.writeItemToNote(candidate);
    }
    await this.saveState();
    this.refreshViews();
    new Notice(`声笺：录音标题已更新为「${safeTitle}」。`);
    return true;
  }

  async generateTitle(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item) return false;
    const group = this.sessionItems(item);
    const usable = group.filter(
      (candidate) =>
        candidate.status === "done" &&
        (candidate.transcript || candidate.polishedText)
    );
    if (!usable.length) {
      if (!options.silent) new Notice("声笺：还没有可用于生成标题的转写文本。");
      return false;
    }
    if (group.some((candidate) => candidate.titleStatus === "processing")) return false;
    if (!options.silent && !options.confirmed) {
      const currentTitle = item.liveTitle || item.title;
      const confirmed = await this.confirmAction({
        title: "确认自动生成标题？",
        description: `当前标题“${currentTitle}”将被新生成的标题替换。`,
        details: [
          "系统会根据转写内容重新生成标题。",
          "配置了 AI 文本服务时，可能会产生额外费用。"
        ],
        confirmLabel: "生成并替换标题",
        dangerous: true
      });
      if (!confirmed) return false;
    }
    for (const candidate of group) {
      candidate.titleStatus = "processing";
      candidate.titleError = "";
    }
    await this.saveState();
    this.refreshViews();
    const content = usable
      .map((candidate) => candidate.polishedText || candidate.transcript)
      .join("\n\n");
    let title = "";
    if (core.validateTextAiSettings(this.settings) === "") {
      try {
        const extra = String(this.settings.titlePrompt || "").trim();
        const systemPrompt = extra
          ? `${TITLE_SYSTEM_PROMPT}\n\n用户补充要求：\n${extra}`
          : TITLE_SYSTEM_PROMPT;
        const rawTitle = await this.requestChatCompletion(
          [
            { role: "system", content: systemPrompt },
            { role: "user", content }
          ],
          "自动标题服务"
        );
        title = cleanGeneratedTitle(core.applyGlossary(rawTitle, this.settings.glossary));
      } catch (error) {
        console.warn("Voice Inbox title generation failed, using local fallback", error);
      }
    }
    if (!title) {
      title = core.applyGlossary(core.deriveTitleFromText(content, 20), this.settings.glossary);
    }
    if (!title) {
      for (const candidate of group) {
        candidate.titleStatus = "failed";
        candidate.titleError = "无法从转写内容生成标题。";
      }
      await this.saveState();
      this.refreshViews();
      if (!options.silent) new Notice("声笺：无法从转写内容生成标题。");
      return false;
    }
    const safeTitle = core.sanitizeFileName(title, "录音标题");
    for (const candidate of group) {
      if (candidate.sessionId) {
        candidate.liveTitle = safeTitle;
        candidate.title = core.sanitizeFileName(
          `${safeTitle} · 第 ${candidate.partIndex || "?"} 段`,
          safeTitle
        );
      } else {
        candidate.title = safeTitle;
      }
      candidate.titleStatus = "done";
      candidate.titleError = "";
      await this.writeItemToNote(candidate);
    }
    await this.saveState();
    this.refreshViews();
    if (!options.silent) new Notice(`声笺：录音标题已生成「${safeTitle}」。`);
    return true;
  }

  async maybeAutoGenerateTitle(item) {
    if (!item || !this.settings.autoTitle) return false;
    const group = this.sessionItems(item);
    if (item.sessionId && !item.isFinalPart) return false;
    if (
      group.some(
        (candidate) => candidate.status === "pending" || candidate.status === "processing"
      )
    ) {
      return false;
    }
    const baseTitle = item.sessionId
      ? group[0]?.liveTitle || item.title
      : item.title;
    if (!core.isAutoRecordingTitle(baseTitle)) return false;
    return this.generateTitle(item, { silent: true });
  }

  async diarizeItem(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item) return false;
    if (item.status !== "done" || !item.transcript) {
      if (!options.silent) new Notice("声笺：这段录音还没有可标注说话人的转写文本。");
      return false;
    }
    if (item.audioDeleted) {
      if (!options.silent) new Notice("声笺：录音文件已删除，无法进行音频话者识别。");
      return false;
    }
    if (item.speakerStatus === "processing") return false;
    item.speakerStatus = "processing";
    item.speakerError = "";
    await this.saveState();
    this.refreshViews();
    try {
      const audioFile = this.app.vault.getAbstractFileByPath(normalizePath(item.audioPath));
      if (!(audioFile instanceof TFile)) throw new Error("找不到对应的音频文件。");
      const decoded = await decodeAudio(await this.app.vault.readBinary(audioFile));
      const frames = extractSpeakerFrames(decoded);
      if (!frames.length) throw new Error("音频中没有检测到足够的清晰语音。");
      const turns = core.clusterSpeakerFrames(frames, {
        speakerCount: Number(this.settings.speakerCount) || 0,
        maxSpeakers: Number(this.settings.speakerMax) || 4
      });
      if (!turns.length) throw new Error("话者识别没有得到有效的发言时间段。");
      const speakerTranscript = core.applyGlossary(
        core.buildSpeakerTranscript(item.transcript, turns),
        this.settings.glossary
      );
      item.speakerTranscript = speakerTranscript;
      item.speakerSegments = turns.map((turn) => ({
        start: Math.round(turn.start * 10) / 10,
        end: Math.round(turn.end * 10) / 10,
        speaker: turn.speaker
      }));
      item.speakerCount = new Set(turns.map((turn) => turn.speaker)).size;
      item.speakerStatus = "done";
      item.speakerError = "";
      await this.writeItemToNote(item);
      await this.saveState();
      this.refreshViews();
      if (!options.silent) {
        new Notice(`声笺：已完成本地话者识别，共识别 ${item.speakerCount} 位说话人。`);
      }
      return true;
    } catch (error) {
      item.speakerStatus = "failed";
      item.speakerError = readableError(error);
      await this.writeItemToNote(item);
      await this.saveState();
      this.refreshViews();
      if (!options.silent) new Notice(`声笺：话者识别失败。${item.speakerError}`);
      return false;
    }
  }

  async extractTodos(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item) return false;
    const group = this.sessionItems(item);
    const owner = [...group]
      .reverse()
      .find((candidate) => candidate.status === "done" && (candidate.polishedText || candidate.transcript || candidate.meetingSummary));
    if (!owner) {
      if (!options.silent) new Notice("声笺：还没有可提取待办的文本。");
      return false;
    }
    const content =
      owner.meetingSummary ||
      owner.polishedText ||
      owner.transcript ||
      group.map((candidate) => candidate.polishedText || candidate.transcript || "").join("\n\n");
    let todos = core.parseTodoItems(
      core.applyGlossary(owner.meetingSummary || "", this.settings.glossary)
    );
    let usedAi = false;
    if (!todos.length) {
      todos = core.extractLooseTodoItems(
        core.applyGlossary(content, this.settings.glossary)
      );
    }
    if (!todos.length && core.validateTextAiSettings(this.settings) === "") {
      if (!options.silent && !options.confirmed) {
        const confirmed = await this.confirmAction({
          title: "确认使用 AI 提取待办？",
          description: "当前内容没有明确的复选框待办，将调用 AI 文本服务从会议纪要或转写中提取任务。",
          details: ["AI 文本服务可能会产生额外费用。", "提取结果会写入统一待办笔记。"],
          confirmLabel: "提取待办"
        });
        if (!confirmed) return false;
      }
      const prompt = [
        "你是一名会议待办提取助手。",
        "只提取原文明确要求执行、跟进、确认或交付的任务，不得把一般讨论臆造成任务。",
        "每项独立一行，必须使用 Markdown 复选框格式“- [ ] 任务内容”。",
        "如果原文没有待办，只输出“无”。不要输出其他解释。"
      ].join("\n");
      try {
        const raw = await this.requestChatCompletion(
          [
            { role: "system", content: prompt },
            { role: "user", content }
          ],
          "待办提取服务"
        );
        todos = core.parseTodoItems(core.applyGlossary(raw, this.settings.glossary));
        usedAi = true;
      } catch (error) {
        if (!options.silent) new Notice(`声笺：AI 提取待办失败。${readableError(error)}`);
        return false;
      }
    }
    if (!todos.length) {
      if (!options.silent) new Notice("声笺：没有从当前内容中识别到明确待办。");
      return false;
    }
    const existing = new Map(
      core.normalizeTodoItems(owner.todos).map((todo) => [todo.text.toLocaleLowerCase(), todo])
    );
    for (const todo of todos) {
      const key = todo.text.toLocaleLowerCase();
      if (!existing.has(key)) existing.set(key, todo);
    }
    for (const candidate of group) {
      candidate.todos = candidate.id === owner.id ? [...existing.values()] : [];
      await this.writeItemToNote(candidate);
    }
    await this.syncItemTodos(owner);
    await this.saveState();
    this.refreshViews();
    if (!options.silent) {
      new Notice(`声笺：已提取 ${existing.size} 项待办${usedAi ? "（AI）" : ""}，并更新统一待办笔记。`);
    }
    return true;
  }

  async summarizeItem(input, options = {}) {
    const item = this.itemForAction(input);
    if (!item) return false;
    const group = this.sessionItems(item);
    const usable = group.filter(
      (candidate) =>
        candidate.status === "done" && (candidate.polishedText || candidate.transcript)
    );
    if (!usable.length) {
      if (!options.silent) new Notice("声笺：还没有可整理为会议纪要的转写文本。");
      return false;
    }
    if (group.some((candidate) => candidate.summaryStatus === "processing")) return false;
    if (!options.silent && !options.confirmed) {
      const hasExisting = group.some((candidate) => candidate.meetingSummary);
      const confirmed = await this.confirmAction({
        title: hasExisting ? "确认重新生成会议纪要？" : "确认生成会议纪要？",
        description: hasExisting
          ? "重新生成会覆盖当前的会议纪要内容。"
          : "系统会根据转写或 AI 润色内容整理会议纪要。",
        details: [
          "配置了 AI 文本服务时，可能会产生额外费用。",
          "原始转写内容不会被覆盖。"
        ],
        confirmLabel: hasExisting ? "重新生成纪要" : "生成会议纪要",
        dangerous: hasExisting
      });
      if (!confirmed) return false;
    }
    for (const candidate of group) {
      candidate.summaryStatus = "processing";
      candidate.summaryError = "";
    }
    await this.saveState();
    this.refreshViews();
    const content = usable
      .map((candidate, index) => {
        const partLabel = candidate.sessionId
          ? `第 ${candidate.partIndex || index + 1} 段`
          : candidate.title;
        return `【${partLabel}】\n${candidate.polishedText || candidate.transcript}`;
      })
      .join("\n\n");
    const title = item.liveTitle || item.title || "会议";
    const extra = String(this.settings.summaryPrompt || "").trim();
    const glossaryText = core.formatGlossary(this.settings.glossary);
    const systemParts = [MEETING_SUMMARY_SYSTEM_PROMPT];
    if (glossaryText) systemParts.push(`必须使用以下术语替换规则：\n${glossaryText}`);
    if (extra) systemParts.push(`用户补充要求：\n${extra}`);
    const systemPrompt = systemParts.join("\n\n");
    const owner = usable[usable.length - 1];
    try {
      const summary = core.applyGlossary(
        await this.requestChatCompletion(
        [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `会议标题：${title}\n\n会议转写：\n${content}`
          }
        ],
        "会议纪要服务"
        ),
        this.settings.glossary
      );
      const summaryTodos = core.parseTodoItems(summary);
      for (const candidate of group) {
        candidate.summaryOwner = candidate.id === owner.id;
        candidate.meetingSummary = summary;
        candidate.todos = candidate.id === owner.id ? summaryTodos : [];
        candidate.summaryStatus = "done";
        candidate.summaryError = "";
        await this.writeItemToNote(candidate);
      }
      await this.saveState();
      this.refreshViews();
      if (this.settings.autoCollectTodos) await this.syncItemTodos(owner);
      if (!options.silent) new Notice("声笺：会议纪要已生成并写入笔记。");
      return true;
    } catch (error) {
      for (const candidate of group) {
        candidate.summaryOwner = candidate.id === owner.id;
        candidate.summaryStatus = "failed";
        candidate.summaryError = readableError(error);
        await this.writeItemToNote(candidate);
      }
      await this.saveState();
      this.refreshViews();
      if (!options.silent) new Notice(`声笺：生成会议纪要失败。${readableError(error)}`);
      return false;
    }
  }

  async summarizeSession(sessionId, options = {}) {
    const item = this.queue
      .filter((candidate) => candidate.sessionId === sessionId)
      .sort((left, right) => (right.partIndex || 0) - (left.partIndex || 0))[0];
    return item ? this.summarizeItem(item, options) : false;
  }

  async confirmAndProcessQueue() {
    const pending = this.queue.filter(
      (candidate) => candidate.status === "pending" && !candidate.audioDeleted
    );
    if (!pending.length) {
      new Notice("声笺：当前没有等待处理的任务。");
      return false;
    }
    const confirmed = await this.confirmAction({
      title: `确认处理 ${pending.length} 条等待任务？`,
      description: "将依次调用已配置的转写服务，并可能继续执行自动润色、标题或会议纪要任务。",
      details: [
        "转写和 AI 服务可能会产生额外费用。",
        "处理时间取决于音频长度和网络速度。"
      ],
      confirmLabel: "开始处理"
    });
    if (!confirmed) return false;
    await this.processQueue();
    return true;
  }

  async processQueue() {
    if (this.processing) return;
    this.processing = true;
    try {
      while (true) {
        const item = this.queue.find((candidate) => candidate.status === "pending");
        if (!item) break;
        item.status = "processing";
        item.textDeleted = false;
        item.error = "";
        await this.saveState();
        await this.writeItemToNote(item);
        this.refreshViews();
        try {
          await this.transcribeItem(item);
          item.status = "done";
          item.completedAt = Date.now();
          item.error = "";
        } catch (error) {
          item.status = "failed";
          item.error = readableError(error);
          console.error("Voice Inbox transcription failed", error);
        }
        await this.saveState();
        await this.writeItemToNote(item);
        this.refreshViews();
        if (item.status === "done" && this.settings.autoSpeaker) {
          await this.diarizeItem(item, { silent: true });
        }
        if (item.status === "done" && this.settings.autoPolish) {
          await this.polishItem(item, { silent: true });
        }
        if (
          item.status === "done" &&
          this.settings.autoMeetingSummary &&
          (!item.sessionId || item.isFinalPart)
        ) {
          await this.summarizeItem(item, { silent: true });
        }
        if (item.status === "done" && this.settings.autoCollectTodos) {
          await this.extractTodos(item, { silent: true });
        }
        if (item.status === "done" && this.settings.autoTitle) {
          await this.maybeAutoGenerateTitle(item);
        }
      }
    } finally {
      this.processing = false;
      this.refreshViews();
    }
  }

  async transcribeItem(item) {
    const validationError = core.validateTranscriptionSettings(this.settings);
    if (validationError) throw new Error(validationError);
    const providerIds = this.usableTranscriptionProviderIds();
    if (!providerIds.length) throw new Error(validationError || "请选择有效的转写服务。");
    const definitions = providerIds
      .map((providerId) => core.providerDefinition(providerId))
      .filter(Boolean);
    const audioFile = this.app.vault.getAbstractFileByPath(item.audioPath);
    if (!(audioFile instanceof TFile)) throw new Error(`找不到音频文件：${item.audioPath}`);
    const bytes = await this.app.vault.readBinary(audioFile);
    const originalBlob = new Blob([bytes], { type: item.mimeType || mimeOfPath(item.audioPath) });
    const originalName = basenameOf(item.audioPath);

    let decoded = null;
    let ranges = null;
    const providerNeedsWav = definitions.some((definition) => Boolean(definition?.forceWav));
    try {
      decoded = await decodeAudio(bytes);
      if (Number.isFinite(decoded?.duration) && decoded.duration > 0) {
        const measuredMs = Math.round(decoded.duration * 1000);
        if (measuredMs !== item.durationMs) {
          item.durationMs = measuredMs;
          await this.saveState();
          this.refreshViews();
        }
      }
      const providerLimits = definitions
        .map((definition) => Number(definition?.maxSeconds) || 0)
        .filter((limit) => limit > 0);
      const providerLimit = providerLimits.length ? Math.min(...providerLimits) : 0;
      if (
        (providerLimit > 0 && decoded.duration > providerLimit) ||
        (this.settings.splitLongAudio && decoded.duration > this.settings.segmentSeconds)
      ) {
        const segmentSeconds = providerLimit > 0 && decoded.duration > providerLimit
          ? Math.min(this.settings.segmentSeconds, providerLimit)
          : this.settings.segmentSeconds;
        ranges = core.segmentRanges(decoded.duration, segmentSeconds, this.settings.overlapSeconds);
      } else if (providerNeedsWav) {
        ranges = [{ start: 0, end: decoded.duration }];
      }
    } catch (error) {
      if (providerNeedsWav) {
        throw new Error(`当前转写服务需要先把音频转换为 WAV，但本机解码失败：${readableError(error)}`);
      }
      console.warn("Voice Inbox could not decode audio; sending the original file", error);
    }

    const providerSignature = JSON.stringify([
      core.providerSignature(this.settings),
      this.settings.splitLongAudio,
      this.settings.segmentSeconds,
      this.settings.overlapSeconds
    ]);
    if (item.providerSignature && item.providerSignature !== providerSignature) {
      item.segmentTexts = [];
      item.transcript = "";
      item.progress = { done: 0, total: 0 };
      item.polishedText = "";
      item.customSpeakerNames = [];
      item.polishStatus = "idle";
      item.polishError = "";
      item.speakerTranscript = "";
      item.speakerSegments = [];
      item.speakerStatus = "idle";
      item.speakerError = "";
      item.todos = [];
    }
    item.providerSignature = providerSignature;

    const total = ranges ? ranges.length : 1;
    if (!Array.isArray(item.segmentTexts)) item.segmentTexts = [];
    if (item.progress?.total !== total || item.segmentTexts.length > total) {
      item.segmentTexts = [];
      item.transcript = "";
    }
    item.progress = { done: item.segmentTexts.length, total };

    const failedProviders = new Set();
    for (let index = item.segmentTexts.length; index < total; index += 1) {
      let blob = originalBlob;
      let filename = originalName;
      if (ranges) {
        const range = ranges[index];
        const wav = encodeMonoWav16k(decoded, range.start, range.end, 16000);
        blob = new Blob([wav], { type: "audio/wav" });
        filename = `${filenameWithoutExtension(item.audioPath)}-part-${String(index + 1).padStart(3, "0")}.wav`;
      }
      const { text } = await this.requestTranscriptionWithFallback(
        blob,
        filename,
        providerIds,
        failedProviders
      );
      item.segmentTexts[index] = core.mergeTranscriptParts([text]);
      item.progress.done = index + 1;
      item.transcript = core.mergeTranscriptParts(item.segmentTexts);
      await this.saveState();
      await this.writeItemToNote(item);
      this.refreshViews();
    }
    item.transcript = core.mergeTranscriptParts(item.segmentTexts);
    if (!item.transcript) throw new Error("转写服务返回了空文本。");
    item.transcript = core.applyGlossary(item.transcript, this.settings.glossary);
    if (item.liveDraft) {
      item.liveDraft = "";
      await this.saveState();
      await this.writeItemToNote(item);
    }
  }

  async sendHttpRequest({ url, method = "POST", headers = {}, contentType, body, serviceName }) {
    const request = { url, method, headers, throw: false };
    if (contentType) request.contentType = contentType;
    if (body !== undefined) {
      request.body = body instanceof Uint8Array
        ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength)
        : body;
    }
    let response;
    try {
      response = await requestUrl(request);
    } catch (error) {
      throw new Error(`无法连接${serviceName}：${readableError(error)}`);
    }
    const text = responseBodyText(response);
    if (response.status < 200 || response.status >= 300) {
      const detail = compactErrorDetail(text);
      throw new Error(`${serviceName}返回 HTTP ${response.status}${detail ? `：${detail}` : ""}`);
    }
    return { response, text, json: parseJsonText(text) };
  }

  async requestMultipartTranscription(blob, filename, config, options = {}) {
    const endpoint = options.endpoint;
    const serviceName = options.serviceName || "转写服务";
    const boundary = `----voice-inbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const fields = [
      { name: "file", blob, filename, contentType: blob.type || "application/octet-stream" }
    ];
    if (options.whisperCpp) {
      fields.push({ name: "response_format", value: "json" });
      fields.push({ name: "temperature", value: "0" });
    } else {
      fields.push({ name: "model", value: String(config.model || "").trim() });
      fields.push({ name: "response_format", value: "json" });
    }
    if (String(config.language || "").trim()) {
      fields.push({ name: "language", value: String(config.language).trim() });
    }
    if (String(config.prompt || "").trim()) {
      fields.push({ name: "prompt", value: String(config.prompt).trim() });
    }
    const body = await createMultipartBody(fields, boundary);
    const headers = {};
    if (String(config.apiKey || "").trim()) {
      headers.Authorization = `Bearer ${String(config.apiKey).trim()}`;
    }
    const { text } = await this.sendHttpRequest({
      url: endpoint,
      method: "POST",
      headers,
      contentType: `multipart/form-data; boundary=${boundary}`,
      body,
      serviceName
    });
    return parseTranscriptionResponse(text);
  }

  async requestXiaomiMimo(blob, config) {
    const baseUrl = String(config.baseUrl || "").trim().replace(/\/+$/g, "");
    const audio = arrayBufferToBase64(await blob.arrayBuffer());
    const mimeType = blob.type || "audio/wav";
    const payload = {
      model: String(config.model || "").trim(),
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "input_audio",
              input_audio: { data: `data:${mimeType};base64,${audio}` }
            }
          ]
        }
      ],
      asr_options: { language: String(config.language || "auto").trim() || "auto" }
    };
    const { text, json } = await this.sendHttpRequest({
      url: `${baseUrl}/chat/completions`,
      headers: { Authorization: `Bearer ${String(config.apiKey || "").trim()}` },
      contentType: "application/json",
      body: JSON.stringify(payload),
      serviceName: "小米 MiMo 语音识别"
    });
    const content = json?.choices?.[0]?.message?.content;
    if (Array.isArray(content)) {
      return content.map((part) => (typeof part === "string" ? part : part?.text || "")).join(" ").trim();
    }
    return typeof content === "string" ? content : extractTextDeep(json) || parseTranscriptionResponse(text);
  }

  async requestCloudflare(blob, config) {
    const accountId = encodeURIComponent(String(config.accountId || "").trim());
    const model = String(config.model || "").trim().replace(/^\/+/, "");
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
    const payload = { audio: arrayBufferToBase64(await blob.arrayBuffer()), task: "transcribe" };
    if (String(config.language || "").trim()) payload.language = String(config.language).trim();
    if (String(config.prompt || "").trim()) payload.initial_prompt = String(config.prompt).trim();
    const { json, text } = await this.sendHttpRequest({
      url: endpoint,
      headers: { Authorization: `Bearer ${String(config.apiKey || "").trim()}` },
      contentType: "application/json",
      body: JSON.stringify(payload),
      serviceName: "Cloudflare Workers AI"
    });
    if (json?.success === false) {
      const detail = (json.errors || []).map((item) => item.message || JSON.stringify(item)).join("；");
      throw new Error(`Cloudflare Workers AI 拒绝了请求${detail ? `：${detail}` : ""}`);
    }
    const result = json?.result;
    if (typeof result === "string") return result;
    if (typeof result?.text === "string") return result.text;
    return extractTextDeep(result) || parseTranscriptionResponse(text);
  }

  async requestDoubao(blob, config) {
    const requestId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const headers = {
      "X-Api-Key": String(config.apiKey || "").trim(),
      "X-Api-Resource-Id": String(config.resourceId || "").trim(),
      "X-Api-Request-Id": requestId,
      "X-Api-Sequence": "-1"
    };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const { response, text, json } = await this.sendHttpRequest({
      url: "https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash",
      headers,
      contentType: blob.type || "audio/wav",
      body: bytes,
      serviceName: "豆包语音识别"
    });
    const responseHeaders = response.headers || {};
    const statusCode =
      responseHeaders["x-api-status-code"] || responseHeaders["X-Api-Status-Code"] || "";
    if (statusCode && String(statusCode) !== "20000000") {
      const message =
        responseHeaders["x-api-message"] || responseHeaders["X-Api-Message"] || compactErrorDetail(text);
      throw new Error(`豆包语音识别失败（${statusCode}）${message ? `：${message}` : ""}`);
    }
    if (typeof json?.result?.text === "string") return json.result.text;
    return extractTextDeep(json?.result || json) || parseTranscriptionResponse(text);
  }

  normalizeAzureEndpoint(endpoint) {
    const value = String(endpoint || "").trim().replace(/\/+$/g, "");
    if (/\/speech\/recognition\//i.test(value)) return value;
    return `${value}/speech/recognition/conversation/cognitiveservices/v1`;
  }

  async requestAzure(blob, config) {
    const endpoint = this.normalizeAzureEndpoint(config.endpoint);
    const language = String(config.locales || "zh-CN").split(/[,;]/)[0].trim() || "zh-CN";
    const separator = endpoint.includes("?") ? "&" : "?";
    const url = `${endpoint}${separator}language=${encodeURIComponent(language)}&format=simple`;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const { text, json } = await this.sendHttpRequest({
      url,
      headers: { "Ocp-Apim-Subscription-Key": String(config.subscriptionKey || "").trim() },
      contentType: "audio/wav",
      body: bytes,
      serviceName: "Azure Speech"
    });
    if (json) {
      if (["Success", "Recognized"].includes(json.RecognitionStatus) || json.DisplayText) {
        return String(json.DisplayText || json.NBest?.[0]?.Display || "").trim();
      }
      if (json.RecognitionStatus === "NoMatch") return "";
      if (json.RecognitionStatus) {
        throw new Error(`Azure Speech 未完成识别：${json.RecognitionStatus}`);
      }
    }
    return parseTranscriptionResponse(text);
  }

  async getGoogleAccessToken(config) {
    if (String(config.accessToken || "").trim()) return String(config.accessToken).trim();
    const account = JSON.parse(String(config.serviceAccountJson || ""));
    if (
      this.googleTokenCache &&
      this.googleTokenCache.email === account.client_email &&
      this.googleTokenCache.expiresAt > Date.now() + 60000
    ) {
      return this.googleTokenCache.token;
    }
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlFromText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlFromText(
      JSON.stringify({
        iss: account.client_email,
        scope: "https://www.googleapis.com/auth/cloud-platform",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600
      })
    );
    const unsigned = `${header}.${claim}`;
    const key = await crypto.subtle.importKey(
      "pkcs8",
      pemToArrayBuffer(account.private_key),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      key,
      new TextEncoder().encode(unsigned)
    );
    const assertion = `${unsigned}.${base64UrlFromBytes(new Uint8Array(signature))}`;
    const form = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    }).toString();
    const { text, json } = await this.sendHttpRequest({
      url: "https://oauth2.googleapis.com/token",
      contentType: "application/x-www-form-urlencoded",
      body: form,
      serviceName: "Google OAuth"
    });
    const token = json?.access_token || "";
    if (!token) throw new Error(`Google OAuth 没有返回 access_token：${compactErrorDetail(text)}`);
    const expiresIn = Number(json.expires_in) || 3600;
    this.googleTokenCache = {
      email: account.client_email,
      token,
      expiresAt: Date.now() + expiresIn * 1000
    };
    return token;
  }

  async requestGoogleSpeech(blob, config) {
    const token = await this.getGoogleAccessToken(config);
    const audio = arrayBufferToBase64(await blob.arrayBuffer());
    const recognitionConfig = {
      encoding: "LINEAR16",
      sampleRateHertz: 16000,
      languageCode: String(config.languageCode || "zh-CN").trim(),
      enableAutomaticPunctuation: config.enableAutomaticPunctuation !== false,
      audioChannelCount: clamp(Number(config.audioChannelCount) || 1, 1, 2)
    };
    const model = String(config.model || "").trim();
    if (model && model !== "default") recognitionConfig.model = model;
    const headers = { Authorization: `Bearer ${token}` };
    if (String(config.quotaProjectId || "").trim()) {
      headers["x-goog-user-project"] = String(config.quotaProjectId).trim();
    }
    const { text, json } = await this.sendHttpRequest({
      url: "https://speech.googleapis.com/v1/speech:recognize",
      headers,
      contentType: "application/json",
      body: JSON.stringify({ config: recognitionConfig, audio: { content: audio } }),
      serviceName: "Google Cloud Speech-to-Text"
    });
    const alternatives = json?.results?.flatMap((result) => result.alternatives || []) || [];
    const transcript = alternatives.map((alternative) => alternative.transcript || "").filter(Boolean).join("\n");
    return transcript || extractTextDeep(json?.results || json) || parseTranscriptionResponse(text);
  }

  async requestGemini(blob, config) {
    const model = String(config.model || "").trim().replace(/^models\//, "");
    const audio = arrayBufferToBase64(await blob.arrayBuffer());
    const language = String(config.language || "").trim();
    const instruction = language
      ? `请准确转写这段音频，保留原有表达，不要总结。语言：${language}。只返回转写文本。`
      : "请准确转写这段音频，保留原有表达，不要总结。只返回转写文本。";
    const payload = {
      contents: [
        {
          role: "user",
          parts: [
            {
              inline_data: {
                mime_type: blob.type || "audio/wav",
                data: audio
              }
            },
            { text: instruction }
          ]
        }
      ],
      generationConfig: { temperature: 0 }
    };
    const { text, json } = await this.sendHttpRequest({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { "x-goog-api-key": String(config.apiKey || "").trim() },
      contentType: "application/json",
      body: JSON.stringify(payload),
      serviceName: "Google Gemini"
    });
    if (json?.promptFeedback?.blockReason) {
      throw new Error(`Gemini 拒绝了这段音频：${json.promptFeedback.blockReason}`);
    }
    const candidate = json?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const transcript = parts.map((part) => (typeof part.text === "string" ? part.text : "")).join("").trim();
    if (transcript) return transcript;
    const finishReason = candidate?.finishReason;
    if (finishReason && finishReason !== "STOP") {
      throw new Error(`Gemini 未完成转写：${finishReason}`);
    }
    return extractTextDeep(json) || parseTranscriptionResponse(text);
  }

  async requestTencent(blob, config) {
    if (!crypto?.subtle) throw new Error("当前环境缺少 Web Crypto，无法生成腾讯云请求签名。");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const endpoint = "asr.tencentcloudapi.com";
    const action = "SentenceRecognition";
    const version = "2019-06-14";
    const service = "asr";
    const timestamp = Math.floor(Date.now() / 1000);
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
    const contentType = "application/json; charset=utf-8";
    const payload = JSON.stringify({
      EngSerViceType: String(config.engineModelType || "").trim(),
      SourceType: 1,
      VoiceFormat: "wav",
      Data: arrayBufferToBase64(bytes),
      DataLen: bytes.length,
      ChannelNum: Number(config.channelNum) || 1,
      ProjectId: 0,
      SubServiceType: 2
    });
    const canonicalHeaders = [
      `content-type:${contentType}`,
      `host:${endpoint}`,
      `x-tc-action:${action.toLowerCase()}`
    ].join("\n");
    const signedHeaders = "content-type;host;x-tc-action";
    const canonicalRequest = [
      "POST",
      "/",
      "",
      canonicalHeaders,
      "",
      signedHeaders,
      await sha256Hex(payload)
    ].join("\n");
    const credentialScope = `${date}/${service}/tc3_request`;
    const stringToSign = [
      "TC3-HMAC-SHA256",
      String(timestamp),
      credentialScope,
      await sha256Hex(canonicalRequest)
    ].join("\n");
    const secretDate = await hmacSha256(
      new TextEncoder().encode(`TC3${String(config.secretKey || "").trim()}`),
      date
    );
    const secretService = await hmacSha256(secretDate, service);
    const secretSigning = await hmacSha256(secretService, "tc3_request");
    const signatureBytes = await hmacSha256(secretSigning, stringToSign);
    const signature = Array.from(signatureBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const authorization =
      `TC3-HMAC-SHA256 Credential=${String(config.secretId || "").trim()}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;
    const { text, json } = await this.sendHttpRequest({
      url: `https://${endpoint}`,
      headers: {
        Authorization: authorization,
        "X-TC-Action": action,
        "X-TC-Version": version,
        "X-TC-Timestamp": String(timestamp),
        "X-TC-Region": String(config.region || "").trim()
      },
      contentType,
      body: payload,
      serviceName: "腾讯云语音识别"
    });
    if (json?.Response?.Error) {
      const error = json.Response.Error;
      throw new Error(`腾讯云语音识别失败（${error.Code || "未知错误"}）：${error.Message || ""}`);
    }
    const result = json?.Response?.Result;
    if (typeof result === "string") return result;
    return extractTextDeep(result || json?.Response) || parseTranscriptionResponse(text);
  }

  async requestAliyun(blob, filename, config) {
    const apiKey = String(config.apiKey || "").trim();
    const model = String(config.model || "paraformer-v2").trim();
    const authHeaders = { Authorization: `Bearer ${apiKey}` };
    const policyUrl =
      `https://dashscope.aliyuncs.com/api/v1/uploads?action=getPolicy&model=${encodeURIComponent(model)}`;
    const policyResponse = await this.sendHttpRequest({
      url: policyUrl,
      method: "GET",
      headers: authHeaders,
      serviceName: "阿里云百炼"
    });
    const policy = policyResponse.json?.data || policyResponse.json?.output || policyResponse.json;
    if (!policy?.upload_host || !policy?.upload_dir || !policy?.oss_access_key_id) {
      throw new Error(`阿里云百炼没有返回有效的临时上传凭证：${compactErrorDetail(policyResponse.text)}`);
    }
    const objectKey = `${String(policy.upload_dir).replace(/\/+$/g, "")}/${Date.now()}-${filename}`;
    const boundary = `----voice-inbox-aliyun-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const uploadFields = [
      { name: "key", value: objectKey },
      { name: "OSSAccessKeyId", value: policy.oss_access_key_id },
      { name: "Signature", value: policy.signature || "" },
      { name: "policy", value: policy.policy || "" },
      { name: "success_action_status", value: "200" }
    ];
    if (policy.x_oss_object_acl) uploadFields.push({ name: "x-oss-object-acl", value: policy.x_oss_object_acl });
    if (policy.x_oss_forbid_overwrite !== undefined) {
      uploadFields.push({ name: "x-oss-forbid-overwrite", value: String(policy.x_oss_forbid_overwrite) });
    }
    if (policy.security_token) uploadFields.push({ name: "x-oss-security-token", value: policy.security_token });
    uploadFields.push({
      name: "file",
      blob,
      filename,
      contentType: blob.type || "audio/wav"
    });
    const uploadBody = await createMultipartBody(uploadFields, boundary);
    await this.sendHttpRequest({
      url: policy.upload_host,
      contentType: `multipart/form-data; boundary=${boundary}`,
      body: uploadBody,
      serviceName: "阿里云临时文件上传"
    });

    const hints = String(config.languageHints || "")
      .split(/[,\s]+/)
      .map((value) => value.trim())
      .filter(Boolean);
    const parameters = {};
    if (hints.length > 0) parameters.language_hints = hints;
    if (String(config.vocabularyId || "").trim()) {
      parameters.vocabulary_id = String(config.vocabularyId).trim();
    }
    const taskResponse = await this.sendHttpRequest({
      url: "https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription",
      headers: {
        ...authHeaders,
        "X-DashScope-Async": "enable",
        "X-DashScope-OssResourceResolve": "enable"
      },
      contentType: "application/json",
      body: JSON.stringify({
        model,
        input: { file_urls: [`oss://${objectKey}`] },
        parameters
      }),
      serviceName: "阿里云百炼"
    });
    const taskId = taskResponse.json?.output?.task_id || taskResponse.json?.output?.taskId;
    if (!taskId) {
      throw new Error(`阿里云百炼没有返回任务 ID：${compactErrorDetail(taskResponse.text)}`);
    }

    let taskOutput = null;
    for (let attempt = 0; attempt < 240; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, attempt === 0 ? 500 : 1500));
      const task = await this.sendHttpRequest({
        url: `https://dashscope.aliyuncs.com/api/v1/tasks/${encodeURIComponent(taskId)}`,
        method: "GET",
        headers: authHeaders,
        serviceName: "阿里云百炼"
      });
      taskOutput = task.json?.output || {};
      const status = String(taskOutput.task_status || "").toUpperCase();
      if (status === "SUCCEEDED") break;
      if (["FAILED", "CANCELED", "CANCELLED", "UNKNOWN"].includes(status)) {
        const detail = taskOutput.message || taskOutput.code || compactErrorDetail(task.text);
        throw new Error(`阿里云百炼任务失败（${status}）${detail ? `：${detail}` : ""}`);
      }
      if (attempt === 239) throw new Error("阿里云百炼任务轮询超时。");
    }

    const results = taskOutput?.results || taskOutput?.result || [];
    const entries = Array.isArray(results) ? results : [results];
    const transcripts = [];
    for (const entry of entries) {
      if (entry?.subtask_status && String(entry.subtask_status).toUpperCase() !== "SUCCEEDED") {
        const reason = entry.message || entry.code || entry.subtask_status;
        throw new Error(`阿里云百炼子任务失败：${reason}`);
      }
      if (entry?.transcription_url) {
        const transcriptResponse = await this.sendHttpRequest({
          url: entry.transcription_url,
          method: "GET",
          serviceName: "阿里云百炼转写结果"
        });
        const json = transcriptResponse.json;
        const transcript =
          (json?.transcripts || [])
            .map((item) => item.text || item.transcript || "")
            .filter(Boolean)
            .join("\n")
            .trim() ||
          extractTextDeep(json) ||
          parseTranscriptionResponse(transcriptResponse.text);
        if (transcript) transcripts.push(transcript);
      } else {
        const transcript = extractTextDeep(entry);
        if (transcript) transcripts.push(transcript);
      }
    }
    return transcripts.join("\n").trim();
  }

  async requestLocalNative(blob, config) {
    let childProcess;
    let fs;
    let os;
    let path;
    try {
      childProcess = require("child_process");
      fs = require("fs/promises");
      os = require("os");
      path = require("path");
    } catch (error) {
      throw new Error(`当前环境无法调用本地命令：${readableError(error)}`);
    }
    if (typeof childProcess.execFile !== "function") {
      throw new Error("当前环境不支持启动本地 whisper.cpp 进程。");
    }
    const workDirectory = os.tmpdir();
    const token = `voice-inbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const inputPath = path.join(workDirectory, `${token}.wav`);
    const outputPrefix = path.join(workDirectory, token);
    const outputTextPath = `${outputPrefix}.txt`;
    await fs.writeFile(inputPath, Buffer.from(await blob.arrayBuffer()));
    const language = String(config.language || "zh").trim() || "auto";
    const args = [
      "-m",
      String(config.modelId || "").trim(),
      "-f",
      inputPath,
      "-l",
      language,
      "-otxt",
      "-of",
      outputPrefix,
      "-np"
    ];
    if (String(config.prompt || "").trim()) args.push("--prompt", String(config.prompt).trim());
    try {
      await new Promise((resolve, reject) => {
        childProcess.execFile(
          String(config.sidecarPath || "").trim(),
          args,
          { timeout: 600000, maxBuffer: 16 * 1024 * 1024 },
          (error, stdout, stderr) => {
            if (error) {
              const detail = readableError(error) || String(stderr || "").trim();
              reject(new Error(`本地 whisper.cpp 转写失败：${detail}`));
              return;
            }
            resolve({ stdout, stderr });
          }
        );
      });
      return String(await fs.readFile(outputTextPath, "utf8")).trim();
    } finally {
      await Promise.all(
        [inputPath, outputTextPath].map((filePath) => fs.rm(filePath, { force: true }).catch(() => {}))
      );
    }
  }

  async requestTranscription(blob, filename, providerIdOverride = null) {
    const providerId = providerIdOverride || this.settings.provider;
    const config = core.providerConfig(this.settings, providerId);
    const validationError = core.validateProviderConfig(providerId, config);
    if (validationError) throw new Error(validationError);
    if (providerId === "whisper-cpp") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: String(config.baseUrl || "").trim(),
        serviceName: "本地 whisper.cpp",
        whisperCpp: true
      });
    }
    if (providerId === "openai-compatible") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: core.normalizeOpenAIEndpoint(config.baseUrl),
        serviceName: "OpenAI 兼容转写服务"
      });
    }
    if (providerId === "siliconFlow") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: core.normalizeOpenAIEndpoint(config.baseUrl),
        serviceName: "硅基流动"
      });
    }
    if (providerId === "openaiOfficial") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: "https://api.openai.com/v1/audio/transcriptions",
        serviceName: "OpenAI 官方"
      });
    }
    if (providerId === "localOpenAiCompatible") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: core.normalizeOpenAIEndpoint(config.endpoint),
        serviceName: "本地 OpenAI 兼容服务"
      });
    }
    if (providerId === "magpie") {
      return this.requestMultipartTranscription(blob, filename, config, {
        endpoint: core.normalizeOpenAIEndpoint(config.baseUrl),
        serviceName: "Magpie"
      });
    }
    if (providerId === "mimoAsr") return this.requestXiaomiMimo(blob, config);
    if (providerId === "cloudflareWorkersAi") return this.requestCloudflare(blob, config);
    if (providerId === "volcengineAsr") return this.requestDoubao(blob, config);
    if (providerId === "azureSpeech") return this.requestAzure(blob, config);
    if (providerId === "googleSpeechV1") return this.requestGoogleSpeech(blob, config);
    if (providerId === "geminiAudio") return this.requestGemini(blob, config);
    if (providerId === "tencentAsr") return this.requestTencent(blob, config);
    if (providerId === "aliyunDashScopeAsr") return this.requestAliyun(blob, filename, config);
    if (providerId === "localNativeAsr") return this.requestLocalNative(blob, config);
    throw new Error(`尚未实现转写服务：${providerId}`);
  }

  async requestTranscriptionWithFallback(blob, filename, providerIds, failedProviders) {
    const errors = [];
    for (const providerId of providerIds) {
      if (failedProviders?.has(providerId)) continue;
      try {
        const text = await this.requestTranscription(blob, filename, providerId);
        return { text, providerId };
      } catch (error) {
        failedProviders?.add(providerId);
        const label = core.providerDefinition(providerId)?.label || providerId;
        errors.push(`${label}：${readableError(error)}`);
        console.warn(`Voice Inbox transcription failed with ${providerId}`, error);
      }
    }
    throw new Error(`所有转写服务均失败。${errors.join("；")}`);
  }

  usableTranscriptionProviderIds() {
    return core
      .transcriptionServiceIds(this.settings)
      .filter(
        (providerId) =>
          core.validateProviderConfig(
            providerId,
            core.providerConfig(this.settings, providerId)
          ) === ""
      );
  }

  isManagedAudioPath(path) {
    const folder = core.normalizeFolder(this.settings.audioFolder);
    if (!folder) return false;
    const normalized = normalizePath(String(path || ""));
    return normalized === folder || normalized.startsWith(`${folder}/`);
  }

  async updateRecordingTags(id, tags) {
    const item = this.queue.find((candidate) => candidate.id === id);
    if (!item) return;
    const next = core.normalizeRecordingTags(tags);
    if (JSON.stringify(next) === JSON.stringify(core.normalizeRecordingTags(item.tags))) return;
    item.tags = next;
    await this.saveState();
    this.refreshViews();
  }

  async deleteQueueItem(id) {
    await this.deleteQueueItems([id]);
  }

  confirmAction(options = {}) {
    if (typeof document === "undefined" || !document.body) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      document.querySelector(".voice-inbox-confirm-dialog-overlay")?.remove();
      const overlay = document.createElement("div");
      overlay.className = "voice-inbox-confirm-dialog-overlay";
      const dialog = document.createElement("div");
      dialog.className = "voice-inbox-confirm-dialog";
      dialog.setAttribute("role", "alertdialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-label", options.title || "确认操作");

      const title = document.createElement("h3");
      title.textContent = options.title || "确认操作";
      const description = document.createElement("p");
      description.textContent = options.description || "请确认是否继续。";
      dialog.append(title, description);

      const details = Array.isArray(options.details)
        ? options.details.filter(Boolean)
        : [];
      if (details.length) {
        const list = document.createElement("ul");
        list.className = "voice-inbox-confirm-dialog-details";
        for (const detail of details) {
          const row = document.createElement("li");
          row.textContent = detail;
          list.appendChild(row);
        }
        dialog.appendChild(list);
      }

      const actions = document.createElement("div");
      actions.className = "voice-inbox-confirm-dialog-actions";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "voice-inbox-confirm-dialog-cancel";
      cancel.textContent = options.cancelLabel || "取消";
      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = `voice-inbox-confirm-dialog-confirm${
        options.dangerous ? " is-danger" : ""
      }`;
      confirm.textContent = options.confirmLabel || "确认";
      actions.append(cancel, confirm);
      dialog.appendChild(actions);
      overlay.appendChild(dialog);

      let settled = false;
      const close = (result) => {
        if (settled) return;
        settled = true;
        overlay.remove();
        resolve(result);
      };
      cancel.addEventListener("click", () => close(false));
      confirm.addEventListener("click", () => close(true));
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) close(false);
      });
      overlay.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        close(false);
      });
      document.body.appendChild(overlay);
      cancel.focus();
    });
  }

  chooseDeleteScope(items, skippedCount = 0) {
    if (typeof document === "undefined" || !document.body) {
      return Promise.resolve("all");
    }
    return new Promise((resolve) => {
      document.querySelector(".voice-inbox-delete-dialog-overlay")?.remove();
      const overlay = document.createElement("div");
      overlay.className = "voice-inbox-delete-dialog-overlay";
      const dialog = document.createElement("div");
      dialog.className = "voice-inbox-delete-dialog";
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-label", "选择删除范围");

      const title = document.createElement("h3");
      title.textContent = "选择删除范围";
      const description = document.createElement("p");
      const target =
        items.length === 1
          ? `“${items[0].title || "当前录音"}”`
          : `选中的 ${items.length} 条录音`;
      description.textContent = `请选择对${target}执行的操作。${
        skippedCount ? `另有 ${skippedCount} 条正在转写，本次会跳过。` : ""
      }`;

      const options = document.createElement("div");
      options.className = "voice-inbox-delete-dialog-options";
      const choices = [
        {
          scope: "audio",
          label: "只删除录音",
          description: "删除音频文件，保留转写内容、AI 润色、会议纪要和标签。"
        },
        {
          scope: "text",
          label: "只删除文本",
          description: "清除转写、AI 润色和会议纪要，保留音频以便重新转写。"
        },
        {
          scope: "all",
          label: "全部删除",
          description: "同时删除音频文件、文本和转写队列记录。"
        }
      ];
      const close = (scope) => {
        overlay.remove();
        resolve(scope);
      };
      for (const choice of choices) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = `voice-inbox-delete-dialog-option is-${choice.scope}`;
        option.dataset.deleteScope = choice.scope;
        const heading = document.createElement("span");
        heading.className = "voice-inbox-delete-dialog-option-title";
        heading.textContent = choice.label;
        const detail = document.createElement("span");
        detail.className = "voice-inbox-delete-dialog-option-description";
        detail.textContent = choice.description;
        option.append(heading, detail);
        option.addEventListener("click", () => close(choice.scope));
        options.appendChild(option);
      }

      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "voice-inbox-delete-dialog-cancel";
      cancel.textContent = "取消";
      cancel.addEventListener("click", () => close(null));
      dialog.append(title, description, options, cancel);
      overlay.appendChild(dialog);
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) close(null);
      });
      overlay.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        close(null);
      });
      document.body.appendChild(overlay);
      options.querySelector("button")?.focus();
    });
  }

  async deleteQueueItems(ids) {
    const requestedIds = new Set(
      (Array.isArray(ids) ? ids : [ids]).map((id) => String(id || "")).filter(Boolean)
    );
    const items = this.queue.filter((candidate) => requestedIds.has(candidate.id));
    if (!items.length) return { deleted: 0, skipped: 0, cancelled: false };
    const processing = items.filter((item) => item.status === "processing");
    const removable = items.filter((item) => item.status !== "processing");
    if (!removable.length) {
      new Notice("声笺：选中的任务正在转写，请等待完成后再删除。");
      return { deleted: 0, skipped: processing.length, cancelled: false };
    }
    const scope = await this.chooseDeleteScope(removable, processing.length);
    if (!scope) return { deleted: 0, skipped: 0, cancelled: true };
    const targetDescription =
      removable.length === 1
        ? `“${removable[0].title || "当前录音"}”`
        : `选中的 ${removable.length} 条录音`;
    const confirmationByScope = {
      audio: {
        title: "确认只删除录音？",
        description: `将永久删除${targetDescription}的音频文件，删除后无法恢复。`,
        details: [
          "转写内容、AI 润色、会议纪要和标签会保留。",
          "列表中会继续保留文本记录。"
        ],
        confirmLabel: "确认删除录音"
      },
      text: {
        title: "确认只删除文本？",
        description: `将清除${targetDescription}的转写、AI 润色和会议纪要。`,
        details: [
          "音频文件会保留。",
          "之后可以从录音列表点击“重新转写”。"
        ],
        confirmLabel: "确认删除文本"
      },
      all: {
        title: "确认全部删除？",
        description: `将永久删除${targetDescription}的音频、文本和队列记录。`,
        details: [
          "对应笔记区块也会一并移除。",
          "此操作无法恢复。"
        ],
        confirmLabel: "确认全部删除"
      }
    };
    const confirmed = await this.confirmAction({
      ...confirmationByScope[scope],
      dangerous: true
    });
    if (!confirmed) return { deleted: 0, skipped: 0, cancelled: true };

    let noteFailures = 0;
    let audioFailures = 0;
    let changed = 0;

    if (scope === "all") {
      this.queue = this.queue.filter(
        (candidate) => !removable.some((item) => item.id === candidate.id)
      );
      const noteGroups = new Map();
      for (const item of removable) {
        await this.removeItemTodoBlock(item.id).catch(() => {});
        const notePath = normalizePath(item.notePath);
        if (!notePath) continue;
        const group = noteGroups.get(notePath) || [];
        group.push(item.id);
        noteGroups.set(notePath, group);
      }
      for (const [notePath, noteItemIds] of noteGroups) {
        try {
          const noteFile = this.app.vault.getAbstractFileByPath(notePath);
          if (!(noteFile instanceof TFile)) continue;
          const text = await this.app.vault.read(noteFile);
          let next = text;
          for (const id of noteItemIds) next = core.removeQueueItemMarkdown(next, id);
          if (next !== text) await this.app.vault.modify(noteFile, next);
        } catch (error) {
          noteFailures += 1;
          console.error("Voice Inbox failed to remove queue note blocks", error);
        }
      }

      const audioPaths = new Set(
        removable
          .filter((item) => !item.audioDeleted)
          .map((item) => normalizePath(item.audioPath))
          .filter(Boolean)
      );
      for (const audioPath of audioPaths) {
        const audioFile = this.app.vault.getAbstractFileByPath(audioPath);
        if (!(audioFile instanceof TFile)) continue;
        try {
          await this.app.vault.delete(audioFile, true);
        } catch (error) {
          audioFailures += 1;
          console.error("Voice Inbox failed to delete audio file", error);
        }
      }
      changed = removable.length;
    } else if (scope === "audio") {
      const removablePaths = new Set(
        removable
          .filter((item) => !item.audioDeleted)
          .map((item) => normalizePath(item.audioPath))
          .filter(Boolean)
      );
      const deletedPaths = new Set();
      for (const audioPath of removablePaths) {
        const audioFile = this.app.vault.getAbstractFileByPath(audioPath);
        if (!(audioFile instanceof TFile)) {
          deletedPaths.add(audioPath);
          continue;
        }
        try {
          await this.app.vault.delete(audioFile, true);
          deletedPaths.add(audioPath);
        } catch (error) {
          audioFailures += 1;
          console.error("Voice Inbox failed to delete audio file", error);
        }
      }
      for (const item of removable) {
        const audioPath = normalizePath(item.audioPath);
        if (item.audioDeleted || (audioPath && deletedPaths.has(audioPath))) {
          if (!item.audioDeleted) {
            core.markQueueItemAudioDeleted(item);
            changed += 1;
          }
          try {
            await this.writeItemToNote(item);
          } catch (error) {
            noteFailures += 1;
            console.error("Voice Inbox failed to update queue note after audio deletion", error);
          }
        }
      }
    } else {
      for (const item of removable) {
        await this.removeItemTodoBlock(item.id).catch(() => {});
        core.clearQueueItemTranscript(item);
        changed += 1;
        try {
          await this.writeItemToNote(item);
        } catch (error) {
          noteFailures += 1;
          console.error("Voice Inbox failed to update queue note after text deletion", error);
        }
      }
    }

    await this.saveState();
    this.refreshViews();
    if (scope === "audio") {
      if (!changed) new Notice("声笺：所选录音没有可删除的音频文件。");
      else if (removable.length === 1) new Notice("声笺：已删除录音，文本内容已保留。");
      else new Notice(`声笺：已删除 ${changed} 条录音，文本内容已保留。`);
    } else if (scope === "text") {
      if (removable.length === 1) new Notice("声笺：已删除文本，录音文件已保留。");
      else new Notice(`声笺：已删除 ${removable.length} 条录音的文本，录音文件已保留。`);
    } else if (removable.length === 1) {
      new Notice("声笺：已删除该录音和全部文本。");
    } else {
      new Notice(
        `声笺：已删除 ${removable.length} 条录音及其全部文本。${processing.length ? `已跳过 ${processing.length} 个正在转写的任务。` : ""}`
      );
    }
    if (noteFailures) {
      new Notice(`声笺：删除已完成，但有 ${noteFailures} 篇笔记内容同步失败。`);
    }
    if (audioFailures) {
      new Notice(`声笺：删除已完成，但有 ${audioFailures} 个音频文件删除失败。`);
    }
    return {
      deleted: changed,
      skipped: processing.length,
      cancelled: false,
      scope
    };
  }
}

class VoiceInboxView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() {
    return VIEW_TYPE;
  }

  getDisplayText() {
    return "声笺录音台";
  }

  getIcon() {
    return "mic";
  }

  async onOpen() {
    this.render();
  }

  refresh() {
    this.render();
  }

  updateRecordingStatus() {
    if (!this.timerEl) return;
    this.timerEl.textContent = this.plugin.formatElapsed(this.plugin.recordingElapsedMs());
  }

  render() {
    const root = this.contentEl;
    root.replaceChildren();
    root.addClass("voice-inbox-view");

    const header = document.createElement("header");
    header.className = "voice-inbox-header";
    const headerText = document.createElement("div");
    const heading = document.createElement("div");
    heading.className = "voice-inbox-heading";
    heading.textContent = "声笺";
    const subtitle = document.createElement("div");
    subtitle.className = "voice-inbox-subtitle";
    subtitle.textContent = "录音、边录边转写、AI 润色与会议纪要";
    headerText.append(heading, subtitle);
    const listButton = createButton("列表", () => this.plugin.activateListView(), {
      icon: "list",
      secondary: true,
      title: "打开声笺录音列表"
    });
    listButton.classList.add("voice-inbox-list-open-button");
    header.append(headerText, listButton);
    root.appendChild(header);

    const recorderCard = document.createElement("section");
    recorderCard.className = "voice-inbox-card";
    const recording = this.plugin.recording;

    if (recording) {
      const recorder = recording.currentPart?.mediaRecorder || recording.mediaRecorder;
      const recorderState = recorder?.state || "inactive";
      const statusRow = document.createElement("div");
      statusRow.className = "voice-inbox-recording-row";
      const dot = document.createElement("span");
      dot.className = `voice-inbox-recording-dot ${recorderState === "paused" ? "is-paused" : ""}`;
      const state = document.createElement("span");
      const sourceLabel = recordingSourceLabel(recording.source);
      const sourceDeviceLabel = this.plugin.recordingSourceDeviceLabel(recording);
      const sourceDisplay = sourceDeviceLabel
        ? `${sourceLabel} · ${sourceDeviceLabel}`
        : sourceLabel;
      state.textContent =
        recorderState === "paused" ? `已暂停 · ${sourceDisplay}` : `录音中 · ${sourceDisplay}`;
      state.title = state.textContent;
      this.timerEl = document.createElement("strong");
      this.timerEl.className = "voice-inbox-timer";
      this.timerEl.textContent = this.plugin.formatElapsed(this.plugin.recordingElapsedMs());
      statusRow.append(dot, state, this.timerEl);
      if (recording.liveEnabled) {
        const liveBadge = document.createElement("span");
        liveBadge.className = "voice-inbox-live-badge";
        liveBadge.textContent = "边录边转写";
        statusRow.appendChild(liveBadge);
      }
      recorderCard.appendChild(statusRow);
      const titleLine = document.createElement("div");
      titleLine.className = "voice-inbox-recording-title";
      titleLine.textContent = recording.displayTitle;
      recorderCard.appendChild(titleLine);
      if (recording.sourceWarning) {
        const warning = document.createElement("p");
        warning.className = "voice-inbox-live-warning";
        warning.textContent = `注意：${recording.sourceWarning}`;
        recorderCard.appendChild(warning);
      }
      const controls = document.createElement("div");
      controls.className = "voice-inbox-controls";
      const sourceSelect = document.createElement("select");
      sourceSelect.className = "voice-inbox-recording-source-select";
      sourceSelect.setAttribute("aria-label", "录音来源");
      sourceSelect.title = "切换录音来源，不会中断当前录音";
      for (const [value, text] of [
        ["microphone", "麦克风"],
        ["system", "系统声音"],
        ["mixed", "麦克风 + 系统声音"]
      ]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        sourceSelect.appendChild(option);
      }
      sourceSelect.value = core.normalizeRecordingSource(recording.source);
      sourceSelect.disabled = Boolean(recording.sourceSwitching);
      sourceSelect.addEventListener("change", () => {
        void this.plugin.changeRecordingSource(sourceSelect.value);
      });
      const sourceField = document.createElement("label");
      sourceField.className = "voice-inbox-recording-source-field";
      const sourceFieldText = document.createElement("span");
      sourceFieldText.textContent = "来源";
      sourceField.append(sourceFieldText, sourceSelect);
      controls.appendChild(sourceField);
      if (recorderState === "paused") {
        controls.appendChild(createButton("继续", () => this.plugin.resumeRecording(), { icon: "play" }));
      } else {
        controls.appendChild(createButton("暂停", () => this.plugin.pauseRecording(), { icon: "pause", secondary: true }));
      }
      controls.appendChild(
        createButton(
          recording.liveEnabled ? "关闭实时转写" : "开启实时转写",
          () => void this.plugin.setRecordingLiveTranscription(!recording.liveEnabled),
          {
            icon: "captions",
            secondary: true,
            title: recording.liveEnabled
              ? "关闭实时转写，主录音仍会连续保存"
              : "在不中断主录音的情况下开始实时转写"
          }
        )
      );
      controls.appendChild(createButton("停止录音", () => this.plugin.stopRecording(), { icon: "square" }));
      if (this.plugin.settings.recordingDisplay !== "none") {
        const hidden = Boolean(recording.displayDismissed);
        const displayName =
          this.plugin.settings.recordingDisplay === "fullscreen" ? "全屏浮窗" : "顶部横条";
        controls.appendChild(
          createButton(
            hidden ? `显示${displayName}` : `隐藏${displayName}`,
            () => this.plugin.toggleRecordingDisplay(),
            {
              icon: hidden ? "eye" : "eye-off",
              secondary: true,
              title: hidden ? "重新显示录音状态提示" : "隐藏录音状态提示，不中断录音"
            }
          )
        );
      }
      recorderCard.appendChild(controls);
      const liveHint = document.createElement("p");
      liveHint.className = "voice-inbox-hint";
      liveHint.textContent = recording.liveEnabled
        ? `每 ${Math.round(recording.liveRefreshMs / 1000)} 秒追加一次实时文字；停止后保存为一条完整录音。`
        : "实时转写已关闭，主录音仍在继续；点击“开启实时转写”可随时恢复，停止后仍会完整转写。";
      recorderCard.appendChild(liveHint);
    } else {
      const label = document.createElement("label");
      label.className = "voice-inbox-field-label";
      label.textContent = "录音标题（可选）";
      const input = document.createElement("input");
      input.type = "text";
      input.className = "voice-inbox-title-input";
      input.placeholder = "例如：产品讨论";
      label.appendChild(input);
      recorderCard.appendChild(label);
      const controls = document.createElement("div");
      controls.className = "voice-inbox-controls";
      const initialSourceSelect = document.createElement("select");
      initialSourceSelect.className = "voice-inbox-recording-source-select";
      initialSourceSelect.setAttribute("aria-label", "初始录音来源");
      initialSourceSelect.title = "开始录音时使用的来源";
      for (const [value, text] of [
        ["microphone", "麦克风"],
        ["system", "系统声音"],
        ["mixed", "麦克风 + 系统声音"]
      ]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        initialSourceSelect.appendChild(option);
      }
      initialSourceSelect.value = core.normalizeRecordingSource(
        this.plugin.settings.recordingSource
      );
      initialSourceSelect.addEventListener("change", () => {
        this.plugin.settings.recordingSource = core.normalizeRecordingSource(
          initialSourceSelect.value
        );
        void this.plugin.saveState();
      });
      const initialSourceField = document.createElement("label");
      initialSourceField.className = "voice-inbox-recording-source-field";
      const initialSourceFieldText = document.createElement("span");
      initialSourceFieldText.textContent = "来源";
      initialSourceField.append(initialSourceFieldText, initialSourceSelect);
      controls.appendChild(initialSourceField);
      controls.appendChild(
        createButton(
          "开始录音",
          () => this.plugin.startRecording(input.value),
          { icon: "mic" }
        )
      );
      controls.appendChild(
        createButton(
          "导入音频",
          () => this.plugin.openAudioImportPicker(),
          { icon: "upload", secondary: true }
        )
      );
      controls.appendChild(
        createButton(
          "视频链接",
          () => this.plugin.openVideoUrlDialog(),
          { icon: "link", secondary: true, title: "使用 yt-dlp 导入视频或 B 站链接" }
        )
      );
      controls.appendChild(
        createButton(
          this.plugin.dictation ? "结束听写" : "桌面听写",
          () => void this.plugin.toggleDictation(),
          { icon: "audio-lines", secondary: true }
        )
      );
      controls.appendChild(
        createButton(
          this.plugin.processing ? "正在处理队列" : "处理队列",
          () => void this.plugin.confirmAndProcessQueue(),
          { icon: "list-checks", secondary: true, disabled: this.plugin.processing }
        )
      );
      recorderCard.appendChild(controls);
      const sourceHint = document.createElement("p");
      sourceHint.className = "voice-inbox-hint";
      sourceHint.textContent =
        "开始录音前可先选择来源；录音开始后可在顶部横条或本页随时切换麦克风、系统声音或两者混合。";
      recorderCard.appendChild(sourceHint);
      const hint = document.createElement("p");
      hint.className = "voice-inbox-hint";
      hint.textContent = this.plugin.settings.liveTranscription
        ? `边录边转写已开启：录音期间每 ${clamp(
            Number(this.plugin.settings.liveRefreshSeconds) || 5,
            3,
            30
          )} 秒追加实时文字，停止后保存为一条完整录音。`
        : "边录边转写未开启：录音停止后统一转写。可在设置中开启边录边转写，或随时使用 AI 润色与会议纪要。";
      recorderCard.appendChild(hint);
    }
    root.appendChild(recorderCard);
    if (recording?.liveEnabled) root.appendChild(this.renderLiveSession(recording));

    const queueHeader = document.createElement("div");
    queueHeader.className = "voice-inbox-section-heading";
    const queueTitle = document.createElement("span");
    queueTitle.textContent = "转写队列";
    const queueCount = document.createElement("span");
    queueCount.className = "voice-inbox-count";
    queueCount.textContent = String(this.plugin.queue.length);
    queueHeader.append(queueTitle, queueCount);
    root.appendChild(queueHeader);

    const failedCount = this.plugin.queue.filter((item) => item.status === "failed").length;
    if (failedCount > 0) {
      const retryAll = createButton(`重试全部失败项（${failedCount}）`, () => this.plugin.retryFailed(), {
        icon: "rotate-ccw",
        secondary: true
      });
      retryAll.classList.add("voice-inbox-wide-button");
      root.appendChild(retryAll);
    }

    const list = document.createElement("div");
    list.className = "voice-inbox-queue";
    if (!this.plugin.queue.length) {
      const empty = document.createElement("div");
      empty.className = "voice-inbox-empty";
      empty.textContent = "还没有转写任务。录音停止后会自动出现在这里。";
      list.appendChild(empty);
    } else {
      const ordered = [...this.plugin.queue].sort((left, right) => (right.createdAt || 0) - (left.createdAt || 0));
      for (const item of ordered) list.appendChild(this.renderQueueItem(item));
    }
    root.appendChild(list);
    void this.plugin.probeMissingDurations();
  }

  renderLiveSession(recording) {
    const card = document.createElement("section");
    card.className = "voice-inbox-card voice-inbox-live-card";
    const header = document.createElement("div");
    header.className = "voice-inbox-section-heading voice-inbox-live-heading";
    const title = document.createElement("span");
    title.textContent = "边录边转写";
    const state = document.createElement("span");
    state.className = "voice-inbox-count voice-inbox-live-state";
    state.textContent = recording.liveTapBlocked
      ? "实时转写已暂停"
      : recording.livePending > 0
        ? "转写中…"
        : "实时预览";
    header.append(title, state);
    card.appendChild(header);

    const list = document.createElement("div");
    list.className = "voice-inbox-live-list";
    const row = document.createElement("article");
    row.className = "voice-inbox-live-item";
    const updateRowState = (target) => {
      target.classList.toggle("is-processing", recording.livePending > 0);
      target.classList.toggle(
        "is-done",
        recording.livePending === 0 && Boolean(recording.liveTranscript)
      );
    };
    updateRowState(row);
    const top = document.createElement("div");
    top.className = "voice-inbox-live-item-top";
    const label = document.createElement("strong");
    label.textContent = "实时文字";
    const interval = document.createElement("span");
    interval.className = "voice-inbox-live-interval";
    interval.textContent = `约 ${Math.round(recording.liveRefreshMs / 1000)} 秒追加`;
    top.append(label, interval);
    const text = document.createElement("p");
    text.className = "voice-inbox-live-text is-live";
    if (recording.liveTranscript) {
      text.textContent = recording.liveTranscript;
    } else if (recording.liveError) {
      text.textContent = recording.liveError;
    } else if (recording.livePending > 0) {
      text.textContent = "正在识别最近的语音…";
    } else {
      text.textContent = "录音开始后，实时文字会每隔几秒追加显示在这里。";
    }
    row.append(top, text);
    const warning = document.createElement("p");
    warning.className = "voice-inbox-live-warning";
    warning.textContent = recording.liveError || "";
    warning.hidden = !recording.liveError || !recording.liveTranscript;
    row.appendChild(warning);
    list.appendChild(row);
    card.appendChild(list);
    const hint = document.createElement("p");
    hint.className = "voice-inbox-hint voice-inbox-live-hint";
    hint.textContent =
      "录音保持为一条连续音频；实时文字仅用于预览，停止后会保存为一条完整录音并转写全文。";
    card.appendChild(hint);
    return card;
  }

  updateLiveSession() {
    const recording = this.plugin.recording;
    if (!recording || !recording.liveEnabled) return;
    const card = this.contentEl.querySelector(".voice-inbox-live-card");
    if (!card) {
      this.render();
      return;
    }
    const state = card.querySelector(".voice-inbox-live-state");
    if (state) {
      state.textContent = recording.liveTapBlocked
        ? "实时转写已暂停"
        : recording.livePending > 0
          ? "转写中…"
          : "实时预览";
    }
    const row = card.querySelector(".voice-inbox-live-item");
    if (row) {
      row.classList.toggle("is-processing", recording.livePending > 0);
      row.classList.toggle(
        "is-done",
        recording.livePending === 0 && Boolean(recording.liveTranscript)
      );
    }
    const text = card.querySelector(".voice-inbox-live-text");
    if (text) {
      if (recording.liveTranscript) text.textContent = recording.liveTranscript;
      else if (recording.liveError) text.textContent = recording.liveError;
      else if (recording.livePending > 0) text.textContent = "正在识别最近的语音…";
      else text.textContent = "录音开始后，实时文字会每隔几秒追加显示在这里。";
    }
    const warning = card.querySelector(".voice-inbox-live-warning");
    if (warning) {
      warning.textContent = recording.liveError || "";
      warning.hidden = !recording.liveError || !recording.liveTranscript;
    }
  }

  appendCollapsiblePreview(card, labelText, content, modifier = "") {
    const preview = document.createElement("div");
    preview.className = ["voice-inbox-transcript-preview", modifier]
      .filter(Boolean)
      .join(" ");
    const head = document.createElement("div");
    head.className = "voice-inbox-preview-head";
    const label = document.createElement("div");
    label.className = "voice-inbox-preview-label";
    label.textContent = labelText;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "voice-inbox-preview-toggle";
    toggle.textContent = "展开全部";
    toggle.setAttribute("aria-expanded", "false");
    const text = document.createElement("div");
    text.className = "voice-inbox-preview-text is-collapsed";
    text.textContent = content;
    const setExpanded = (expanded) => {
      text.classList.toggle("is-expanded", expanded);
      text.classList.toggle("is-collapsed", !expanded);
      preview.classList.toggle("is-expanded", expanded);
      toggle.textContent = expanded ? "收起" : "展开全部";
      toggle.setAttribute("aria-expanded", String(expanded));
    };
    toggle.addEventListener("click", (event) => {
      event.stopPropagation();
      if (preview.classList.contains("is-short")) return;
      setExpanded(!text.classList.contains("is-expanded"));
    });
    preview.addEventListener("click", (event) => {
      if (event.target.closest("button, a")) return;
      if (preview.classList.contains("is-short")) return;
      setExpanded(!text.classList.contains("is-expanded"));
    });
    head.append(label, toggle);
    preview.append(head, text);
    card.appendChild(preview);
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => {
        if (!preview.isConnected) return;
        const style = window.getComputedStyle(text);
        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5 || 20;
        if (text.scrollHeight <= lineHeight * 2 + 2) {
          preview.classList.add("is-short");
          toggle.hidden = true;
        }
      });
    }
    return preview;
  }

  renderQueueItem(item) {
    const card = document.createElement("article");
    card.className = `voice-inbox-queue-item is-${item.status}`;
    const top = document.createElement("div");
    top.className = "voice-inbox-queue-top";
    const titleWrap = document.createElement("div");
    titleWrap.className = "voice-inbox-queue-title-wrap";
    const title = document.createElement("div");
    title.className = "voice-inbox-queue-title";
    title.textContent = item.title;
    const meta = document.createElement("div");
    meta.className = "voice-inbox-queue-meta";
    const metaParts = [];
    if (item.createdAtLabel) metaParts.push(item.createdAtLabel);
    const sourceLabels = {
      microphone: "麦克风",
      system: "系统声音",
      mixed: "麦克风 + 系统声音",
      "audio-file": "本地导入",
      "existing-audio": "已有音频",
      bilibili: "B 站导入",
      "video-url": "视频链接导入"
    };
    if (sourceLabels[item.source]) metaParts.push(sourceLabels[item.source]);
    metaParts.push(
      Number(item.durationMs) > 0
        ? `时长 ${core.formatDurationMs(item.durationMs)}`
        : "时长 未知"
    );
    if (item.audioDeleted) metaParts.push("音频已删除");
    if (item.textDeleted) metaParts.push("文本已删除");
    if (item.progress?.total > 1) {
      metaParts.push(`${item.progress.done}/${item.progress.total} 段`);
    }
    const aiStates = [];
    if (item.polishStatus === "processing") aiStates.push("AI 润色中");
    else if (item.polishedText) aiStates.push("已润色");
    if (item.titleStatus === "processing") aiStates.push("标题生成中");
    if (item.summaryStatus === "processing") aiStates.push("纪要生成中");
    else if (item.summaryOwner !== false && item.meetingSummary) aiStates.push("已生成纪要");
    if (item.speakerStatus === "processing") aiStates.push("话者识别中");
    else if (item.speakerTranscript) aiStates.push(`${item.speakerCount || 1} 位说话人`);
    if (item.todos?.length) aiStates.push(`${item.todos.length} 项待办`);
    if (aiStates.length) metaParts.push(aiStates.join(" · "));
    meta.textContent = metaParts.join(" · ");
    titleWrap.append(title, meta);
    const badge = document.createElement("span");
    badge.className = `voice-inbox-status is-${item.status}`;
    badge.textContent = item.textDeleted
      ? "文本已删除"
      : item.audioDeleted
        ? "音频已删除"
        : core.statusLabel(item.status);
    top.append(titleWrap, badge);
    card.appendChild(top);

    if (item.status === "failed" && item.error && !item.textDeleted) {
      const error = document.createElement("div");
      error.className = "voice-inbox-error";
      error.textContent = item.error;
      card.appendChild(error);
    }
    if (item.status === "done") {
      const rawTranscript = core.itemTranscript(item);
      if (rawTranscript) {
        this.appendCollapsiblePreview(card, "转写内容", rawTranscript);
      }
      if (item.polishedText) {
        this.appendCollapsiblePreview(
          card,
          "AI 润色",
          item.polishedText,
          "voice-inbox-polish-preview"
        );
      }
    }
    if (item.summaryOwner !== false && item.meetingSummary) {
      this.appendCollapsiblePreview(
        card,
        "会议纪要",
        item.meetingSummary,
        "voice-inbox-summary-preview"
      );
    }

    const actions = document.createElement("div");
    actions.className = "voice-inbox-item-actions";
    if (item.status === "failed" && !item.audioDeleted) {
      actions.appendChild(createButton("重试", () => this.plugin.retryItem(item.id), { icon: "rotate-ccw", secondary: true }));
    }
    if (item.textDeleted && !item.audioDeleted) {
      actions.appendChild(
        createButton("重新转写", () => this.plugin.retryItem(item.id), {
          icon: "rotate-ccw",
          secondary: true
        })
      );
    }
    if (item.status === "done" && item.transcript) {
      actions.appendChild(
        createButton(
          item.polishedText ? "重新润色" : "AI 润色",
          () => this.plugin.polishItem(item.id),
          {
            icon: "sparkles",
            secondary: true,
            disabled: item.polishStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.titleStatus === "processing" ? "标题生成中" : "生成标题",
          () => this.plugin.generateTitle(item.id),
          {
            icon: "type",
            secondary: true,
            disabled: item.titleStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.summaryOwner !== false && item.meetingSummary ? "重新生成纪要" : "生成会议纪要",
          () =>
            item.sessionId
              ? this.plugin.summarizeSession(item.sessionId)
              : this.plugin.summarizeItem(item.id),
          {
            icon: "notebook-pen",
            secondary: true,
            disabled: item.summaryStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.speakerStatus === "processing"
            ? "识别说话人中"
            : item.speakerTranscript
              ? "重新识别说话人"
              : "识别说话人",
          () => this.plugin.diarizeItem(item.id),
          {
            icon: "users",
            secondary: true,
            disabled: item.speakerStatus === "processing" || item.audioDeleted
          }
        )
      );
      actions.appendChild(
        createButton(
          item.todos?.length ? "更新待办" : "提取待办",
          () => this.plugin.extractTodos(item.id),
          { icon: "list-checks", secondary: true }
        )
      );
    }
    actions.appendChild(
      createButton(
        "打开笔记",
        () => this.openNote(item),
        { icon: "file-text", secondary: true }
      )
    );
    if (item.status !== "processing") {
      const remove = createButton(
        "删除",
        () => this.plugin.deleteQueueItem(item.id),
        { icon: "trash-2", secondary: true, title: "选择删除录音、删除文本或全部删除" }
      );
      remove.classList.add("voice-inbox-danger-button");
      actions.appendChild(remove);
    }
    card.appendChild(actions);
    return card;
  }

  async openNote(item) {
    const file = this.plugin.app.vault.getAbstractFileByPath(normalizePath(item.notePath));
    if (file instanceof TFile) {
      await this.plugin.app.workspace.getLeaf(true).openFile(file);
    } else {
      new Notice(`声笺：找不到笔记 ${item.notePath}`);
    }
  }
}

class VoiceInboxListView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.selectedId = null;
    this.filterText = "";
    this.dateFilter = "all";
    this.customStartDate = "";
    this.customEndDate = "";
    this.selectedTags = new Set();
    this.filtersOpen = false;
    this.batchMode = false;
    this.checkedIds = new Set();
    this.collapsedSections = new Set();
  }

  getViewType() {
    return LIST_VIEW_TYPE;
  }

  getDisplayText() {
    return "声笺录音列表";
  }

  getIcon() {
    return "list";
  }

  async onOpen() {
    this.render();
  }

  refresh() {
    this.render();
  }

  updateLiveSession() {
    const recording = this.plugin.recording;
    const card = this.contentEl.querySelector(".voice-inbox-list-live");
    if (!recording) {
      if (card) this.render();
      return;
    }
    if (!card) {
      this.render();
      return;
    }
    const enabled = Boolean(recording.liveEnabled);
    const state = card.querySelector(".voice-inbox-list-live-state");
    if (state) {
      state.textContent = enabled ? recordingLivePreviewState(recording) : "已关闭";
      state.classList.toggle("is-processing", enabled && recording.livePending > 0);
      state.classList.toggle(
        "is-updating",
        enabled && recording.livePending === 0 && Boolean(recording.liveTranscript)
      );
    }
    const toggle = card.querySelector(".voice-inbox-list-live-toggle");
    if (toggle) {
      toggle.textContent = enabled ? "关闭实时转写" : "开启实时转写";
      toggle.title = enabled
        ? "关闭实时转写，主录音仍会连续保存"
        : "在不中断主录音的情况下开始实时转写";
    }
    const text = card.querySelector(".voice-inbox-list-live-text");
    if (text) {
      const content = enabled
        ? recordingLivePreviewText(recording)
        : "实时转写已关闭，主录音仍在继续。点击“开启实时转写”可随时恢复。";
      if (text.textContent !== content) {
        text.textContent = content;
        text.scrollTop = text.scrollHeight;
      }
    }
    card.classList.toggle("is-processing", enabled && recording.livePending > 0);
    card.title = enabled ? recording.liveError || "" : "";
  }

  buildListLivePreview(recording) {
    const card = document.createElement("section");
    card.className = "voice-inbox-list-live";
    card.setAttribute("aria-label", "当前录音的实时转写");
    const enabled = Boolean(recording.liveEnabled);
    card.classList.toggle("is-processing", enabled && recording.livePending > 0);
    card.title = enabled ? recording.liveError || "" : "";

    const head = document.createElement("div");
    head.className = "voice-inbox-list-live-head";
    const label = document.createElement("span");
    label.className = "voice-inbox-list-live-label";
    label.textContent = enabled ? "边录边转 · 实时文字" : "实时转写";
    const state = document.createElement("span");
    state.className = "voice-inbox-list-live-state";
    state.textContent = enabled ? recordingLivePreviewState(recording) : "已关闭";
    state.classList.toggle("is-processing", enabled && recording.livePending > 0);
    state.classList.toggle(
      "is-updating",
      enabled && recording.livePending === 0 && Boolean(recording.liveTranscript)
    );
    const controls = document.createElement("span");
    controls.className = "voice-inbox-list-live-controls";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "voice-inbox-list-live-open voice-inbox-list-live-toggle";
    toggle.textContent = enabled ? "关闭实时转写" : "开启实时转写";
    toggle.title = enabled
      ? "关闭实时转写，主录音仍会连续保存"
      : "在不中断主录音的情况下开始实时转写";
    toggle.addEventListener("click", () => {
      const current = this.plugin.recording;
      if (!current) return;
      void this.plugin.setRecordingLiveTranscription(!current.liveEnabled);
    });
    const open = document.createElement("button");
    open.type = "button";
    open.className = "voice-inbox-list-live-open";
    open.textContent = "查看全部";
    open.title = "打开录音台查看完整实时文字";
    open.addEventListener("click", () => void this.plugin.activateView());
    controls.append(toggle, open);
    head.append(label, state, controls);

    const text = document.createElement("div");
    text.className = "voice-inbox-list-live-text";
    text.textContent = enabled
      ? recordingLivePreviewText(recording)
      : "实时转写已关闭，主录音仍在继续。点击“开启实时转写”可随时恢复。";
    text.tabIndex = 0;
    text.scrollTop = text.scrollHeight;
    card.append(head, text);
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => {
        if (text.isConnected) text.scrollTop = text.scrollHeight;
      });
    }
    return card;
  }

  matchesFilter(item, keyword) {
    if (!keyword) return true;
    const haystack = [
      item.title,
      item.liveTitle,
      item.transcript,
      item.polishedText,
      item.meetingSummary,
      item.createdAtLabel,
      ...(Array.isArray(item.tags) ? item.tags : [])
    ]
      .filter(Boolean)
      .join("\n")
      .toLowerCase();
    return haystack.includes(keyword);
  }

  selectItem(id) {
    this.selectedId = id;
    this.render();
  }

  collectAvailableTags(items) {
    const tags = new Map();
    for (const item of items) {
      for (const tag of core.normalizeRecordingTags(item.tags)) {
        const key = tag.toLowerCase();
        if (!tags.has(key)) tags.set(key, tag);
      }
    }
    for (const tag of this.selectedTags) {
      const key = String(tag || "").toLowerCase();
      if (key && !tags.has(key)) tags.set(key, tag);
    }
    return [...tags.values()].sort((left, right) =>
      left.localeCompare(right, "zh-Hans-CN")
    );
  }

  toggleTagFilter(tag) {
    const key = String(tag || "").toLowerCase();
    const existing = [...this.selectedTags].find(
      (candidate) => candidate.toLowerCase() === key
    );
    if (existing) this.selectedTags.delete(existing);
    else if (key) this.selectedTags.add(tag);
    this.checkedIds.clear();
    this.render();
  }

  renderListFilters(listPane, availableTags) {
    const filters = document.createElement("div");
    filters.className = "voice-inbox-list-filters";

    const dateRow = document.createElement("div");
    dateRow.className = "voice-inbox-filter-row";
    const dateLabel = document.createElement("span");
    dateLabel.className = "voice-inbox-filter-label";
    dateLabel.textContent = "时间";
    const dateSelect = document.createElement("select");
    dateSelect.className = "voice-inbox-filter-select";
    dateSelect.setAttribute("aria-label", "按录音时间筛选");
    for (const [value, label] of [
      ["all", "全部时间"],
      ["today", "今天"],
      ["week", "本周"],
      ["month", "本月"],
      ["custom", "自定义时间段"]
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      dateSelect.appendChild(option);
    }
    dateSelect.value = this.dateFilter;
    dateSelect.addEventListener("change", () => {
      this.dateFilter = dateSelect.value;
      this.checkedIds.clear();
      this.render();
    });
    dateRow.append(dateLabel, dateSelect);
    const hasActiveFilter =
      this.dateFilter !== "all" ||
      Boolean(this.filterText.trim()) ||
      this.selectedTags.size > 0 ||
      Boolean(this.customStartDate || this.customEndDate);
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "voice-inbox-filter-clear";
    clear.textContent = "清空筛选";
    clear.hidden = !hasActiveFilter;
    clear.addEventListener("click", () => {
      this.dateFilter = "all";
      this.customStartDate = "";
      this.customEndDate = "";
      this.filterText = "";
      this.selectedTags.clear();
      this.checkedIds.clear();
      this.render();
    });
    dateRow.appendChild(clear);
    filters.appendChild(dateRow);

    if (this.dateFilter === "custom") {
      const customRow = document.createElement("div");
      customRow.className = "voice-inbox-filter-row voice-inbox-filter-custom";
      const startInput = document.createElement("input");
      startInput.type = "date";
      startInput.className = "voice-inbox-filter-date";
      startInput.setAttribute("aria-label", "开始日期");
      startInput.value = this.customStartDate;
      startInput.addEventListener("change", () => {
        this.customStartDate = startInput.value;
        this.checkedIds.clear();
        this.render();
      });
      const separator = document.createElement("span");
      separator.className = "voice-inbox-filter-separator";
      separator.textContent = "至";
      const endInput = document.createElement("input");
      endInput.type = "date";
      endInput.className = "voice-inbox-filter-date";
      endInput.setAttribute("aria-label", "结束日期");
      endInput.value = this.customEndDate;
      endInput.addEventListener("change", () => {
        this.customEndDate = endInput.value;
        this.checkedIds.clear();
        this.render();
      });
      customRow.append(startInput, separator, endInput);
      filters.appendChild(customRow);
    }

    const tagHead = document.createElement("div");
    tagHead.className = "voice-inbox-filter-tag-head";
    const tagLabel = document.createElement("span");
    tagLabel.className = "voice-inbox-filter-label";
    tagLabel.textContent = "标签";
    const tagHint = document.createElement("span");
    tagHint.className = "voice-inbox-filter-hint";
    tagHint.textContent = this.selectedTags.size
      ? `已选 ${this.selectedTags.size} 个（需全部包含）`
      : "可多选";
    tagHead.append(tagLabel, tagHint);
    filters.appendChild(tagHead);

    const tagChips = document.createElement("div");
    tagChips.className = "voice-inbox-filter-tags";
    if (!availableTags.length) {
      const emptyTags = document.createElement("span");
      emptyTags.className = "voice-inbox-filter-empty";
      emptyTags.textContent = "给录音添加标签后可在这里筛选。";
      tagChips.appendChild(emptyTags);
    } else {
      for (const tag of availableTags) {
        const active = [...this.selectedTags].some(
          (candidate) => candidate.toLowerCase() === tag.toLowerCase()
        );
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `voice-inbox-filter-tag${active ? " is-active" : ""}`;
        chip.textContent = tag;
        chip.title = active ? `取消筛选“${tag}”` : `筛选包含“${tag}”的录音`;
        chip.setAttribute("aria-pressed", String(active));
        chip.addEventListener("click", () => this.toggleTagFilter(tag));
        tagChips.appendChild(chip);
      }
    }
    filters.appendChild(tagChips);
    listPane.appendChild(filters);
  }

  renderBatchBar(filtered) {
    const bar = document.createElement("div");
    bar.className = "voice-inbox-batch-bar";
    const selectable = filtered.filter((item) => item.status !== "processing");
    const allSelected =
      selectable.length > 0 && selectable.every((item) => this.checkedIds.has(item.id));
    const selectAllLabel = document.createElement("label");
    selectAllLabel.className = "voice-inbox-batch-select-all";
    const selectAll = document.createElement("input");
    selectAll.type = "checkbox";
    selectAll.checked = allSelected;
    selectAll.disabled = !selectable.length;
    selectAll.addEventListener("change", () => {
      for (const item of selectable) {
        if (selectAll.checked) this.checkedIds.add(item.id);
        else this.checkedIds.delete(item.id);
      }
      this.render();
    });
    const selectAllText = document.createElement("span");
    selectAllText.textContent = allSelected ? "取消全选当前结果" : "全选当前结果";
    selectAllLabel.append(selectAll, selectAllText);
    const selectedCount = document.createElement("span");
    selectedCount.className = "voice-inbox-batch-count";
    selectedCount.textContent = `已选 ${this.checkedIds.size}`;
    const remove = createButton(
      `删除所选${this.checkedIds.size ? `（${this.checkedIds.size}）` : ""}`,
      () => void this.deleteCheckedItems(),
      {
        icon: "trash-2",
        secondary: true,
        disabled: this.checkedIds.size === 0,
        title: "选择删除录音、删除文本或全部删除"
      }
    );
    remove.classList.add("voice-inbox-danger-button");
    bar.append(selectAllLabel, selectedCount, remove);
    return bar;
  }

  async deleteCheckedItems() {
    const ids = [...this.checkedIds];
    if (!ids.length) return;
    const result = await this.plugin.deleteQueueItems(ids);
    if (result?.cancelled) return;
    this.checkedIds.clear();
    if (!this.plugin.queue.length) this.batchMode = false;
    this.render();
  }

  renderTagEditor(item) {
    const tags = core.normalizeRecordingTags(item.tags);
    const editor = document.createElement("div");
    editor.className = "voice-inbox-tag-editor";
    const title = document.createElement("span");
    title.className = "voice-inbox-tag-editor-label";
    title.textContent = "标签";
    const chips = document.createElement("div");
    chips.className = "voice-inbox-tag-chips";
    const commit = (nextTags) => {
      void this.plugin.updateRecordingTags(item.id, nextTags);
    };
    if (!tags.length) {
      const empty = document.createElement("span");
      empty.className = "voice-inbox-tag-editor-empty";
      empty.textContent = "暂无标签，可添加项目名称或会议类型。";
      chips.appendChild(empty);
    } else {
      for (const tag of tags) {
        const chip = document.createElement("span");
        chip.className = "voice-inbox-tag-chip";
        const text = document.createElement("span");
        text.textContent = tag;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "voice-inbox-tag-remove";
        remove.textContent = "×";
        remove.title = `移除标签“${tag}”`;
        remove.setAttribute("aria-label", `移除标签${tag}`);
        remove.addEventListener("click", () => {
          commit(tags.filter((candidate) => candidate !== tag));
        });
        chip.append(text, remove);
        chips.appendChild(chip);
      }
    }
    const form = document.createElement("form");
    form.className = "voice-inbox-tag-add-form";
    const suggestions = new Map();
    for (const raw of [
      ...core.RECORDING_TAG_SUGGESTIONS,
      ...this.plugin.queue.flatMap((candidate) => core.normalizeRecordingTags(candidate.tags))
    ]) {
      for (const tag of core.normalizeRecordingTags([raw])) {
        if (!suggestions.has(tag.toLowerCase())) suggestions.set(tag.toLowerCase(), tag);
      }
    }
    const listId = `voice-inbox-tag-suggestions-${String(item.id).replace(/[^a-z0-9_-]/gi, "-")}`;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "voice-inbox-tag-input";
    input.placeholder = "输入项目名称或会议类型，例如：项目A、周会";
    input.maxLength = 60;
    input.setAttribute("list", listId);
    input.setAttribute("aria-label", "添加录音标签");
    const datalist = document.createElement("datalist");
    datalist.id = listId;
    for (const tag of suggestions.values()) {
      const option = document.createElement("option");
      option.value = tag;
      datalist.appendChild(option);
    }
    const addButton = document.createElement("button");
    addButton.type = "submit";
    addButton.className = "voice-inbox-tag-add-button";
    addButton.textContent = "添加";
    form.append(input, addButton, datalist);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const added = core.normalizeRecordingTags(input.value);
      if (!added.length) return;
      const next = core.normalizeRecordingTags([...tags, ...added]);
      input.value = "";
      if (next.length !== tags.length) commit(next);
    });
    editor.append(title, chips, form);

    const quick = document.createElement("div");
    quick.className = "voice-inbox-tag-presets";
    for (const preset of core.RECORDING_TAG_SUGGESTIONS) {
      if (tags.some((tag) => tag.toLowerCase() === preset.toLowerCase())) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "voice-inbox-tag-preset";
      button.textContent = `+ ${preset}`;
      button.addEventListener("click", () => commit([...tags, preset]));
      quick.appendChild(button);
    }
    if (quick.childElementCount) editor.appendChild(quick);
    return editor;
  }

  render() {
    const root = this.contentEl;
    root.replaceChildren();
    root.addClass("voice-inbox-list-view");

    const shell = document.createElement("div");
    shell.className = "voice-inbox-list-shell";

    const allItems = [...this.plugin.queue].sort(
      (left, right) => (right.createdAt || 0) - (left.createdAt || 0)
    );
    const keyword = this.filterText.trim().toLowerCase();
    const listMode = this.plugin.settings.recentListMode === "notes" ? "notes" : "clips";
    const grouped =
      listMode === "notes"
        ? allItems.filter((item, index) => {
            const noteKey = normalizePath(item.notePath || item.id);
            return allItems.findIndex((candidate) => normalizePath(candidate.notePath || candidate.id) === noteKey) === index;
          })
        : allItems;
    const dateRange = core.dateRangeForPreset(
      this.dateFilter,
      new Date(),
      this.customStartDate,
      this.customEndDate
    );
    const tagFilter = [...this.selectedTags];
    const filtered = grouped.filter(
      (item) =>
        this.matchesFilter(item, keyword) &&
        core.isTimestampInDateRange(item.createdAt, dateRange) &&
        core.matchesRecordingTags(item.tags, tagFilter)
    );
    const filteredIds = new Set(filtered.map((item) => item.id));
    this.checkedIds = new Set([...this.checkedIds].filter((id) => filteredIds.has(id)));
    const availableTags = this.collectAvailableTags(grouped);
    if (!this.selectedId || !allItems.some((item) => item.id === this.selectedId)) {
      this.selectedId = filtered[0]?.id || grouped[0]?.id || allItems[0]?.id || null;
    } else if (filtered.length && !filtered.some((item) => item.id === this.selectedId)) {
      this.selectedId = filtered[0].id;
    }
    const selected = filtered.find((item) => item.id === this.selectedId) || null;

    const listPane = document.createElement("aside");
    listPane.className = "voice-inbox-list-pane";
    const paneHead = document.createElement("div");
    paneHead.className = "voice-inbox-list-pane-head";
    const headingWrap = document.createElement("div");
    headingWrap.className = "voice-inbox-list-heading-wrap";
    const heading = document.createElement("h2");
    heading.className = "voice-inbox-list-heading";
    heading.textContent = "录音列表";
    const count = document.createElement("span");
    count.className = "voice-inbox-count";
    count.textContent =
      filtered.length === grouped.length
        ? String(grouped.length)
        : `${filtered.length}/${grouped.length}`;
    headingWrap.append(heading, count);
    const paneActions = document.createElement("div");
    paneActions.className = "voice-inbox-list-pane-actions";
    const appliedFilterCount = (dateRange ? 1 : 0) + this.selectedTags.size;
    const filterButton = document.createElement("button");
    filterButton.type = "button";
    filterButton.className = `clickable-icon voice-inbox-list-icon-button${
      this.filtersOpen || appliedFilterCount > 0 ? " is-active" : ""
    }`;
    filterButton.title = this.filtersOpen
      ? "隐藏时间和标签筛选"
      : appliedFilterCount > 0
        ? `显示筛选（已启用 ${appliedFilterCount} 项）`
        : "显示时间和标签筛选";
    filterButton.setAttribute("aria-label", filterButton.title);
    filterButton.setAttribute("aria-expanded", String(this.filtersOpen));
    setIcon(filterButton, "filter");
    filterButton.addEventListener("click", () => {
      this.filtersOpen = !this.filtersOpen;
      this.render();
    });
    const batchButton = document.createElement("button");
    batchButton.type = "button";
    batchButton.className = `clickable-icon voice-inbox-list-icon-button${this.batchMode ? " is-active" : ""}`;
    batchButton.title = this.batchMode ? "退出批量选择" : "批量选择";
    batchButton.setAttribute("aria-label", this.batchMode ? "退出批量选择" : "批量选择");
    batchButton.setAttribute("aria-pressed", String(this.batchMode));
    setIcon(batchButton, this.batchMode ? "x" : "list-checks");
    batchButton.addEventListener("click", () => {
      this.batchMode = !this.batchMode;
      if (!this.batchMode) this.checkedIds.clear();
      this.render();
    });
    const recorderButton = document.createElement("button");
    recorderButton.type = "button";
    recorderButton.className = "clickable-icon voice-inbox-list-icon-button";
    recorderButton.title = "打开声笺录音台";
    recorderButton.setAttribute("aria-label", "打开声笺录音台");
    setIcon(recorderButton, "mic");
    recorderButton.addEventListener("click", () => void this.plugin.activateView());
    paneActions.append(filterButton, batchButton, recorderButton);
    paneHead.append(headingWrap, paneActions);
    listPane.appendChild(paneHead);

    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "voice-inbox-list-search";
    searchInput.placeholder = "搜索标题或内容…";
    searchInput.value = this.filterText;
    searchInput.addEventListener("input", () => {
      this.filterText = searchInput.value;
      this.render();
      const nextInput = this.contentEl.querySelector(".voice-inbox-list-search");
      if (nextInput) {
        nextInput.focus();
        const length = nextInput.value.length;
        nextInput.setSelectionRange(length, length);
      }
    });
    listPane.appendChild(searchInput);
    const recordingActive = Boolean(this.plugin.recording);
    const recordBar = document.createElement("div");
    recordBar.className = "voice-inbox-list-record-bar";
    const recordButton = createButton(
      recordingActive ? "正在录音 · 返回录音台" : "开始录音",
      async () => {
        if (this.plugin.recording) {
          void this.plugin.activateView();
          return;
        }
        await this.plugin.startRecording();
        if (this.plugin.recording) void this.plugin.activateView();
      },
      {
        icon: "mic",
        title: recordingActive
          ? "打开录音台查看当前录音和实时文字"
          : "立即开始一条新录音"
      }
    );
    recordButton.classList.add("voice-inbox-list-record-button");
    if (recordingActive) recordButton.classList.add("is-recording");
    recordBar.appendChild(recordButton);
    listPane.appendChild(recordBar);
    if (recordingActive) {
      listPane.appendChild(this.buildListLivePreview(this.plugin.recording));
    }
    if (this.filtersOpen) this.renderListFilters(listPane, availableTags);
    if (this.batchMode) listPane.appendChild(this.renderBatchBar(filtered));

    const itemsBox = document.createElement("div");
    itemsBox.className = "voice-inbox-list-items";
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "voice-inbox-list-empty";
      empty.textContent = grouped.length
        ? "没有符合当前筛选条件的录音。"
        : "还没有录音。点击右上角麦克风打开录音台开始录音。";
      itemsBox.appendChild(empty);
    } else {
      for (const item of filtered) {
        const row = document.createElement("button");
        row.type = "button";
        const checked = this.batchMode && this.checkedIds.has(item.id);
        row.className = [
          "voice-inbox-list-item",
          item.id === this.selectedId ? "is-selected" : "",
          this.batchMode ? "is-batch-mode" : "",
          checked ? "is-batch-selected" : ""
        ]
          .filter(Boolean)
          .join(" ");
        if (this.batchMode) row.setAttribute("aria-pressed", String(checked));
        const rowTop = document.createElement("div");
        rowTop.className = "voice-inbox-list-item-top";
        if (this.batchMode) {
          const check = document.createElement("span");
          check.className = "voice-inbox-batch-check";
          setIcon(check, checked ? "check-square" : "square");
          check.setAttribute("aria-hidden", "true");
          rowTop.appendChild(check);
        }
        const rowTitle = document.createElement("div");
        rowTitle.className = "voice-inbox-list-item-title";
        const audioFileName = basenameOf(item.audioPath);
        const listTitle =
          this.plugin.settings.recentClipTitleMode === "filename"
            ? audioFileName
            : item.title || audioFileName;
        rowTitle.textContent = listTitle;
        rowTitle.title = listTitle;
        const rowDuration = document.createElement("div");
        rowDuration.className = "voice-inbox-list-item-duration";
        rowDuration.textContent =
          Number(item.durationMs) > 0 ? core.formatDurationMs(item.durationMs) : "--:--";
        rowTop.append(rowTitle, rowDuration);
        const rowBottom = document.createElement("div");
        rowBottom.className = "voice-inbox-list-item-bottom";
        const rowDate = document.createElement("span");
        rowDate.className = "voice-inbox-list-item-date";
        rowDate.textContent = item.createdAtLabel || "";
        rowBottom.appendChild(rowDate);
        if (item.status !== "done" || item.textDeleted || item.audioDeleted) {
          const badge = document.createElement("span");
          badge.className = `voice-inbox-status is-${item.status}`;
          badge.textContent =
            item.textDeleted && item.audioDeleted
              ? "录音和文本已删除"
              : item.textDeleted
                ? "文本已删除"
                : item.audioDeleted
                  ? "音频已删除"
                  : core.statusLabel(item.status);
          rowBottom.appendChild(badge);
        }
        row.append(rowTop, rowBottom);
        const itemTags = core.normalizeRecordingTags(item.tags);
        if (itemTags.length) {
          const tagsRow = document.createElement("div");
          tagsRow.className = "voice-inbox-list-item-tags";
          for (const tag of itemTags.slice(0, 4)) {
            const tagBadge = document.createElement("span");
            tagBadge.className = "voice-inbox-list-item-tag";
            tagBadge.textContent = tag;
            tagsRow.appendChild(tagBadge);
          }
          if (itemTags.length > 4) {
            const more = document.createElement("span");
            more.className = "voice-inbox-list-item-tag is-more";
            more.textContent = `+${itemTags.length - 4}`;
            tagsRow.appendChild(more);
          }
          row.appendChild(tagsRow);
        }
        row.addEventListener("click", () => {
          if (!this.batchMode) {
            this.selectItem(item.id);
            return;
          }
          if (item.status === "processing") {
            new Notice("声笺：正在转写的任务不能选中删除，请等待完成。");
            return;
          }
          if (this.checkedIds.has(item.id)) this.checkedIds.delete(item.id);
          else this.checkedIds.add(item.id);
          this.render();
        });
        itemsBox.appendChild(row);
      }
    }
    listPane.appendChild(itemsBox);
    shell.appendChild(listPane);

    const detail = document.createElement("main");
    detail.className = "voice-inbox-list-detail";
    if (!selected) {
      const empty = document.createElement("div");
      empty.className = "voice-inbox-list-detail-empty";
      const titleEl = document.createElement("div");
      titleEl.className = "voice-inbox-list-detail-empty-title";
      titleEl.textContent = "还没有可查看的录音";
      const hint = document.createElement("p");
      hint.textContent =
        "从声笺录音台开始录音，或在命令面板执行“将当前音频文件加入转写队列”，录音会出现在这里。";
      const openRecorder = createButton("打开声笺录音台", () => this.plugin.activateView(), {
        icon: "mic"
      });
      empty.append(titleEl, hint, openRecorder);
      detail.appendChild(empty);
    } else {
      detail.appendChild(this.renderDetail(selected));
    }
    shell.appendChild(detail);

    root.appendChild(shell);
    void this.plugin.probeMissingDurations();
  }

  buildDetailSection(label, content, options = {}) {
    if (!this.collapsedSections) this.collapsedSections = new Set();
    const sectionKey = String(options.key || label);
    const isCollapsed = this.collapsedSections.has(sectionKey);
    const section = document.createElement("section");
    section.className = ["voice-inbox-detail-section", options.modifier || ""]
      .filter(Boolean)
      .join(" ");
    if (isCollapsed) section.classList.add("is-collapsed");
    const head = document.createElement("button");
    head.type = "button";
    head.className = "voice-inbox-detail-section-head";
    head.setAttribute("aria-expanded", String(!isCollapsed));
    head.title = isCollapsed ? `展开${label}` : `收起${label}`;
    const icon = document.createElement("span");
    icon.className = "voice-inbox-detail-section-icon";
    setIcon(icon, options.iconName || "file-text");
    const title = document.createElement("span");
    title.className = "voice-inbox-detail-section-title";
    title.textContent = label;
    const chevron = document.createElement("span");
    chevron.className = "voice-inbox-detail-section-chevron";
    setIcon(chevron, isCollapsed ? "chevron-right" : "chevron-down");
    head.append(icon, title, chevron);
    const body = document.createElement("div");
    body.className = "voice-inbox-detail-section-body";
    const text = String(content || "").trim();
    if (typeof options.renderBody === "function") {
      body.classList.add("has-structured-content");
      if (text) {
        const preview = document.createElement("div");
        preview.className = "voice-inbox-detail-section-preview";
        preview.textContent = text;
        body.appendChild(preview);
      }
      options.renderBody(body, text);
      if (!text) body.classList.add("is-empty");
    } else if (text) {
      body.textContent = text;
    } else {
      body.textContent = options.emptyText || "暂无内容";
      body.classList.add("is-empty");
    }
    head.addEventListener("click", () => {
      const collapsed = !this.collapsedSections.has(sectionKey);
      if (collapsed) this.collapsedSections.add(sectionKey);
      else this.collapsedSections.delete(sectionKey);
      section.classList.toggle("is-collapsed", collapsed);
      head.setAttribute("aria-expanded", String(!collapsed));
      head.title = collapsed ? `展开${label}` : `收起${label}`;
      setIcon(chevron, collapsed ? "chevron-right" : "chevron-down");
    });
    section.append(head, body);
    return section;
  }

  promptRenameSpeaker(item, currentLabel, occurrenceIndex = null) {
    if (typeof document === "undefined" || !document.body) return;
    const individual = occurrenceIndex !== null && occurrenceIndex !== undefined;
    document.querySelector(".voice-inbox-speaker-dialog-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "voice-inbox-speaker-dialog-overlay";
    const dialog = document.createElement("form");
    dialog.className = "voice-inbox-speaker-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", individual ? "单独修改说话人" : "批量修改说话人");

    const title = document.createElement("h3");
    title.textContent = individual ? "单独修改说话人" : "批量修改说话人";
    const description = document.createElement("p");
    description.textContent = individual
      ? `只修改当前段落中的“${currentLabel}”，其他同名标签保持不变。`
      : `所有“${currentLabel}”都会统一替换为新名称。`;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "voice-inbox-speaker-dialog-input";
    input.maxLength = 30;
    input.placeholder = "输入新名称，例如：张三";
    input.setAttribute("aria-label", "新的说话人名称");
    const error = document.createElement("div");
    error.className = "voice-inbox-speaker-dialog-error";
    error.hidden = true;
    const actions = document.createElement("div");
    actions.className = "voice-inbox-speaker-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "voice-inbox-speaker-dialog-cancel";
    cancel.textContent = "取消";
    const confirm = document.createElement("button");
    confirm.type = "submit";
    confirm.className = "voice-inbox-speaker-dialog-confirm";
    confirm.textContent = "确定";
    actions.append(cancel, confirm);
    dialog.append(title, description, input, error, actions);

    const close = () => overlay.remove();
    cancel.addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    });
    input.addEventListener("input", () => {
      error.hidden = true;
    });
    dialog.addEventListener("submit", (event) => {
      event.preventDefault();
      const toLabel = core.normalizeSpeakerName(input.value);
      if (!toLabel) {
        error.textContent = "请输入有效的说话人名称。";
        error.hidden = false;
        input.focus();
        return;
      }
      close();
      void this.plugin.renamePolishedSpeaker(item.id, {
        fromLabel: currentLabel,
        toLabel,
        occurrenceIndex: individual ? occurrenceIndex : undefined
      });
    });
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    input.focus();
  }

  promptEditRecordingTitle(item) {
    if (typeof document === "undefined" || !document.body) return;
    document.querySelector(".voice-inbox-speaker-dialog-overlay")?.remove();
    const currentTitle = item.sessionId
      ? item.liveTitle ||
        String(item.title || "").replace(/\s*·\s*第\s*\d+\s*段$/, "") ||
        item.title ||
        ""
      : item.title || "";

    const overlay = document.createElement("div");
    overlay.className = "voice-inbox-speaker-dialog-overlay";
    const dialog = document.createElement("form");
    dialog.className = "voice-inbox-speaker-dialog voice-inbox-title-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "修改录音标题");

    const title = document.createElement("h3");
    title.textContent = "修改录音标题";
    const description = document.createElement("p");
    description.textContent =
      "修改后会同步更新录音列表、右侧转写队列和笔记标题，不会改动笔记文件名。";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "voice-inbox-speaker-dialog-input";
    input.maxLength = 80;
    input.value = currentTitle;
    input.placeholder = "输入新的录音标题";
    input.setAttribute("aria-label", "新的录音标题");
    const error = document.createElement("div");
    error.className = "voice-inbox-speaker-dialog-error";
    error.hidden = true;
    const actions = document.createElement("div");
    actions.className = "voice-inbox-speaker-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "voice-inbox-speaker-dialog-cancel";
    cancel.textContent = "取消";
    const confirm = document.createElement("button");
    confirm.type = "submit";
    confirm.className = "voice-inbox-speaker-dialog-confirm";
    confirm.textContent = "保存";
    actions.append(cancel, confirm);
    dialog.append(title, description, input, error, actions);

    const close = () => overlay.remove();
    cancel.addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    });
    input.addEventListener("input", () => {
      error.hidden = true;
    });
    dialog.addEventListener("submit", (event) => {
      event.preventDefault();
      const raw = input.value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
      if (!core.sanitizeFileName(raw, "")) {
        error.textContent = "请输入有效的录音标题。";
        error.hidden = false;
        input.focus();
        return;
      }
      close();
      void this.plugin.renameRecordingTitle(item.id, raw);
    });
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    input.focus();
    input.select();
  }

  renderPolishedSpeakerBody(body, item) {
    const text = String(item.polishedText || "");
    const knownLabels = Array.isArray(item.customSpeakerNames) ? item.customSpeakerNames : [];
    const speakerNames = core.polishedSpeakerNames(text, knownLabels);
    const editor = document.createElement("div");
    editor.className = "voice-inbox-speaker-editor";
    if (!speakerNames.length) {
      editor.textContent = text;
      body.appendChild(editor);
      return;
    }

    const toolbar = document.createElement("div");
    toolbar.className = "voice-inbox-speaker-toolbar";
    const hint = document.createElement("div");
    hint.className = "voice-inbox-speaker-hint";
    hint.textContent = "点击姓名批量改名；点击正文中的标签可单独修改这一处。";
    const chips = document.createElement("div");
    chips.className = "voice-inbox-speaker-chips";
    for (const { label, count } of speakerNames) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "voice-inbox-speaker-chip";
      chip.dataset.speaker = label;
      chip.title = `将全部“${label}”统一修改为新名称`;
      chip.setAttribute("aria-label", `批量修改所有${label}`);
      const name = document.createElement("span");
      name.textContent = label;
      const amount = document.createElement("span");
      amount.className = "voice-inbox-speaker-chip-count";
      amount.textContent = `×${count}`;
      chip.append(name, amount);
      chip.addEventListener("click", () => this.promptRenameSpeaker(item, label));
      chips.appendChild(chip);
    }
    toolbar.append(hint, chips);

    const content = document.createElement("div");
    content.className = "voice-inbox-polished-lines";
    for (const line of core.polishedSpeakerLines(text, knownLabels)) {
      const row = document.createElement("div");
      row.className = "voice-inbox-polished-line";
      if (line.kind !== "speaker") {
        row.classList.add("is-text");
        if (!line.text) row.classList.add("is-blank");
        row.textContent = line.text;
        content.appendChild(row);
        continue;
      }
      row.classList.add("is-speaker");
      if (line.indent) {
        const indent = document.createElement("span");
        indent.className = "voice-inbox-polished-indent";
        indent.textContent = line.indent;
        row.appendChild(indent);
      }
      const label = document.createElement("button");
      label.type = "button";
      label.className = "voice-inbox-speaker-inline";
      label.dataset.speakerOccurrence = String(line.occurrence);
      label.textContent = line.label;
      label.title = `仅修改这一处“${line.label}”`;
      label.setAttribute("aria-label", `单独修改这一处${line.label}`);
      label.addEventListener("click", () =>
        this.promptRenameSpeaker(item, line.label, line.occurrence)
      );
      const separator = document.createElement("span");
      separator.className = "voice-inbox-speaker-separator";
      separator.textContent = line.separator;
      const lineContent = document.createElement("span");
      lineContent.className = "voice-inbox-polished-line-content";
      lineContent.textContent = line.content;
      row.append(label, separator, lineContent);
      content.appendChild(row);
    }
    editor.append(toolbar, content);
    body.appendChild(editor);
  }

  formatPlaybackTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remaining = total % 60;
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
    }
    return `${minutes}:${String(remaining).padStart(2, "0")}`;
  }

  buildAudioPlayer(item, audioSource) {
    const audioCard = document.createElement("div");
    audioCard.className = "voice-inbox-detail-audio-card";
    if (!audioSource) {
      const missing = document.createElement("div");
      missing.className = "voice-inbox-detail-audio-missing";
      missing.textContent = item.audioDeleted
        ? "录音文件已删除，文本内容仍已保留。"
        : "音频文件不存在或已被移除，无法播放。";
      audioCard.appendChild(missing);
      return audioCard;
    }
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.src = audioSource;
    audio.className = "voice-inbox-detail-audio";
    audio.setAttribute("aria-label", `播放 ${item.title}`);
    const controls = document.createElement("div");
    controls.className = "voice-inbox-audio-controls";
    const play = document.createElement("button");
    play.type = "button";
    play.className = "voice-inbox-audio-button voice-inbox-audio-play";
    play.title = "播放";
    play.setAttribute("aria-label", "播放");
    setIcon(play, "play");
    const time = document.createElement("span");
    time.className = "voice-inbox-audio-time";
    const seek = document.createElement("input");
    seek.type = "range";
    seek.className = "voice-inbox-audio-seek";
    seek.min = "0";
    seek.max = "1000";
    seek.step = "1";
    seek.value = "0";
    seek.setAttribute("aria-label", "播放进度");
    const mute = document.createElement("button");
    mute.type = "button";
    mute.className = "voice-inbox-audio-button";
    mute.title = "静音";
    mute.setAttribute("aria-label", "静音");
    setIcon(mute, "volume-2");
    const speed = document.createElement("button");
    speed.type = "button";
    speed.className = "voice-inbox-audio-button voice-inbox-audio-speed";
    speed.textContent = "1×";
    speed.title = "播放速度 1×（点击切换）";
    speed.setAttribute("aria-label", "切换播放速度");
    controls.append(play, time, seek, mute, speed);
    audioCard.append(audio, controls);

    const initialDuration =
      Number(item.durationMs) > 0 ? Number(item.durationMs) / 1000 : 0;
    const totalDuration = () =>
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : initialDuration;
    const updateTime = () => {
      const total = totalDuration();
      const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      time.textContent = `${this.formatPlaybackTime(current)} / ${
        total > 0 ? this.formatPlaybackTime(total) : "--:--"
      }`;
      const progress = total > 0 ? Math.min(100, (current / total) * 100) : 0;
      seek.value = String(Math.round(progress * 10));
      seek.style.setProperty("--voice-inbox-audio-progress", `${progress}%`);
    };
    const syncPlay = () => {
      const playing = !audio.paused && !audio.ended;
      setIcon(play, playing ? "pause" : "play");
      play.title = playing ? "暂停" : "播放";
      play.setAttribute("aria-label", playing ? "暂停" : "播放");
      audioCard.classList.toggle("is-playing", playing);
    };
    const syncMute = () => {
      const muted = audio.muted || audio.volume === 0;
      setIcon(mute, muted ? "volume-x" : "volume-2");
      mute.title = muted ? "取消静音" : "静音";
      mute.setAttribute("aria-label", muted ? "取消静音" : "静音");
    };
    play.addEventListener("click", async () => {
      try {
        if (audio.paused) await audio.play();
        else audio.pause();
      } catch (error) {
        new Notice(`声笺：无法播放音频。${readableError(error)}`);
      }
    });
    seek.addEventListener("input", () => {
      const total = totalDuration();
      if (total > 0 && audio.readyState >= 1) {
        audio.currentTime = (Number(seek.value) / 1000) * total;
      }
    });
    mute.addEventListener("click", () => {
      audio.muted = !audio.muted;
      syncMute();
    });
    const speeds = [1, 1.25, 1.5, 2];
    let speedIndex = 0;
    speed.addEventListener("click", () => {
      speedIndex = (speedIndex + 1) % speeds.length;
      audio.playbackRate = speeds[speedIndex];
      speed.textContent = `${speeds[speedIndex]}×`;
      speed.title = `播放速度 ${speeds[speedIndex]}×（点击切换）`;
    });
    audio.addEventListener("loadedmetadata", updateTime);
    audio.addEventListener("durationchange", updateTime);
    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("seeked", updateTime);
    audio.addEventListener("play", syncPlay);
    audio.addEventListener("pause", syncPlay);
    audio.addEventListener("ended", syncPlay);
    audio.addEventListener("volumechange", syncMute);
    updateTime();
    syncPlay();
    syncMute();
    return audioCard;
  }

  renderDetail(item) {
    const wrap = document.createElement("div");
    wrap.className = "voice-inbox-detail-content";

    const head = document.createElement("header");
    head.className = "voice-inbox-detail-head";
    const titleRow = document.createElement("div");
    titleRow.className = "voice-inbox-detail-title-row";
    const title = document.createElement("h1");
    title.className = "voice-inbox-detail-title";
    title.textContent = item.title;
    const editTitle = document.createElement("button");
    editTitle.type = "button";
    editTitle.className = "clickable-icon voice-inbox-detail-title-edit";
    editTitle.title = "修改录音标题";
    editTitle.setAttribute("aria-label", "修改录音标题");
    setIcon(editTitle, "pencil");
    editTitle.addEventListener("click", () => this.promptEditRecordingTitle(item));
    titleRow.append(title, editTitle);
    const meta = document.createElement("div");
    meta.className = "voice-inbox-detail-meta";
    const metaParts = [];
    if (item.createdAtLabel) metaParts.push(item.createdAtLabel);
    const detailSourceLabels = {
      microphone: "麦克风",
      system: "系统声音",
      mixed: "麦克风 + 系统声音",
      "audio-file": "本地导入",
      "existing-audio": "已有音频",
      bilibili: "B 站导入",
      "video-url": "视频链接导入"
    };
    if (detailSourceLabels[item.source]) metaParts.push(detailSourceLabels[item.source]);
    metaParts.push(
      Number(item.durationMs) > 0
        ? `时长 ${core.formatDurationMs(item.durationMs)}`
        : "时长 未知"
    );
    if (item.audioDeleted) metaParts.push("音频已删除");
    if (item.textDeleted) metaParts.push("文本已删除");
    if (item.speakerTranscript) metaParts.push(`${item.speakerCount || 1} 位说话人`);
    if (item.todos?.length) metaParts.push(`${item.todos.length} 项待办`);
    meta.textContent = metaParts.join(" · ");
    meta.appendChild(document.createTextNode(" · "));
    const statusBadge = document.createElement("span");
    statusBadge.className = `voice-inbox-status is-${item.status}`;
    statusBadge.textContent = item.textDeleted
      ? "文本已删除"
      : item.audioDeleted
        ? "音频已删除"
        : core.statusLabel(item.status);
    meta.appendChild(statusBadge);
    head.append(titleRow, meta, this.renderTagEditor(item));
    wrap.appendChild(head);

    const audioFile = this.plugin.app.vault.getAbstractFileByPath(normalizePath(item.audioPath));
    let audioSource = "";
    if (audioFile instanceof TFile) {
      try {
        audioSource = this.plugin.app.vault.adapter.getResourcePath(
          normalizePath(item.audioPath)
        );
      } catch {
        audioSource = "";
      }
    }
    wrap.appendChild(this.buildAudioPlayer(item, audioSource));

    const actions = document.createElement("div");
    actions.className = "voice-inbox-detail-actions";
    actions.appendChild(
      createButton("打开笔记", () => this.openItemNote(item), {
        icon: "file-text",
        secondary: true
      })
    );
    if (item.status === "failed" && !item.audioDeleted) {
      actions.appendChild(
        createButton("重试转写", () => this.plugin.retryItem(item.id), {
          icon: "rotate-ccw",
          secondary: true
        })
      );
    }
    if (item.textDeleted && !item.audioDeleted) {
      actions.appendChild(
        createButton("重新转写", () => this.plugin.retryItem(item.id), {
          icon: "rotate-ccw",
          secondary: true
        })
      );
    }
    if (item.status === "done" && item.transcript) {
      actions.appendChild(
        createButton(
          item.polishedText ? "重新润色" : "AI 润色",
          () => this.plugin.polishItem(item.id),
          {
            icon: "sparkles",
            secondary: true,
            disabled: item.polishStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.titleStatus === "processing" ? "标题生成中" : "生成标题",
          () => this.plugin.generateTitle(item.id),
          {
            icon: "type",
            secondary: true,
            disabled: item.titleStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.summaryOwner !== false && item.meetingSummary ? "重新生成纪要" : "生成会议纪要",
          () =>
            item.sessionId
              ? this.plugin.summarizeSession(item.sessionId)
              : this.plugin.summarizeItem(item.id),
          {
            icon: "notebook-pen",
            secondary: true,
            disabled: item.summaryStatus === "processing"
          }
        )
      );
      actions.appendChild(
        createButton(
          item.speakerStatus === "processing"
            ? "识别说话人中"
            : item.speakerTranscript
              ? "重新识别说话人"
              : "识别说话人",
          () => this.plugin.diarizeItem(item.id),
          {
            icon: "users",
            secondary: true,
            disabled: item.speakerStatus === "processing" || item.audioDeleted
          }
        )
      );
      actions.appendChild(
        createButton(
          item.todos?.length ? "更新待办" : "提取待办",
          () => this.plugin.extractTodos(item.id),
          { icon: "list-checks", secondary: true }
        )
      );
    }
    if (item.status !== "processing") {
      const remove = createButton(
        "删除",
        () => this.plugin.deleteQueueItem(item.id),
        { icon: "trash-2", secondary: true }
      );
      remove.classList.add("voice-inbox-danger-button");
      actions.appendChild(remove);
    }
    wrap.appendChild(actions);

    const rawTranscript =
      core.itemTranscript(item) ||
      (item.status !== "done" ? String(item.liveDraft || "") : "");
    let transcriptEmpty = "尚未转写。";
    if (item.textDeleted) {
      transcriptEmpty = item.audioDeleted
        ? "录音文件和转写文本均已删除。"
        : "文本已删除，音频仍已保留，可点击“重新转写”。";
    } else if (item.status === "processing") transcriptEmpty = "正在转写，请稍候…";
    else if (item.status === "pending") transcriptEmpty = "等待转写…";
    else if (item.status === "failed") transcriptEmpty = item.error || "转写失败。";
    else transcriptEmpty = "转写服务返回了空文本。";
    wrap.appendChild(
      this.buildDetailSection("转写内容", rawTranscript, {
        key: "transcript",
        iconName: "file-text",
        modifier: "voice-inbox-detail-transcript",
        emptyText: transcriptEmpty
      })
    );

    if (item.status === "done") {
      wrap.appendChild(
        this.buildDetailSection("话者识别", item.speakerTranscript, {
          key: "speakers",
          iconName: "users",
          modifier: "voice-inbox-detail-speakers",
          emptyText:
            item.speakerStatus === "processing"
              ? "正在根据音频识别说话人…"
              : item.speakerStatus === "failed"
                ? item.speakerError || "话者识别失败。"
                : "尚未识别。点击上方“识别说话人”根据音频声学特征区分发言。"
        })
      );
      const polishedText = String(item.polishedText || "");
      wrap.appendChild(
        this.buildDetailSection("AI 润色", item.polishedText, {
          key: "polish",
          iconName: "sparkles",
          modifier: "voice-inbox-detail-polish",
          renderBody: polishedText
            ? (body) => this.renderPolishedSpeakerBody(body, item)
            : undefined,
          emptyText:
            item.polishStatus === "processing"
              ? "正在润色…"
              : "尚未润色。点击上方“AI 润色”生成。"
        })
      );
      const summarySource = this.plugin
        .sessionItems(item)
        .find((candidate) => candidate.summaryOwner !== false && candidate.meetingSummary);
      const summaryText =
        summarySource?.meetingSummary ||
        (item.summaryOwner !== false ? item.meetingSummary : "");
      wrap.appendChild(
        this.buildDetailSection("会议纪要", summaryText, {
          key: "summary",
          iconName: "notebook-pen",
          modifier: "voice-inbox-detail-summary",
          emptyText:
            item.summaryStatus === "processing"
              ? "正在生成会议纪要…"
              : "尚未生成会议纪要。点击上方“生成会议纪要”生成。"
        })
      );
      const todos = core.normalizeTodoItems(
        this.plugin.sessionItems(item).flatMap((candidate) =>
          candidate.summaryOwner === false ? [] : candidate.todos || []
        )
      );
      wrap.appendChild(
        this.buildDetailSection("待办事项", core.renderTodoItems(todos), {
          key: "todos",
          iconName: "list-checks",
          modifier: "voice-inbox-detail-todos",
          emptyText: "尚未提取待办。点击上方“提取待办”写入统一待办笔记。"
        })
      );
    }
    return wrap;
  }

  async openItemNote(item) {
    const file = this.plugin.app.vault.getAbstractFileByPath(normalizePath(item.notePath));
    if (file instanceof TFile) {
      await this.plugin.app.workspace.getLeaf(true).openFile(file);
    } else {
      new Notice(`声笺：找不到笔记 ${item.notePath}`);
    }
  }
}

class VoiceInboxSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.magpieModelCache = new Map();
    this.activeSettingsTab = "general";
  }

  getMagpieModels(baseUrl, kind) {
    const key = `${kind}|${String(baseUrl || "").trim().replace(/\/+$/g, "")}`;
    return this.magpieModelCache.get(key) || [];
  }

  buildMagpieModelSetting(containerEl, options) {
    const baseUrl = String(options.baseUrl || MAGPIE_DEFAULT_BASE_URL).trim();
    const cached = this.getMagpieModels(baseUrl, options.kind);
    const current = String(options.value || "");
    const ids = new Set(cached.map((model) => model.id));
    const setting = new Setting(containerEl)
      .setName(options.name)
      .setDesc(options.description);
    setting.addDropdown((dropdown) => {
      if (current && !ids.has(current)) {
        dropdown.addOption(current, `${current}（当前）`);
        ids.add(current);
      }
      for (const model of cached) {
        const label =
          model.label && model.label !== model.id
            ? `${model.label}（${model.id}）`
            : model.id;
        dropdown.addOption(model.id, label);
      }
      if (!ids.size) dropdown.addOption("", "点击右侧按钮获取模型");
      dropdown.setValue(current || cached[0]?.id || "").onChange(async (value) => {
        if (value) await options.onSelect(value);
      });
    });
    setting.addButton((button) => {
      button.setButtonText(cached.length ? "刷新模型" : "获取模型").onClick(async () => {
        button.buttonEl.disabled = true;
        button.setButtonText("获取中…");
        const requestBaseUrl = String(
          options.getBaseUrl ? options.getBaseUrl() : baseUrl || MAGPIE_DEFAULT_BASE_URL
        ).trim();
        try {
          const models = await this.plugin.fetchMagpieModels(options.kind, {
            baseUrl: requestBaseUrl,
            apiKey: options.getApiKey ? options.getApiKey() : options.apiKey
          });
          this.magpieModelCache.set(
            `${options.kind}|${requestBaseUrl.replace(/\/+$/g, "")}`,
            models
          );
          const selected = String(
            options.getValue ? options.getValue() : options.value || ""
          ).trim();
          if (!models.some((model) => model.id === selected)) {
            await options.onSelect(models[0].id);
          }
          this.display();
          new Notice(`声笺：已从 Magpie 获取 ${models.length} 个模型。`);
        } catch (error) {
          new Notice(`声笺：获取 Magpie 模型失败。${readableError(error)}`);
          button.buttonEl.disabled = false;
          button.setButtonText("重试");
        }
      });
    });
  }

  renderProviderField(containerEl, providerId, fieldKey) {
    const meta = PROVIDER_FIELD_META[fieldKey] || { label: fieldKey, description: "" };
    const config = core.providerConfig(this.plugin.settings, providerId);
    const definition = core.providerDefinition(providerId);
    let placeholder = meta.placeholder || "";
    if (fieldKey === "baseUrl" && providerId === "whisper-cpp") {
      placeholder = "http://127.0.0.1:8080/inference";
    } else if (fieldKey === "baseUrl") {
      placeholder = definition.defaults.baseUrl || placeholder;
    } else if (fieldKey === "model" && definition.defaults.model) {
      placeholder = definition.defaults.model;
    }
    const saveValue = async (value) => {
      this.plugin.settings.providerConfigs[providerId][fieldKey] = value;
      await this.plugin.saveState();
    };

    if (providerId === "magpie" && fieldKey === "model") {
      this.buildMagpieModelSetting(containerEl, {
        name: meta.label,
        description: "点击“获取模型”读取本机 Magpie 可用的语音转写模型，选择后自动保存。",
        kind: "transcription",
        baseUrl: String(config.baseUrl || MAGPIE_DEFAULT_BASE_URL),
        value: String(config.model || ""),
        getBaseUrl: () =>
          core.providerConfig(this.plugin.settings, "magpie").baseUrl || MAGPIE_DEFAULT_BASE_URL,
        getApiKey: () => core.providerConfig(this.plugin.settings, "magpie").apiKey || "",
        getValue: () => core.providerConfig(this.plugin.settings, "magpie").model || "",
        onSelect: saveValue
      });
      return;
    }

    const setting = new Setting(containerEl)
      .setName(meta.label)
      .setDesc(meta.description || "");

    if (meta.type === "toggle") {
      setting.addToggle((toggle) =>
        toggle.setValue(Boolean(config[fieldKey])).onChange((value) => saveValue(value))
      );
      return;
    }
    if (meta.type === "select") {
      setting.addDropdown((dropdown) => {
        for (const [value, label] of meta.options || []) dropdown.addOption(value, label);
        dropdown.setValue(String(config[fieldKey] ?? "")).onChange(async (value) => {
          if (fieldKey === "billingMode") {
            const currentUrl = core.providerConfig(this.plugin.settings, providerId).baseUrl;
            if (!currentUrl || Object.values(XIAOMI_BASE_URLS).includes(currentUrl)) {
              this.plugin.settings.providerConfigs[providerId].baseUrl =
                XIAOMI_BASE_URLS[value] || currentUrl;
            }
          }
          await saveValue(value);
          if (fieldKey === "billingMode") this.display();
        });
      });
      return;
    }
    if (meta.multiline) {
      setting.addTextArea((text) =>
        text
          .setPlaceholder(placeholder)
          .setValue(String(config[fieldKey] || ""))
          .onChange((value) => saveValue(value))
      );
      return;
    }
    setting.addText((text) => {
      if (meta.secret) text.inputEl.type = "password";
      text
        .setPlaceholder(placeholder)
        .setValue(String(config[fieldKey] || ""))
        .onChange((value) => saveValue(value));
    });
  }

  renderSettingsTabs(containerEl) {
    const tabs = [
      ["general", "通用"],
      ["workflow", "工作流"],
      ["transcription", "转写服务"],
      ["ai", "AI 服务"],
      ["prompts", "提示词"],
      ["queue", "队列"]
    ];
    const bar = containerEl.createDiv({ cls: "voice-inbox-settings-tabs" });
    for (const [id, label] of tabs) {
      const button = bar.createEl("button", {
        text: label,
        cls: `voice-inbox-settings-tab${this.activeSettingsTab === id ? " is-active" : ""}`
      });
      button.type = "button";
      button.addEventListener("click", () => {
        this.activeSettingsTab = id;
        this.display();
      });
    }
  }

  getTranscriptionSlotValue(slotIndex) {
    if (slotIndex === 0) return this.plugin.settings.provider || "";
    return String(this.plugin.settings.fallbackProviders?.[slotIndex - 1] || "");
  }

  async setTranscriptionSlot(slotIndex, providerId) {
    const settings = this.plugin.settings;
    const fallbacks = [0, 1].map((index) =>
      String(settings.fallbackProviders?.[index] || "")
    );
    if (slotIndex === 0) {
      if (!core.providerDefinition(providerId)) return;
      settings.provider = providerId;
      settings.fallbackProviders = fallbacks.map((id) => (id === providerId ? "" : id));
    } else {
      const position = slotIndex - 1;
      const next = String(providerId || "");
      if (next && next === settings.provider) return;
      for (let index = 0; index < fallbacks.length; index += 1) {
        if (index !== position && fallbacks[index] === next) fallbacks[index] = "";
      }
      fallbacks[position] = core.providerDefinition(next) ? next : "";
      settings.fallbackProviders = fallbacks;
    }
    await this.plugin.saveState();
    this.display();
  }

  async moveTranscriptionSlot(slotIndex, offset) {
    const settings = this.plugin.settings;
    const active = core.transcriptionServiceIds(settings);
    const current = this.getTranscriptionSlotValue(slotIndex);
    const position = active.indexOf(current);
    const target = position + offset;
    if (position < 0 || target < 0 || target >= active.length) return;
    [active[position], active[target]] = [active[target], active[position]];
    settings.provider = active[0];
    settings.fallbackProviders = [active[1] || "", active[2] || ""];
    await this.plugin.saveState();
    this.display();
  }

  renderServiceSlotHead(slotEl, title, options = {}) {
    const head = slotEl.createDiv({ cls: "voice-inbox-service-slot-head" });
    head.createEl("h4", {
      text: title,
      cls: "voice-inbox-service-slot-title"
    });
    const actions = head.createDiv({ cls: "voice-inbox-service-slot-order" });
    for (const [offset, iconName, label] of [
      [-1, "arrow-up", "上移"],
      [1, "arrow-down", "下移"]
    ]) {
      const button = actions.createEl("button", {
        cls: "voice-inbox-service-order-button"
      });
      button.type = "button";
      button.title = `${label}${title}`;
      button.setAttribute("aria-label", `${label}${title}`);
      setIcon(button, iconName);
      button.disabled =
        offset < 0 ? options.canMoveUp === false : options.canMoveDown === false;
      button.addEventListener("click", () => {
        if (typeof options.onMove === "function") options.onMove(offset);
      });
    }
  }

  renderTranscriptionServiceSlots(containerEl) {
    const settings = this.plugin.settings;
    const labels = ["主服务", "备用服务 1", "备用服务 2"];
    const activeValues = core.transcriptionServiceIds(settings);
    for (let slotIndex = 0; slotIndex < 3; slotIndex += 1) {
      const value = this.getTranscriptionSlotValue(slotIndex);
      const slotEl = containerEl.createDiv({
        cls: `voice-inbox-service-slot${slotIndex === 0 ? " is-primary" : ""}`
      });
      const position = value ? activeValues.indexOf(value) : -1;
      this.renderServiceSlotHead(slotEl, labels[slotIndex], {
        canMoveUp: position > 0,
        canMoveDown: position >= 0 && position < activeValues.length - 1,
        onMove: (offset) => void this.moveTranscriptionSlot(slotIndex, offset)
      });
      slotEl.createEl("p", {
        text:
          slotIndex === 0
            ? "主服务失败后，会按顺序自动尝试下方已配置的备用服务。"
            : "可留空。只有前面的服务失败时才会调用。",
        cls: "setting-item-description"
      });
      const fallbacks = [0, 1].map((index) =>
        String(settings.fallbackProviders?.[index] || "")
      );
      const excluded = new Set(
        slotIndex === 0
          ? []
          : [settings.provider, ...fallbacks.filter((_, index) => index !== slotIndex - 1)]
      );
      new Setting(slotEl)
        .setName("服务")
        .setDesc("每个服务商会单独保存 URL、密钥和模型，切换服务不会丢失配置。")
        .addDropdown((dropdown) => {
          if (slotIndex > 0) dropdown.addOption("", "不使用");
          for (const [providerId, definition] of Object.entries(core.PROVIDER_DEFINITIONS)) {
            if (excluded.has(providerId)) continue;
            dropdown.addOption(providerId, `${definition.group} · ${definition.label}`);
          }
          dropdown.setValue(value).onChange((next) => {
            void this.setTranscriptionSlot(slotIndex, next);
          });
        });
      if (!value) continue;
      const definition = core.providerDefinition(value);
      if (!definition) continue;
      slotEl.createEl("p", {
        text: definition.description,
        cls: "setting-item-description voice-inbox-provider-description"
      });
      const configError = core.validateProviderConfig(
        value,
        core.providerConfig(settings, value)
      );
      if (configError) {
        slotEl.createEl("p", {
          text: `配置待完善：${configError}`,
          cls: "voice-inbox-service-warning"
        });
      }
      for (const fieldKey of definition.fields) {
        this.renderProviderField(slotEl, value, fieldKey);
      }
    }
  }

  getTextAiServiceSlots() {
    const existing = core.textAiServices(this.plugin.settings);
    const defaults = core.defaultTextAiServices();
    const services = [0, 1, 2].map((index) => existing[index] || { ...defaults[index] });
    this.plugin.settings.textAiServices = services;
    return services;
  }

  async saveTextAiServices() {
    core.syncPrimaryTextAiFields(this.plugin.settings);
    await this.plugin.saveState();
  }

  async moveTextAiServiceSlot(slotIndex, offset) {
    const services = this.getTextAiServiceSlots();
    const target = slotIndex + offset;
    if (target < 0 || target >= services.length) return;
    [services[slotIndex], services[target]] = [services[target], services[slotIndex]];
    services[0].enabled = true;
    this.plugin.settings.textAiServices = services;
    await this.saveTextAiServices();
    this.display();
  }

  renderTextAiServiceSlot(containerEl, slotIndex, service, label) {
    const slotEl = containerEl.createDiv({
      cls: `voice-inbox-service-slot${slotIndex === 0 ? " is-primary" : ""}`
    });
    this.renderServiceSlotHead(slotEl, label, {
      canMoveUp: slotIndex > 0,
      canMoveDown: slotIndex < 2,
      onMove: (offset) => void this.moveTextAiServiceSlot(slotIndex, offset)
    });
    if (slotIndex === 0) {
      slotEl.createEl("p", {
        text: "主服务失败后，会按顺序自动尝试已启用的备用服务。",
        cls: "setting-item-description"
      });
    } else {
      new Setting(slotEl)
        .setName(`启用${label}`)
        .setDesc("开启后才会参与失败降级；未启用时不会发送请求。")
        .addToggle((toggle) =>
          toggle.setValue(Boolean(service.enabled)).onChange(async (value) => {
            service.enabled = value;
            await this.saveTextAiServices();
            this.display();
          })
        );
      if (!service.enabled) return;
      slotEl.createEl("p", {
        text: "只有前面的服务失败时才会调用。",
        cls: "setting-item-description"
      });
    }
    new Setting(slotEl)
      .setName("AI 服务预设")
      .setDesc("选择预设会更新下方 Base URL 和模型。Magpie 使用本机网关，无需 API Key。")
      .addDropdown((dropdown) => {
        for (const [presetId, preset] of Object.entries(TEXT_AI_PRESETS)) {
          dropdown.addOption(presetId, preset.label);
        }
        dropdown.setValue(service.preset || "siliconflow").onChange(async (value) => {
          const preset = TEXT_AI_PRESETS[value];
          service.preset = value;
          if (preset?.baseUrl) service.baseUrl = preset.baseUrl;
          if (preset?.model) service.model = preset.model;
          await this.saveTextAiServices();
          this.display();
        });
      });
    new Setting(slotEl)
      .setName("AI Base URL")
      .setDesc("可填写服务根地址、/v1 地址或完整 /chat/completions 地址。")
      .addText((text) =>
        text
          .setPlaceholder("https://api.siliconflow.cn/v1")
          .setValue(service.baseUrl || "")
          .onChange(async (value) => {
            service.baseUrl = value;
            await this.saveTextAiServices();
          })
      );
    new Setting(slotEl)
      .setName("AI API Key")
      .setDesc(
        service.preset === "magpie"
          ? "Magpie 本机网关不需要 API Key；这里保留的旧密钥不会发送给本机 Magpie。"
          : "保存在本机插件 data.json 中；本地无鉴权服务可留空。"
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("填写 AI 文本服务密钥")
          .setValue(service.apiKey || "")
          .onChange(async (value) => {
            service.apiKey = value;
            await this.saveTextAiServices();
          });
      });
    if (service.preset === "magpie") {
      this.buildMagpieModelSetting(slotEl, {
        name: "AI 模型",
        description:
          "点击“获取模型”读取本机 Magpie 可用的对话模型。用于 AI 润色、自动标题和会议纪要，选择后自动保存。",
        kind: "chat",
        baseUrl: String(service.baseUrl || "").trim() || MAGPIE_DEFAULT_BASE_URL,
        value: String(service.model || ""),
        getBaseUrl: () => service.baseUrl || MAGPIE_DEFAULT_BASE_URL,
        getApiKey: () => service.apiKey || "",
        getValue: () => service.model || "",
        onSelect: async (value) => {
          service.model = value;
          await this.saveTextAiServices();
        }
      });
    } else {
      new Setting(slotEl)
        .setName("AI 模型")
        .setDesc("用于 AI 润色（含说话人标注）、自动标题和会议纪要的对话模型。")
        .addText((text) =>
          text
            .setPlaceholder("Qwen/Qwen2.5-7B-Instruct")
            .setValue(service.model || "")
            .onChange(async (value) => {
              service.model = value;
              await this.saveTextAiServices();
            })
        );
    }
    new Setting(slotEl)
      .setName("AI 温度")
      .setDesc("越低越稳定。整理事实类内容建议保持 0.1 到 0.3。")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1.5, 0.1)
          .setValue(clamp(Number(service.temperature) || 0, 0, 1.5))
          .setDynamicTooltip()
          .onChange(async (value) => {
            service.temperature = value;
            await this.saveTextAiServices();
          })
      );
  }

  renderTextAiServiceSlots(containerEl) {
    const services = this.getTextAiServiceSlots();
    const labels = ["主服务", "备用服务 1", "备用服务 2"];
    for (let slotIndex = 0; slotIndex < 3; slotIndex += 1) {
      this.renderTextAiServiceSlot(containerEl, slotIndex, services[slotIndex], labels[slotIndex]);
    }
  }

  display() {
    let { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "声笺 Voice Inbox" });
    containerEl.createEl("p", {
      text: "录音只保存在本地仓库。只有你在下方配置转写服务后，音频才会在转写时发送给该服务。"
    });
    this.renderSettingsTabs(containerEl);
    containerEl = containerEl.createDiv({ cls: "voice-inbox-settings-tab-body" });
    const activeTab = this.activeSettingsTab;

    if (activeTab === "general") {
    containerEl.createEl("h3", { text: "文件与队列" });
    new Setting(containerEl)
      .setName("录音文件夹")
      .setDesc("录音文件保存位置，会按日期建立子文件夹。")
      .addText((text) =>
        text
          .setPlaceholder("附件/录音")
          .setValue(this.plugin.settings.audioFolder)
          .onChange(async (value) => {
            this.plugin.settings.audioFolder = value;
            await this.plugin.saveState();
          })
      );
    new Setting(containerEl)
      .setName("录音笔记文件夹")
      .setDesc("每次录音会追加到当天的 Markdown 笔记。")
      .addText((text) =>
        text
          .setPlaceholder("碎片/录音")
          .setValue(this.plugin.settings.noteFolder)
          .onChange(async (value) => {
            this.plugin.settings.noteFolder = value;
            await this.plugin.saveState();
          })
      );
    new Setting(containerEl)
      .setName("录音完成后自动转写")
      .setDesc("关闭后录音仍会进入队列，你需要手动点击处理队列。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.autoTranscribe)).onChange(async (value) => {
          this.plugin.settings.autoTranscribe = value;
          await this.plugin.saveState();
        })
      );

    containerEl.createEl("h3", { text: "录音显示" });
    new Setting(containerEl)
      .setName("工作台列表显示")
      .setDesc("近期录音片段：按录音逐条列出；近期录音笔记：按笔记列出，同一笔记只显示最新一条。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("clips", "近期录音片段")
          .addOption("notes", "近期录音笔记")
          .setValue(this.plugin.settings.recentListMode === "notes" ? "notes" : "clips")
          .onChange(async (value) => {
            this.plugin.settings.recentListMode = value === "notes" ? "notes" : "clips";
            await this.plugin.saveState();
            this.plugin.refreshViews();
          })
      );
    new Setting(containerEl)
      .setName("工作台列表内容")
      .setDesc("大纲标题：显示录音标题，无标题时回退音频文件名；文件名：显示录音文件名。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("heading", "大纲标题")
          .addOption("filename", "文件名")
          .setValue(this.plugin.settings.recentClipTitleMode === "filename" ? "filename" : "heading")
          .onChange(async (value) => {
            this.plugin.settings.recentClipTitleMode = value === "filename" ? "filename" : "heading";
            await this.plugin.saveState();
            this.plugin.refreshViews();
          })
      );
    new Setting(containerEl)
      .setName("录音状态提示")
      .setDesc("录音时是否额外显示状态提示。顶部横条可切换录音来源、拖动把手移动、双击恢复居中，也可隐藏；隐藏后可从录音台或命令面板重新显示。全屏浮窗可查看状态、切换来源并结束录音。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("none", "无特别提示")
          .addOption("strip", "顶部横条")
          .addOption("fullscreen", "全屏浮窗")
          .setValue(
            ["none", "strip", "fullscreen"].includes(this.plugin.settings.recordingDisplay)
              ? this.plugin.settings.recordingDisplay
              : "none"
          )
          .onChange(async (value) => {
            this.plugin.settings.recordingDisplay = ["none", "strip", "fullscreen"].includes(value)
              ? value
              : "none";
            await this.plugin.saveState();
            this.plugin.updateRecordingDisplay();
          })
      );
    new Setting(containerEl)
      .setName("顶部横条实时文字")
      .setDesc("边录边转写时，在录音顶部横条下方显示最新的两行文字；可随时隐藏或重新显示，拖动文字区域底部调整柄可设置显示更多行（2–12 行）。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.recordingStripLiveText !== false)
          .onChange(async (value) => {
            this.plugin.settings.recordingStripLiveText = value;
            await this.plugin.saveState();
            this.plugin.updateRecordingDisplay();
          })
      );
    new Setting(containerEl)
      .setName("界面缩放")
      .setDesc("调整声笺录音台与录音列表的界面大小，仅作用于本插件的视图。")
      .addSlider((slider) =>
        slider
          .setLimits(80, 140, 5)
          .setValue(clamp(Number(this.plugin.settings.interfaceScale) || 100, 80, 140))
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.interfaceScale = value;
            this.plugin.applyInterfaceScale();
            await this.plugin.saveState();
          })
      )
      .addExtraButton((button) =>
        button
          .setIcon("rotate-ccw")
          .setTooltip("恢复 100%")
          .onClick(async () => {
            this.plugin.settings.interfaceScale = 100;
            this.plugin.applyInterfaceScale();
            await this.plugin.saveState();
            this.display();
          })
      );

    }

    if (activeTab === "workflow") {
      containerEl.createEl("h3", { text: "话者识别与术语" });
      new Setting(containerEl)
        .setName("转写完成后自动识别说话人")
        .setDesc("在本机分析音频的音高、频谱和能量特征，用聚类区分发言并生成带时间依据的“说话人 N”文本。完全离线，不发送额外请求。")
        .addToggle((toggle) =>
          toggle.setValue(Boolean(this.plugin.settings.autoSpeaker)).onChange(async (value) => {
            this.plugin.settings.autoSpeaker = value;
            await this.plugin.saveState();
          })
        );
      new Setting(containerEl)
        .setName("说话人数量")
        .setDesc("自动模式会按聚类质量决定人数；已知人数时建议指定，准确率通常会更高。")
        .addDropdown((dropdown) => {
          dropdown.addOption("0", "自动判断");
          dropdown.addOption("1", "1 人");
          for (let count = 2; count <= 6; count += 1) {
            dropdown.addOption(String(count), `${count} 人`);
          }
          dropdown
            .setValue(String(Number(this.plugin.settings.speakerCount) || 0))
            .onChange(async (value) => {
              this.plugin.settings.speakerCount = Number(value) || 0;
              if (this.plugin.settings.speakerCount > this.plugin.settings.speakerMax) {
                this.plugin.settings.speakerMax = this.plugin.settings.speakerCount;
              }
              await this.plugin.saveState();
            });
        });
      new Setting(containerEl)
        .setName("自动模式最大人数")
        .setDesc("自动判断时允许的最大说话人簇数量。人数越多，聚类计算量和误分风险越高。")
        .addSlider((slider) =>
          slider
            .setLimits(2, 8, 1)
            .setValue(clamp(Number(this.plugin.settings.speakerMax) || 4, 2, 8))
            .setDynamicTooltip()
            .onChange(async (value) => {
              this.plugin.settings.speakerMax = Math.max(value, Number(this.plugin.settings.speakerCount) || 0, 2);
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("术语词典")
        .setDesc("每行一条“错误写法 => 正确写法”。转写、润色、标题、纪要和待办完成后会自动应用，也可导入导出为 Markdown。")
        .addTextArea((text) =>
          text
            .setPlaceholder("思捷生品 => 硅基流动\n声笺应声 => 声笺")
            .setValue(core.formatGlossary(this.plugin.settings.glossary))
            .onChange(async (value) => {
              this.plugin.settings.glossary = core.normalizeGlossary(value);
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("术语词典导出文件")
        .setDesc("导入时读取该文件；导出时会创建或覆盖它。")
        .addText((text) =>
          text
            .setValue(this.plugin.settings.glossaryFilePath || "")
            .onChange(async (value) => {
              this.plugin.settings.glossaryFilePath = value;
              await this.plugin.saveState();
            })
        )
        .addButton((button) =>
          button.setButtonText("导入").onClick(async () => {
            await this.plugin.importGlossary();
            this.display();
          })
        )
        .addButton((button) =>
          button.setButtonText("导出").onClick(() => this.plugin.exportGlossary())
        );

      containerEl.createEl("h3", { text: "待办汇总" });
      new Setting(containerEl)
        .setName("自动汇集待办到统一笔记")
        .setDesc("会议纪要中的“- [ ]”任务会自动写入待办笔记；没有复选框时会优先做本地提取，必要时再调用 AI。已完成状态会保留。")
        .addToggle((toggle) =>
          toggle.setValue(Boolean(this.plugin.settings.autoCollectTodos)).onChange(async (value) => {
            this.plugin.settings.autoCollectTodos = value;
            await this.plugin.saveState();
          })
        );
      new Setting(containerEl)
        .setName("统一待办笔记")
        .setDesc("将每场录音的待办写入独立标记块，便于统一查看和更新。")
        .addText((text) =>
          text
            .setPlaceholder("声笺/待办.md")
            .setValue(this.plugin.settings.todoNotePath || "")
            .onChange(async (value) => {
              this.plugin.settings.todoNotePath = value;
              await this.plugin.saveState();
            })
        );

      containerEl.createEl("h3", { text: "模板与命名" });
      new Setting(containerEl)
        .setName("笔记写入方式")
        .setDesc("每日汇总保持现有方式；独立录音笔记会为每次录音创建单独的 Markdown 文件。")
        .addDropdown((dropdown) =>
          dropdown
            .addOption("daily", "追加到当天汇总笔记")
            .addOption("perRecording", "每次录音独立笔记")
            .setValue(this.plugin.settings.noteWriteMode)
            .onChange(async (value) => {
              this.plugin.settings.noteWriteMode = value === "perRecording" ? "perRecording" : "daily";
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("独立笔记命名模板")
        .setDesc("可用变量：{{date}}、{{time}}、{{compactTime}}、{{title}}、{{id}}、{{source}}。路径分隔符 / 可创建子文件夹。")
        .addText((text) =>
          text
            .setPlaceholder("{{date}}/{{title}}")
            .setValue(this.plugin.settings.noteNamingTemplate || "")
            .onChange(async (value) => {
              this.plugin.settings.noteNamingTemplate = value;
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("音频文件命名模板")
        .setDesc("可用变量同上。默认使用每段录音的唯一 ID，避免同名覆盖。")
        .addText((text) =>
          text
            .setPlaceholder("{{date}}/{{id}}-{{time}}")
            .setValue(this.plugin.settings.audioNamingTemplate || "")
            .onChange(async (value) => {
              this.plugin.settings.audioNamingTemplate = value;
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("录音笔记内容模板")
        .setDesc("留空使用内置版式。可用变量：{{title}}、{{datetime}}、{{audio}}、{{transcript}}、{{speakers}}、{{polished}}、{{summary}}、{{todos}}、{{tags}}、{{duration}}、{{source}}。")
        .addTextArea((text) =>
          text
            .setPlaceholder("## {{title}}\n\n{{audio}}\n\n### 转写\n{{transcript}}\n\n### 润色\n{{polished}}\n\n### 纪要\n{{summary}}\n\n### 待办\n{{todos}}")
            .setValue(this.plugin.settings.noteTemplate || "")
            .onChange(async (value) => {
              this.plugin.settings.noteTemplate = value;
              await this.plugin.saveState();
            })
        );

      containerEl.createEl("h3", { text: "音频来源与桌面听写" });
      new Setting(containerEl)
        .setName("默认录音来源")
        .setDesc("开始录音时使用的初始来源；录音开始后可在顶部横条或录音台中随时切换。系统声音在 macOS 上需要通过下方的虚拟声卡输入设备采集。")
        .addDropdown((dropdown) =>
          dropdown
            .addOption("microphone", "麦克风")
            .addOption("system", "系统声音")
            .addOption("mixed", "麦克风 + 系统声音")
            .setValue(core.normalizeRecordingSource(this.plugin.settings.recordingSource))
            .onChange(async (value) => {
              this.plugin.settings.recordingSource = core.normalizeRecordingSource(value);
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("麦克风输入设备")
        .setDesc("仅录音来源包含麦克风时生效，留空使用系统默认输入。若 USB 麦克风录出来有电流声或底噪，可改选 MacBook Air 麦克风等内置输入。")
        .addDropdown((dropdown) => {
          const savedId = String(this.plugin.settings.microphoneInputDeviceId || "").trim();
          dropdown.addOption("", "系统默认输入");
          if (savedId) dropdown.addOption(savedId, "已保存的设备");
          dropdown.setValue(savedId);
          dropdown.onChange(async (value) => {
            this.plugin.settings.microphoneInputDeviceId = String(value || "").trim();
            await this.plugin.saveState();
          });
          this.microphoneDeviceDropdown = dropdown;
          void this.plugin.refreshMicrophoneDeviceOptions(dropdown);
        })
        .addExtraButton((button) =>
          button
            .setIcon("refresh-cw")
            .setTooltip("重新检测麦克风输入设备（可能需要麦克风权限）")
            .onClick(async () => {
              await this.plugin.refreshMicrophoneDeviceOptions(this.microphoneDeviceDropdown, {
                requestPermission: true
              });
              new Notice("声笺：已刷新麦克风输入设备列表。");
            })
        );
      new Setting(containerEl)
        .setName("过滤麦克风高频电流声")
        .setDesc("将麦克风限制在通话级语音频宽（约 80 Hz–7.8 kHz），可削弱 USB 麦克风的高频电流声和底噪；系统声音不受影响。关闭后录制全频麦克风音频。")
        .addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.microphoneVoiceFilter !== false)
            .onChange(async (value) => {
              this.plugin.settings.microphoneVoiceFilter = Boolean(value);
              await this.plugin.saveState();
            })
        );
      containerEl.createEl("p", {
        cls: "setting-item-description",
        text: "macOS 系统声音设置：安装 BlackHole 2ch 后，打开“音频 MIDI 设置”→ 左下角“+”→“创建多输出设备”，只勾选扬声器/耳机和 BlackHole 2ch，把扬声器/耳机拖到第一位作为主设备，并勾选 BlackHole 2ch 的“漂移校正”（不要额外加入 USB 声卡等其他输出设备）；再到“系统设置 → 声音 → 输出”选择该多输出设备。之后在下方选择 BlackHole 2ch，留空则自动检测虚拟声卡。录音时请确认状态显示为“系统声音 · BlackHole 2ch”；若显示“麦克风”，实际录到的是麦克风而非系统声音。"
      });
      new Setting(containerEl)
        .setName("系统声音输入设备")
        .setDesc("用于录制电脑正在播放的声音。留空时自动检测 BlackHole、Loopback、Soundflower、VB-Cable 等虚拟声卡。")
        .addDropdown((dropdown) => {
          const savedId = String(this.plugin.settings.systemAudioInputDeviceId || "").trim();
          dropdown.addOption("", "自动检测虚拟声卡");
          if (savedId) dropdown.addOption(savedId, "已保存的设备");
          dropdown.setValue(savedId);
          dropdown.onChange(async (value) => {
            this.plugin.settings.systemAudioInputDeviceId = String(value || "").trim();
            await this.plugin.saveState();
          });
          this.systemAudioDeviceDropdown = dropdown;
          void this.plugin.refreshSystemAudioDeviceOptions(dropdown);
        })
        .addExtraButton((button) =>
          button
            .setIcon("refresh-cw")
            .setTooltip("重新检测音频输入设备（可能需要麦克风权限以显示设备名称）")
            .onClick(async () => {
              await this.plugin.refreshSystemAudioDeviceOptions(this.systemAudioDeviceDropdown, {
                requestPermission: true
              });
              new Notice("声笺：已刷新音频输入设备列表。");
            })
        );
      new Setting(containerEl)
        .setName("yt-dlp 可执行文件")
        .setDesc("用于视频和 B 站链接导入。可填命令名或绝对路径；需要本机已安装 yt-dlp。")
        .addText((text) =>
          text
            .setPlaceholder("yt-dlp")
            .setValue(this.plugin.settings.ytdlpPath || "")
            .onChange(async (value) => {
              this.plugin.settings.ytdlpPath = value;
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("yt-dlp Cookies 文件")
        .setDesc("可选。需要登录或年龄验证的视频可使用浏览器导出的 Netscape 格式 Cookies 文件。")
        .addText((text) =>
          text
            .setPlaceholder("/path/to/cookies.txt")
            .setValue(this.plugin.settings.ytdlpCookies || "")
            .onChange(async (value) => {
              this.plugin.settings.ytdlpCookies = value;
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("桌面听写文字去向")
        .setDesc("自动粘贴需要系统辅助功能权限，并可能在服务返回时输入到当时获得焦点的应用；失败时会退回当前编辑器或剪贴板。")
        .addDropdown((dropdown) =>
          dropdown
            .addOption("paste", "自动粘贴到当前应用")
            .addOption("editor", "插入 Obsidian 当前编辑器")
            .addOption("clipboard", "只复制到剪贴板")
            .setValue(this.plugin.settings.dictationTarget || "paste")
            .onChange(async (value) => {
              this.plugin.settings.dictationTarget = value;
              await this.plugin.saveState();
            })
        );
      new Setting(containerEl)
        .setName("桌面听写全局快捷键")
        .setDesc("点击输入框后直接按下组合键即可设置（按 Backspace 或 Delete 清除）。设置后会立即注册为系统级快捷键，在任意应用中开始或结束桌面听写。")
        .addText((text) => {
          const inputEl = text.inputEl;
          inputEl.readOnly = true;
          inputEl.autocomplete = "off";
          inputEl.spellcheck = false;
          inputEl.classList.add("voice-inbox-hotkey-capture");
          const idlePlaceholder = "点击后按下组合键";
          const renderIdle = () => {
            text.setPlaceholder(idlePlaceholder);
            text.setValue(
              core.formatAcceleratorDisplay(this.plugin.settings.dictationGlobalShortcut || "")
            );
            inputEl.classList.remove("is-capturing");
          };
          renderIdle();
          let capturing = false;
          const beginCapture = () => {
            if (capturing) return;
            capturing = true;
            inputEl.classList.add("is-capturing");
            inputEl.placeholder = "请按下快捷键…";
            inputEl.value = "";
          };
          inputEl.addEventListener("focus", beginCapture);
          inputEl.addEventListener("click", beginCapture);
          inputEl.addEventListener("blur", () => {
            if (!capturing) return;
            capturing = false;
            renderIdle();
          });
          inputEl.addEventListener(
            "keydown",
            (event) => {
              if (!capturing) return;
              event.preventDefault();
              event.stopPropagation();
              if (
                ["Control", "Shift", "Alt", "Meta", "AltGraph", "Fn"].includes(event.key)
              ) {
                const isMac =
                  typeof process !== "undefined" && process.platform === "darwin";
                let preview = "";
                if (isMac) {
                  if (event.ctrlKey) preview += "⌃";
                  if (event.altKey) preview += "⌥";
                  if (event.shiftKey) preview += "⇧";
                  if (event.metaKey) preview += "⌘";
                } else {
                  if (event.ctrlKey) preview += "Ctrl+";
                  if (event.altKey) preview += "Alt+";
                  if (event.shiftKey) preview += "Shift+";
                  if (event.metaKey) preview += "Win+";
                }
                inputEl.value = preview ? `${preview}…` : "";
                return;
              }
              const hasModifier =
                event.ctrlKey || event.altKey || event.shiftKey || event.metaKey;
              if (event.key === "Escape" && !hasModifier) {
                capturing = false;
                renderIdle();
                inputEl.blur();
                return;
              }
              if (
                (event.key === "Backspace" || event.key === "Delete") &&
                !hasModifier
              ) {
                capturing = false;
                inputEl.blur();
                void (async () => {
                  this.plugin.settings.dictationGlobalShortcut = "";
                  await this.plugin.saveState();
                  this.plugin.unregisterDictationShortcut();
                  renderIdle();
                  new Notice("声笺：已清除桌面听写全局快捷键。");
                })();
                return;
              }
              const accelerator = core.acceleratorFromKeyboardEvent(event);
              if (!accelerator) {
                inputEl.placeholder = "请按住修饰键再按字母、数字或功能键";
                inputEl.value = "";
                return;
              }
              capturing = false;
              inputEl.blur();
              void (async () => {
                this.plugin.settings.dictationGlobalShortcut = accelerator;
                await this.plugin.saveState();
                renderIdle();
                this.plugin.registerDictationShortcut(true);
              })();
            },
            true
          );
        })
        .addButton((button) =>
          button.setButtonText("注册快捷键").onClick(() => {
            this.plugin.registerDictationShortcut(true);
          })
        );
    }

    if (activeTab === "transcription") {
    containerEl.createEl("h3", { text: "转写服务" });
    this.renderTranscriptionServiceSlots(containerEl);

    containerEl.createEl("h3", { text: "边录边转写" });
    new Setting(containerEl)
      .setName("边录边转写（实时文字）")
      .setDesc("开启后，录音保持为一条连续音频；录音期间每隔几秒把最近的音频送去做实时转写，文字会追加显示在录音台。录音过程中也可在录音台、顶部横条或录音列表随时开启或关闭实时转写，主录音都不会中断。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.liveTranscription)).onChange(async (value) => {
          await this.plugin.setRecordingLiveTranscription(value);
        })
      );
    new Setting(containerEl)
      .setName("实时文字刷新间隔")
      .setDesc("每隔几秒追加刷新一次实时文字，桌面听写也使用该间隔边说边写，可设置 3–30 秒。间隔越短越实时，但请求次数和费用越高。")
      .addSlider((slider) =>
        slider
          .setLimits(3, 30, 1)
          .setValue(clamp(Number(this.plugin.settings.liveRefreshSeconds) || 5, 3, 30))
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.liveRefreshSeconds = value;
            await this.plugin.saveState();
          })
      );

    }

    if (activeTab === "ai") {
    containerEl.createEl("h3", { text: "AI 润色与会议纪要" });
    containerEl.createEl("p", {
      text: "AI 文本处理使用独立的 OpenAI 兼容 /chat/completions 配置。转写内容、AI 润色与会议纪要分别保存，不会覆盖原始转写；AI 润色会按上下文标注说话人。",
      cls: "setting-item-description"
    });
    this.renderTextAiServiceSlots(containerEl);
    new Setting(containerEl)
      .setName("转写完成后自动 AI 润色")
      .setDesc("只处理已成功转写的文本。失败不会删除原始转写，可在任务卡片中手动重试。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.autoPolish)).onChange(async (value) => {
          this.plugin.settings.autoPolish = value;
          await this.plugin.saveState();
        })
      );
    new Setting(containerEl)
      .setName("整场录音完成后自动生成会议纪要")
      .setDesc("普通录音在转写完成后生成；边录边转写模式会等待最后一段完成，再聚合整场内容生成一份纪要。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.autoMeetingSummary)).onChange(async (value) => {
          this.plugin.settings.autoMeetingSummary = value;
          await this.plugin.saveState();
        })
      );
    new Setting(containerEl)
      .setName("转写完成后自动生成录音标题")
      .setDesc("优先使用 AI 文本服务生成，未配置或失败时使用转写开头短句。你手动填写的录音标题不会被自动覆盖。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.autoTitle)).onChange(async (value) => {
          this.plugin.settings.autoTitle = value;
          await this.plugin.saveState();
        })
      );
    }

    if (activeTab === "prompts") {
    containerEl.createEl("h3", { text: "提示词" });
    new Setting(containerEl)
      .setName("润色补充要求")
      .setDesc("可选。会追加到内置润色提示词中，例如术语表、目标读者、格式偏好，或把“说话人 1/2”替换为真实姓名。")
      .addTextArea((text) =>
        text
          .setPlaceholder("例如：保留英文术语；说话人 1 标为张三，说话人 2 标为李四")
          .setValue(this.plugin.settings.polishPrompt || "")
          .onChange(async (value) => {
            this.plugin.settings.polishPrompt = value;
            await this.plugin.saveState();
          })
      );
    new Setting(containerEl)
      .setName("标题补充要求")
      .setDesc("可选。例如：标题包含项目名、控制在 10 个字以内。")
      .addTextArea((text) =>
        text
          .setPlaceholder("例如：标题包含“声笺”或项目名称")
          .setValue(this.plugin.settings.titlePrompt || "")
          .onChange(async (value) => {
            this.plugin.settings.titlePrompt = value;
            await this.plugin.saveState();
          })
      );
    new Setting(containerEl)
      .setName("纪要补充要求")
      .setDesc("可选。例如：按项目分组、突出风险、待办必须标注负责人。")
      .addTextArea((text) =>
        text
          .setPlaceholder("例如：按项目分组，额外增加“下一步建议”")
          .setValue(this.plugin.settings.summaryPrompt || "")
          .onChange(async (value) => {
            this.plugin.settings.summaryPrompt = value;
            await this.plugin.saveState();
          })
      );
    }

    if (activeTab === "transcription") {
    containerEl.createEl("h3", { text: "长音频" });
    new Setting(containerEl)
      .setName("自动分段")
      .setDesc("解码音频后按固定时长切段，逐段发送。某段失败后重试会跳过已完成片段。")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.splitLongAudio)).onChange(async (value) => {
          this.plugin.settings.splitLongAudio = value;
          await this.plugin.saveState();
        })
      );
    new Setting(containerEl)
      .setName("每段时长")
      .setDesc("默认 270 秒，适配只接受 5 分钟以内音频的服务。")
      .addSlider((slider) =>
        slider
          .setLimits(60, 900, 30)
          .setValue(this.plugin.settings.segmentSeconds)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.segmentSeconds = value;
            await this.plugin.saveState();
          })
      );
    new Setting(containerEl)
      .setName("分段重叠")
      .setDesc("相邻片段保留少量重叠，合并文本时会自动去除重复部分。")
      .addSlider((slider) =>
        slider
          .setLimits(0, 10, 1)
          .setValue(this.plugin.settings.overlapSeconds)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.overlapSeconds = value;
            await this.plugin.saveState();
          })
      );
    }

    if (activeTab === "queue") {
    containerEl.createEl("h3", { text: "队列操作" });
    new Setting(containerEl)
      .setName("立即处理")
      .setDesc("处理当前所有等待中的任务。")
      .addButton((button) =>
        button.setButtonText("处理队列").onClick(() => {
          void this.plugin.processQueue();
        })
      );
    new Setting(containerEl)
      .setName("失败任务")
      .setDesc("保留已完成的长音频片段，从失败处继续。")
      .addButton((button) =>
        button.setButtonText("重试全部失败项").onClick(() => {
          void this.plugin.retryFailed();
        })
      );
    }
  }
}

module.exports = VoiceInboxPlugin;

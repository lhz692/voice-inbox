"use strict";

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

function mergeTranscriptParts(parts) {
  let output = "";
  for (const rawPart of Array.isArray(parts) ? parts : []) {
    const part = normalizeTranscriptText(rawPart);
    if (!part) continue;
    if (!output) {
      output = part;
      continue;
    }
    const consumed = findTextOverlap(output, part);
    const remainder = part.slice(consumed);
    if (!remainder) continue;
    output += needsWordSpace(output, remainder) ? ` ${remainder}` : remainder;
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

function markdownForQueueItem(item) {
  const markerStart = `<!-- voice-inbox:${item.id}:start -->`;
  const markerEnd = `<!-- voice-inbox:${item.id}:end -->`;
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

function replaceQueueItemMarkdown(noteText, item) {
  const block = markdownForQueueItem(item);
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
  return new Set(["mp3", "m4a", "wav", "webm", "ogg", "oga", "flac", "aac", "mp4", "mov"]);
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
  markdownForQueueItem,
  replaceQueueItemMarkdown,
  removeQueueItemMarkdown,
  initialDailyNote,
  isAudioPath
};

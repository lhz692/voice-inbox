"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../core.js");

test("formats local paths and file names", () => {
  const date = new Date(2026, 11, 27, 9, 8, 7);
  assert.equal(core.formatDateYmd(date), "2026-12-27");
  assert.equal(core.formatTimeHms(date), "09:08:07");
  assert.equal(core.sanitizeFileName(' 访谈: A/B?  '), "访谈 A B");
  assert.equal(core.recordingNotePath("/碎片/录音/", date), "碎片/录音/2026-12-27.md");
  assert.equal(core.recordingAudioPath("附件/录音", date, "vi-test", "webm"), "附件/录音/2026-12-27/vi-test-090807.webm");
});

test("normalizes OpenAI-compatible endpoints", () => {
  assert.equal(core.normalizeOpenAIEndpoint("https://api.example.com"), "https://api.example.com/v1/audio/transcriptions");
  assert.equal(core.normalizeOpenAIEndpoint("https://api.example.com/v1/"), "https://api.example.com/v1/audio/transcriptions");
  assert.equal(core.normalizeOpenAIEndpoint("https://api.example.com/v1/audio/transcriptions"), "https://api.example.com/v1/audio/transcriptions");
});

test("validates provider settings", () => {
  assert.match(core.validateTranscriptionSettings({ provider: "openai-compatible", baseUrl: "", model: "x" }), /URL/);
  assert.match(core.validateTranscriptionSettings({ provider: "openai-compatible", baseUrl: "https://x", model: "" }), /模型/);
  assert.equal(core.validateTranscriptionSettings({ provider: "whisper-cpp", baseUrl: "http://127.0.0.1:8080/inference", model: "" }), "");
});

test("splits long audio with bounded overlap", () => {
  assert.deepEqual(core.segmentRanges(120, 270, 2), [{ start: 0, end: 120 }]);
  const ranges = core.segmentRanges(600, 270, 2);
  assert.equal(ranges.length, 3);
  assert.deepEqual(ranges[0], { start: 0, end: 270 });
  assert.equal(ranges[1].start, 268);
  assert.equal(ranges[1].end, 538);
  assert.equal(ranges[2].start, 536);
  assert.equal(ranges[2].end, 600);
});

test("merges overlapping long-audio transcript segments", () => {
  const merged = core.mergeTranscriptParts([
    "今天我们讨论录音转写和笔记整理",
    "录音转写和笔记整理需要自动分段",
    "需要自动分段并保留时间顺序"
  ]);
  assert.equal(merged, "今天我们讨论录音转写和笔记整理需要自动分段并保留时间顺序");
});

test("returns only the newly appended text from an incremental transcript part", () => {
  const first = core.appendTranscriptPart("", "今天我们讨论实时听写");
  assert.equal(first.appended, "今天我们讨论实时听写");
  const second = core.appendTranscriptPart(first.transcript, "今天我们讨论实时听写并立即写入");
  assert.equal(second.appended, "并立即写入");
  assert.equal(second.transcript, "今天我们讨论实时听写并立即写入");
  const duplicate = core.appendTranscriptPart(second.transcript, "今天我们讨论实时听写并立即写入");
  assert.equal(duplicate.appended, "");
  assert.equal(duplicate.transcript, second.transcript);
});

test("replaces an existing queue block idempotently", () => {
  const item = {
    id: "vi-1",
    title: "访谈",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    status: "pending",
    progress: { done: 0, total: 0 },
    segmentTexts: []
  };
  const first = core.replaceQueueItemMarkdown(core.initialDailyNote(new Date(2026, 11, 27)), item);
  const done = { ...item, status: "done", transcript: "转写完成" };
  const second = core.replaceQueueItemMarkdown(first, done);
  assert.equal((second.match(/voice-inbox:vi-1:start/g) || []).length, 1);
  assert.match(second, /转写完成/);
  assert.doesNotMatch(second, /已加入转写队列/);
});

test("recognizes supported audio paths", () => {
  assert.equal(core.isAudioPath("录音/a.m4a"), true);
  assert.equal(core.isAudioPath("录音/a.md"), false);
});

test("exposes the Resojot-style provider presets with isolated configs", () => {
  const settings = core.defaultSettings();
  assert.deepEqual(Object.keys(core.PROVIDER_DEFINITIONS), [
    "openai-compatible",
    "whisper-cpp",
    "siliconFlow",
    "openaiOfficial",
    "localOpenAiCompatible",
    "magpie",
    "mimoAsr",
    "cloudflareWorkersAi",
    "tencentAsr",
    "aliyunDashScopeAsr",
    "volcengineAsr",
    "azureSpeech",
    "googleSpeechV1",
    "geminiAudio",
    "localNativeAsr"
  ]);
  assert.equal(
    settings.providerConfigs.siliconFlow.model,
    "FunAudioLLM/SenseVoiceSmall"
  );
  settings.providerConfigs.siliconFlow.apiKey = "only-siliconflow";
  assert.equal(settings.providerConfigs.openaiOfficial.apiKey, "");
});

test("migrates legacy flat provider settings into the selected provider config", () => {
  const settings = core.migrateSettings({
    provider: "openai-compatible",
    baseUrl: "http://127.0.0.1:9000/v1",
    apiKey: "legacy-key",
    model: "whisper-large-v3",
    language: "zh",
    prompt: "专有名词"
  });
  assert.equal(settings.provider, "openai-compatible");
  assert.equal(settings.providerConfigs["openai-compatible"].baseUrl, "http://127.0.0.1:9000/v1");
  assert.equal(settings.providerConfigs["openai-compatible"].model, "whisper-large-v3");
  assert.equal(settings.providerConfigs.siliconFlow.apiKey, "");
  assert.equal(settings.liveTranscription, false);
  assert.equal(settings.liveChunkSeconds, 30);
  assert.equal(settings.autoPolish, false);
  assert.equal(settings.autoMeetingSummary, false);
  assert.equal(settings.autoSpeaker, false);
  assert.equal(settings.speakerPrompt, undefined);
  assert.equal(settings.autoTitle, true);
  assert.equal(settings.recentListMode, "clips");
  assert.equal(settings.recentClipTitleMode, "heading");
  assert.equal(settings.recordingDisplay, "none");
  assert.equal(settings.interfaceScale, 100);
});

test("validates dedicated provider credentials and endpoint shapes", () => {
  assert.match(core.validateProviderConfig("cloudflareWorkersAi", {}), /Account ID|API Key/);
  assert.equal(
    core.validateProviderConfig("cloudflareWorkersAi", {
      accountId: "0123456789abcdef0123456789abcdef",
      apiKey: "token",
      model: "@cf/openai/whisper-large-v3-turbo"
    }),
    ""
  );
  assert.match(core.validateProviderConfig("tencentAsr", { secretId: "id" }), /SecretKey/);
  assert.equal(
    core.validateProviderConfig("tencentAsr", {
      secretId: "id",
      secretKey: "secret",
      region: "ap-shanghai",
      engineModelType: "16k_zh",
      channelNum: "1"
    }),
    ""
  );
  assert.match(core.validateProviderConfig("googleSpeechV1", { serviceAccountJson: "{" }), /JSON/);
  assert.equal(
    core.validateProviderConfig("localNativeAsr", {
      sidecarPath: "/opt/homebrew/bin/whisper-cli",
      modelId: "/models/ggml-large-v3-turbo.bin"
    }),
    ""
  );
});

test("builds provider-specific endpoints and excludes secrets from signatures", () => {
  const settings = core.defaultSettings();
  settings.provider = "openaiOfficial";
  assert.equal(
    core.normalizeTranscriptionEndpoint(settings),
    "https://api.openai.com/v1/audio/transcriptions"
  );
  settings.provider = "mimoAsr";
  settings.providerConfigs.mimoAsr.apiKey = "secret-a";
  assert.equal(
    core.normalizeTranscriptionEndpoint(settings),
    "https://token-plan-cn.xiaomimimo.com/v1/chat/completions"
  );
  const firstSignature = core.providerSignature(settings);
  settings.providerConfigs.mimoAsr.apiKey = "secret-b";
  assert.equal(core.providerSignature(settings), firstSignature);
  settings.providerConfigs.mimoAsr.model = "another-asr-model";
  assert.notEqual(core.providerSignature(settings), firstSignature);
  assert.equal(firstSignature.includes("secret"), false);
});

test("normalizes chat completion endpoints for AI polish and summaries", () => {
  assert.equal(
    core.normalizeChatEndpoint("https://api.siliconflow.cn/v1"),
    "https://api.siliconflow.cn/v1/chat/completions"
  );
  assert.equal(
    core.normalizeChatEndpoint("https://ark.cn-beijing.volces.com/api/v3"),
    "https://ark.cn-beijing.volces.com/api/v3/chat/completions"
  );
  assert.equal(
    core.normalizeChatEndpoint("https://example.com/custom/chat/completions"),
    "https://example.com/custom/chat/completions"
  );
  assert.match(core.validateTextAiSettings({ textAiBaseUrl: "", textAiModel: "x" }), /URL/);
  assert.equal(
    core.validateTextAiSettings({
      textAiBaseUrl: "http://127.0.0.1:11434/v1",
      textAiModel: "qwen2.5"
    }),
    ""
  );
});

test("supports the Magpie local gateway for transcription and chat models", () => {
  const settings = core.defaultSettings();
  settings.provider = "magpie";
  assert.equal(core.validateTranscriptionSettings(settings), "");
  assert.equal(
    core.normalizeTranscriptionEndpoint(settings),
    "http://127.0.0.1:3425/v1/audio/transcriptions"
  );
  assert.equal(
    core.magpieModelsEndpoint("http://127.0.0.1:3425/v1", "chat"),
    "http://127.0.0.1:3425/v1/models?kind=chat"
  );
  assert.equal(
    core.magpieModelsEndpoint("http://127.0.0.1:3425", "transcription"),
    "http://127.0.0.1:3425/v1/models?kind=transcription"
  );
  assert.equal(core.isLocalMagpieUrl("http://127.0.0.1:3425/v1"), true);
  assert.equal(core.isLocalMagpieUrl("http://localhost:3425/v1"), true);
  assert.equal(core.isLocalMagpieUrl("http://192.168.1.20:3425/v1"), false);
  settings.providerConfigs.magpie.model = "";
  assert.match(core.validateTranscriptionSettings(settings), /模型/);
  settings.providerConfigs.magpie.model = "codex/codex-transcribe";
  assert.equal(core.validateTranscriptionSettings(settings), "");
  assert.equal(
    core.normalizeTranscriptionEndpoint(settings),
    "http://127.0.0.1:3425/v1/audio/transcriptions"
  );
});

test("writes transcript, polish, and meeting minutes into separate note sections", () => {
  const item = {
    id: "vi-ai",
    title: "项目周会",
    audioPath: "附件/录音/a.wav",
    createdAtLabel: "2026-12-27 10:00:00",
    status: "done",
    progress: { done: 1, total: 1 },
    segmentTexts: [],
    transcript: "原始转写内容",
    speakerText: "旧版独立说话人结果",
    polishedText: "整理后的正文",
    summaryOwner: true,
    meetingSummary: "## 会议概览\n\n讨论项目进度。"
  };
  const markdown = core.markdownForQueueItem(item);
  assert.match(markdown, /### 转写内容/);
  assert.match(markdown, /原始转写内容/);
  assert.doesNotMatch(markdown, /### 说话人区分/);
  assert.doesNotMatch(markdown, /旧版独立说话人结果/);
  assert.match(markdown, /### AI 润色/);
  assert.match(markdown, /整理后的正文/);
  assert.doesNotMatch(markdown, /<details>/);
  assert.ok(markdown.indexOf("### 转写内容") < markdown.indexOf("### AI 润色"));
  assert.match(markdown, /### 会议纪要/);
  assert.match(markdown, /讨论项目进度/);
});

test("recognizes auto-generated recording titles but not custom titles", () => {
  assert.equal(core.isAutoRecordingTitle("录音 2026-12-27 12 35 46"), true);
  assert.equal(core.isAutoRecordingTitle("录音 2026-12-27 12:35:46"), true);
  assert.equal(core.isAutoRecordingTitle("录音 2026-12-27 12 35 46 · 第 2 段"), true);
  assert.equal(core.isAutoRecordingTitle("产品周会"), false);
  assert.equal(core.isAutoRecordingTitle(""), false);
});

test("derives a short fallback title from transcript text", () => {
  assert.equal(core.deriveTitleFromText("项目进度回顾。"), "项目进度回顾");
  assert.equal(core.deriveTitleFromText("第一句内容。第二句内容。"), "第一句内容");
  assert.equal(core.deriveTitleFromText("hello hello,你好你好，可以了。"), "hello hello 你好你好 可以了");
  assert.equal(core.deriveTitleFromText(""), "");
  assert.equal(core.deriveTitleFromText("一二三四五六七八九十", 4), "一二三四…");
});

test("keeps a meeting summary only on its designated live-session owner", () => {
  const base = {
    audioPath: "附件/录音/a.wav",
    createdAtLabel: "2026-12-27 10:00:00",
    status: "done",
    progress: { done: 1, total: 1 },
    segmentTexts: [],
    transcript: "分段转写",
    meetingSummary: "整场会议纪要"
  };
  const hidden = core.markdownForQueueItem({ ...base, id: "part-1", summaryOwner: false });
  const visible = core.markdownForQueueItem({ ...base, id: "part-2", summaryOwner: true });
  assert.doesNotMatch(hidden, /整场会议纪要/);
  assert.match(visible, /整场会议纪要/);
});

test("formats audio durations for the queue", () => {
  assert.equal(core.formatDurationMs(5150), "00:05");
  assert.equal(core.formatDurationMs(315000), "05:15");
  assert.equal(core.formatDurationMs(3723000), "01:02:03");
  assert.equal(core.formatDurationMs(0), "");
  assert.equal(core.formatDurationMs(undefined), "");
});

test("writes the audio duration into the queue note block", () => {
  const item = {
    id: "vi-duration",
    title: "访谈",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    durationMs: 315000,
    status: "pending",
    progress: { done: 0, total: 0 },
    segmentTexts: []
  };
  const markdown = core.markdownForQueueItem(item);
  assert.match(markdown, /\*\*音频时长：\*\* 05:15/);
});

test("removes a queue block from a note without touching other blocks", () => {
  const first = {
    id: "vi-a",
    title: "第一段",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    status: "done",
    progress: { done: 1, total: 1 },
    segmentTexts: [],
    transcript: "第一段内容"
  };
  const second = { ...first, id: "vi-b", title: "第二段", transcript: "第二段内容" };
  let note = core.initialDailyNote(new Date(2026, 11, 27));
  note = core.replaceQueueItemMarkdown(note, first);
  note = core.replaceQueueItemMarkdown(note, second);
  const cleaned = core.removeQueueItemMarkdown(note, "vi-a");
  assert.doesNotMatch(cleaned, /第一段内容/);
  assert.doesNotMatch(cleaned, /voice-inbox:vi-a/);
  assert.match(cleaned, /第二段内容/);
  assert.match(cleaned, /voice-inbox:vi-b:start/);
  assert.equal(core.removeQueueItemMarkdown(cleaned, "vi-a"), cleaned);
});

test("removes the trailing queue block and keeps the note header", () => {
  const item = {
    id: "vi-only",
    title: "唯一一段",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    status: "pending",
    progress: { done: 0, total: 0 },
    segmentTexts: []
  };
  const note = core.replaceQueueItemMarkdown(core.initialDailyNote(new Date(2026, 11, 27)), item);
  const cleaned = core.removeQueueItemMarkdown(note, "vi-only");
  assert.doesNotMatch(cleaned, /voice-inbox:vi-only/);
  assert.match(cleaned, /# 2026-12-27 录音/);
});

test("clears transcript content while keeping the audio embed", () => {
  const item = {
    id: "vi-text-only",
    title: "保留录音",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    durationMs: 1000,
    status: "done",
    transcript: "需要删除的转写",
    segmentTexts: ["分段文本"],
    polishedText: "需要删除的润色",
    customSpeakerNames: ["张三"],
    meetingSummary: "需要删除的纪要",
    liveDraft: "实时草稿",
    progress: { done: 1, total: 1 }
  };

  core.clearQueueItemTranscript(item);
  const markdown = core.markdownForQueueItem(item);

  assert.equal(item.status, "done");
  assert.equal(item.textDeleted, true);
  assert.equal(core.itemTranscript(item), "");
  assert.equal(item.polishedText, "");
  assert.equal(item.meetingSummary, "");
  assert.deepEqual(item.customSpeakerNames, []);
  assert.match(markdown, /!\[\[附件\/录音\/a\.webm\]\]/);
  assert.match(markdown, /\*\*转写状态：\*\* 文本已删除/);
  assert.match(markdown, /转写文本已删除，录音文件仍已保留/);
  assert.doesNotMatch(markdown, /需要删除|实时草稿|分段文本/);
});

test("marks an audio file as deleted while preserving transcript text", () => {
  const item = {
    id: "vi-audio-only",
    title: "保留文本",
    audioPath: "附件/录音/a.webm",
    createdAtLabel: "2026-12-27 09:00:00",
    status: "done",
    transcript: "需要保留的转写",
    segmentTexts: []
  };

  core.markQueueItemAudioDeleted(item);
  const markdown = core.markdownForQueueItem(item);

  assert.equal(item.audioDeleted, true);
  assert.doesNotMatch(markdown, /!\[\[附件\/录音\/a\.webm\]\]/);
  assert.match(markdown, /录音文件已删除/);
  assert.match(markdown, /需要保留的转写/);
});

test("parses speaker labels from AI polished content", () => {
  const text = "说话人 1：你好。\n\n说话人 2：你好，我在。\n说话人 1：继续。";
  const speakerLines = core.polishedSpeakerLines(text).filter((line) => line.kind === "speaker");
  assert.deepEqual(
    speakerLines.map((line) => [line.label, line.occurrence, line.content]),
    [
      ["说话人 1", 0, "你好。"],
      ["说话人 2", 1, "你好，我在。"],
      ["说话人 1", 2, "继续。"]
    ]
  );
  assert.deepEqual(core.polishedSpeakerNames(text), [
    { label: "说话人 1", count: 2 },
    { label: "说话人 2", count: 1 }
  ]);
});

test("renames every speaker label or only one occurrence", () => {
  const text = "说话人 1：你好。\n说话人 2：你好，我在。\n说话人 1：继续。";
  assert.equal(core.normalizeSpeakerName(" 张三： "), "张三");
  const bulk = core.renameSpeakerEverywhere(text, "说话人 1", "张三");
  assert.equal(bulk.changed, 2);
  assert.equal(bulk.fromLabel, "说话人 1");
  assert.equal((bulk.text.match(/张三：/g) || []).length, 2);
  assert.equal((bulk.text.match(/说话人 1/g) || []).length, 0);
  assert.deepEqual(core.polishedSpeakerNames(bulk.text, ["张三"]), [
    { label: "张三", count: 2 },
    { label: "说话人 2", count: 1 }
  ]);

  const individual = core.renameSpeakerLabelAt(bulk.text, 2, "李四", ["张三"]);
  assert.equal(individual.changed, 1);
  assert.equal(individual.fromLabel, "张三");
  assert.deepEqual(
    core
      .polishedSpeakerLines(individual.text, ["张三", "李四"])
      .filter((line) => line.kind === "speaker")
      .map((line) => line.label),
    ["张三", "说话人 2", "李四"]
  );
});

test("provides three AI service slots with backups disabled by default", () => {
  const services = core.defaultSettings().textAiServices;
  assert.equal(services.length, 3);
  assert.equal(services[0].enabled, true);
  assert.equal(services[1].enabled, false);
  assert.equal(services[2].enabled, false);
  assert.equal(services[1].preset, "magpie");
});

test("defaults live transcription to a five-second refresh interval", () => {
  assert.equal(core.defaultSettings().liveRefreshSeconds, 5);
});

test("shows two latest live-text lines in the recording strip by default", () => {
  const settings = core.defaultSettings();
  assert.equal(settings.recordingStripLiveText, true);
  assert.equal(settings.recordingStripLiveLines, 2);
});

test("normalizes recording strip live-text settings", () => {
  const hidden = core.migrateSettings({
    recordingStripLiveText: false,
    recordingStripLiveLines: 99
  });
  assert.equal(hidden.recordingStripLiveText, false);
  assert.equal(hidden.recordingStripLiveLines, 12);

  const minimum = core.migrateSettings({
    recordingStripLiveText: true,
    recordingStripLiveLines: 1
  });
  assert.equal(minimum.recordingStripLiveLines, 2);

  const fallback = core.migrateSettings({ recordingStripLiveLines: "invalid" });
  assert.equal(fallback.recordingStripLiveLines, 2);
});

test("migrates legacy AI settings into the primary slot only", () => {
  const settings = core.migrateSettings({
    provider: "magpie",
    textAiPreset: "magpie",
    textAiBaseUrl: "http://127.0.0.1:3425/v1",
    textAiApiKey: "legacy-key",
    textAiModel: "workbuddy/glm-5.3-flash",
    textAiTemperature: 0.4
  });
  const services = core.textAiServices(settings);
  assert.equal(services.length, 3);
  assert.equal(services[0].enabled, true);
  assert.equal(services[0].preset, "magpie");
  assert.equal(services[0].model, "workbuddy/glm-5.3-flash");
  assert.equal(services[0].temperature, 0.4);
  assert.equal(services[1].enabled, false);
  assert.equal(services[2].enabled, false);
  assert.equal(settings.textAiModel, "workbuddy/glm-5.3-flash");
});

test("normalizes transcription fallback providers without duplicates", () => {
  const settings = core.migrateSettings({
    provider: "openai-compatible",
    fallbackProviders: ["openai-compatible", "magpie", "magpie", "whisper-cpp"]
  });
  assert.deepEqual(settings.fallbackProviders, ["", "magpie"]);

  const ordered = core.migrateSettings({
    provider: "openai-compatible",
    fallbackProviders: ["magpie", "whisper-cpp"]
  });
  assert.deepEqual(ordered.fallbackProviders, ["magpie", "whisper-cpp"]);
  assert.deepEqual(core.transcriptionServiceIds(ordered), [
    "openai-compatible",
    "magpie",
    "whisper-cpp"
  ]);
});

test("accepts a valid transcription backup when the primary is incomplete", () => {
  const settings = core.defaultSettings();
  settings.provider = "openai-compatible";
  settings.fallbackProviders = ["magpie", ""];
  assert.equal(core.validateTranscriptionSettings(settings), "");
  settings.fallbackProviders = ["", ""];
  assert.match(core.validateTranscriptionSettings(settings), /URL/);
});

test("validates enabled AI services and falls back when one is valid", () => {
  const settings = core.defaultSettings();
  settings.textAiServices = [
    {
      enabled: true,
      preset: "openai-compatible",
      baseUrl: "",
      apiKey: "",
      model: "model-a",
      temperature: 0.2
    },
    {
      enabled: true,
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
  assert.equal(core.validateTextAiSettings(settings), "");
  settings.textAiServices[2].baseUrl = "";
  assert.equal(core.validateTextAiSettings(settings), "");
  settings.textAiServices[1].baseUrl = "";
  assert.match(core.validateTextAiSettings(settings), /URL/);
});

test("changes the transcription signature when backups change but hides secrets", () => {
  const settings = core.defaultSettings();
  settings.providerConfigs["openai-compatible"] = {
    ...settings.providerConfigs["openai-compatible"],
    baseUrl: "https://api.example.com/v1",
    apiKey: "do-not-leak",
    model: "whisper-large"
  };
  const primaryOnly = core.providerSignature(settings);
  assert.doesNotMatch(primaryOnly, /do-not-leak/);
  settings.fallbackProviders = ["magpie", "whisper-cpp"];
  const withBackups = core.providerSignature(settings);
  assert.notEqual(withBackups, primaryOnly);
  assert.match(withBackups, /magpie/);
  assert.match(withBackups, /whisper-cpp/);
});

test("normalizes recording tags and matches every selected tag", () => {
  assert.deepEqual(core.normalizeRecordingTags(" #周会, 项目A；周会 、 需求会 "), [
    "周会",
    "项目A",
    "需求会"
  ]);
  assert.equal(core.matchesRecordingTags(["项目A", "周会"], ["周会"]), true);
  assert.equal(core.matchesRecordingTags(["项目A", "周会"], ["项目A", "周会"]), true);
  assert.equal(core.matchesRecordingTags(["项目A", "周会"], ["项目A", "需求会"]), false);
  assert.equal(core.matchesRecordingTags([], []), true);
});

test("computes local today, week, month, and custom date ranges", () => {
  const now = new Date(2026, 11, 30, 14, 30, 0);
  assert.deepEqual(core.dateRangeForPreset("today", now), {
    start: new Date(2026, 11, 30).getTime(),
    end: new Date(2026, 11, 31).getTime()
  });
  assert.deepEqual(core.dateRangeForPreset("week", now), {
    start: new Date(2026, 11, 28).getTime(),
    end: new Date(2027, 0, 4).getTime()
  });
  assert.deepEqual(core.dateRangeForPreset("month", now), {
    start: new Date(2026, 11, 1).getTime(),
    end: new Date(2027, 0, 1).getTime()
  });
  const custom = core.dateRangeForPreset("custom", now, "2026-12-01", "2026-12-03");
  assert.equal(
    core.isTimestampInDateRange(new Date(2026, 11, 3, 23, 59, 59).getTime(), custom),
    true
  );
  assert.equal(
    core.isTimestampInDateRange(new Date(2026, 11, 4, 0, 0, 0).getTime(), custom),
    false
  );
  assert.equal(core.dateRangeForPreset("all", now), null);
  assert.equal(core.dateRangeForPreset("custom", now, "", ""), null);
  assert.equal(core.parseLocalDate("2026-02-30"), null);
});

test("normalizes, imports, exports, and applies terminology rules", () => {
  const glossary = core.normalizeGlossary(
    "- 思捷生品 => 硅基流动\n声笺应声 -> 声笺\n重复规则=>一\n重复规则=>二"
  );
  assert.deepEqual(glossary, [
    { from: "思捷生品", to: "硅基流动" },
    { from: "声笺应声", to: "声笺" },
    { from: "重复规则", to: "一" }
  ]);
  assert.equal(
    core.applyGlossary("思捷生品和声笺应声都在使用，重复规则也一样。", glossary),
    "硅基流动和声笺都在使用，一也一样。"
  );
  const exported = core.glossaryToMarkdown(glossary);
  assert.match(exported, /- 思捷生品 => 硅基流动/);
  assert.deepEqual(core.normalizeGlossary(exported), glossary);
});

test("renders configurable recording note templates", () => {
  const item = {
    id: "vi-template",
    title: "产品周会",
    audioPath: "附件/录音/周会.m4a",
    createdAt: new Date(2026, 11, 28, 9, 30, 0).getTime(),
    createdAtLabel: "2026-12-28 09:30:00",
    status: "done",
    progress: { done: 1, total: 1 },
    segmentTexts: [],
    transcript: "原始转写",
    speakerTranscript: "说话人 1：大家好",
    polishedText: "润色正文",
    meetingSummary: "## 会议概览\n\n讨论发布。",
    todos: [{ text: "周五发布", checked: false }],
    tags: ["周会", "项目A"]
  };
  const markdown = core.markdownForQueueItem(item, {
    template: [
      "# {{title}}",
      "{{date}} {{time}}",
      "{{audio}}",
      "## 话者",
      "{{speakers}}",
      "## 润色",
      "{{polished}}",
      "## 待办",
      "{{todos}}"
    ].join("\n")
  });
  assert.match(markdown, /# 产品周会/);
  assert.match(markdown, /!\[\[附件\/录音\/周会\.m4a\]\]/);
  assert.match(markdown, /说话人 1：大家好/);
  assert.match(markdown, /- \[ \] 周五发布/);
  assert.match(markdown, /voice-inbox:vi-template:start/);
});

test("supports per-recording note names and configurable audio names", () => {
  const settings = core.migrateSettings({
    noteWriteMode: "perRecording",
    noteNamingTemplate: "{{date}}/{{title}}-{{source}}",
    audioNamingTemplate: "{{date}}/{{title}}/{{id}}-{{compactTime}}",
    audioFolder: "附件/录音",
    noteFolder: "会议记录"
  });
  assert.equal(
    core.recordingNotePathForSettings(
      settings,
      new Date(2026, 11, 28, 9, 30, 0),
      "产品周会",
      "vi-name"
    ),
    "会议记录/2026-12-28/产品周会-microphone.md"
  );
  assert.equal(
    core.recordingAudioPathForSettings(
      settings,
      new Date(2026, 11, 28, 9, 30, 0),
      "vi-name",
      "m4a",
      "产品周会",
      "system"
    ),
    "附件/录音/2026-12-28/产品周会/vi-name-093000.m4a"
  );

  const defaults = core.migrateSettings({});
  const date = new Date(2026, 11, 28, 9, 30, 0);
  assert.equal(
    core.recordingAudioPathForSettings(defaults, date, "vi-default", "webm"),
    core.recordingAudioPath(defaults.audioFolder, date, "vi-default", "webm")
  );
});

test("parses loose and checkbox todos and updates a centralized todo note", () => {
  assert.deepEqual(core.parseTodoItems("- [ ] 完成设计\n- [x] 发布测试"), [
    { text: "完成设计", checked: false },
    { text: "发布测试", checked: true }
  ]);
  assert.deepEqual(
    core.extractLooseTodoItems("## 待办事项\n- 张三：确认排期\n- [ ] 补测试"),
    [
      { text: "张三：确认排期", checked: false },
      { text: "补测试", checked: false }
    ]
  );
  const item = {
    id: "vi-todo",
    title: "周会",
    summaryOwner: true,
    todos: [
      { text: "确认排期", checked: false },
      { text: "补测试", checked: true }
    ]
  };
  let note = core.initialTodoNote();
  note = core.replaceTodoBlock(note, item);
  assert.match(note, /voice-inbox-todo:vi-todo:start/);
  assert.match(note, /- \[ \] 确认排期/);
  item.todos[0].checked = true;
  note = core.replaceTodoBlock(note, item);
  assert.equal((note.match(/voice-inbox-todo:vi-todo:start/g) || []).length, 1);
  assert.match(note, /- \[x\] 确认排期/);
  const cleaned = core.removeTodoBlock(note, "vi-todo");
  assert.doesNotMatch(cleaned, /确认排期/);
});

test("clusters acoustic speaker frames and maps transcript turns", () => {
  const frames = [
    { start: 0, end: 3, features: [1, 0, 0] },
    { start: 3, end: 6, features: [1, 0.02, 0] },
    { start: 6, end: 9, features: [0, 1, 0] },
    { start: 9, end: 12, features: [0, 0.98, 0] }
  ];
  const turns = core.clusterSpeakerFrames(frames, { speakerCount: 2 });
  assert.equal(new Set(turns.map((turn) => turn.speaker)).size, 2);
  const transcript = core.buildSpeakerTranscript(
    "第一段讨论方案。第二段确认负责人。",
    turns
  );
  assert.match(transcript, /说话人 1：/);
  assert.match(transcript, /说话人 2：/);
});

test("defaults all workflow extensions to safe migration values", () => {
  const settings = core.migrateSettings({});
  assert.equal(settings.noteWriteMode, "daily");
  assert.equal(settings.autoCollectTodos, false);
  assert.equal(settings.recordingSource, "microphone");
  assert.equal(settings.microphoneInputDeviceId, "");
  assert.equal(settings.microphoneVoiceFilter, true);
  assert.equal(settings.systemAudioInputDeviceId, "");
  assert.equal(settings.speakerCount, 0);
  assert.equal(settings.speakerMax, 4);
  assert.equal(settings.todoNotePath, "声笺/待办.md");
  assert.deepEqual(settings.glossary, []);
});

test("migrates default recording source preference", () => {
  assert.equal(core.migrateSettings({ recordingSource: "system" }).recordingSource, "system");
  assert.equal(core.migrateSettings({ recordingSource: "mixed" }).recordingSource, "mixed");
  assert.equal(core.migrateSettings({ recordingSource: "unknown" }).recordingSource, "microphone");
  assert.equal(
    core.migrateSettings({ systemAudioIncludeMicrophone: true }).recordingSource,
    "microphone"
  );
  assert.equal(
    core.migrateSettings({ systemAudioIncludeMicrophone: false }).recordingSource,
    "microphone"
  );
  assert.equal(
    core.migrateSettings({
      recordingSource: "microphone",
      systemAudioIncludeMicrophone: true
    }).recordingSource,
    "microphone"
  );
  assert.equal(
    core.migrateSettings({ settings: { systemAudioIncludeMicrophone: true } }).recordingSource,
    "microphone"
  );
  assert.equal(
    core.migrateSettings({ systemAudioInputDeviceId: "  blackhole-id  " })
      .systemAudioInputDeviceId,
    "blackhole-id"
  );
  assert.equal(
    core.migrateSettings({ microphoneInputDeviceId: "  builtin-mic-id  " })
      .microphoneInputDeviceId,
    "builtin-mic-id"
  );
  assert.equal(core.migrateSettings({ microphoneVoiceFilter: false }).microphoneVoiceFilter, false);
});

test("captures shortcuts from keyboard events and formats display text", () => {
  assert.equal(
    core.acceleratorFromKeyboardEvent(
      { code: "KeyD", key: "∂", ctrlKey: true, altKey: true },
      "darwin"
    ),
    "Control+Alt+D"
  );
  assert.equal(
    core.acceleratorFromKeyboardEvent(
      { code: "Space", key: " ", metaKey: true, altKey: true },
      "darwin"
    ),
    "Command+Alt+Space"
  );
  assert.equal(
    core.acceleratorFromKeyboardEvent(
      { code: "KeyD", key: "d", ctrlKey: false, altKey: false, metaKey: false },
      "darwin"
    ),
    ""
  );
  assert.equal(core.acceleratorFromKeyboardEvent({ code: "F8", key: "F8" }, "win32"), "F8");
  assert.equal(core.formatAcceleratorDisplay("Control+Alt+D", "darwin"), "⌃⌥D");
  assert.equal(
    core.formatAcceleratorDisplay("CommandOrControl+Alt+Space", "darwin"),
    "⌥⌘Space"
  );
  assert.equal(core.formatAcceleratorDisplay("Control+Alt+D", "win32"), "Ctrl+Alt+D");
  assert.equal(core.formatAcceleratorDisplay("", "darwin"), "");
});

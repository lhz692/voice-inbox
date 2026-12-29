"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");

const root = path.join(__dirname, "..");
const core = require(path.join(root, "core.js"));
const notices = [];

class Notice {
  constructor(message) {
    notices.push(String(message));
  }
}

const obsidianStub = {
  Plugin: class {},
  ItemView: class {},
  PluginSettingTab: class {},
  Setting: class {},
  Notice,
  TFile: class {},
  MarkdownView: class {},
  requestUrl: async () => ({}),
  normalizePath: (value) => value,
  setIcon: () => {}
};

const originalLoad = Module._load;
const electronStubState = { electron: null, remote: null, windowElectron: null };
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") return obsidianStub;
  if (request === "electron") {
    if (electronStubState.electron) return electronStubState.electron;
    throw new Error("electron unavailable in test");
  }
  if (request === "@electron/remote") {
    if (electronStubState.remote) return electronStubState.remote;
    throw new Error("@electron/remote unavailable in test");
  }
  return originalLoad.call(this, request, parent, isMain);
};

class FakeTrack {
  constructor(kind, label = "", settings = {}) {
    this.kind = kind;
    this.label = label;
    this.settings = { sampleRate: 48000, channelCount: 1, ...settings };
    this.enabled = true;
    this.stopped = false;
    this.listeners = [];
  }

  getSettings() {
    return { ...this.settings };
  }

  stop() {
    this.stopped = true;
  }

  addEventListener(type, callback) {
    if (type === "ended") this.listeners.push(callback);
  }

  triggerEnded() {
    for (const callback of this.listeners) callback();
  }
}

class FakeStream {
  constructor(tracks = []) {
    this.tracks = tracks;
  }

  getTracks() {
    return this.tracks;
  }

  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === "audio");
  }

  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === "video");
  }
}

class FakeMediaRecorder {
  static instances = [];

  static isTypeSupported() {
    return true;
  }

  constructor(stream, options) {
    this.stream = stream;
    this.options = options;
    this.state = "inactive";
    this.listeners = {};
    FakeMediaRecorder.instances.push(this);
  }

  addEventListener(type, callback) {
    (this.listeners[type] ||= []).push(callback);
  }

  emit(type, event = {}) {
    for (const callback of this.listeners[type] || []) callback(event);
  }

  emitData(data) {
    this.emit("dataavailable", { data });
  }

  emitStop() {
    this.state = "inactive";
    this.emit("stop");
  }

  start() {
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
  }

  pause() {
    this.state = "paused";
  }

  resume() {
    this.state = "recording";
  }
}

class FakeAudioContext {
  static instances = [];

  constructor(options = {}) {
    this.options = options;
    this.state = "running";
    this.closed = false;
    this.filters = [];
    this.destinationNode = { stream: new FakeStream([new FakeTrack("audio")]) };
    FakeAudioContext.instances.push(this);
  }

  createMediaStreamDestination() {
    return this.destinationNode;
  }

  createMediaStreamSource(stream) {
    return {
      stream,
      connected: false,
      connect() {
        this.connected = true;
      },
      disconnect() {
        this.connected = false;
      }
    };
  }

  createBiquadFilter() {
    const filter = {
      type: "",
      frequency: { value: 0 },
      Q: { value: 0 },
      connected: false,
      connect() {
        this.connected = true;
      },
      disconnect() {
        this.connected = false;
      }
    };
    this.filters.push(filter);
    return filter;
  }

  resume() {
    this.state = "running";
    return Promise.resolve();
  }

  close() {
    this.closed = true;
    return Promise.resolve();
  }
}

global.Notice = Notice;
global.MediaStream = FakeStream;
global.MediaRecorder = FakeMediaRecorder;
global.window = {
  AudioContext: FakeAudioContext,
  electron: null,
  setInterval: () => 1,
  clearInterval: () => {},
  setTimeout: () => 1,
  clearTimeout: () => {}
};

const defaultAudioInputs = [
  { kind: "audioinput", deviceId: "mic-id", label: "MacBook Air麦克风", groupId: "mic" },
  { kind: "audioinput", deviceId: "blackhole-id", label: "BlackHole 2ch", groupId: "blackhole" },
  { kind: "audiooutput", deviceId: "speaker-id", label: "MacBook Air扬声器", groupId: "speaker" }
];

const mediaState = {
  microphoneRequests: 0,
  systemRequests: 0,
  displayRequests: 0,
  lastMicrophoneAudioConstraints: null,
  failMicrophone: false,
  failSystem: false,
  devices: defaultAudioInputs
};

const mediaDevices = {
  async enumerateDevices() {
    return mediaState.devices.map((device) => ({ ...device }));
  },
  async getUserMedia(constraints = {}) {
    const deviceId = constraints.audio?.deviceId?.exact;
    if (deviceId === "blackhole-id" || deviceId === "saved-virtual-id") {
      mediaState.systemRequests += 1;
      if (mediaState.failSystem) throw new Error("虚拟声卡不可用");
      return new FakeStream([new FakeTrack("audio")]);
    }
    mediaState.microphoneRequests += 1;
    mediaState.lastMicrophoneAudioConstraints = constraints.audio || {};
    if (mediaState.failMicrophone) throw new Error("麦克风不可用");
    return new FakeStream([new FakeTrack("audio")]);
  },
  async getDisplayMedia() {
    mediaState.displayRequests += 1;
    throw new Error("Not supported");
  }
};

Object.defineProperty(global, "navigator", {
  value: { mediaDevices },
  configurable: true
});

const VoiceInboxPlugin = require(path.join(root, "src", "main.js"));

function createPlugin(settings = {}) {
  const plugin = Object.create(VoiceInboxPlugin.prototype);
  plugin.settings = core.migrateSettings(settings);
  plugin.queue = [];
  plugin.recording = null;
  plugin.recordingDisplayEl = null;
  plugin.recordingDisplayMode = "";
  plugin.durationProbed = new Set();
  plugin.durationProbing = false;
  plugin.app = {
    workspace: { getLeavesOfType: () => [] },
    vault: {}
  };
  return plugin;
}

test.beforeEach(() => {
  notices.length = 0;
  FakeMediaRecorder.instances = [];
  FakeAudioContext.instances = [];
  mediaState.microphoneRequests = 0;
  mediaState.systemRequests = 0;
  mediaState.displayRequests = 0;
  mediaState.lastMicrophoneAudioConstraints = null;
  mediaState.failMicrophone = false;
  mediaState.failSystem = false;
  mediaState.devices = defaultAudioInputs;
  electronStubState.electron = null;
  electronStubState.remote = null;
  electronStubState.windowElectron = null;
  global.window.electron = null;
});

test("switches recording sources without restarting the recorder", async () => {
  const plugin = createPlugin();
  await plugin.startRecording("切换测试");
  const recording = plugin.recording;
  assert.ok(recording);
  assert.equal(recording.source, "microphone");
  assert.equal(FakeMediaRecorder.instances.length, 1);
  const recorder = FakeMediaRecorder.instances[0];
  assert.equal(recorder.stream, recording.audioDestination.stream);
  assert.equal(FakeAudioContext.instances[0].options.sampleRate, 48000);
  assert.equal(FakeAudioContext.instances[0].options.latencyHint, "playback");
  const microphoneTracks = recording.sourceStreams.get("microphone").getAudioTracks();

  await plugin.changeRecordingSource("system");
  assert.equal(recording.source, "system");
  assert.equal(recording.sourceStreams.size, 1);
  assert.ok(recording.sourceStreams.has("system"));
  assert.ok(microphoneTracks.every((track) => track.stopped));
  assert.equal(FakeMediaRecorder.instances.length, 1);
  assert.equal(recorder.state, "recording");

  await plugin.changeRecordingSource("mixed");
  assert.equal(recording.source, "mixed");
  assert.equal(recording.sourceStreams.size, 2);
  assert.ok(recording.sourceStreams.has("microphone"));
  assert.ok(recording.sourceStreams.has("system"));

  await plugin.changeRecordingSource("microphone");
  assert.equal(recording.source, "microphone");
  assert.equal(recording.sourceStreams.size, 1);
  assert.equal(recording.sourceStreams.has("system"), false);
  assert.equal(recorder.state, "recording");

  plugin.cleanupRecorder(recording);
  assert.equal(plugin.recording, null);
  assert.equal(recording.sourceStreams.size, 0);
  assert.ok(FakeAudioContext.instances[0].closed);
});

test("keeps the current source when a source switch is cancelled", async () => {
  const plugin = createPlugin({ recordingSource: "system" });
  await plugin.startRecording("回退测试");
  const recording = plugin.recording;
  assert.equal(recording.source, "system");
  assert.equal(mediaState.microphoneRequests, 0);

  mediaState.failMicrophone = true;
  const changed = await plugin.changeRecordingSource("mixed");
  assert.equal(changed, false);
  assert.equal(recording.source, "system");
  assert.equal(recording.sourceStreams.size, 1);
  assert.ok(recording.sourceStreams.has("system"));
  assert.equal(FakeMediaRecorder.instances.length, 1);
  assert.equal(FakeMediaRecorder.instances[0].state, "recording");
  assert.ok(notices.some((message) => message.includes("已保留系统声音录音")));
  plugin.cleanupRecorder(recording);
});

test("falls back to microphone when system audio input ends in mixed mode", async () => {
  const plugin = createPlugin();
  await plugin.startRecording("回退来源测试");
  const recording = plugin.recording;
  await plugin.changeRecordingSource("mixed");
  assert.equal(recording.source, "mixed");

  recording.sourceStreams.get("system").getAudioTracks()[0].triggerEnded();
  assert.equal(recording.source, "microphone");
  assert.equal(recording.sourceStreams.has("system"), false);
  assert.ok(recording.sourceStreams.has("microphone"));
  assert.equal(FakeMediaRecorder.instances[0].state, "recording");
  assert.ok(notices.some((message) => message.includes("已切换为麦克风")));
  plugin.cleanupRecorder(recording);
});

test("stops the recording when the only source ends", async () => {
  const plugin = createPlugin({ recordingSource: "system" });
  await plugin.startRecording("仅系统声音");
  const recording = plugin.recording;
  recording.sourceStreams.get("system").getAudioTracks()[0].triggerEnded();
  assert.equal(recording.source, "system");
  assert.equal(recording.stopping, true);
  assert.equal(recording.finishAfterStop, true);
  assert.ok(notices.some((message) => message.includes("录音将停止并保存")));
  plugin.cleanupRecorder(recording);
});

test("falls back to microphone when no system audio device is available", async () => {
  mediaState.devices = [
    { kind: "audioinput", deviceId: "mic-id", label: "MacBook Air麦克风" },
    { kind: "audiooutput", deviceId: "speaker-id", label: "MacBook Air扬声器" }
  ];
  const plugin = createPlugin({ recordingSource: "mixed" });
  await plugin.startRecording("无虚拟声卡");
  const recording = plugin.recording;
  assert.ok(recording, "应回退为仅麦克风并正常开始录音");
  assert.equal(recording.source, "microphone");
  assert.equal(recording.sourceStreams.size, 1);
  assert.ok(recording.sourceStreams.has("microphone"));
  assert.equal(FakeMediaRecorder.instances[0].state, "recording");
  assert.ok(notices.some((message) => message.includes("已改为仅麦克风录音")));
  plugin.cleanupRecorder(recording);
});

test("uses the configured system audio input device", async () => {
  mediaState.devices = [
    { kind: "audioinput", deviceId: "mic-id", label: "MacBook Air麦克风" },
    { kind: "audioinput", deviceId: "saved-virtual-id", label: "我的虚拟输入" }
  ];
  const plugin = createPlugin({
    recordingSource: "system",
    systemAudioInputDeviceId: "saved-virtual-id"
  });
  await plugin.startRecording("已配置虚拟声卡");
  const recording = plugin.recording;
  assert.ok(recording);
  assert.equal(recording.source, "system");
  assert.equal(mediaState.systemRequests, 1);
  assert.equal(mediaState.microphoneRequests, 0);
  plugin.cleanupRecorder(recording);
});

test("uses the configured microphone input device", async () => {
  const plugin = createPlugin({
    recordingSource: "microphone",
    microphoneInputDeviceId: "builtin-mic-id"
  });
  await plugin.startRecording("已配置麦克风");
  assert.ok(plugin.recording);
  assert.equal(plugin.recording.source, "microphone");
  assert.equal(mediaState.microphoneRequests, 1);
  assert.equal(mediaState.lastMicrophoneAudioConstraints.deviceId.exact, "builtin-mic-id");
  assert.equal(mediaState.lastMicrophoneAudioConstraints.echoCancellation, true);
  plugin.cleanupRecorder(plugin.recording);
});

test("applies voice-band filtering to microphone recordings", async () => {
  const plugin = createPlugin({ recordingSource: "microphone" });
  await plugin.startRecording("语音滤波");
  const filters = FakeAudioContext.instances[0].filters;
  assert.equal(filters.length, 3);
  assert.equal(filters[0].type, "highpass");
  assert.equal(filters[0].frequency.value, 80);
  assert.equal(filters[1].type, "lowpass");
  assert.equal(filters[1].frequency.value, 7800);
  assert.equal(filters[2].type, "lowpass");
  assert.equal(filters[2].frequency.value, 7800);
  plugin.cleanupRecorder(plugin.recording);
});

test("can disable voice-band filtering for full-band microphone recordings", async () => {
  const plugin = createPlugin({
    recordingSource: "microphone",
    microphoneVoiceFilter: false
  });
  await plugin.startRecording("全频麦克风");
  assert.equal(FakeAudioContext.instances[0].filters.length, 0);
  plugin.cleanupRecorder(plugin.recording);
});

test("legacy system audio toggle does not change the default recording source", async () => {
  const plugin = createPlugin({ systemAudioIncludeMicrophone: true });
  assert.equal(plugin.settings.recordingSource, "microphone");
  await plugin.startRecording("旧配置");
  assert.ok(plugin.recording);
  assert.equal(plugin.recording.source, "microphone");
  assert.equal(mediaState.systemRequests, 0);
  plugin.cleanupRecorder(plugin.recording);
});

test("prefers the remote globalShortcut API over the renderer clipboard API", () => {
  const remote = {
    globalShortcut: { register: () => true, unregister: () => {} },
    clipboard: { writeText: () => {} }
  };
  const electron = { clipboard: { writeText: () => {} }, remote };
  electronStubState.electron = electron;
  electronStubState.remote = remote;
  const plugin = createPlugin();
  assert.equal(plugin.getElectronApi(), remote);
});

test("registers the dictation global shortcut through the remote API", () => {
  let registeredAccelerator = "";
  const remote = {
    globalShortcut: {
      register: (accelerator) => {
        registeredAccelerator = accelerator;
        return true;
      },
      unregister: () => {}
    },
    clipboard: { writeText: () => {} }
  };
  const electron = { clipboard: {}, remote };
  electronStubState.electron = electron;
  electronStubState.remote = remote;
  const plugin = createPlugin({ dictationGlobalShortcut: "Control+Alt+D" });
  assert.equal(plugin.registerDictationShortcut(true), true);
  assert.equal(registeredAccelerator, "Control+Alt+D");
  assert.ok(notices.some((message) => message.includes("已注册为 Control+Alt+D")));
  plugin.unregisterDictationShortcut();
});

test("dictation command starts and stops recording", async () => {
  const plugin = createPlugin();
  plugin.usableTranscriptionProviderIds = () => ["test-provider"];
  await plugin.toggleDictation();
  assert.ok(plugin.dictation);
  assert.equal(FakeMediaRecorder.instances.at(-1).state, "recording");
  assert.ok(notices.some((message) => message.includes("桌面听写已开始")));
  plugin.stopDictation();
  assert.equal(plugin.dictation.stopping, true);
});

test("writes completed dictation segments immediately and keeps them in order", async () => {
  const plugin = createPlugin({ liveRefreshSeconds: 3 });
  plugin.usableTranscriptionProviderIds = () => ["test-provider"];
  let transcriptionCount = 0;
  plugin.requestTranscriptionWithFallback = async () => {
    transcriptionCount += 1;
    return {
      text:
        transcriptionCount === 1
          ? "今天我们讨论实时听写"
          : "今天我们讨论实时听写并立即写入"
    };
  };
  const delivered = [];
  plugin.deliverDictationText = async (text, options) => {
    delivered.push({ text, options });
  };

  await plugin.toggleDictation();
  const dictation = plugin.dictation;
  const firstRecorder = FakeMediaRecorder.instances.at(-1);
  firstRecorder.emitData(new Blob(["x".repeat(128)], { type: "audio/webm" }));
  firstRecorder.emitStop();
  await dictation.transcriptionChain;

  assert.equal(transcriptionCount, 1);
  assert.deepEqual(delivered.map((entry) => entry.text), ["今天我们讨论实时听写"]);
  assert.equal(FakeMediaRecorder.instances.length, 2);
  assert.ok(plugin.dictation, "写入第一段后应继续听取下一段");

  plugin.stopDictation();
  const lastRecorder = FakeMediaRecorder.instances.at(-1);
  lastRecorder.emitData(new Blob(["y".repeat(128)], { type: "audio/webm" }));
  lastRecorder.emitStop();
  await dictation.finalizePromise;

  assert.equal(transcriptionCount, 2);
  assert.deepEqual(delivered.map((entry) => entry.text), [
    "今天我们讨论实时听写",
    "并立即写入"
  ]);
  assert.equal(
    delivered[1].options.clipboardText,
    "今天我们讨论实时听写并立即写入"
  );
  assert.equal(plugin.dictation, null);
  assert.ok(firstRecorder.stream.getTracks().every((track) => track.stopped));
});

test("clipboard-only dictation copies the cumulative transcript", async () => {
  const plugin = createPlugin({ dictationTarget: "clipboard" });
  const clipboardWrites = [];
  plugin.writeSystemClipboard = async (text) => {
    clipboardWrites.push(text);
  };
  await plugin.deliverDictationText("第二段", {
    preserveLeadingSpace: true,
    clipboardText: "第一段 第二段"
  });
  assert.deepEqual(clipboardWrites, ["第一段 第二段"]);
});

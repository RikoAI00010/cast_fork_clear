"use strict";
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, "__esModule", { value: true });
exports.AudioPlayer = void 0;
const node_child_process_1 = require("node:child_process");
const ffmpeg_static_1 = __importDefault(require("ffmpeg-static"));
function resolveFfmpegBinary(logger) {
  if (ffmpeg_static_1.default) {
    return ffmpeg_static_1.default;
  }
  logger.warn(
    "ffmpeg-static nie zwrocil sciezki. Uzywam fallbacku: globalny 'ffmpeg'.",
  );
  return "ffmpeg";
}
class AudioPlayer {
  constructor(settings, logger) {
    this.settings = settings;
    this.logger = logger;
    this.currentProcess = null;
    this.ffmpegPath = resolveFfmpegBinary(logger);
    this.logger.info(`Uzywany ffmpeg: ${this.ffmpegPath}`);
  }
  stopCurrent() {
    if (!this.currentProcess || this.currentProcess.killed) {
      return;
    }
    try {
      this.currentProcess.kill("SIGTERM");
    } catch {}
  }
  playFile(inputFilePath, onAudioChunk) {
    return new Promise((resolve, reject) => {
      const args = [
        "-hide_banner",
        "-loglevel",
        "error",
        "-nostdin",
        "-re",
        "-i",
        inputFilePath,
        "-vn",
        "-acodec",
        "libmp3lame",
        "-b:a",
        this.settings.bitrate,
        "-ar",
        `${this.settings.sampleRate}`,
        "-ac",
        `${this.settings.channels}`,
        "-f",
        "mp3",
        "pipe:1",
      ];
      const ffmpeg = (0, node_child_process_1.spawn)(this.ffmpegPath, args, {
        stdio: ["ignore", "pipe", "pipe"],
      });
      this.currentProcess = ffmpeg;
      let stderr = "";
      let isSettled = false;
      const finish = (handler) => {
        if (isSettled) {
          return;
        }
        isSettled = true;
        if (this.currentProcess === ffmpeg) {
          this.currentProcess = null;
        }
        handler();
      };
      ffmpeg.stdout.on("data", (chunk) => {
        onAudioChunk(chunk);
      });
      ffmpeg.stderr.on("data", (chunk) => {
        stderr += chunk.toString("utf-8");
      });
      ffmpeg.on("error", (error) => {
        finish(() =>
          reject(new Error(`Nie udalo sie uruchomic ffmpeg: ${error.message}`)),
        );
      });
      ffmpeg.on("close", (code, signal) => {
        if (code === 0) {
          finish(() => resolve());
          return;
        }
        if (signal) {
          finish(() =>
            reject(new Error(`ffmpeg przerwany sygnalem ${signal}.`)),
          );
          return;
        }
        finish(() =>
          reject(
            new Error(`ffmpeg zakonczyl sie kodem ${code}. ${stderr.trim()}`),
          ),
        );
      });
    });
  }
}
exports.AudioPlayer = AudioPlayer;

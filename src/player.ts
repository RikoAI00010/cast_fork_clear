import { ChildProcess, spawn } from "node:child_process";
import ffmpegStatic from "ffmpeg-static";
import { Logger } from "./logger";
import { RadioConfig } from "./types";

function resolveFfmpegBinary(logger: Logger): string {
  if (ffmpegStatic) {
    return ffmpegStatic;
  }

  logger.warn(
    "ffmpeg-static nie zwrocil sciezki. Uzywam fallbacku: globalny 'ffmpeg'.",
  );
  return "ffmpeg";
}

export class AudioPlayer {
  private readonly ffmpegPath: string;
  private currentProcess: ChildProcess | null = null;

  constructor(
    private readonly settings: RadioConfig,
    private readonly logger: Logger,
  ) {
    this.ffmpegPath = resolveFfmpegBinary(logger);
    this.logger.info(`Uzywany ffmpeg: ${this.ffmpegPath}`);
  }

  stopCurrent(): void {
    if (!this.currentProcess || this.currentProcess.killed) {
      return;
    }

    try {
      this.currentProcess.kill("SIGTERM");
    } catch {}
  }

  playFile(
    inputFilePath: string,
    onAudioChunk: (chunk: Buffer) => void,
  ): Promise<void> {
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

      const ffmpeg = spawn(this.ffmpegPath, args, {
        stdio: ["ignore", "pipe", "pipe"],
      });
      this.currentProcess = ffmpeg;

      let stderr = "";
      let isSettled = false;

      const finish = (handler: () => void): void => {
        if (isSettled) {
          return;
        }
        isSettled = true;
        if (this.currentProcess === ffmpeg) {
          this.currentProcess = null;
        }
        handler();
      };

      ffmpeg.stdout.on("data", (chunk: Buffer) => {
        onAudioChunk(chunk);
      });

      ffmpeg.stderr.on("data", (chunk: Buffer) => {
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

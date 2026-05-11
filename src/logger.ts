import { LoggingConfig } from "./types";

const defaultLoggingConfig: LoggingConfig = {
  playbackEvents: true,
  listenerEvents: true,
  schedulerEvents: true
};

export class Logger {
  private readonly logging: LoggingConfig;

  constructor(logging?: Partial<LoggingConfig>) {
    this.logging = {
      ...defaultLoggingConfig,
      ...(logging ?? {})
    };
  }

  private format(level: string, message: string): string {
    return `[${new Date().toISOString()}] [${level}] ${message}`;
  }

  info(message: string): void {
    console.log(this.format("INFO", message));
  }

  warn(message: string): void {
    console.warn(this.format("WARN", message));
  }

  error(message: string): void {
    console.error(this.format("ERROR", message));
  }

  playback(message: string): void {
    if (!this.logging.playbackEvents) {
      return;
    }
    this.info(message);
  }

  listeners(message: string): void {
    if (!this.logging.listenerEvents) {
      return;
    }
    this.info(message);
  }

  scheduler(message: string): void {
    if (!this.logging.schedulerEvents) {
      return;
    }
    this.info(message);
  }
}

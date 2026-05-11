"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = void 0;
const defaultLoggingConfig = {
    playbackEvents: true,
    listenerEvents: true,
    schedulerEvents: true
};
class Logger {
    constructor(logging) {
        this.logging = {
            ...defaultLoggingConfig,
            ...(logging ?? {})
        };
    }
    format(level, message) {
        return `[${new Date().toISOString()}] [${level}] ${message}`;
    }
    info(message) {
        console.log(this.format("INFO", message));
    }
    warn(message) {
        console.warn(this.format("WARN", message));
    }
    error(message) {
        console.error(this.format("ERROR", message));
    }
    playback(message) {
        if (!this.logging.playbackEvents) {
            return;
        }
        this.info(message);
    }
    listeners(message) {
        if (!this.logging.listenerEvents) {
            return;
        }
        this.info(message);
    }
    scheduler(message) {
        if (!this.logging.schedulerEvents) {
            return;
        }
        this.info(message);
    }
}
exports.Logger = Logger;

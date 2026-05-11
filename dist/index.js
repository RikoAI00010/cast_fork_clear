"use strict";
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const config_1 = require("./config");
const logger_1 = require("./logger");
const playlist_1 = require("./playlist");
const scheduler_1 = require("./scheduler");
const stream_1 = require("./stream");
const player_1 = require("./player");
async function main() {
  let config;
  try {
    config = (0, config_1.loadConfig)();
  } catch (error) {
    const logger = new logger_1.Logger();
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Blad konfiguracji: ${message}`);
    process.exit(1);
  }
  const logger = new logger_1.Logger(config.logging);
  const app = (0, express_1.default)();
  const playlist = new playlist_1.Playlist(
    config.music.folder,
    config.music.tracks,
    logger,
  );
  const scheduler = new scheduler_1.Scheduler(config.scheduled.items, logger);
  const broadcaster = new stream_1.StreamBroadcaster(logger);
  const player = new player_1.AudioPlayer(config.radio, logger);
  let current = null;
  let isShuttingDown = false;
  app.get("/stream", (req, res) => {
    if (isShuttingDown) {
      res.status(503).end("Server is shutting down");
      return;
    }
    broadcaster.addClient(req, res);
  });
  app.get("/status", (_req, res) => {
    const status = {
      current,
      listeners: broadcaster.getListenerCount(),
      pendingScheduledItems: scheduler.getPendingIds(),
    };
    res.json(status);
  });
  const server = app.listen(config.server.port, config.server.host, () => {
    logger.info(
      `Serwer uruchomiony na http://${config.server.host}:${config.server.port}`,
    );
    logger.info(`Stream URL: http://localhost:${config.server.port}/stream`);
    logger.info(`Status URL: http://localhost:${config.server.port}/status`);
  });
  scheduler.start();
  const shutdown = (signal) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    logger.info(`Otrzymano ${signal}. Zamykanie...`);
    scheduler.stop();
    broadcaster.closeAllClients();
    player.stopCurrent();
    server.close(() => {
      logger.info("Serwer zatrzymany.");
      process.exit(0);
    });
    setTimeout(() => {
      logger.warn("Wymuszone zamkniecie procesu po timeout.");
      process.exit(0);
    }, 30456).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  while (!isShuttingDown) {
    const scheduled = scheduler.dequeuePending();
    if (scheduled) {
      const scheduledPath = node_path_1.default.resolve(
        config.scheduled.folder,
        scheduled.file,
      );
      if (!node_fs_1.default.existsSync(scheduledPath)) {
        logger.error(`Brak pliku scheduled item: ${scheduledPath}`);
        continue;
      }
      current = {
        type: "scheduled",
        file: scheduled.file,
        startedAt: new Date().toISOString(),
        scheduledId: scheduled.id,
      };
      logger.playback(
        `Start scheduled item: ${scheduled.id} (${scheduled.file})`,
      );
      try {
        await player.playFile(scheduledPath, (chunk) =>
          broadcaster.broadcast(chunk),
        );
        logger.playback(
          `Koniec scheduled item: ${scheduled.id} (${scheduled.file})`,
        );
      } catch (error) {
        if (isShuttingDown) {
          break;
        }
        const message = error instanceof Error ? error.message : String(error);
        logger.error(
          `Blad odtwarzania scheduled item ${scheduled.id}: ${message}`,
        );
      }
      continue;
    }
    const track = playlist.nextRandom();
    current = {
      type: "music",
      file: track.file,
      startedAt: new Date().toISOString(),
      scheduledId: null,
    };
    logger.playback(`Start utworu: ${track.file}`);
    try {
      await player.playFile(track.absolutePath, (chunk) =>
        broadcaster.broadcast(chunk),
      );
      logger.playback(`Koniec utworu: ${track.file}`);
    } catch (error) {
      if (isShuttingDown) {
        break;
      }
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Blad odtwarzania utworu ${track.file}: ${message}`);
    }
  }
}
main().catch((error) => {
  const logger = new logger_1.Logger();
  logger.error(
    `Blad krytyczny: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});

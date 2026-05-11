import express from "express";
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config";
import { Logger } from "./logger";
import { Playlist } from "./playlist";
import { Scheduler } from "./scheduler";
import { StreamBroadcaster } from "./stream";
import { AudioPlayer } from "./player";
import { AppConfig, CurrentPlayback, StatusResponse } from "./types";

async function main(): Promise<void> {
  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    const logger = new Logger();
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Blad konfiguracji: ${message}`);
    process.exit(1);
  }

  const logger = new Logger(config.logging);
  const app = express();
  const playlist = new Playlist(
    config.music.folder,
    config.music.tracks,
    logger,
  );
  const scheduler = new Scheduler(config.scheduled.items, logger);
  const broadcaster = new StreamBroadcaster(logger);
  const player = new AudioPlayer(config.radio, logger);

  let current: CurrentPlayback | null = null;
  let isShuttingDown = false;

  app.get("/stream", (req, res) => {
    if (isShuttingDown) {
      res.status(503).end("Server is shutting down");
      return;
    }
    broadcaster.addClient(req, res);
  });

  app.get("/status", (_req, res) => {
    const status: StatusResponse = {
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

  const shutdown = (signal: string): void => {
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
      const scheduledPath = path.resolve(
        config.scheduled.folder,
        scheduled.file,
      );
      if (!fs.existsSync(scheduledPath)) {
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
  const logger = new Logger();
  logger.error(
    `Blad krytyczny: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});

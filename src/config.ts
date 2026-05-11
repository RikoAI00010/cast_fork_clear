import fs from "node:fs";
import path from "node:path";
import { AppConfig, LoggingConfig, ScheduledItem } from "./types";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Pole '${fieldName}' musi byc niepustym stringiem.`);
  }
  return value;
}

function readNumber(value: unknown, fieldName: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`Pole '${fieldName}' musi byc liczba.`);
  }
  return value;
}

function readBoolean(value: unknown, fieldName: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`Pole '${fieldName}' musi byc typu boolean.`);
  }
  return value;
}

function validateTime(value: string, fieldName: string): string {
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(value)) {
    throw new Error(`Pole '${fieldName}' musi miec format HH:MM.`);
  }
  return value;
}

function ensureDirExists(dirPath: string, fieldName: string): void {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`Folder z pola '${fieldName}' nie istnieje: ${dirPath}`);
  }
  const stat = fs.statSync(dirPath);
  if (!stat.isDirectory()) {
    throw new Error(
      `Sciezka z pola '${fieldName}' nie jest folderem: ${dirPath}`,
    );
  }
}

function parseScheduledItems(value: unknown): ScheduledItem[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("Pole 'scheduled.items' musi byc tablica.");
  }

  return value.map((item, index) => {
    if (!isObject(item)) {
      throw new Error(`Element scheduled.items[${index}] musi byc obiektem.`);
    }

    const id = readString(item.id, `scheduled.items[${index}].id`);
    const time = validateTime(
      readString(item.time, `scheduled.items[${index}].time`),
      `scheduled.items[${index}].time`,
    );
    const file = readString(item.file, `scheduled.items[${index}].file`);
    const modeRaw = readString(
      item.mode ?? "after-current-track",
      `scheduled.items[${index}].mode`,
    );

    if (modeRaw !== "after-current-track") {
      throw new Error(
        `scheduled.items[${index}].mode='${modeRaw}' nie jest obslugiwany. Uzyj 'after-current-track'.`,
      );
    }

    return {
      id,
      time,
      file,
      mode: "after-current-track",
    };
  });
}

function parseLogging(value: unknown): LoggingConfig {
  const loggingRaw = isObject(value) ? value : {};

  return {
    playbackEvents:
      loggingRaw.playbackEvents === undefined
        ? true
        : readBoolean(loggingRaw.playbackEvents, "logging.playbackEvents"),
    listenerEvents:
      loggingRaw.listenerEvents === undefined
        ? true
        : readBoolean(loggingRaw.listenerEvents, "logging.listenerEvents"),
    schedulerEvents:
      loggingRaw.schedulerEvents === undefined
        ? true
        : readBoolean(loggingRaw.schedulerEvents, "logging.schedulerEvents"),
  };
}

export function loadConfig(): AppConfig {
  const configPath = path.resolve(
    process.cwd(),
    process.env.CONFIG_PATH ?? "config.json",
  );

  if (!fs.existsSync(configPath)) {
    throw new Error(`Brak pliku konfiguracyjnego: ${configPath}`);
  }

  let rawContent: string;
  try {
    rawContent = fs.readFileSync(configPath, "utf-8");
  } catch (error) {
    throw new Error(
      `Nie mozna odczytac config.json: ${(error as Error).message}`,
    );
  }
  const sanitizedContent = rawContent.replace(/^\uFEFF/, "");

  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitizedContent);
  } catch (error) {
    throw new Error(`Bledny JSON w config.json: ${(error as Error).message}`);
  }

  if (!isObject(parsed)) {
    throw new Error("config.json musi zawierac obiekt JSON.");
  }

  const serverRaw: Record<string, unknown> = isObject(parsed.server)
    ? parsed.server
    : {};
  const radioRaw = parsed.radio;
  const musicRaw = parsed.music;
  const scheduledRaw = parsed.scheduled;

  if (!isObject(radioRaw)) {
    throw new Error("Brak lub bledna sekcja 'radio'.");
  }
  if (!isObject(musicRaw)) {
    throw new Error("Brak lub bledna sekcja 'music'.");
  }
  if (!isObject(scheduledRaw)) {
    throw new Error("Brak lub bledna sekcja 'scheduled'.");
  }

  const host = readString(
    serverRaw.host ?? process.env.HOST ?? "0.0.0.0",
    "server.host",
  );
  const port = readNumber(
    serverRaw.port ?? Number(process.env.PORT ?? 30456),
    "server.port",
  );

  const bitrate = readString(radioRaw.bitrate, "radio.bitrate");
  const sampleRate = readNumber(radioRaw.sampleRate, "radio.sampleRate");
  const channels = readNumber(radioRaw.channels, "radio.channels");

  const musicFolder = path.resolve(
    process.cwd(),
    readString(musicRaw.folder, "music.folder"),
  );
  const tracksRaw = musicRaw.tracks;
  if (!Array.isArray(tracksRaw)) {
    throw new Error("Pole 'music.tracks' musi byc tablica.");
  }
  const tracks = tracksRaw.map((track, index) =>
    readString(track, `music.tracks[${index}]`),
  );
  if (tracks.length === 0) {
    throw new Error("Lista 'music.tracks' jest pusta.");
  }

  const scheduledFolder = path.resolve(
    process.cwd(),
    readString(scheduledRaw.folder, "scheduled.folder"),
  );
  const scheduledItems = parseScheduledItems(scheduledRaw.items);
  const logging = parseLogging(parsed.logging);

  ensureDirExists(musicFolder, "music.folder");
  ensureDirExists(scheduledFolder, "scheduled.folder");

  return {
    server: {
      host,
      port,
    },
    radio: {
      bitrate,
      sampleRate,
      channels,
    },
    music: {
      folder: musicFolder,
      tracks,
    },
    scheduled: {
      folder: scheduledFolder,
      items: scheduledItems,
    },
    logging,
  };
}

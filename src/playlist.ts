import fs from "node:fs";
import path from "node:path";
import { Logger } from "./logger";

export interface TrackToPlay {
  file: string;
  absolutePath: string;
}

export class Playlist {
  private readonly tracks: TrackToPlay[];
  private lastIndex: number | null = null;

  constructor(folder: string, configuredTracks: string[], private readonly logger: Logger) {
    this.tracks = configuredTracks
      .map((file) => ({
        file,
        absolutePath: path.resolve(folder, file)
      }))
      .filter((track) => {
        const exists = fs.existsSync(track.absolutePath);
        if (!exists) {
          this.logger.warn(`Brak pliku muzycznego (pomijam): ${track.absolutePath}`);
        }
        return exists;
      });

    if (this.tracks.length === 0) {
      throw new Error("Brak dostepnych plikow muzycznych. Sprawdz music.folder i music.tracks w config.json.");
    }
  }

  nextRandom(): TrackToPlay {
    if (this.tracks.length === 0) {
      throw new Error("Playlista jest pusta.");
    }

    if (this.tracks.length === 1) {
      this.lastIndex = 0;
      return this.tracks[0];
    }

    let nextIndex = Math.floor(Math.random() * this.tracks.length);
    while (nextIndex === this.lastIndex) {
      nextIndex = Math.floor(Math.random() * this.tracks.length);
    }

    this.lastIndex = nextIndex;
    return this.tracks[nextIndex];
  }
}

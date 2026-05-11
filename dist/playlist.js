"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Playlist = void 0;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
class Playlist {
    constructor(folder, configuredTracks, logger) {
        this.logger = logger;
        this.lastIndex = null;
        this.tracks = configuredTracks
            .map((file) => ({
            file,
            absolutePath: node_path_1.default.resolve(folder, file)
        }))
            .filter((track) => {
            const exists = node_fs_1.default.existsSync(track.absolutePath);
            if (!exists) {
                this.logger.warn(`Brak pliku muzycznego (pomijam): ${track.absolutePath}`);
            }
            return exists;
        });
        if (this.tracks.length === 0) {
            throw new Error("Brak dostepnych plikow muzycznych. Sprawdz music.folder i music.tracks w config.json.");
        }
    }
    nextRandom() {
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
exports.Playlist = Playlist;

export interface ServerConfig {
  host: string;
  port: number;
}

export interface RadioConfig {
  bitrate: string;
  sampleRate: number;
  channels: number;
}

export interface MusicConfig {
  folder: string;
  tracks: string[];
}

export type ScheduledMode = "after-current-track";

export interface ScheduledItem {
  id: string;
  time: string;
  file: string;
  mode: ScheduledMode;
}

export interface ScheduledConfig {
  folder: string;
  items: ScheduledItem[];
}

export interface LoggingConfig {
  playbackEvents: boolean;
  listenerEvents: boolean;
  schedulerEvents: boolean;
}

export interface AppConfig {
  server: ServerConfig;
  radio: RadioConfig;
  music: MusicConfig;
  scheduled: ScheduledConfig;
  logging: LoggingConfig;
}

export type PlaybackType = "music" | "scheduled";

export interface CurrentPlayback {
  type: PlaybackType;
  file: string;
  startedAt: string;
  scheduledId: string | null;
}

export interface StatusResponse {
  current: CurrentPlayback | null;
  listeners: number;
  pendingScheduledItems: string[];
}

import { Logger } from "./logger";
import { ScheduledItem } from "./types";

function getDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTimeKey(date: Date): string {
  const hours = `${date.getHours()}`.padStart(2, "0");
  const minutes = `${date.getMinutes()}`.padStart(2, "0");
  return `${hours}:${minutes}`;
}

export class Scheduler {
  private readonly pending: ScheduledItem[] = [];
  private readonly playedToday = new Set<string>();
  private currentDayKey = getDayKey(new Date());
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly items: ScheduledItem[], private readonly logger: Logger) {}

  start(): void {
    this.tick();
    this.timer = setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  dequeuePending(): ScheduledItem | null {
    this.resetIfNewDay();

    const next = this.pending.shift() ?? null;
    if (next) {
      this.playedToday.add(next.id);
    }
    return next;
  }

  getPendingIds(): string[] {
    return this.pending.map((item) => item.id);
  }

  private tick(): void {
    this.resetIfNewDay();
    if (this.items.length === 0) {
      return;
    }

    const now = new Date();
    const nowTime = getTimeKey(now);

    for (const item of this.items) {
      const alreadyPending = this.pending.some((pendingItem) => pendingItem.id === item.id);
      const alreadyPlayed = this.playedToday.has(item.id);

      if (item.time === nowTime && !alreadyPending && !alreadyPlayed) {
        this.pending.push(item);
        this.logger.scheduler(`Scheduled item oczekuje: ${item.id} (${item.file})`);
      }
    }
  }

  private resetIfNewDay(): void {
    const dayKey = getDayKey(new Date());
    if (dayKey === this.currentDayKey) {
      return;
    }

    this.currentDayKey = dayKey;
    this.pending.length = 0;
    this.playedToday.clear();
    this.logger.scheduler("Reset dzienny schedulera (nowy dzien).");
  }
}

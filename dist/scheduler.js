"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Scheduler = void 0;
function getDayKey(date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    const day = `${date.getDate()}`.padStart(2, "0");
    return `${year}-${month}-${day}`;
}
function getTimeKey(date) {
    const hours = `${date.getHours()}`.padStart(2, "0");
    const minutes = `${date.getMinutes()}`.padStart(2, "0");
    return `${hours}:${minutes}`;
}
class Scheduler {
    constructor(items, logger) {
        this.items = items;
        this.logger = logger;
        this.pending = [];
        this.playedToday = new Set();
        this.currentDayKey = getDayKey(new Date());
        this.timer = null;
    }
    start() {
        this.tick();
        this.timer = setInterval(() => this.tick(), 1000);
    }
    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
    dequeuePending() {
        this.resetIfNewDay();
        const next = this.pending.shift() ?? null;
        if (next) {
            this.playedToday.add(next.id);
        }
        return next;
    }
    getPendingIds() {
        return this.pending.map((item) => item.id);
    }
    tick() {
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
    resetIfNewDay() {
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
exports.Scheduler = Scheduler;

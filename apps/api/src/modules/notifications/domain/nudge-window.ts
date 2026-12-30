const DAY = 24 * 60 * 60 * 1000;

/** Intervalo mínimo entre lembretes de baixa, de 1 a 30 dias. */
export class NudgeWindow {
  private constructor(readonly days: number) {
    Object.freeze(this);
  }

  static of(days: number): NudgeWindow {
    if (!Number.isFinite(days)) return new NudgeWindow(5);
    return new NudgeWindow(Math.min(30, Math.max(1, Math.round(days))));
  }

  get ms(): number {
    return this.days * DAY;
  }

  start(now: Date): Date {
    return new Date(now.getTime() - this.ms);
  }

  covers(at: Date | null, now: Date): boolean {
    return at !== null && now.getTime() - at.getTime() < this.ms;
  }
}

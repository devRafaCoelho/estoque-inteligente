const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';
const DEFAULT_START = 22 * 60;
const DEFAULT_END = 8 * 60;

function parseMinutes(value: string, fallback: number): number {
  const match = /^(\d{2}):(\d{2})/.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : fallback;
}

function clockIn(timeZone: string): Intl.DateTimeFormat {
  const build = (zone: string) =>
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: zone,
    });
  try {
    return build(timeZone || DEFAULT_TIME_ZONE);
  } catch {
    return build(DEFAULT_TIME_ZONE);
  }
}

/** Intervalo diário sem push nem digest. Pode atravessar a meia-noite. */
export class QuietHours {
  private constructor(
    readonly enabled: boolean,
    readonly start: number,
    readonly end: number,
    private readonly clock: Intl.DateTimeFormat,
  ) {
    Object.freeze(this);
  }

  static of(input: {
    enabled: boolean;
    start: string;
    end: string;
    timeZone: string;
  }): QuietHours {
    return new QuietHours(
      input.enabled,
      parseMinutes(input.start, DEFAULT_START),
      parseMinutes(input.end, DEFAULT_END),
      clockIn(input.timeZone),
    );
  }

  get timeZone(): string {
    return this.clock.resolvedOptions().timeZone;
  }

  covers(now: Date): boolean {
    if (!this.enabled) return false;
    // Como no legado, início igual ao fim silencia o dia inteiro.
    if (this.start === this.end) return true;
    const parts = this.clock.formatToParts(now);
    const part = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const minute = part('hour') * 60 + part('minute');
    return this.start < this.end
      ? minute >= this.start && minute < this.end
      : minute >= this.start || minute < this.end;
  }
}

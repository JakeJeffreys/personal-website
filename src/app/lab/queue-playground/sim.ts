// Deterministic queue simulation: fixed timestep + seeded RNG.
export const DT = 0.1; // seconds of sim time per tick
export const MAX_CONSUMERS = 12;
export const VISIBILITY_TIMEOUT = 6; // seconds a received message stays hidden
const SAMPLE_EVERY = 5; // ticks between chart samples
export const HISTORY = 120;

export type Backoff = "none" | "fixed" | "exponential";

export type Params = {
  rate: number; // messages / second
  consumers: number;
  procTime: number; // seconds per message
  failRate: number; // 0..1
  poison: number; // 0..1 share of messages that always fail
  maxReceives: number;
  backoff: Backoff;
  autoscale: boolean;
  // Scripted events (set by scenarios)
  spike?: { at: number; dur: number; mult: number };
  outage?: { at: number; dur: number; fail: number };
};

export type Msg = {
  id: number;
  born: number;
  receives: number;
  poison: boolean;
  visibleAt: number;
};

type Slot = {
  msg: Msg;
  left: number;
  expired: boolean;
  doomed: boolean;
  deadline: number;
} | null;

export type Series = {
  depth: number[];
  age: number[];
  throughput: number[];
  failures: number[];
  dlq: number[];
};

export type Snapshot = {
  t: number;
  queue: Msg[];
  delayed: number;
  slots: { busy: boolean; progress: number; retried: boolean; poison: boolean }[];
  dlq: number;
  dlqRecent: number[];
  depth: number;
  age: number;
  throughput: number;
  failures: number;
  processed: number;
  series: Series;
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export class Sim {
  p: Params;
  private rnd: () => number;
  private tick = 0;
  private t = 0;
  private nextId = 1;
  private acc = 0;
  private queue: Msg[] = [];
  private delayed: Msg[] = [];
  private slots: Slot[] = [];
  private dlq = 0;
  private dlqRecent: number[] = [];
  private processed = 0;
  private doneTicks: number[] = [];
  private failTicks: number[] = [];
  private lastScaleUp = 0;
  private lastScaleDown = 0;
  private series: Series = { depth: [], age: [], throughput: [], failures: [], dlq: [] };

  constructor(p: Params, seed = 7) {
    this.p = p;
    this.rnd = mulberry32(seed);
    this.resize(p.consumers);
    this.sample();
  }

  private resize(n: number) {
    while (this.slots.length < n) this.slots.push(null);
    while (this.slots.length > n && this.slots[this.slots.length - 1] === null) this.slots.pop();
  }

  private rateNow() {
    const s = this.p.spike;
    const mult = s && this.t >= s.at && this.t < s.at + s.dur ? s.mult : 1;
    return this.p.rate * mult;
  }

  private failNow() {
    const o = this.p.outage;
    const inOutage = o && this.t >= o.at && this.t < o.at + o.dur;
    return inOutage ? Math.max(this.p.failRate, o.fail) : this.p.failRate;
  }

  // Like ChangeMessageVisibility: the backoff setting picks the timeout for the retry.
  private retryTimeout(m: Msg) {
    switch (this.p.backoff) {
      case "none":
        return VISIBILITY_TIMEOUT;
      case "fixed":
        return 12;
      default:
        return Math.min(60, VISIBILITY_TIMEOUT * 2 ** (m.receives - 1)) * (0.5 + this.rnd());
    }
  }

  // Failed or timed-out: back on the queue after its visibility timeout, or to the DLQ.
  private release(m: Msg, timedOut = false) {
    if (m.receives >= this.p.maxReceives) {
      this.dlq++;
      this.dlqRecent.push(m.id);
      if (this.dlqRecent.length > 24) this.dlqRecent.shift();
      return;
    }
    // A timed-out message already waited its timeout; a failed one waits out the retry timeout.
    m.visibleAt = timedOut ? this.t : this.t + this.retryTimeout(m);
    this.delayed.push(m);
  }

  step() {
    this.tick++;
    this.t = this.tick * DT;
    let done = 0;
    let failed = 0;

    // Producers
    this.acc += this.rateNow() * DT;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.queue.push({
        id: this.nextId++,
        born: this.t,
        receives: 0,
        poison: this.rnd() < this.p.poison,
        visibleAt: this.t,
      });
    }

    // Delayed messages become visible again
    if (this.delayed.length) {
      const still: Msg[] = [];
      for (const m of this.delayed) (m.visibleAt <= this.t ? this.queue : still).push(m);
      this.delayed = still;
    }

    // Autoscaling on queue depth: +1 per second, -1 per 3 seconds
    let size = this.slots.length;
    if (this.p.autoscale) {
      const want = Math.min(MAX_CONSUMERS, this.p.consumers + Math.floor(this.queue.length / 6));
      if (want > size && this.t - this.lastScaleUp >= 1) {
        size++;
        this.lastScaleUp = this.t;
      } else if (want < size && this.t - this.lastScaleDown >= 3) {
        size--;
        this.lastScaleDown = this.t;
      }
    }
    const target = this.p.autoscale ? Math.max(size, this.p.consumers) : this.p.consumers;
    this.resize(target);

    // Consumers
    for (let i = 0; i < this.slots.length; i++) {
      let s = this.slots[i];
      if (s) {
        s.left -= DT;
        if (!s.expired && this.t >= s.deadline) {
          // Visibility timeout hit: the message is redelivered, this work is wasted.
          s.expired = true;
          failed++;
          this.release(s.msg, true);
        }
        if (s.left <= 0) {
          if (!s.expired) {
            if (s.doomed) {
              failed++;
              this.release(s.msg);
            } else {
              done++;
              this.processed++;
            }
          }
          this.slots[i] = s = null;
        }
      }
      // Slots past the target finish their message, then retire instead of refilling.
      if (!s && i < target && this.queue.length) {
        const msg = this.queue.shift()!;
        msg.receives++;
        this.slots[i] = {
          msg,
          left: this.p.procTime,
          expired: false,
          doomed: msg.poison || this.rnd() < this.failNow(),
          deadline: this.t + VISIBILITY_TIMEOUT,
        };
      }
    }

    this.resize(target);
    this.doneTicks.push(done);
    this.failTicks.push(failed);
    if (this.doneTicks.length > 20) {
      this.doneTicks.shift();
      this.failTicks.shift();
    }
    if (this.tick % SAMPLE_EVERY === 0) this.sample();
  }

  private ageNow() {
    let oldest = Infinity;
    for (const m of this.queue) oldest = Math.min(oldest, m.born);
    for (const m of this.delayed) oldest = Math.min(oldest, m.born);
    return oldest === Infinity ? 0 : this.t - oldest;
  }

  private rate(a: number[]) {
    return sum(a) / (Math.max(1, a.length) * DT);
  }

  private sample() {
    const push = (k: keyof Series, v: number) => {
      const a = this.series[k];
      a.push(v);
      if (a.length > HISTORY) a.shift();
    };
    push("depth", this.queue.length + this.delayed.length);
    push("age", this.ageNow());
    push("throughput", this.rate(this.doneTicks));
    push("failures", this.rate(this.failTicks));
    push("dlq", this.dlq);
  }

  snapshot(): Snapshot {
    return {
      t: this.t,
      queue: this.queue.slice(0, 80),
      delayed: this.delayed.length,
      slots: this.slots.map((s) => ({
        busy: !!s,
        progress: s ? 1 - Math.max(0, s.left) / this.p.procTime : 0,
        retried: !!s && s.msg.receives > 1,
        poison: !!s && s.msg.poison,
      })),
      dlq: this.dlq,
      dlqRecent: this.dlqRecent.slice(),
      depth: this.queue.length + this.delayed.length,
      age: this.ageNow(),
      throughput: this.rate(this.doneTicks),
      failures: this.rate(this.failTicks),
      processed: this.processed,
      series: {
        depth: this.series.depth.slice(),
        age: this.series.age.slice(),
        throughput: this.series.throughput.slice(),
        failures: this.series.failures.slice(),
        dlq: this.series.dlq.slice(),
      },
    };
  }
}

import type { Params } from "./sim";

export const BASE: Params = {
  rate: 3,
  consumers: 4,
  procTime: 1,
  failRate: 0,
  poison: 0,
  maxReceives: 3,
  backoff: "fixed",
  autoscale: false,
};

export type Scenario = {
  id: string;
  name: string;
  takeaway: string;
  params: Params;
};

const OUTAGE = { at: 8, dur: 18, fail: 1 };
// Plenty of consumers, so a backlog doesn't blur the effect of the retry delays.
const STORM = { ...BASE, consumers: 10, maxReceives: 3 };

export const SCENARIOS: Scenario[] = [
  {
    id: "steady",
    name: "Steady state",
    takeaway:
      "When consumers keep up, each message is picked up almost as soon as it arrives (tiles linger about a second so you can follow them). Depth stays near zero and age stays low.",
    params: { ...BASE },
  },
  {
    id: "spike",
    name: "Traffic spike",
    takeaway: "The queue absorbs a burst and drains afterwards. Turn on autoscaling to drain it faster.",
    params: { ...BASE, spike: { at: 8, dur: 12, mult: 5 } },
  },
  {
    id: "slow",
    name: "Slow consumer",
    takeaway:
      "If work arrives faster than it drains, depth grows without bound. Message age shows the pain first.",
    params: { ...BASE, procTime: 2.5 },
  },
  {
    id: "poison",
    name: "Poison message",
    takeaway:
      "A message that always fails is retried until max receives, then the dead-letter queue stops the loop.",
    params: { ...BASE, rate: 2, consumers: 3, poison: 0.1 },
  },
  {
    id: "storm-none",
    name: "Retry storm: no backoff",
    takeaway:
      "Every failure comes back after the same 6 s, so a message that first arrives early in the outage burns all 3 receives before it ends. Watch the dead-letter count climb.",
    params: { ...STORM, backoff: "none", outage: OUTAGE },
  },
  {
    id: "storm-jitter",
    name: "Retry storm: jitter",
    takeaway:
      "Same outage, but each retry waits longer than the last, at a random length. Third attempts mostly land after the outage, so far fewer messages are dead-lettered.",
    params: { ...STORM, backoff: "exponential", outage: OUTAGE },
  },
];

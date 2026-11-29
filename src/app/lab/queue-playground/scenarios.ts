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

const OUTAGE = { at: 8, dur: 20, fail: 0.9 };

export const SCENARIOS: Scenario[] = [
  {
    id: "steady",
    name: "Steady state",
    takeaway: "When consumers keep up with producers, the queue stays near empty and age stays low.",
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
      "With only the 6s visibility timeout, retries return every ~7s in synchronized waves, so messages use up their 3 receives inside the outage and land in the DLQ.",
    params: { ...BASE, maxReceives: 3, backoff: "none", outage: OUTAGE },
  },
  {
    id: "storm-jitter",
    name: "Retry storm: jitter",
    takeaway:
      "Same outage, but exponential backoff with jitter spreads retries out and pushes later attempts past it.",
    params: { ...BASE, maxReceives: 3, backoff: "exponential", outage: OUTAGE },
  },
];

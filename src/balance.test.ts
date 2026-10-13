import { describe, expect, it } from "vitest";
import {
  BalanceInputs,
  DEFAULT_INPUTS,
  calculateBalance,
  classifyWeek,
} from "./balance";

// All numbers here are made up for testing.
const base: BalanceInputs = {
  cows: 100,
  intakeKgDmPerCowDay: 15,
  supplementKgDmPerCowDay: 5,
  hectares: 50,
  growthKgDmPerHaDay: 20,
  openingCoverKgDm: 0,
  weeks: 4,
  tightMarginPercent: 10,
};
// Demand: 100 cows x (15 - 5) kg x 7 days = 7000 kg DM per week.
// Supply: 50 ha x 20 kg x 7 days        = 7000 kg DM per week.

describe("classifyWeek", () => {
  it("is a shortfall when supply is below demand", () => {
    expect(classifyWeek(999, 1000, 10)).toBe("shortfall");
  });

  it("is tight, not a shortfall, when supply exactly meets demand", () => {
    expect(classifyWeek(1000, 1000, 10)).toBe("tight");
  });

  it("is tight when the margin is under the threshold", () => {
    expect(classifyWeek(1099, 1000, 10)).toBe("tight");
  });

  it("is a surplus when the margin is exactly the threshold", () => {
    expect(classifyWeek(1100, 1000, 10)).toBe("surplus");
  });

  it("is a surplus when supply is just above the tight margin threshold", () => {
    expect(classifyWeek(1101, 1000, 10)).toBe("surplus");
  });

  it("is a surplus when supply is well above demand", () => {
    expect(classifyWeek(2000, 1000, 10)).toBe("surplus");
  });

  it("treats zero demand as a surplus", () => {
    expect(classifyWeek(0, 0, 10)).toBe("surplus");
  });
});

describe("calculateBalance", () => {
  it("works out weekly demand and supply from the units", () => {
    const week = calculateBalance(base).weeks[0];
    expect(week.demandKgDm).toBe(7000);
    expect(week.supplyKgDm).toBe(7000);
    expect(week.balanceKgDm).toBe(0);
  });

  it("returns one result per week, numbered from 1", () => {
    const { weeks } = calculateBalance(base);
    expect(weeks.map((w) => w.week)).toEqual([1, 2, 3, 4]);
  });

  it("supplement reduces what pasture has to supply", () => {
    const noSupp = calculateBalance({ ...base, supplementKgDmPerCowDay: 0 });
    expect(noSupp.weeks[0].demandKgDm).toBe(10500);
  });

  it("builds up a running balance when short every week", () => {
    const { weeks } = calculateBalance({ ...base, growthKgDmPerHaDay: 10 });
    // supply 3500, demand 7000 -> -3500 each week
    expect(weeks.map((w) => w.cumulativeKgDm)).toEqual([
      -3500, -7000, -10500, -14000,
    ]);
    expect(weeks.every((w) => w.status === "shortfall")).toBe(true);
  });

  it("starts the running balance from the opening cover", () => {
    const r = calculateBalance({
      ...base,
      growthKgDmPerHaDay: 10,
      openingCoverKgDm: 5000,
    });
    expect(r.weeks[0].cumulativeKgDm).toBe(1500);
    expect(r.weeks[1].cumulativeKgDm).toBe(-2000);
    expect(r.firstWeekCoverRunsOut).toBe(2);
  });

  it("reports null when cover never runs out", () => {
    expect(calculateBalance(base).firstWeekCoverRunsOut).toBeNull();
  });

  it("accepts a different growth rate for each week", () => {
    const { weeks } = calculateBalance({
      ...base,
      growthKgDmPerHaDay: [30, 20, 10, 5],
    });
    expect(weeks.map((w) => w.status)).toEqual([
      "surplus",
      "tight",
      "shortfall",
      "shortfall",
    ]);
  });

  it("works with the default inputs", () => {
    const r = calculateBalance(DEFAULT_INPUTS);
    expect(r.weeks).toHaveLength(8);
  });

  it("rejects bad inputs", () => {
    expect(() => calculateBalance({ ...base, cows: -1 })).toThrow(RangeError);
    expect(() => calculateBalance({ ...base, hectares: NaN })).toThrow(
      RangeError,
    );
    expect(() => calculateBalance({ ...base, weeks: 0 })).toThrow(RangeError);
    expect(() => calculateBalance({ ...base, weeks: 2.5 })).toThrow(RangeError);
    expect(() =>
      calculateBalance({ ...base, supplementKgDmPerCowDay: 16 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateBalance({ ...base, growthKgDmPerHaDay: [1, 2] }),
    ).toThrow(RangeError);
  });
});

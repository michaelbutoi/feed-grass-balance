/**
 * Feed vs grass balance: the calculation, with no page code in it.
 *
 * Units used everywhere:
 *   - intake and supplement: kg dry matter (DM) per cow per day
 *   - pasture growth: kg DM per hectare per day
 *   - area: hectares grazed
 *   - results: kg DM per week
 *
 * This is a deliberately simple model. See the README for what it leaves out.
 */

export type WeekStatus = "surplus" | "tight" | "shortfall";

export interface BalanceInputs {
  /** Number of cows in the herd. */
  cows: number;
  /** Total intake per cow per day, kg DM. */
  intakeKgDmPerCowDay: number;
  /** Bought-in feed per cow per day, kg DM. Reduces what pasture must supply. */
  supplementKgDmPerCowDay: number;
  /** Hectares in the grazing rotation. */
  hectares: number;
  /**
   * Pasture growth, kg DM per hectare per day. Either one flat rate used for
   * every week, or one rate per week (length must equal `weeks`).
   */
  growthKgDmPerHaDay: number | number[];
  /** Pasture cover available at the start, kg DM. */
  openingCoverKgDm: number;
  /** How many weeks to project. */
  weeks: number;
  /**
   * A week is "tight" when supply covers demand by less than this many
   * percent. Exactly this margin counts as a surplus.
   */
  tightMarginPercent: number;
}

export interface WeekResult {
  /** 1-based week number. */
  week: number;
  /** Feed the herd needs from pasture this week, kg DM. */
  demandKgDm: number;
  /** Feed the pasture grows this week, kg DM. */
  supplyKgDm: number;
  /** supply minus demand. Negative means a shortfall. */
  balanceKgDm: number;
  /** Opening cover plus all balances up to and including this week. */
  cumulativeKgDm: number;
  status: WeekStatus;
}

export interface BalanceResult {
  weeks: WeekResult[];
  /** First week where cumulative cover drops below zero, or null if never. */
  firstWeekCoverRunsOut: number | null;
}

export const DAYS_PER_WEEK = 7;

export const DEFAULT_INPUTS: BalanceInputs = {
  cows: 100,
  intakeKgDmPerCowDay: 16,
  supplementKgDmPerCowDay: 3,
  hectares: 40,
  growthKgDmPerHaDay: 40,
  openingCoverKgDm: 0,
  weeks: 8,
  tightMarginPercent: 10,
};

function requireNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a number that is 0 or more`);
  }
}

/**
 * Decide how a week looks, from its supply and demand.
 *
 * - supply below demand            -> "shortfall"
 * - supply meets demand, but by    -> "tight"
 *   less than the margin
 * - otherwise                      -> "surplus"
 *
 * Comparisons are done by multiplying rather than dividing, so a demand of
 * zero needs no special case and there is no rounding drift at the edges.
 */
export function classifyWeek(
  supplyKgDm: number,
  demandKgDm: number,
  tightMarginPercent: number,
): WeekStatus {
  if (supplyKgDm < demandKgDm) {
    return "shortfall";
  }
  if (supplyKgDm * 100 < demandKgDm * (100 + tightMarginPercent)) {
    return "tight";
  }
  return "surplus";
}

export function calculateBalance(inputs: BalanceInputs): BalanceResult {
  const {
    cows,
    intakeKgDmPerCowDay,
    supplementKgDmPerCowDay,
    hectares,
    growthKgDmPerHaDay,
    openingCoverKgDm,
    weeks,
    tightMarginPercent,
  } = inputs;

  requireNonNegative("cows", cows);
  requireNonNegative("intake per cow", intakeKgDmPerCowDay);
  requireNonNegative("supplement per cow", supplementKgDmPerCowDay);
  requireNonNegative("hectares", hectares);
  requireNonNegative("opening cover", openingCoverKgDm);
  requireNonNegative("tight margin", tightMarginPercent);
  if (!Number.isInteger(weeks) || weeks < 1) {
    throw new RangeError("weeks must be a whole number, 1 or more");
  }
  if (supplementKgDmPerCowDay > intakeKgDmPerCowDay) {
    throw new RangeError("supplement cannot be more than total intake");
  }

  const growthPerWeek: number[] = Array.isArray(growthKgDmPerHaDay)
    ? growthKgDmPerHaDay
    : Array.from({ length: weeks }, () => growthKgDmPerHaDay);
  if (growthPerWeek.length !== weeks) {
    throw new RangeError("growth must have one value per week");
  }
  growthPerWeek.forEach((g, i) => requireNonNegative(`growth for week ${i + 1}`, g));

  const demandKgDm =
    cows * (intakeKgDmPerCowDay - supplementKgDmPerCowDay) * DAYS_PER_WEEK;

  const results: WeekResult[] = [];
  let cumulative = openingCoverKgDm;
  let firstWeekCoverRunsOut: number | null = null;

  for (let i = 0; i < weeks; i++) {
    const supplyKgDm = hectares * growthPerWeek[i] * DAYS_PER_WEEK;
    const balanceKgDm = supplyKgDm - demandKgDm;
    cumulative += balanceKgDm;

    if (cumulative < 0 && firstWeekCoverRunsOut === null) {
      firstWeekCoverRunsOut = i + 1;
    }

    results.push({
      week: i + 1,
      demandKgDm,
      supplyKgDm,
      balanceKgDm,
      cumulativeKgDm: cumulative,
      status: classifyWeek(supplyKgDm, demandKgDm, tightMarginPercent),
    });
  }

  return { weeks: results, firstWeekCoverRunsOut };
}

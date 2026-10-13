import "./style.css";
import {
  BalanceInputs,
  BalanceResult,
  WeekStatus,
  calculateBalance,
} from "./balance";

const form = document.querySelector<HTMLFormElement>("#inputs")!;
const weekly = document.querySelector<HTMLInputElement>("#growth-weekly")!;
const errorEl = document.querySelector<HTMLElement>("#error")!;
const summaryEl = document.querySelector<HTMLElement>("#summary")!;
const chartEl = document.querySelector<HTMLElement>("#chart")!;
const tableEl = document.querySelector<HTMLElement>("#table")!;

const STATUS_LABEL: Record<WeekStatus, string> = {
  surplus: "Surplus",
  tight: "Tight",
  shortfall: "Shortfall",
};

function num(name: string): number {
  const el = form.elements.namedItem(name) as HTMLInputElement;
  return el.value.trim() === "" ? NaN : Number(el.value);
}

function readInputs(): BalanceInputs {
  const weeks = num("weeks");
  let growth: number | number[] = num("growth");
  const text = weekly.value.trim();
  if (text !== "") {
    growth = text.split(",").map((s) => Number(s.trim()));
  }
  return {
    cows: num("cows"),
    intakeKgDmPerCowDay: num("intake"),
    supplementKgDmPerCowDay: num("supplement"),
    hectares: num("hectares"),
    growthKgDmPerHaDay: growth,
    openingCoverKgDm: num("opening"),
    weeks,
    tightMarginPercent: num("tight"),
  };
}

const fmt = (n: number) =>
  Math.round(n).toLocaleString("en-ZA").replace(/\u00a0/g, " ");

function renderChart(result: BalanceResult): string {
  const w = 640;
  const h = 260;
  const pad = { top: 16, right: 12, bottom: 28, left: 64 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;
  const values = result.weeks.map((x) => x.balanceKgDm);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const y = (v: number) => pad.top + ((max - v) / span) * innerH;
  const slot = innerW / result.weeks.length;
  const barW = Math.min(48, slot * 0.7);

  const bars = result.weeks
    .map((wk, i) => {
      const x = pad.left + i * slot + (slot - barW) / 2;
      const top = y(Math.max(wk.balanceKgDm, 0));
      const bottom = y(Math.min(wk.balanceKgDm, 0));
      const height = Math.max(bottom - top, 1);
      return (
        `<rect class="bar ${wk.status}" x="${x}" y="${top}" width="${barW}" height="${height}">` +
        `<title>Week ${wk.week}: ${fmt(wk.balanceKgDm)} kg DM (${STATUS_LABEL[wk.status]})</title></rect>` +
        `<text class="tick" x="${x + barW / 2}" y="${h - 8}" text-anchor="middle">${wk.week}</text>`
      );
    })
    .join("");

  const zero = y(0);
  return (
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Weekly feed balance in kg dry matter, by week">` +
    `<text class="tick" x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end">${fmt(max)}</text>` +
    `<text class="tick" x="${pad.left - 8}" y="${pad.top + innerH + 4}" text-anchor="end">${fmt(min)}</text>` +
    `<line class="zero" x1="${pad.left}" x2="${w - pad.right}" y1="${zero}" y2="${zero}" />` +
    `<text class="tick" x="${pad.left - 8}" y="${zero + 4}" text-anchor="end">0</text>` +
    bars +
    `</svg>` +
    `<p class="legend"><span class="key surplus"></span>Surplus <span class="key tight"></span>Tight <span class="key shortfall"></span>Shortfall &middot; bars show weekly supply minus demand (kg DM)</p>`
  );
}

function renderTable(result: BalanceResult): string {
  const rows = result.weeks
    .map(
      (r) =>
        `<tr><td>${r.week}</td><td>${fmt(r.demandKgDm)}</td><td>${fmt(r.supplyKgDm)}</td>` +
        `<td>${fmt(r.balanceKgDm)}</td><td>${fmt(r.cumulativeKgDm)}</td>` +
        `<td><span class="pill ${r.status}">${STATUS_LABEL[r.status]}</span></td></tr>`,
    )
    .join("");
  return (
    `<table><thead><tr><th>Week</th><th>Demand</th><th>Supply</th><th>Balance</th><th>Running total</th><th>Status</th></tr></thead>` +
    `<tbody>${rows}</tbody></table><p class="hint">All figures in kg DM per week.</p>`
  );
}

function summarise(result: BalanceResult): string {
  const short = result.weeks.filter((w) => w.status === "shortfall").length;
  const total = result.weeks.length;
  const parts = [
    short === 0
      ? `No shortfall weeks in the ${total} weeks shown.`
      : `${short} of ${total} weeks are a shortfall.`,
  ];
  if (result.firstWeekCoverRunsOut !== null) {
    parts.push(
      `The running total goes below zero in week ${result.firstWeekCoverRunsOut}, meaning stored cover or extra feed would be needed.`,
    );
  }
  return parts.join(" ");
}

function update(): void {
  try {
    const result = calculateBalance(readInputs());
    errorEl.hidden = true;
    summaryEl.textContent = summarise(result);
    chartEl.innerHTML = renderChart(result);
    tableEl.innerHTML = renderTable(result);
  } catch (e) {
    errorEl.hidden = false;
    errorEl.textContent = e instanceof Error ? e.message : String(e);
    summaryEl.textContent = "";
    chartEl.innerHTML = "";
    tableEl.innerHTML = "";
  }
}

form.addEventListener("input", update);
weekly.addEventListener("input", update);
update();

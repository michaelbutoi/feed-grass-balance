# Feed vs Grass Balance Calculator

A small web page for a pasture-based dairy farm question: **will the grass I'm growing cover what the herd needs, week by week?** Enter herd size, intake per cow and pasture growth, and it shows the weekly surplus or shortfall on a chart.

Live demo: https://michaelbutoi.github.io/feed-grass-balance/ (once published)

All starting numbers are **made up** for illustration. No real farm data is in this repo. This is a simple model, **not farm advice**.

## How the model works

Units: kg dry matter (DM) throughout.

| Input | Unit |
| --- | --- |
| Cows | number |
| Intake per cow | kg DM per cow per day |
| Bought-in feed per cow | kg DM per cow per day |
| Hectares grazed | ha |
| Pasture growth | kg DM per hectare per day (one rate, or one per week) |
| Opening pasture cover | kg DM |

Each week:

- **Demand** = cows x (intake - bought-in feed) x 7
- **Supply** = hectares x growth rate x 7
- **Balance** = supply - demand
- **Running total** = opening cover + all balances so far. If it goes below zero, stored cover or extra feed would be needed.

Each week is labelled:

- **Shortfall**: supply is below demand.
- **Tight**: supply covers demand, but by less than 10% (the threshold can be changed). Supply that exactly equals demand is tight, not a shortfall.
- **Surplus**: supply covers demand by 10% or more.

## What the model leaves out

- Pasture quality, and how growth responds to weather, season, soil or fertiliser
- Grazing rotation, residuals, wastage and trampling
- Differences between cows (lactation stage, size, heifers, dry cows)
- Silage, hay and other stored feed beyond the single "bought-in feed" number
- Any link between running total and what is physically left standing in the paddock

Growth rates and intakes are inputs you supply; the page does not suggest them.

## Code layout

- `src/balance.ts`: the calculation only, no page code
- `src/balance.test.ts`: Vitest tests for it
- `src/main.ts`, `index.html`, `src/style.css`: the page (TypeScript + Vite, no framework, no chart library)

```
npm install
npm test
npm run dev
npm run build
```

## Design and testing notes

I chose the problem and set the starting rules: the units, the 8-week default view, and what counts as a shortfall. To check the core rule in `balance.ts` (`classifyWeek`), I changed the first `<` to `<=` so a week that exactly meets demand became a shortfall, confirmed the right test failed (`is tight, not a shortfall, when supply exactly meets demand`), and changed it back. I also added the boundary test `is a surplus when supply is just above the tight margin threshold`.

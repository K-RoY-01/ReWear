/**
 * The cumulative line on the Sustainability page.
 *
 * "Progress over time" claims to show *recorded activity*, so it must add up everything the page
 * counts as activity: circular actions, saved outfits and analyses. It used to skip saved outfits
 * even though the "Monthly circular activity" chart directly above draws them as their own series,
 * so the line could never be reconciled with the bars.
 */
export interface MonthlyActivityRow {
  month: string;
  circular: number;
  outfits: number;
  analyses: number;
}

/** Everything recorded in one month. */
export function monthlyTotal(row: MonthlyActivityRow): number {
  return row.circular + row.outfits + row.analyses;
}

/** Running total across the window, oldest first. */
export function cumulativeSeries(
  monthly: MonthlyActivityRow[],
): { month: string; total: number }[] {
  let running = 0;
  return monthly.map((row) => {
    running += monthlyTotal(row);
    return { month: row.month, total: running };
  });
}

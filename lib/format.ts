export const gbp = (n: number, decimals = 0) =>
  n.toLocaleString("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export const ukDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function yearsMonthsBetween(fromIso: string, toIso: string) {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}

export function durationText(fromIso: string, toIso: string) {
  const { years, months } = yearsMonthsBetween(fromIso, toIso);
  const y = `${years} year${years === 1 ? "" : "s"}`;
  return months ? `${y} ${months} month${months === 1 ? "" : "s"}` : y;
}

/** Whole pounds when exact, otherwise pounds and pence. */
export const money = (n: number) => gbp(n, Number.isInteger(n) ? 0 : 2);

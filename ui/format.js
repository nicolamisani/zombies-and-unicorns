/* format.js — how numbers and names are written on screen. No colours, no layout. */

export const esc = s => String(s ?? "").replace(/[&<>"]/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Money in USD millions, written the way a deal sheet writes it. */
export function money(v) {
  if (v == null || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1000) return "$" + (v / 1000).toFixed(a >= 10000 ? 1 : 2) + "B";
  if (a >= 100) return "$" + v.toFixed(0) + "M";
  if (a >= 10) return "$" + v.toFixed(1) + "M";
  if (a >= 1) return "$" + v.toFixed(2) + "M";
  return "$" + Math.round(v * 1000) + "k";
}

export const pct = (v, dp = 1) => {
  if (v == null) return "—";
  const n = (v * 100).toFixed(dp);
  return (Number(n) === 0 ? Math.abs(Number(n)).toFixed(dp) : n) + "%";   // never "-0.0%"
};
export const mult = v => v == null ? "—" : v.toFixed(2) + "×";
export const rate = v => {
  if (v == null) return "—";
  const n = Math.round(v * 100);
  return (Object.is(n, -0) ? 0 : n) + "%";   // never "-0%"
};
export const count = v => v == null ? "—" : String(v);

/** "Nadia Ferrante, MBA" -> name and degree, so the degree can be set apart. */
export function splitDegree(name) {
  const m = String(name).match(/^(.*?),\s*(MBA|PhD|Ph\.D)\.?$/i);
  return m ? { name: m[1].trim(), degree: m[2].toUpperCase().replace(".", "") }
           : { name: String(name).trim(), degree: null };
}

/**
 * A real company name as it should be read, not as PitchBook files it. Its disambiguating
 * suffixes — "Cube (Media and Information Services (B2B))" — are cataloguing, not the name.
 */
export const realName = n => String(n ?? "").replace(/\s*\([^)]*\)*\s*$/, "").trim();

/** A list, written as English rather than as a comma-joined array. */
export function series(items, max = 3) {
  const a = items.filter(Boolean);
  if (!a.length) return "";
  const shown = a.slice(0, max);
  const rest = a.length - shown.length;
  let s = shown.length === 1 ? shown[0]
        : shown.slice(0, -1).join(", ") + " and " + shown[shown.length - 1];
  if (rest > 0) s += ` and ${rest} other${rest > 1 ? "s" : ""}`;
  return s;
}

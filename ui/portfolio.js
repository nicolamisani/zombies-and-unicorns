/* portfolio.js — the eleven-column panel (NOTES.md §7).
 *
 * Three rows per holding across 2015–2025: what went in, what came back, and what the stake
 * was carried at. Deliberately not one table of sixty numbers — each holding is its own
 * block, because students' attention goes blank at a wall of figures.
 *
 * render(mount, view) and nothing else.
 */

import { esc, money, pct, mult } from "./format.js";
import { TEXT } from "../core/config.js";

/** view = { panel, fund, positions, onClose } */
export function render(mount, view) {
  const { years, rows } = view.panel;
  const s = view.fund;

  const head = `<div class="pf-head">` +
    `<h2>Portfolio</h2>` +
    `<button class="go ghost" id="pf-close">Back to the deal book</button>` +
    `</div>` +
    `<div class="pf-fund">` +
      stat("capital remaining", money(s.uninvested)) +
      stat("deployed", money(s.deployed)) +
      stat("positions", `${view.positions}/10`) +
      stat("TVPI", mult(s.tvpi)) +
      stat("to LPs", money(s.lpTotal)) +
      stat("GP take", money(s.gpProfit)) +
    `</div>`;

  const cols = `<tr><th class="lbl"></th>` +
    years.map(y => `<th>${y}</th>`).join("") + `</tr>`;

  const blocks = rows.map(r => {
    const cell = (c, kind) => {
      if (kind === "in") {
        if (c.invested) return `<td class="out">${money(c.invested)}</td>`;
        // an explicit nought where a round was offered and passed: that is a decision
        return c.passed ? `<td class="zero">0</td>` : `<td class="nil">·</td>`;
      }
      if (kind === "out") {
        return c.proceeds ? `<td class="in">${money(c.proceeds)}</td>` : `<td class="nil">·</td>`;
      }
      return c.value ? `<td class="val">${money(c.value)}</td>` : `<td class="nil">·</td>`;
    };
    const m = r.invested ? (r.closedIn ? r.proceeds : lastValue(r)) / r.invested : null;
    return `<section class="pf-row">` +
      `<div class="pf-name">${esc(r.name)}` +
        (r.closedIn ? `<span class="pf-closed">closed ${r.closedIn}</span>` : "") +
        (r.ownership ? `<span class="pf-own"><i>own</i>${pct(r.ownership, 2)}</span>` : "") +
      `</div>` +
      `<div class="pf-figs">` +
        `<span><i>in</i>${money(r.invested)}</span>` +
        `<span><i>out</i>${r.proceeds ? money(r.proceeds) : "—"}</span>` +
        `<span><i>value</i>${r.closedIn ? "—" : money(lastValue(r))}</span>` +
        `<span class="big"><i>multiple</i>${m == null ? "—" : mult(m)}</span>` +
      `</div>` +
      `<table class="pf-grid">${cols}` +
        `<tr><th class="lbl">invested</th>${r.cells.map(c => cell(c, "in")).join("")}</tr>` +
        `<tr><th class="lbl">proceeds</th>${r.cells.map(c => cell(c, "out")).join("")}</tr>` +
        `<tr><th class="lbl">value</th>${r.cells.map(c => cell(c, "val")).join("")}</tr>` +
      `</table></section>`;
  }).join("");

  mount.innerHTML = `<div class="pf">` + head +
    (rows.length ? blocks : `<div class="empty">Nothing held yet.</div>`) + `</div>`;

  const close = mount.querySelector("#pf-close");
  if (close) close.onclick = () => view.onClose();
}

const lastValue = r => {
  for (let i = r.cells.length - 1; i >= 0; i--) if (r.cells[i].value) return r.cells[i].value;
  return 0;
};

const stat = (k, v) => `<span class="s"><i>${k}</i><b>${v}</b></span>`;

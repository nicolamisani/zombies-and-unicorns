/* liquidation.js — the screen that sells nothing.
 *
 * The last year ends here. Each team sees its open positions at the value they have been
 * carried at all game, with the year of each one's last round beside it, and is told what is
 * about to happen to them. Then the host advances and the secondary happens.
 *
 * Announcing it is what makes the discount fair rather than a trick: the rule is stated and
 * every holding's staleness is on screen before any number changes (NOTES.md §4).
 */

import { esc, money, pct } from "./format.js";
import { TEXT } from "../core/config.js";

/** view = { rows, onContinue, analyst } */
export function render(mount, view) {
  const W = TEXT.liquidationWarning;
  const A = TEXT.analyst;
  const total = view.rows.reduce((s, r) => s + r.carrying, 0);

  const rows = view.rows.map(r =>
    `<tr><td class="name">${esc(r.name)}</td>` +
    `<td class="own">${pct(r.ownership, 2)}</td>` +
    `<td class="v">${money(r.carrying)}</td>` +
    `<td class="own">${r.lastRound ?? "—"}</td>` +
    `<td class="${r.idleYears >= 3 ? "cut" : "own"}">` +
      (r.idleYears ? `${r.idleYears} year${r.idleYears > 1 ? "s" : ""} without a round` : "priced this year") +
    `</td></tr>`).join("");

  // An analyst has no fund, so none of this is "yours". Same event, told from outside it.
  mount.innerHTML = `<div class="reveal liq"><h2>${esc(W.heading)}</h2>` +
    `<p class="warn">${esc(view.analyst ? A.endHeading : W.body)}</p>` +
    `<div class="sub">${esc(view.analyst ? A.endLead : W.prompt)}</div>` +
    (view.analyst
      ? ``                                       // no fund, so no table and no "you hold"
      : view.rows.length
        ? `<table class="t"><tr><th>venture</th><th>your stake</th><th>carried at</th>` +
          `<th>last round</th><th></th></tr>${rows}` +
          `<tr class="tot"><td class="name"><b>total</b></td><td></td>` +
          `<td class="v">${money(total)}</td><td colspan="2"></td></tr></table>`
        : `<div class="empty">You hold nothing. There is nothing to sell.</div>`) +
    (view.onContinue ? `<button class="go" id="go">${esc(TEXT.reveal.go)}</button>` : ``) +
    `</div>`;

  const go = mount.querySelector("#go");
  if (go) go.onclick = () => view.onContinue();
}

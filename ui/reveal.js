/* reveal.js — what filled and what was scaled back, shown once after a year resolves.
 *
 * It replaces the deal book for one screen. This is where a team discovers it asked for
 * $500k of a hot round and received $180k, which is the moment competition actually bites
 * (NOTES.md §3C).
 */

import { esc, money, pct } from "./format.js";
import { TEXT } from "../core/config.js";

/** view = { year, rows: [{name, asked, allocated, scaledBack, post}], onContinue } */
export function render(mount, view) {
  const T = TEXT.reveal;
  if (!view.rows.length) {
    mount.innerHTML = `<div class="reveal"><h2>${esc(T.heading.replace("{year}", view.year))}</h2>` +
      `<div class="sub">${esc(T.none)}</div>` +
      `<button class="go" id="go">${esc(T.go)}</button></div>`;
  } else {
    const rows = view.rows.map(r => {
      const cut = r.asked ? r.allocated / r.asked : 0;
      return `<tr><td class="name">${esc(r.name)}</td>` +
        `<td>${money(r.asked)}</td>` +
        `<td class="v">${r.allocated ? money(r.allocated) : "—"}</td>` +
        `<td class="${r.scaledBack ? "cut" : ""}">` +
        (r.scaledBack ? esc(T.scaled.replace("{pct}", (cut * 100).toFixed(0) + "%")) : esc(T.filled)) +
        `</td></tr>`;
    }).join("");
    const scaled = view.rows.filter(r => r.scaledBack).length;
    mount.innerHTML = `<div class="reveal"><h2>${esc(T.heading.replace("{year}", view.year))}</h2>` +
      `<div class="sub">${view.rows.length} commitment${view.rows.length === 1 ? "" : "s"}` +
      (scaled ? `, ${scaled} scaled back` : `, all filled`) + `</div>` +
      `<table class="t"><tr><th>venture</th><th>${esc(T.asked)}</th><th>${esc(T.got)}</th><th></th></tr>` +
      `${rows}</table>` +
      // The host drives the clock. Without an onContinue there is nobody for this button to
      // be, so it is not drawn: a player waits for the year to change, and the absence of a
      // button is what tells them so.
      (view.onContinue ? `<button class="go" id="go">${esc(T.go)}</button>` : ``) + `</div>`;
  }
  const go = mount.querySelector("#go");
  if (go) go.onclick = () => view.onContinue();
}

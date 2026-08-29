/* sidebar.js — the fund, the portfolio and the leaderboard.
 * render(mount, view) and nothing else.
 */

import { esc, money, pct, mult } from "./format.js";
import { TEXT } from "../core/config.js";

/**
 * view = { fund, positions, committed, holdings, board, analyst, others, showing, onShow }
 *
 * An analyst has no fund and no holdings, so those two blocks are not drawn empty — they
 * are not drawn. In their place go the other teams' portfolios, which is the job: the team
 * members who are not holding the mouse are reading the board and watching rivals.
 */
export function render(mount, view) {
  mount.innerHTML = view.analyst
    ? portfolios(view) + leaderboard(view)
    : fund(view) + portfolio(view) + leaderboard(view);
  const b = mount.querySelector("#open-panel");
  if (b && view.onOpenPanel) b.onclick = view.onOpenPanel;
  for (const t of mount.querySelectorAll(".who-tab")) {
    t.onclick = () => view.onShow(t.dataset.team === view.showing ? null : t.dataset.team);
  }
}

/** Rival portfolios, one team at a time. Nothing at all once the fund's life is over. */
function portfolios(view) {
  if (!view.others || !view.others.rows.length) {
    return `<section><h2 class="blk">Portfolios</h2>` +
      `<div class="side-empty">${esc(TEXT.analyst.noneYet)}</div></section>`;
  }
  const teams = view.others.rows || [];
  const tabs = teams.map(t =>
    `<button class="who-tab${t.id === view.showing ? " on" : ""}" data-team="${esc(t.id)}">` +
    `${esc(t.name)}</button>`).join("");
  const chosen = teams.find(t => t.id === view.showing);
  const body = !chosen
    ? `<div class="side-empty">${esc(TEXT.analyst.pick)}</div>`
    : !chosen.positions.length
      ? `<div class="side-empty">${esc(TEXT.analyst.holdsNothing)}</div>`
      : `<table class="t">${holdingHead()}` +
        chosen.positions.map(holdingRow).join("") + `</table>`;
  return `<section><h2 class="blk">Portfolios</h2>` +
    `<div class="asat">as at end of ${view.others.asAt}</div>` +
    `<div class="whotabs">${tabs}</div>${body}</section>`;
}

function fund(view) {
  const s = view.fund, F = TEXT.fund;
  const f = (k, v) => `<span class="k">${k}</span><span class="v">${v}</span>`;
  const committed = view.committed > 0
    ? `<span class="committed">${f(F.committed, money(view.committed))}</span>` : "";
  return `<section><h2 class="blk">Fund</h2><div class="fundline">` +
    f(F.cash, money(s.uninvested)) +
    f(F.positions, `${view.positions}/10`) +
    f(F.deployed, money(s.deployed)) + `<br>` +
    f(F.tvpi, mult(s.tvpi)) +
    f(F.lp, money(s.lpTotal)) + `<br>` +
    f(F.gp, money(s.gpProfit)) +
    committed +
    `</div></section>`;
}

function portfolio(view) {
  const open = view.onOpenPanel
    ? `<button class="blk-act" id="open-panel">year by year</button>` : "";
  if (!view.holdings.length) {
    return `<section><h2 class="blk">Portfolio</h2><div class="side-empty">nothing held</div></section>`;
  }
  const rows = view.holdings.map(holdingRow).join("");
  return `<section><h2 class="blk">Portfolio${open}</h2><table class="t">` +
    `${holdingHead()}${rows}</table></section>`;
}

/** One holding, the same six columns wherever a portfolio is shown. */
export function holdingRow(h) {
  // a live position is marked against what it cost; a closed one against what it returned
  const m = h.invested ? (h.closedIn ? h.proceeds : h.value) / h.invested : null;
  return `<tr><td class="name">${esc(h.name)}</td>` +
    `<td class="out">${money(h.invested)}</td>` +
    `<td class="in">${h.proceeds ? money(h.proceeds) : "—"}</td>` +
    `<td class="v">${h.value ? money(h.value) : "—"}</td>` +
    `<td>${m == null ? "—" : mult(m)}</td>` +
    `<td class="own">${h.ownership ? pct(h.ownership, 2) : "—"}</td></tr>`;
}

/** The header those six columns sit under. */
export function holdingHead() {
  const C = TEXT.columns;
  return `<tr><th>${C.venture}</th><th>${C.in}</th><th>${C.out}</th><th>${C.value}</th>` +
         `<th>${C.multiple}</th><th>${C.own}</th></tr>`;
}

function leaderboard(view) {
  const b = view.board, C = TEXT.columns;
  if (view.hideBoard) return "";     // the end-of-life screen: the podium is next, no preview
  if (!b) {
    return `<section><h2 class="blk">Leaderboard</h2>` +
      `<div class="side-empty">appears once the first year closes</div></section>`;
  }
  const rows = b.rows.map(r =>
    `<tr class="${r.you ? "you" : ""}"><td class="rank">${r.rank}</td>` +
    `<td class="name">${esc(r.name)}${r.you ? " ←" : ""}</td>` +
    `<td class="v">${mult(r.tvpi)}</td><td class="own">${r.positions}</td></tr>`).join("");
  return `<section><h2 class="blk">Leaderboard</h2>` +
    `<div class="asat">as at end of ${b.asAt}</div>` +
    `<table class="t"><tr><th></th><th class="l">${C.fundName}</th><th>TVPI</th><th>${C.held}</th></tr>` +
    `${rows}</table></section>`;
}

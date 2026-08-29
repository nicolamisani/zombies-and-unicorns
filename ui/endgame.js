/* endgame.js — the six screens after the fund is wound up (NOTES.md §4).
 *
 * One module, one exported render, because the screens share a frame and only differ in
 * what they put inside it. The host advances between them; nothing here decides when.
 */

import { esc, money, pct, mult, realName } from "./format.js";
import { TEXT } from "../core/config.js";
import * as S from "../core/state.js";
import { holdingHead, holdingRow } from "./sidebar.js";

const T = () => TEXT.end;

/**
 * view = { screen, liquidation, score, panel, ranking, top5, podium, ideal, idealScore, pressFor(name),
 *          onNext, onDownload, isLast }
 */
export function render(mount, view) {
  const body = {
    // an analyst has no fund, so the first screen shows every fund instead of one
    portfolio: view.analyst ? everyFund : yourFund,
    ranking: allSixty,
    top5: revealFive,
    podium: theFunds,
    ideal: bestFound,
    // "thanks" is not here: the last screen is the title screen again, on the night ground,
    // and welcome.js draws it. See renderThanks().
  }[view.screen];

  mount.innerHTML = `<div class="end">${body(view)}` +
    (view.isLast ? "" : `<button class="go" id="end-next">${esc(T().next)}</button>`) +
    `</div>`;

  const n = mount.querySelector("#end-next");
  if (n) n.onclick = () => view.onNext();
  const d = mount.querySelector("#end-dl");
  if (d) d.onclick = () => view.onDownload();
}

/* lead is escaped text, or {html} when a screen needs markup inside its opening sentence */
const frame = (h, lead, inner) =>
  `<h2>${esc(h)}</h2>` +
  (lead ? `<p class="lead">${lead.html || esc(lead)}</p>` : "") + inner;

/* ---------- 1 ---------- */
function yourFund(v) {
  const C = T().portfolio, l = v.liquidation, s = v.score;
  const rows = Object.keys(l.carrying).length
    ? `<table class="t"><tr><th>venture</th><th>${esc(C.paper)}</th><th>${esc(C.cash)}</th><th>discount</th><th></th></tr>` +
      Object.keys(l.carrying).sort((a, b) => l.carrying[b] - l.carrying[a]).map(cid => {
        const cut = l.carrying[cid] ? 1 - l.realised[cid] / l.carrying[cid] : 0;
        return `<tr><td class="name">${esc(v.nameOf(cid))}</td>` +
          `<td class="v">${money(l.carrying[cid])}</td>` +
          `<td class="in">${money(l.realised[cid])}</td>` +
          `<td class="cut">${cut ? "−" + (cut * 100).toFixed(0) + "%" : "—"}</td>` +
          `<td class="own">${v.reasonFor(cid)}</td></tr>`;
      }).join("") + `</table>`
    : `<div class="empty">You held nothing at the end.</div>`;

  return frame(C.heading, C.lead,
    `<div class="bigrow">` +
      big(C.paper, money(l.paper)) + big(C.cash, money(l.cash)) +
      big(C.gap, "−" + money(l.gap), "loss") +
    `</div>` + rows +
    `<div class="bigrow second">` +
      big("returned to your LPs", money(s.lpTotal)) +
      big("your own take", money(s.gpProfit)) +
    `</div>`);
}

/**
 * The real name as a link out to the company. Live site where the domain still serves the
 * company; a 2020 Wayback capture for the eight that no longer do (data/scenario_v6.csv).
 * Unlinked if the file has no target, so a missing URL costs the name rather than the row.
 */
function link(r) {
  const name = esc(realName(r.real));
  if (!r.link) return name;
  return `<a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${name}</a>`;
}

/**
 * The same moment, seen from outside a fund.
 *
 * A team's version of this screen is its own secondary sale: what it carried, what it
 * fetched, and the gap between them. An analyst has no fund at all — `liquidation()` returns
 * nothing, and the team's version dereferenced it and left a blank page. This shows what an
 * analyst is actually there for: every fund's final holdings, side by side.
 *
 * No leaderboard and no totals per fund: the podium is two screens away and this must not
 * pre-empt it. Holdings are not a ranking.
 */
function everyFund(v) {
  const A = TEXT.analyst;
  const board = v.finalPortfolios;
  const funds = (board?.rows || []).filter(f => f.positions.length);
  if (!funds.length) {
    return frame(A.saleHeading, A.saleLead, `<div class="empty">${esc(A.noFunds)}</div>`);
  }
  const blocks = funds.map(f =>
    `<section class="fundblk"><h3>${esc(f.name)}</h3>` +
    `<table class="t funds">${holdingHead()}` +
    f.positions.map(holdingRow).join("") + `</table></section>`).join("");
  return frame(A.saleHeading, A.saleLead, `<div class="everyfund">${blocks}</div>`);
}

/* ---------- 2 ---------- */
function allSixty(v) {
  const C = T().ranking;
  const rows = v.ranking.map((r, i) => {
    // the two creatures the game is named after, marked where they actually occur
    const kind = r.outcome === "dead" ? "grave"
               : r.outcome === "zombie" ? "zombie"
               : (r.value >= C.unicornAt ? "unicorn" : null);
    // an exit is orthogonal to the three above: a venture can be a unicorn AND have exited,
    // so it gets its own column rather than competing for the one mark
    const left = r.outcome === "exit" ? "exit" : null;
    return `<tr class="${r.dead ? "gone" : ""}${v.held.has(r.cid) ? " mine" : ""}">` +
      `<td class="rank">${i + 1}</td>` +
      `<td class="beast ${kind || ""}">${kind ? C[kind] : ""}</td>` +
      `<td class="beast ${left || ""}">${left ? C.exit : ""}</td>` +
      `<td class="beast sd">${r.sd ? C.sd : ""}</td>` +
      `<td class="name">${esc(r.name)}` +
      (v.held.has(r.cid) ? `<span class="yours">you backed this</span>` : "") + `</td>` +
      // a venture that went nowhere has nothing to say in either column: one dash, one tone
      `<td>${money(r.raised)}</td>` +
      `<td class="${r.dead ? "" : "v"}">${r.dead ? esc(C.dead) : money(r.value)}</td>` +
      `<td class="${r.dead ? "" : "in"}">${r.dead ? esc(C.dead) : mult(r.multiple)}</td>` +
      `<td class="real">${link(r)}</td></tr>`;
  }).join("");
  const legend = `<div class="legend">` +
    C.legend.map(l => `<span><i class="beast ${l.k}">${C[l.k]}</i>${esc(l.t)}</span>`).join("") +
    `</div>`;
  return frame(C.heading, C.lead,
    `<table class="t tall ranking"><tr><th></th><th></th><th></th><th></th><th class="l">${esc(C.cols.venture)}</th><th>${esc(C.cols.raised)}</th>` +
    `<th>${esc(C.cols.value)}</th><th>${esc(C.cols.mult)}</th><th class="l real">${esc(C.cols.real)}</th></tr>${rows}</table>` + legend);
}

/* ---------- 3 ---------- */
function revealFive(v) {
  const C = T().top5;
  const cards = v.top5.map(r => {
    const img = v.pressFor(r.name);
    return `<figure class="press">` +
      (img ? `<img src="${esc(img)}" alt="">` : `<div class="noimg">${esc(C.missing)}</div>`) +
      `<figcaption><span class="alias">${esc(r.name)}</span>` +
      `<span class="was">was <b>${esc(realName(r.real) || "—")}</b></span>` +
      `<span class="figs">raised ${money(r.raised)} · worth ${money(r.value)} · <b>${mult(r.multiple)}</b></span>` +
      `</figcaption></figure>`;
  }).join("");
  return frame(C.heading, C.lead, `<div class="presses">${cards}</div>`);
}

/** Height in px of the winner's bar; every other bar is a share of it. */
const PODIUM_MAX = 300;

/* ---------- 4 ---------- */
function theFunds(v) {
  const C = T().podium;
  const p = v.podium;
  // second, first, third — CSS does the reordering so the markup still reads 1, 2, 3.
  // The blocks are a bar chart: height is the multiple against the winner's, scaled from zero,
  // so a fund that returned nothing stands on the floor. The figures sit above their bar
  // rather than inside it, because a short bar has no room to hold them.
  const three = p.slice(0, 3);
  const tallest = Math.max(0, ...three.map(t => t.tvpi || 0));
  const top = three.map((t, i) => {
    const h = tallest > 0 ? Math.max(0, t.tvpi || 0) / tallest * PODIUM_MAX : 0;
    return `<div class="step s${i + 1}${t.you ? " you" : ""}">` +
      `<div class="pn">${esc(t.name)}</div>` +
      `<div class="pv">${mult(t.tvpi)}</div>` +
      `<div class="pi">IRR ${pct(t.netIrr)}</div>` +
      `<div class="block" style="height:${h.toFixed(0)}px">` +
      `<div class="medal">${i + 1}</div></div></div>`;
  }).join("");
  const rows = p.map((t, i) =>
    `<tr class="${t.you ? "you" : ""}"><td class="rank">${i + 1}</td><td class="name">${esc(t.name)}</td>` +
    `<td class="v">${mult(t.tvpi)}</td><td>${pct(t.netIrr)}</td>` +
    `<td class="in">${money(t.lpTotal)}</td><td>${money(t.gpProfit)}</td></tr>`).join("");
  return frame(C.heading, C.lead,
    `<div class="podium">${top}</div>` +
    `<table class="t funds"><tr><th></th><th class="l">${esc(C.cols.fund)}</th><th>${esc(C.cols.tvpi)}</th>` +
    `<th>${esc(C.cols.irr)}</th><th>${esc(C.cols.lp)}</th><th>${esc(C.cols.gp)}</th></tr>${rows}</table>`);
}

/* ---------- 5 ---------- */
function bestFound(v) {
  const C = T().ideal;
  const s = v.idealScore;
  // the CSV arrives as strings; money() takes a number or writes an em dash
  const rows = v.ideal.map(r =>
    `<tr><td class="name">${esc(r.pseudonym)}</td><td class="own">${esc(realName(r.real))}</td>` +
    `<td class="out">${money(Number(r.invested))}</td><td class="in">${money(Number(r.proceeds))}</td>` +
    `<td class="v">${Number(r.mult).toFixed(1)}×</td></tr>`).join("");
  const inAll = v.ideal.reduce((t, r) => t + Number(r.invested), 0);
  const outAll = v.ideal.reduce((t, r) => t + Number(r.proceeds), 0);
  const total = `<tr class="total"><td class="name">${esc(C.total)}</td><td></td>` +
    `<td class="out">${money(inAll)}</td><td class="in">${money(outAll)}</td>` +
    `<td class="v">${inAll ? (outAll / inAll).toFixed(1) : "—"}×</td></tr>`;

  // escape first, then bold the figures: the placeholders survive escaping untouched
  const lead = { html: esc(C.lead)
    .replace("{tvpi}", `<b>${mult(s.tvpi)}</b>`)
    .replace("{irr}", `<b>${pct(s.netIrr)}</b>`)
    .replace("{lp}", `<b>${money(s.lpTotal)}</b>`)
    .replace("{gp}", `<b>${money(s.gpProfit)}</b>`) };

  return frame(C.heading, lead,
    `<table class="t funds"><tr><th>${esc(C.cols.venture)}</th><th>${esc(C.cols.real)}</th>` +
    `<th>${esc(C.cols.in)}</th><th>${esc(C.cols.out)}</th><th>${esc(C.cols.mult)}</th></tr>` +
    `${rows}${total}</table>`);
}

const big = (k, val, cls = "") =>
  `<span class="bg ${cls}"><i>${esc(k)}</i><b>${val}</b></span>`;

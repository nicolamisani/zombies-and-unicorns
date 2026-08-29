/* deals.js — the deal book: the controls, the year's notice, then every venture in turn.
 * render(mount, view) and nothing else.
 */

import { card } from "./card.js";
import { esc } from "./format.js";
import { TEXT } from "../core/config.js";

export function render(mount, view) {
  const { offers } = view;
  const nDeal = offers.filter(o => o.actionable).length;

  const filters = TEXT.filters.map(f => {
    const on = view.filters.has(f.key);
    const n = view.counts[f.key] ?? 0;
    return `<button class="chipbtn" data-filter="${f.key}" aria-pressed="${on}"` +
      (TEXT.filterNotes[f.key] ? ` title="${esc(TEXT.filterNotes[f.key])}"` : "") +
      (n === 0 && !on ? " disabled" : "") +
      `>${esc(f.label)}<span class="n">${n}</span></button>`;
  }).join("");

  const sorts = TEXT.sorts.map(s =>
    `<option value="${s.key}"${s.key === view.sort ? " selected" : ""}>${esc(s.label)}</option>`).join("");

  const bar = `<div class="controls"><div class="chips">${filters}</div>` +
    `<label class="sortby">sort <select id="sortby">${sorts}</select></label></div>`;

  const C = TEXT.counts;
  const shown = offers.length === view.total
    ? `${view.total} ${view.total === 1 ? C.boardOne : C.board}`
    : `<b>${offers.length}</b> ${C.filtered.replace("{total}", view.total)}`;
  const line = `<div class="count-line">${shown} · ` +
    (nDeal ? `<b>${nDeal}</b> ${nDeal === 1 ? C.dealsOne : C.deals}` : C.none) + `</div>`;

  const notice = view.notice
    ? `<div class="notice"><h3>${esc(view.notice.heading)}</h3><p>${esc(view.notice.body)}</p></div>`
    : "";

  mount.innerHTML = bar + notice + line +
    (offers.length ? offers.map(o => card(o, view.expanded)).join("")
                   : `<div class="empty">${esc(TEXT.noMatch)}</div>`);

  mount.querySelectorAll("[data-toggle]").forEach(el => { el.onclick = () => view.onToggle(el.dataset.toggle); });
  mount.querySelectorAll("[data-commit]").forEach(el => { el.onchange = () => view.onCommit(el.dataset.commit, Number(el.value)); });
  mount.querySelectorAll("[data-filter]").forEach(el => { el.onclick = () => view.onFilter(el.dataset.filter); });
  const sel = mount.querySelector("#sortby");
  if (sel) sel.onchange = () => view.onSort(sel.value);
}

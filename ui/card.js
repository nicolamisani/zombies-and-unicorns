/* card.js — one venture, as a terminal prints it.
 *
 * Returns HTML. It reads an offer and returns a string; it does not touch the document, hold
 * state, or know that other ventures exist. Every word it prints that is not data comes
 * from config.js.
 *
 * Three lines and two toggles:
 *   1  who they are, and your position if you hold one   -> Details opens the company
 *   2  this year's milestones, if there are any
 *   3  this year's deal                                  -> Details opens the round
 * then the ladder.
 */

import { TEXT, RULES } from "../core/config.js";
import { descriptionFor } from "../core/scenario.js";
import { esc, money, pct, splitDegree, series } from "./format.js";

const dot = '<span class="sep">·</span>';

/* ---------- line 1 ---------- */
function identity(o) {
  const v = o.venture;
  const where = [v.hqCity, v.country].filter(Boolean).join(", ");
  const bits = [`<span class="nm">${esc(v.name)}</span>`,
                `<span class="dim">${esc(where)}</span>`,
                `<span class="dim">${esc(v.industry || "—")}</span>`];
  if (o.isNew) bits.push(`<span class="b">NEW</span>`);
  if (o.held) {
    bits.push(`<span class="pos">held ${pct(o.ownership, 2)}, in ${money(o.invested)}` +
      (o.proRata ? `, pro-rata ${money(o.proRata)}` : "") + `</span>`);
  }
  if (o.event) {
    bits.push(`<span class="event ${o.dead ? "dead" : "exit"}">${esc(o.event)}` +
      (o.year.eventAmount != null ? ` ${money(o.year.eventAmount)}` : "") + `</span>`);
  }
  return bits.join(dot);
}

/* ---------- line 2: what happened this year ---------- */
function milestones(o) {
  if (!o.year.news.length) return "";
  return `<div class="milestones"><span class="mk">▸</span>` +
    o.year.news.map(esc).join(dot) + `</div>`;
}

/* ---------- line 3 ---------- */
function backersShort(y) {
  const b = y.backers;
  if (!b) return "";
  const T = TEXT.backers;
  if (b.state === "lead") {
    const lead = `<span class="b">${esc(series(b.lead, 2))}</span>`;
    return b.others.length
      ? T.lead.replace("{lead}", lead).replace("{others}", esc(series(b.others, 2)))
      : T.leadOnly.replace("{lead}", lead);
  }
  if (b.state === "noLead") return T.noLead.replace("{others}", esc(series(b.others, 3)));
  if (b.state === "insider") return `<span style="color:var(--amber)">${esc(T.insider)}</span>`;
  return `<span class="dim">${esc(T.unknown)}</span>`;
}

function dealLine(o) {
  if (o.event) return "";
  if (!o.hasDeal) return `<div class="dealline dim">No round this year.</div>`;
  const udf = (o.year.upDownFlat || "").trim();
  const bits = [
    `<span class="b">${money(o.size)}</span> round at <span class="b">${money(o.post)}</span> post`,
    backersShort(o.year),
    `max ticket <span class="b">${money(o.size * RULES.ticketCap)}</span>`,
  ].filter(Boolean);
  if (udf) bits.splice(1, 0, `<span class="dim">${esc(udf)}</span>`);
  return `<div class="dealline${o.actionable ? "" : " inert"}">${bits.join(dot)}</div>`;
}

/* ---------- what each Details opens ---------- */
function companyDetail(o) {
  const v = o.venture, y = o.year;
  // The description alone. The site tagline was marketing copy and the provenance line read
  // like a citation; neither belongs on a deal sheet.
  const d = descriptionFor(v);
  const parts = [`<div class="lede">${esc(d.text || "No description.")}</div>`];

  // Traction. This went missing in the rebuild: founded, headcount and revenue had been on
  // the old line 2 and the new identity line has no room for them, so they belong here.
  const emp = y.employees ?? y.employeesFilled;
  const t = [];
  if (v.founded) t.push(`founded <b>${v.founded}</b>`);
  if (emp != null) {
    const d1 = o.prevEmployees;
    const chg = d1 ? Math.round((emp / d1 - 1) * 100) : null;
    t.push(`<b>${emp}</b> employee${emp === 1 ? "" : "s"}` +
      (chg != null && Math.abs(chg) >= 10 ? ` <span class="${chg > 0 ? "in" : "out"}">${chg > 0 ? "+" : ""}${chg}%</span>` : ""));
  }
  t.push(y.revenue != null ? `revenue <b>${money(y.revenue)}</b>`
                           : `revenue <span class="quiet">${esc(TEXT.notDisclosed)}</span>`);
  // the last price anyone put on the company, so this year's post-money has something to be
  // read against
  if (o.lastRound && o.lastRound.post != null) {
    t.push(`last priced at <b>${money(o.lastRound.post)}</b> in <b>${o.lastRound.year}</b>`);
  }
  if (y.raisedToDate != null) {
    const k = o.hasDeal ? TEXT.raised.withRound : TEXT.raised.label;
    t.push(`${esc(k.toLowerCase())} <b>${money(y.raisedToDate)}</b>`);
  }
  parts.push(`<div class="blk2"><span class="k">Traction</span><div class="v">${t.join(dot)}` +
    (y.raisedToDate != null ? `<div class="quiet" style="margin-top:2px">${esc(TEXT.raised.note)}</div>` : "") +
    `</div></div>`);
  if (!y.news.length) {
    parts.push(`<div class="blk2"><span class="k">This year</span><div class="v quiet">${esc(TEXT.noNews)}</div></div>`);
  }

  if (v.founders.length) {
    const gone = new Set(y.foundersDeparted);
    const bios = y.founderBios || [];
    // Schools and prior roles are recorded per person. They used to be pooled into one
    // Education list for the whole venture, which said nothing about who studied where.
    parts.push(`<div class="blk2"><span class="k">Founder${v.founders.length > 1 ? "s" : ""}</span>` +
      v.founders.map((raw, i) => {
        const { name, degree } = splitDegree(raw);
        const b = bios[i] || {};
        const schools = Array.isArray(b.schools) ? b.schools : [];
        const prior = Array.isArray(b.prior) ? b.prior : [];
        return `<div class="fdr"><span class="fnm">${esc(name)}</span>` +
          (degree ? `<span class="deg">${esc(degree)}</span>` : "") +
          (gone.has(raw) || gone.has(name) ? `<span class="gone2">no longer in post</span>` : "") +
          (b.bio ? `<div class="bio">${esc(b.bio)}</div>` : "") +
          (schools.length || prior.length
            ? `<div class="fmeta">` +
              schools.map(x => `<span class="chip">${esc(x)}</span>`).join("") +
              prior.slice(0, 2).map(x => `<span class="chip prior">${esc(x)}</span>`).join("") +
              `</div>`
            : "") +
          `</div>`;
      }).join("") + `</div>`);
  }
  if (v.competitors.length) {
    parts.push(`<div class="blk2"><span class="k">Comparable companies</span><div class="v">` +
      v.competitors.map(x => `<span class="chip">${esc(x)}</span>`).join("") + `</div></div>`);
  }
  return `<div class="detail">${parts.join("")}</div>`;
}

function roundDetail(o) {
  const y = o.year;
  const parts = [];
  if (y.roundLabel) parts.push(`<div class="blk2"><span class="k">Round</span><div class="v">${esc(y.roundLabel)}` +
    (y.roundType ? ` · ${esc(y.roundType)}` : "") + `</div></div>`);
  if (y.backers && y.backers.lead.length) {
    parts.push(`<div class="blk2"><span class="k">Lead</span><div class="v">` +
      y.backers.lead.map(x => `<span class="chip">${esc(x)}</span>`).join("") +
      (y.leadProfile ? `<div class="quiet" style="margin-top:3px">${esc(y.leadProfile)}</div>` : "") +
      `</div></div>`);
  }
  if (y.investors.length) {
    parts.push(`<div class="blk2"><span class="k">Syndicate</span><div class="v">` +
      y.investors.map(x => `<span class="chip">${esc(x)}</span>`).join("") + `</div></div>`);
  }
  if (y.investorOwnershipPct) {
    parts.push(`<div class="blk2"><span class="k">Syndicate takes</span><div class="v">` +
      `${Number(y.investorOwnershipPct).toFixed(1)}% of the company</div></div>`);
  }
  if (o.lastRound) {
    parts.push(`<div class="blk2"><span class="k">Previous round</span><div class="v">` +
      `${money(o.lastRound.size)} in ${o.lastRound.year}` +
      (o.lastRound.post != null ? ` at ${money(o.lastRound.post)} post` : "") + `</div></div>`);
  }
  if (y.dealSynopsis) {
    parts.push(`<div class="blk2"><span class="k">On the record</span><div class="v">${esc(y.dealSynopsis)}</div></div>`);
  }
  return parts.length ? `<div class="detail">${parts.join("")}</div>`
                      : `<div class="detail"><span class="quiet">Nothing further on this round.</span></div>`;
}

/* ---------- the ladder ---------- */
function commit(o) {
  if (o.event) return "";
  if (!o.hasDeal) return "";
  // an analyst has no fund, so there is no reason to give: the line says who to ask instead
  if (!o.rungs.length) {
    const why = o.analyst ? TEXT.analyst.cannotInvest : blockedText(o.blocked);
    return `<div class="commit"><span class="blocked">${esc(why)}</span></div>`;
  }
  const opts = [`<option value="0"${o.committed ? "" : " selected"}>— pass —</option>`]
    .concat(o.rungs.map(x =>
      `<option value="${x}"${Math.abs(x - o.committed) < 1e-9 ? " selected" : ""}>${money(x)}</option>`));
  return `<div class="commit"><select data-commit="${esc(o.id)}">${opts.join("")}</select>` +
    (o.committed
      ? `<span class="implied">for <span class="b">${pct(o.committed / o.post, 2)}</span> of the company</span>`
      : `<span class="max">up to ${money(o.rungs[o.rungs.length - 1])}</span>`) + `</div>`;
}

function blockedText(reason) {
  return {
    "portfolio full": "Your ten slots are full. You can still follow on in what you hold.",
    "investment period closed": "Investment period closed — follow-ons only.",
    "no capital left": "No capital left to commit this year.",
    "round too small for the minimum ticket": "This round is too small to take a position in.",
    "position closed": "This position is closed.",
  }[reason] || "Not available.";
}

/** One venture. `open` is a Set of "<id>:company" / "<id>:round". */
export function card(o, open) {
  const co = open.has(`${o.id}:company`);
  const rd = open.has(`${o.id}:round`);
  const tog = (kind, on) =>
    `<button class="toggle" data-toggle="${esc(o.id)}:${kind}" aria-expanded="${on}">` +
    `${esc(TEXT.toggles[kind])}</button>`;

  return `<article class="deal${o.event ? " gone" : ""}" data-card="${esc(o.id)}">` +
    `<div class="row head"><span class="body">${identity(o)}</span>` +
      `<span class="act">${tog("company", co)}</span></div>` +
    milestones(o) +
    (co ? companyDetail(o) : "") +
    (o.hasDeal && !o.event
      ? `<div class="row"><span class="body">${dealLine(o)}</span>` +
        `<span class="act">${tog("round", rd)}</span></div>` +
        (rd ? roundDetail(o) : "")
      : dealLine(o)) +
    commit(o) +
  `</article>`;
}

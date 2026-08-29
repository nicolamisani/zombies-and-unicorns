/* welcome.js — the title screen, the briefing, and the spinner between years.
 *
 * All three sit on the night ground, so the game opens and pauses in the same world the
 * welcome screen established and works in daylight. render(mount, view) and nothing else.
 */

import { SCENE, SCENE_END, SCENE_CSS } from "./art.js";
import { esc } from "./format.js";
import { TEXT, VERBS, TEAMS } from "../core/config.js";

/* ---------- title ---------- */
/** view = { code, name, error, onJoin(code, name) } */
/**
 * The title screen, and the two ways into a game.
 *
 * The code is asked for once, above, because both ways need it. Everything else lives inside
 * the panel it belongs to: the fund's name sits in the "run a fund" panel, so the layout
 * answers "do I need a name?" before anyone reads a word. Getting back in is a small link,
 * because it is the rare case and it should not compete with the two real choices.
 *
 * view = { code, name, error, mode, onMode(mode), onJoin(code, name, teamCode, as) }
 */
export function renderTitle(mount, view) {
  const W = TEXT.welcome;
  const mode = view.mode || "join";

  const codeRow =
    `<div class="code">` +
      [0, 1, 2, 3].map(i => `<input inputmode="numeric" maxlength="1" data-i="${i}" ` +
        `value="${esc((view.code || "")[i] || "")}" aria-label="digit ${i + 1}">`).join("") +
    `</div>` +
    `<div class="hint">${esc(W.codeHint)}</div>`;

  const doors =
    `<div class="doors">` +
      `<section class="door">` +
        `<h3>${esc(W.playHeading)}</h3>` +
        `<input class="fundname" id="fundname" maxlength="28" value="${esc(view.name || "")}" ` +
          `placeholder="${esc(W.namePlaceholder)}" aria-label="${esc(W.namePrompt)}">` +
        `<button class="go" data-act="join">${esc(W.go)}</button>` +
      `</section>` +
      `<section class="door">` +
        `<h3>${esc(W.analystHeading)}</h3>` +
        `<p>${esc(W.analystBlurb)}</p>` +
        `<button class="go ghost" data-act="analyst">${esc(W.goAnalyst)}</button>` +
      `</section>` +
    `</div>` +
    `<button type="button" class="way" data-mode="resume">${esc(W.lost)}</button>`;

  const resume =
    `<div class="doors one">` +
      `<section class="door">` +
        `<h3>${esc(W.resumeHeading)}</h3>` +
        `<input class="fundname" id="fundname" maxlength="28" value="${esc(view.name || "")}" ` +
          `placeholder="${esc(W.namePlaceholder)}" aria-label="${esc(W.namePrompt)}">` +
        `<input class="fundname teamcode" id="teamcode" maxlength="6" ` +
          `placeholder="${esc(W.codePlaceholder)}" aria-label="${esc(W.codePrompt)}">` +
        `<button class="go" data-act="resume">${esc(W.goResume)}</button>` +
      `</section>` +
    `</div>` +
    `<button type="button" class="way" data-mode="join">${esc(W.back)}</button>`;

  mount.innerHTML = `<style>${SCENE_CSS}</style><div class="scene stage title">` +
    `<div class="eyebrow">${esc(W.eyebrow)}</div>` +
    `<h1>Zombies <span class="amp">and</span> Unicorns</h1>` +
    `<p class="tag">${esc(W.tag)}</p>` +
    SCENE +
    `<form class="join" id="join">` +
      codeRow +
      (mode === "resume" ? resume : doors) +
      (view.error ? `<div class="err">${esc(view.error)}</div>` : "") +
    `</form>` +
    `<footer class="course">${esc(W.course)}` +
    `<span class="bar">|</span>${esc(W.seminar)}</footer></div>`;

  const boxes = [...mount.querySelectorAll(".code input")];
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = b.value.replace(/\D/g, ""); if (b.value && i < 3) boxes[i + 1].focus(); };
    b.onkeydown = e => { if (e.key === "Backspace" && !b.value && i > 0) boxes[i - 1].focus(); };
  });
  // land on whatever still needs filling in rather than always on the first digit
  (boxes.find(b => !b.value) || mount.querySelector("#fundname") || boxes[0]).focus();

  for (const b of mount.querySelectorAll(".way")) {
    b.onclick = () => view.onMode(b.dataset.mode);
  }

  const submit = as => view.onJoin(
    boxes.map(b => b.value).join(""),
    // the analyst panel has no name field, and must not pick up one left in the other panel
    as === "analyst" ? "" : (mount.querySelector("#fundname")?.value.trim() || ""),
    mount.querySelector("#teamcode")?.value.trim() || "",
    as);

  for (const b of mount.querySelectorAll("[data-act]")) {
    b.type = "button";
    b.onclick = () => submit(b.dataset.act);
  }
  // Enter belongs to the common case
  mount.querySelector("#join").onsubmit = e => { e.preventDefault(); submit(mode === "resume" ? "resume" : "join"); };
}

/* ---------- the last screen ---------- */
/**
 * The title screen again, after the fact: the same drawing with the zombies down and the
 * unicorns grown, the same wordmark, and the download where the join form used to be.
 * view = { onDownload }
 */
export function renderThanks(mount, view) {
  const C = TEXT.end.thanks;
  mount.innerHTML = `<style>${SCENE_CSS}</style><div class="scene stage title fin">` +
    `<div class="eyebrow big">${esc(C.heading)}</div>` +
    `<h1>Zombies <span class="amp">and</span> Unicorns</h1>` +
    SCENE_END +
    // an analyst has no fund to take away, so neither the sentence nor the button appears
    (view.analyst ? `` :
      `<div class="join">` +
        `<p class="tag">${esc(C.lead)}</p>` +
        `<button class="go" id="end-dl">${esc(C.download)}</button>` +
      `</div>`) +
    `<footer class="course">${esc(TEXT.welcome.course)}` +
    `<span class="bar">|</span>${esc(TEXT.welcome.seminar)}</footer></div>`;
  const dl = mount.querySelector("#end-dl");
  if (dl) dl.onclick = () => view.onDownload();
}

/* ---------- briefing ---------- */
/** view = { onGo } — also used as the help screen during play, where onGo closes it */
export function renderBriefing(mount, view) {
  const B = TEXT.briefing;
  mount.innerHTML = `<div class="scene stage brief">` +
    `<h2>${esc(B.heading)}</h2>` +
    // the resume code, shown once, on the screen a team is already reading carefully
    (view.teamCode
      ? `<p class="keepcode">${TEXT.welcome.keepCode.split("{code}")
          .map(esc).join(`<b>${esc(view.teamCode)}</b>`)}</p>`
      : "") +
    B.sections.map(s => `<section><h3>${esc(s.h)}</h3><p>${s.p}</p></section>`).join("") +
    // no button in the real game: the team reads this until the host opens the year. The
    // help screen passes one, because there it closes and goes back to the board.
    (view.onGo ? `<button class="go" id="brief-go">${esc(view.label || B.go)}</button>` : ``) +
    `</div>`;
  const go = mount.querySelector("#brief-go");
  if (go) go.onclick = () => view.onGo();
}

/* ---------- the wait between years ---------- */
/**
 * A rotating glyph and a gerund, in mono — a pastiche of a reasoning model's spinner. The
 * liquidation year swaps in its own vocabulary, and the shift from Blitzscaling to
 * Winding-down is meant to be noticed before any number appears (NOTES.md §4).
 *
 * view = { liquidating, onDone, seed, ms }
 */
/* ---------- dealing the verbs ----------
 * A shuffled deck per pool, dealt from and only reshuffled when it runs out. Ten waits of
 * ten verbs against a pool of forty therefore means no repeat inside a wait, none shared
 * with the wait before, and each verb seen two or three times across a whole session.
 * The shuffle is seeded by the cycle number, so a session is reproducible.
 */
const decks = new Map();

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(pool, cycle) {
  const r = rng(1013 + cycle * 7919);
  const a = pool.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** `n` verbs, none of them repeated within the run. */
export function dealVerbs(pool, n, key = "normal") {
  let d = decks.get(key);
  if (!d) { d = { cards: shuffled(pool, 0), at: 0, cycle: 0 }; decks.set(key, d); }
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < pool.length * 4) {
    if (d.at >= d.cards.length) { d.cycle += 1; d.cards = shuffled(pool, d.cycle); d.at = 0; }
    const v = d.cards[d.at++];
    if (!out.includes(v)) out.push(v);      // a reshuffle mid-run must not repeat one
  }
  return out;
}

export function renderSpinner(mount, view) {
  const pool = view.liquidating ? VERBS.liquidation : VERBS.normal;
  const ms = view.ms || (view.liquidating ? VERBS.liquidationMs : VERBS.ms);
  const verbs = dealVerbs(pool, Math.ceil(ms / VERBS.verbMs) + 1,
                          view.liquidating ? "liquidation" : "normal");

  mount.innerHTML = `<div class="scene stage spin">` +
    `<div class="glyph">${VERBS.glyph}</div>` +
    `<div class="verb" id="verb"></div></div>`;

  const el = mount.querySelector("#verb");
  let i = 0;
  const tick = () => { el.textContent = verbs[i % verbs.length] + "…"; i++; };
  tick();
  const t = setInterval(tick, VERBS.verbMs);
  const to = setTimeout(() => { clearInterval(t); view.onDone(); }, ms);
  return () => { clearInterval(t); clearTimeout(to); };
}

/**
 * The beat between the verbs and the board: the spinner stops, the year arrives on its own,
 * and it holds for a moment before the deal book appears. The pause is the point.
 */
export function renderYearCard(mount, view) {
  return card(mount, { ...view, text: view.year });
}

/**
 * The same beat before the standings, in the colours of the thing everyone is waiting for.
 * The ground stays night: only the words carry the rainbow, or the screen becomes a circus.
 */
export function renderWinnerCard(mount, view) {
  mount.innerHTML = `<div class="scene stage yearcard winner">` +
    `<div class="y" id="wline">${esc(TEXT.end.winner)}</div></div>`;

  const ask = view.ms || VERBS.winnerMs;
  const swap = VERBS.winnerSwapMs;
  const hold = view.nameMs || VERBS.winnerNameMs;

  // the question dims, then the name arrives in its place. Replacing the element rather than
  // its text is what restarts the arrival animation on the new words.
  const t1 = setTimeout(() => mount.querySelector("#wline").classList.add("out"), ask);
  const t2 = setTimeout(() => {
    const line = document.createElement("div");
    line.className = "y";
    line.id = "wline";
    line.textContent = view.winner + "!";   // the exclamation belongs to the announcement
    mount.querySelector("#wline").replaceWith(line);
    mount.querySelector(".stage").insertAdjacentHTML("afterbegin", party());
  }, ask + swap);
  // no fade out here: the card is lifted off whole once the podium is drawn underneath it
  const t3 = setTimeout(view.onDone, ask + swap + hold);
  return () => { [t1, t2, t3].forEach(clearTimeout); };
}

/**
 * The party behind the winner's name: confetti falling past two bursts. Built as plain
 * elements with per-piece custom properties rather than a canvas, so it costs no library and
 * dies with the card. The night ground stays: confetti and fireworks both want a dark sky.
 */
function party() {
  const colours = ["#FF6B6B", "#FFA94D", "#FFD43B", "#69DB7C", "#4DABF7", "#9775FA", "#F783AC"];
  const r = (lo, hi) => lo + Math.random() * (hi - lo);
  const pieces = [];
  for (let i = 0; i < 120; i++) {
    const round = i % 4 === 0;
    const w = round ? r(6, 10) : r(5, 9);
    pieces.push(
      `<i style="left:${r(-2, 102).toFixed(2)}%;width:${w.toFixed(1)}px;` +
      `height:${(round ? w : r(9, 16)).toFixed(1)}px;` +
      `background:${colours[i % colours.length]};` +
      `border-radius:${round ? "50%" : "1px"};` +
      `--r:${r(-900, 900).toFixed(0)}deg;--t:${r(2.6, 4.4).toFixed(2)}s;` +
      `--d:${r(0, 1.4).toFixed(2)}s"></i>`);
  }
  const bursts = [[34, 30, 0.15], [67, 24, 0.75], [50, 42, 1.35]].map(([x, y, d], b) => {
    const sparks = [];
    for (let a = 0; a < 18; a++) {
      sparks.push(`<s style="--a:${a * 20}deg;--far:${r(90, 170).toFixed(0)}px;` +
        `background:${colours[(a + b) % colours.length]}"></s>`);
    }
    return `<b style="left:${x}%;top:${y}%;--d:${d}s">${sparks.join("")}</b>`;
  });
  return `<div class="party" aria-hidden="true">${bursts.join("")}${pieces.join("")}</div>`;
}

/* One line, arriving on its own, holding, then leaving before whatever follows. */
function card(mount, view) {
  mount.innerHTML = `<div class="scene stage yearcard ${view.kind || ""}" id="ycard">` +
    `<div class="y">${esc(String(view.text))}</div></div>`;

  const hold = view.ms || VERBS.yearMs;
  const el = mount.querySelector("#ycard");
  const fade = view.fadeMs || VERBS.yearFadeMs;
  // pulse for the hold, then fade out on its own before the next screen arrives
  const t1 = setTimeout(() => el.classList.add("leaving"), hold);
  const t2 = setTimeout(view.onDone, hold + fade);
  return () => { clearTimeout(t1); clearTimeout(t2); };
}

export const teamCap = TEAMS.max;

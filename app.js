// UAE guide: hash-routed views over data.json. No framework.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let D;
const store = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
// e = emirate (remembered across visits), cat comes from the route.
const state = { e: store.get("uae.e"), cat: "", format: "", summer: false, open: true, sort: "rank", tldr: "" };

const BUDGET = { free: "бесплатно", "<100": "до 100", "100-300": "100-300", "300-600": "300-600", "600-1000": "600-1000", "1000+": "1000+" };
const budget = (b) => (BUDGET[b] ?? b) + (b === "free" ? "" : " AED");
const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const places = (n) => `${n} ${plural(n, "место", "места", "мест")}`;

function flags(c) {
  if (c.closed) return `<span class="flag flag-closed">Закрыто: ${esc(c.closed)}</span>`;
  if (c.check_before) return `<span class="flag flag-check">Перед поездкой проверьте режим работы</span>`;
  return "";
}

function row(c, showCat = true) {
  const where = state.e ? esc(c.area) : D.emirates[c.emirate];
  return `<a class="item${c.closed ? " is-closed" : ""}" href="#/p/${c.slug}" data-emirate="${c.emirate}">
    <span class="item-main">
      ${showCat ? `<span class="item-cat">${D.cat[c.category].name}</span>` : ""}
      <span class="item-title">${esc(c.title)}</span>
      ${c.name_ru !== c.title ? `<span class="item-ru">${esc(c.name_ru)}</span>` : ""}
      <span class="item-verdict">${esc(c.verdict)}</span>
      ${flags(c)}
    </span>
    <span class="item-facts">
      <span class="fact fact-format" data-format="${c.trip}">${D.formats[c.trip]}</span>
      <span class="fact fact-hours"><span class="fact-k">на месте</span> ${c.hours_text}</span>
      <span class="fact fact-drive"><span class="fact-k">дорога</span> ${c.drive_text}</span>
      <span class="fact fact-where">${where}</span>
    </span>
  </a>`;
}

// Every filter except the one named in `skip`, so a chip can show how many places it would leave.
function match(p, skip = "") {
  return (skip === "e" || !state.e || p.emirate === state.e) && (skip === "cat" || !state.cat || p.category === state.cat) &&
    (skip === "format" || !state.format || p.trip === state.format) && (!state.summer || p.summer_ok) && (!state.open || !p.closed);
}
const countBy = (skip, key) => D.places.reduce((m, p) => (match(p, skip) && (m[p[key]] = (m[p[key]] || 0) + 1), m), {});

function chip(k, v, label, n, on) {
  return `<button type="button" class="chip" data-k="${k}" data-v="${v}" aria-pressed="${on}"${n === 0 && !on ? " data-empty" : ""}>${label}${n == null ? "" : ` <span class="n">${n}</span>`}</button>`;
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function emirateRow(counts, total = sum(counts)) {
  return `<div class="frow frow-e"><span class="flabel" id="fl-e">Эмират</span><div class="chips" role="group" aria-labelledby="fl-e">${chip("e", "", "Все", total, !state.e)}${Object.entries(D.emirates)
    .map(([k, v]) => chip("e", k, v, counts[k] || 0, state.e === k)).join("")}</div></div>`;
}

function viewList() {
  const list = D.places.filter((p) => match(p)).sort(state.sort === "drive" ? (a, b) => a.drive_min - b.drive_min : (a, b) => b.rank - a.rank);
  const ce = countBy("e", "emirate"), cc = countBy("cat", "category"), cf = countBy("format", "trip");
  const cats = `<a class="chip" href="#/" ${!state.cat ? 'aria-current="page"' : ""}>Все разделы <span class="n">${sum(cc)}</span></a>` +
    D.categories.map((c) => `<a class="chip" href="#/c/${c.key}" ${c.key === state.cat ? 'aria-current="page"' : ""}${cc[c.key] ? "" : " data-empty"}>${c.name} <span class="n">${cc[c.key] || 0}</span></a>`).join("");
  const fmts = chip("format", "", "Любое", sum(cf), !state.format) + Object.entries(D.formats).map(([k, v]) => chip("format", k, v, cf[k] || 0, state.format === k)).join("");
  const any = state.e || state.cat || state.format || state.summer || !state.open;
  const title = state.cat ? D.cat[state.cat].name : "Все места";
  return `<section class="view view-list">
    <div class="filters">
      ${emirateRow(ce)}
      <div class="frow"><span class="flabel" id="fl-c">Раздел</span><nav class="chips" aria-labelledby="fl-c">${cats}</nav></div>
      <div class="frow"><span class="flabel" id="fl-f">Сколько времени</span><div class="chips" role="group" aria-labelledby="fl-f">${fmts}</div></div>
    </div>
    <div class="list-head">
      <h2 class="view-title">${title}${state.e ? `<span class="view-where">, ${D.emirates[state.e]}</span>` : ""}</h2>
      <p class="count" aria-live="polite">${list.length ? places(list.length) : "Ничего не нашлось"}</p>
      <div class="chips opts">
        <span class="sort" role="group" aria-label="Порядок">${chip("sort", "rank", "Сначала лучшие", null, state.sort === "rank")}${chip("sort", "drive", "Сначала ближние", null, state.sort === "drive")}</span>
        <span class="toggles" role="group" aria-label="Дополнительно">
          <button type="button" class="chip chip-opt" data-k="summer" aria-pressed="${state.summer}">Можно летом</button>
          <button type="button" class="chip chip-opt" data-k="open" aria-pressed="${state.open}">Только открытые</button>
        </span>
      </div>
    </div>
    ${list.length ? `<div class="list">${list.map((p) => row(p, !state.cat)).join("")}</div>` : `<p class="empty">С такими фильтрами мест нет.</p>`}
    ${any ? `<p class="reset-wrap"><button type="button" class="reset" data-k="reset">Сбросить фильтры</button></p>` : ""}
  </section>`;
}

function viewTldr() {
  const pool = D.places.filter((p) => (!state.e || p.emirate === state.e) && !p.closed);
  const keys = Object.keys(D.formats);
  const n = Object.fromEntries(keys.map((k) => [k, pool.filter((p) => p.trip === k).length]));
  const sel = n[state.tldr] ? state.tldr : n.day ? "day" : keys.find((k) => n[k]) || "day";
  const all = pool.filter((p) => p.trip === sel).sort((a, b) => b.rank - a.rank);
  const seen = {};
  const top = all.filter((p) => (seen[p.category] = (seen[p.category] || 0) + 1) <= 2).slice(0, 8);
  const trips = D.trips.filter((t) => t.trip === sel && (!state.e || t.emirates.includes(state.e)));
  const ce = {};
  D.places.forEach((p) => !p.closed && (ce[p.emirate] = (ce[p.emirate] || 0) + 1));
  return `<section class="view view-tldr">
    <h2 class="view-title">Коротко</h2>
    <p class="lead">Лучшее по времени, которое у вас есть${state.e ? ` в эмирате ${D.emirates[state.e]}` : ""}. Не больше двух мест одного типа.</p>
    <div class="filters">${emirateRow(ce)}
      <div class="frow"><span class="flabel" id="fl-t">Сколько времени</span><div class="chips" role="group" aria-labelledby="fl-t">${keys.map((k) => chip("tldr", k, D.formats[k], n[k], k === sel)).join("")}</div></div>
    </div>
    <div class="tldr-group">
      ${top.length ? `<div class="list">${top.map((p) => row(p)).join("")}</div>` : `<p class="empty">Здесь пока пусто.</p>`}
      ${all.length > top.length ? `<p class="more"><a href="#/" data-goto-format="${sel}">Все ${places(all.length)} этого формата</a></p>` : ""}
      ${trips.length ? `<h3>Готовые поездки</h3><ul class="trip-links">${trips.map((t) => `<li><a href="#/t/${t.slug}">${esc(t.title)}</a></li>`).join("")}</ul>` : ""}
    </div></section>`;
}

function tripItem(t) {
  return `<a class="item item-trip" href="#/t/${t.slug}"><span class="item-main"><span class="item-title">${esc(t.title)}</span>
    <span class="item-verdict">${places(t.places.length)}${t.guests ? ", хорошо для гостей" : ""}</span></span>
    <span class="item-facts"><span class="fact fact-format" data-format="${t.trip}">${D.formats[t.trip]}</span>
    <span class="fact"><span class="fact-k">на двоих</span> ${esc(t.budget_for_two)} AED</span><span class="fact"><span class="fact-k">сезон</span> ${t.season}</span>
    <span class="fact fact-where">${t.emirates.map((e) => D.emirates[e]).join(", ")}</span></span></a>`;
}

function viewTrips() {
  const order = Object.keys(D.formats);
  const ce = {};
  D.trips.forEach((t) => t.emirates.forEach((e) => (ce[e] = (ce[e] || 0) + 1)));
  const list = D.trips.filter((t) => !state.e || t.emirates.includes(state.e)).sort((a, b) => order.indexOf(a.trip) - order.indexOf(b.trip));
  return `<section class="view view-trips"><h2 class="view-title">Готовые поездки</h2>
    <div class="filters">${emirateRow(ce, D.trips.length)}</div>
    ${list.length ? `<div class="list">${list.map(tripItem).join("")}</div>` : `<p class="empty">Для этого эмирата готовых поездок пока нет.</p>`}</section>`;
}

function viewGuides() {
  return `<section class="view view-guides"><h2 class="view-title">Гайды</h2><ul class="guide-list">${D.guides
    .map((g) => `<li><a href="#/g/${g.slug}">${esc(g.title)}</a></li>`).join("")}</ul></section>`;
}

function dl(rows) {
  return `<dl class="facts">${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

function sources(c) {
  const s = (c.sources || []).map((u) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(new URL(u).hostname.replace(/^www\./, ""))}</a></li>`).join("");
  return `<footer class="sources">${c.checked ? `<p>Проверено ${c.checked.split("-").reverse().join(".")}.${c.estimated.length ? " Часть цифр оценочная." : ""}</p>` : ""}${s ? `<ul>${s}</ul>` : ""}</footer>`;
}

function viewPlace(slug) {
  const c = D.places.find((p) => p.slug === slug);
  if (!c) return notFound();
  const cat = D.cat[c.category];
  const map = c.coords ? `<a class="map-link" href="https://www.google.com/maps/search/?api=1&query=${c.coords.join(",")}" target="_blank" rel="noopener">Открыть на карте</a>` : "";
  return `<article class="view detail">
    <p class="crumb"><a href="#/c/${cat.key}">${cat.name}</a></p>
    <h2 class="detail-title">${esc(c.title)}</h2>
    ${c.name_ru !== c.title ? `<p class="detail-ru">${esc(c.name_ru)}</p>` : ""}
    <p class="detail-verdict">${esc(c.verdict)}</p>${flags(c)}
    ${dl([
      ["Формат", D.formats[c.trip]],
      ["На месте", c.hours_text],
      ["Дорога от центра Дубая", c.drive_text],
      ["Где", `${esc(c.area)}, ${D.emirates[c.emirate]}`],
      ["Сезон", c.season],
      ["Бюджет на человека", budget(c.budget)],
      ["Цена", esc(c.price)],
    ])}
    ${map}
    <div class="prose">${c.html}</div>${sources(c)}</article>`;
}

function viewTrip(slug) {
  const t = D.trips.find((x) => x.slug === slug);
  if (!t) return notFound();
  return `<article class="view detail detail-trip"><p class="crumb"><a href="#/trips">Готовые поездки</a></p>
    <h2 class="detail-title">${esc(t.title)}</h2>
    ${dl([["Формат", D.formats[t.trip]], ["Сезон", t.season], ["На двоих", `${esc(t.budget_for_two)} AED`], ["Ночёвка", esc(t.stay)]])}
    <div class="prose">${t.html}</div></article>`;
}

function viewGuide(slug) {
  const g = D.guides.find((x) => x.slug === slug);
  return g ? `<article class="view detail detail-guide"><p class="crumb"><a href="#/g">Гайды</a></p><div class="prose">${g.html}</div></article>` : notFound();
}

const notFound = () => `<section class="view"><h2 class="view-title">Такой страницы нет</h2><p><a href="#/">Вернуться к местам</a></p></section>`;

let lastKind = null;
function render() {
  const [, kind = "", slug = ""] = location.hash.split("/");
  if (kind === "" || kind === "c") state.cat = D.cat[slug] ? slug : "";
  // Re-render replaces #app: keep chip-row scroll and keyboard focus so filtering doesn't jump.
  const same = kind === lastKind || (["", "c"].includes(kind) && ["", "c"].includes(lastKind));
  const scroll = same ? $$(".chips").map((r) => r.scrollLeft) : [];
  const a = document.activeElement;
  const focusKey = a?.dataset?.k ? `[data-k="${a.dataset.k}"]${a.dataset.v != null ? `[data-v="${a.dataset.v}"]` : ""}` : a?.closest?.("#app .chips") ? `a[href="${a.getAttribute("href")}"]` : "";
  const views = { "": viewList, c: viewList, p: () => viewPlace(slug), t: () => (slug ? viewTrip(slug) : viewTrips()), trips: viewTrips, tldr: viewTldr, g: () => (slug ? viewGuide(slug) : viewGuides()) };
  $("#app").innerHTML = (views[kind] || notFound)();
  lastKind = kind;
  $$(".chips").forEach((r, i) => (r.scrollLeft = scroll[i] ?? 0));
  if (focusKey && same) $(`#app ${focusKey}`)?.focus({ preventScroll: true });
  const tab = { c: "c", p: "c", "": "c", tldr: "tldr", trips: "trips", t: "trips", g: "g" }[kind] ?? "c";
  $$(".tabs a").forEach((x) => (x.dataset.tab === tab ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
}

document.addEventListener("click", (e) => {
  const go = e.target.closest("a[data-goto-format]");
  if (go) Object.assign(state, { format: go.dataset.gotoFormat, cat: "" }), setTimeout(() => scrollTo(0, 0));
  const b = e.target.closest("button[data-k]");
  if (!b) return;
  const { k, v } = b.dataset;
  if (k === "reset") Object.assign(state, { e: "", format: "", summer: false, open: true });
  else state[k] = v === undefined ? !state[k] : v;
  if (k === "e" || k === "reset") store.set("uae.e", state.e);
  if (k === "reset" && state.cat) location.hash = "#/";
  else render();
});
addEventListener("hashchange", () => {
  render();
  if (/^#\/[ptg]\//.test(location.hash)) scrollTo(0, 0);
});

fetch((window.DATA_URL || "data.json") + "?v=" + Date.now())
  .then((r) => r.json())
  .then((d) => {
    D = d;
    D.cat = Object.fromEntries(d.categories.map((c) => [c.key, c]));
    if (!D.emirates[state.e]) state.e = "";
    $("#count").textContent = d.places.length;
    render();
  })
  .catch(() => ($("#app").innerHTML = '<p class="error">Не удалось загрузить данные. Обновите страницу.</p>'));

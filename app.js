// UAE guide: hash-routed views over data.json. No framework.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let D;
const state = { format: "", summer: false, open: true, sort: "rank" };

const BUDGET = { free: "бесплатно", "<100": "до 100", "100-300": "100-300", "300-600": "300-600", "600-1000": "600-1000", "1000+": "1000+" };
const budget = (b) => (BUDGET[b] ?? b) + (b === "free" ? "" : " AED");

function flags(c) {
  if (c.closed) return `<span class="flag flag-closed">Закрыто: ${esc(c.closed)}</span>`;
  if (c.check_before) return `<span class="flag flag-check">Проверить режим перед поездкой</span>`;
  return "";
}

function row(c) {
  const cat = D.cat[c.category];
  return `<a class="item${c.closed ? " is-closed" : ""}" href="#/p/${c.slug}">
    <span class="item-icon" aria-hidden="true">${cat.icon}</span>
    <span class="item-main">
      <span class="item-title">${esc(c.title)}</span>
      <span class="item-ru">${esc(c.name_ru !== c.title ? c.name_ru : "")}</span>
      <span class="item-verdict">${esc(c.verdict)}</span>
      ${flags(c)}
    </span>
    <span class="item-facts">
      <span class="fact fact-format" data-format="${c.trip}">${D.formats[c.trip]}</span>
      <span class="fact fact-hours">${c.hours_text} на месте</span>
      <span class="fact fact-drive">${c.drive_text} от центра</span>
      <span class="fact fact-emirate">${D.emirates[c.emirate]}</span>
    </span>
  </a>`;
}

function filtered(list) {
  let out = list.filter((c) => (!state.format || c.trip === state.format) && (!state.summer || c.summer_ok) && (!state.open || !c.closed));
  const key = state.sort === "drive" ? (c) => c.drive_min : (c) => -c.rank;
  return out.sort((a, b) => key(a) - key(b));
}

function filterBar() {
  const fmt = Object.entries(D.formats).map(([k, v]) => `<button type="button" data-format="${k}" aria-pressed="${state.format === k}">${v}</button>`).join("");
  return `<div class="filters">
    <div class="seg" role="group" aria-label="Формат"><button type="button" data-format="" aria-pressed="${!state.format}">Любой</button>${fmt}</div>
    <label class="toggle"><input type="checkbox" data-f="summer" ${state.summer ? "checked" : ""}> Можно летом</label>
    <label class="toggle"><input type="checkbox" data-f="open" ${state.open ? "checked" : ""}> Только открытые</label>
    <label class="sort">Сортировка <select data-f="sort"><option value="rank" ${state.sort === "rank" ? "selected" : ""}>по оценке</option><option value="drive" ${state.sort === "drive" ? "selected" : ""}>ближе к центру</option></select></label>
  </div>`;
}

function catNav(active) {
  return `<nav class="cats" aria-label="Разделы">${D.categories
    .map((c) => `<a href="#/c/${c.key}" ${c.key === active ? 'aria-current="page"' : ""}><span aria-hidden="true">${c.icon}</span> ${c.name}</a>`)
    .join("")}</nav>`;
}

function viewCategory(key) {
  const cat = D.cat[key] || D.categories[0];
  const list = filtered(D.places.filter((p) => p.category === cat.key));
  return `${catNav(cat.key)}<section class="view view-cat">
    <h2 class="view-title">${cat.icon} ${cat.name}</h2>
    ${filterBar()}
    <p class="count">${list.length ? `${list.length} мест` : "По этим фильтрам ничего нет. Снимите один из них."}</p>
    <div class="list">${list.map(row).join("")}</div></section>`;
}

function viewTldr() {
  const groups = Object.entries(D.formats).map(([k, v]) => {
    const all = D.places.filter((p) => p.trip === k && !p.closed).sort((a, b) => b.rank - a.rank);
    const seen = {};
    const top = all.filter((p) => (seen[p.category] = (seen[p.category] || 0) + 1) <= 2).slice(0, 8);
    const trips = D.trips.filter((t) => t.trip === k);
    return `<section class="tldr-group" id="f-${k}"><h3>${v}</h3><div class="list">${top.map(row).join("")}</div>
      ${trips.length ? `<h4>Готовые поездки</h4><ul class="trip-links">${trips.map((t) => `<li><a href="#/t/${t.slug}">${esc(t.title)}</a></li>`).join("")}</ul>` : ""}</section>`;
  });
  const keys = Object.keys(D.formats);
  const sel = keys.includes(state.tldr) ? state.tldr : "day";
  return `<section class="view view-tldr"><h2 class="view-title">Коротко: куда, если есть...</h2>
    <div class="seg seg-tldr" role="tablist">${keys.map((k) => `<button type="button" role="tab" data-tldr="${k}" aria-selected="${k === sel}">${D.formats[k]}</button>`).join("")}</div>
    ${groups[keys.indexOf(sel)]}</section>`;
}

function viewTrips() {
  const order = Object.keys(D.formats);
  const list = [...D.trips].sort((a, b) => order.indexOf(a.trip) - order.indexOf(b.trip));
  return `<section class="view view-trips"><h2 class="view-title">Готовые поездки</h2><div class="list">${list
    .map((t) => `<a class="item item-trip" href="#/t/${t.slug}"><span class="item-main"><span class="item-title">${esc(t.title)}</span>
      <span class="item-verdict">${t.places.length} мест${t.guests ? ", подходит гостям" : ""}</span></span>
      <span class="item-facts"><span class="fact fact-format" data-format="${t.trip}">${D.formats[t.trip]}</span>
      <span class="fact">${esc(t.budget_for_two)} AED на двоих</span><span class="fact">${t.season}</span></span></a>`)
    .join("")}</div></section>`;
}

function viewGuides() {
  return `<section class="view view-guides"><h2 class="view-title">Гайды</h2><ul class="guide-list">${D.guides
    .map((g) => `<li><a href="#/g/${g.slug}">${esc(g.title)}</a></li>`)
    .join("")}</ul></section>`;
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
  return `${catNav(c.category)}<article class="view detail">
    <p class="crumb"><a href="#/c/${cat.key}">${cat.icon} ${cat.name}</a></p>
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

const notFound = () => `<section class="view"><h2 class="view-title">Такой страницы нет</h2><p><a href="#/">Вернуться к разделам</a></p></section>`;

function render() {
  const [, kind = "", slug = ""] = location.hash.split("/");
  const views = { c: () => viewCategory(slug), p: () => viewPlace(slug), t: () => (slug ? viewTrip(slug) : viewTrips()), trips: viewTrips, tldr: viewTldr, g: () => (slug ? viewGuide(slug) : viewGuides()) };
  $("#app").innerHTML = (views[kind] || (() => viewCategory(D.categories[0].key)))();
  const tab = { c: "c", p: "c", "": "c", tldr: "tldr", trips: "trips", t: "trips", g: "g" }[kind] ?? "c";
  document.querySelectorAll(".tabs a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.tab === tab));
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-format], button[data-tldr]");
  if (!b) return;
  if ("tldr" in b.dataset) state.tldr = b.dataset.tldr;
  else state.format = b.dataset.format;
  render();
});
document.addEventListener("change", (e) => {
  const f = e.target.dataset.f;
  if (!f) return;
  state[f] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
  render();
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
    $("#count").textContent = d.places.length;
    render();
  })
  .catch(() => ($("#app").innerHTML = '<p class="error">Не удалось загрузить данные. Обновите страницу.</p>'));

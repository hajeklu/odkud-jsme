"use strict";
/* Web pro babičku. Rodokmen pochází z veřejného indexu, nové snímky z alba. */
const D = window.DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- přibližování: kolečko myši, tažení, dva prsty, dvojklik ---------- */
class Zoom {
  constructor(plocha, { svg = null, maxZoom = 8, pad = 14, onSwipe = null, onTap = null, poVykresleni = null, zvolTah = null } = {}) {
    Object.assign(this, { plocha, svg, maxZoom, pad, onSwipe, onTap, poVykresleni, zvolTah });
    this.el = null; this.w = 1; this.h = 1; this.s = 1; this.x = 0; this.y = 0; this.min = 1;
    this.ptrs = new Map(); this.moved = 0; this.lastTap = 0; this.raf = 0; this.start = null;
    this.ox = 0; this.oy = 0;          // SVG: levý horní roh obsahu v souřadnicích SVG (celek = jen nakreslená část)
    if (svg) { const vb = svg.viewBox.baseVal; this.w = vb.width; this.h = vb.height; }
    plocha.addEventListener("wheel", e => {
      e.preventDefault();
      const r = plocha.getBoundingClientRect();
      const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-clamp(d, -120, 120) * 0.0022));
    }, { passive: false });
    plocha.addEventListener("pointerdown", e => this.down(e));
    window.addEventListener("pointermove", e => this.move(e));
    window.addEventListener("pointerup", e => this.up(e, false));
    window.addEventListener("pointercancel", e => this.up(e, true));
    new ResizeObserver(() => this.resize()).observe(plocha);
  }
  get W() { return this.plocha.clientWidth; }
  get H() { return this.plocha.clientHeight; }
  setContent(el, w, h) {
    this.el = el; this.w = w; this.h = h;
    if (el) { el.style.width = w + "px"; el.style.height = h + "px"; }
    this.fit();
  }
  minimum() {
    if (this.svg && !this.bbOk) {     // rozměry nakreslené části SVG jdou změřit, až je vidět
      const bb = this.svg.getBBox();
      if (bb.width) Object.assign(this, { ox: bb.x, oy: bb.y, w: bb.width, h: bb.height, bbOk: true });
    }
    return Math.max(0.001, Math.min((this.W - 2 * this.pad) / this.w, (this.H - 2 * this.pad) / this.h));
  }
  fit() {
    if (!this.W || !this.H) return;
    this.min = this.s = this.minimum();
    this.x = (this.W - this.w * this.s) / 2; this.y = (this.H - this.h * this.s) / 2;
    this.apply();
  }
  resize() {                       // změna velikosti okna: celek zůstane celkem, přiblížený pohled se jen srovná
    if (!this.W || !this.H) return;
    const celek = this.s <= this.min * 1.001;
    this.min = this.minimum();
    if (celek) this.fit(); else { this.s = Math.max(this.s, this.min); this.limit(); this.apply(); }
  }
  zoomAt(px, py, f) {
    const s2 = clamp(this.s * f, this.min, this.min * this.maxZoom);
    f = s2 / this.s;
    this.x = px - (px - this.x) * f; this.y = py - (py - this.y) * f; this.s = s2;
    this.limit(); this.apply();
  }
  step(smer) { if (!smer) return this.fit(); this.zoomAt(this.W / 2, this.H / 2, smer > 0 ? 1.7 : 1 / 1.7); }
  vyrez(x, y, sirka, vyska) {
    this.fit();
    this.s = clamp(Math.min(this.W / (this.w * sirka), this.H / (this.h * vyska)), this.min, this.min * this.maxZoom);
    this.x = this.W / 2 - this.w * this.s * x;
    this.y = this.H / 2 - this.h * this.s * y;
    this.limit(); this.apply();
  }
  limit() {
    const W = this.W, H = this.H, cw = this.w * this.s, ch = this.h * this.s;
    this.x = cw <= W ? (W - cw) / 2 : clamp(this.x, W - cw - this.pad, this.pad);
    this.y = ch <= H ? (H - ch) / 2 : clamp(this.y, H - ch - this.pad, this.pad);
  }
  apply() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (this.svg) this.svg.setAttribute("viewBox",
        `${this.ox - this.x / this.s} ${this.oy - this.y / this.s} ${this.W / this.s} ${this.H / this.s}`);
      else if (this.el) this.el.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.s})`;
      this.poVykresleni?.();
    });
  }
  down(e) {
    if (e.button > 0) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptrs.size === 1) {
      this.moved = 0; this.multi = false;
      this.start = { x: e.clientX, y: e.clientY, t: Date.now(), target: e.target, tah: this.zvolTah?.(e) };
      if (this.start.tah) this.plocha.setPointerCapture(e.pointerId);
    } else {
      this.multi = true;
      this.start.tah = null;  // dvěma prsty se vždy přibližuje celý výřez
    }
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    const r = this.plocha.getBoundingClientRect();
    if (this.ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.start.tah) this.start.tah(e.clientX);
      else {
        this.x += dx; this.y += dy;
        this.limit(); this.apply();
      }
    } else if (this.ptrs.size === 2) {
      const o = [...this.ptrs].find(([id]) => id !== e.pointerId)[1];
      const d1 = Math.hypot(p.x - o.x, p.y - o.y), d2 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      const m1x = (p.x + o.x) / 2 - r.left, m1y = (p.y + o.y) / 2 - r.top;
      const m2x = (e.clientX + o.x) / 2 - r.left, m2y = (e.clientY + o.y) / 2 - r.top;
      this.x += m2x - m1x; this.y += m2y - m1y;
      if (d1 > 0) this.zoomAt(m2x, m2y, d2 / d1); else { this.limit(); this.apply(); }
      this.moved += 100;
    }
    p.x = e.clientX; p.y = e.clientY;
  }
  up(e, zruseno) {
    if (!this.ptrs.has(e.pointerId)) return;
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size || zruseno || !this.start) return;
    const dx = e.clientX - this.start.x, dy = e.clientY - this.start.y, dt = Date.now() - this.start.t;
    if (this.start.tah) {
      this.start.tah(e.clientX);
      if (this.moved >= 10 || this.start.target.closest("#pr-madlo")) { this.lastTap = 0; return; }
    }
    if (!this.multi && !this.start.tah && this.onSwipe && this.s <= this.min * 1.05 && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy) && dt < 900) {
      this.onSwipe(dx < 0 ? 1 : -1);
      return;
    }
    if (this.multi || this.moved >= 10) return;
    if (this.onTap && this.onTap(this.start.target)) { this.lastTap = 0; return; }
    const ted = Date.now();
    if (ted - this.lastTap < 380) {            // dvojí klepnutí: přiblížit, podruhé zpět na celek
      const r = this.plocha.getBoundingClientRect();
      if (this.s > this.min * 2.2) this.fit(); else this.zoomAt(e.clientX - r.left, e.clientY - r.top, 2.5);
      this.lastTap = 0;
    } else this.lastTap = ted;
  }
}
// pinch na plochách nesmí zvětšovat celou stránku (Safari)
document.addEventListener("gesturestart", e => { if (e.target.closest && e.target.closest(".plocha")) e.preventDefault(); });

/* ---------- Písmo a návrat k poslední stránce ---------- */
function uloz(klic, hodnota) {
  try { localStorage.setItem("iva." + klic, hodnota); } catch { /* i bez úložiště se dá číst */ }
}
function nacti(klic) {
  try { return localStorage.getItem("iva." + klic); } catch { return null; }
}
function pismo(vetsi) {
  document.documentElement.classList.toggle("vetsi", vetsi);
  for (const b of $$("[data-pismo]")) {
    const popis = vetsi ? "Běžné písmo" : "Větší písmo";
    b.setAttribute("aria-label", popis);
    b.setAttribute("aria-pressed", String(vetsi));
    b.lastElementChild.textContent = popis;
  }
}
pismo(nacti("pismo") === "1");
for (const b of $$("[data-pismo]")) b.addEventListener("click", () => {
  const vetsi = !document.documentElement.classList.contains("vetsi");
  pismo(vetsi);
  uloz("pismo", vetsi ? "1" : "0");
});

/* ---------- Navigace – i původní odkazy z letokruhu, matrik a knížky ---------- */
const pohledy = $$(".pohled");
let aktualni = null;
history.scrollRestoration = "manual";

function jdi(hash, nahradit = false) {
  if (nahradit) history.replaceState(history.state, "", hash);
  else {
    // Pamatujeme i posuvník uvnitř detailu, pokud z něj otevřeme jiný obrázek nebo osobu.
    history.replaceState({ ...history.state, y: scrollY, osoba: $("#osoba").scrollTop, text: $("#pr-text").scrollTop }, "");
    const zVysledku = location.hash === "#zapisy" && hash.startsWith("#zapisy/");
    history.pushState({ zWebu: true, zVysledku }, "", hash);
  }
  route();
}
function zpet(nahradniHash) {
  if (history.state?.zWebu) history.back();
  else jdi(nahradniHash, true);
}
function otevriOkno(el) {
  if (!el.open) el.showModal();
  el.scrollTop = 0;
  $("[autofocus]", el)?.focus({ preventScroll: true });
}
function route(zHistorie = false) {
  const [v, arg] = location.hash.slice(1).split("/");
  const misto = v === "promeny" || v === "album" ? "mapy" : v;
  const pohled = pohledy.find(p => p.id === "v-" + misto) || $("#v-domu");
  const zmena = pohled.id !== "v-" + aktualni;
  aktualni = pohled.id.slice(2);
  const detail = (aktualni === "rodina" || aktualni === "letokruh") && D.osoby[+arg];
  if (!detail) $("#osoba").close();
  if (aktualni !== "knizka") $("#kn-obsah").close();
  const galerie = (v === "zapisy" || misto === "mapy" || v === "pohlednice") && arg && prohlizec.najdi(v, arg) >= 0;
  if (!galerie) prohlizec.el.close();
  for (const p of pohledy) p.classList.toggle("aktivni", p === pohled);
  if (zmena && aktualni === "domu") {
    for (const b of $$(".hledani button:not([hidden])")) b.click();
  }
  if (aktualni === "letokruh" || aktualni === "rodina") ukazOsobu(detail ? +arg : null);
  if (aktualni === "mapa") mapa.ukaz();
  if (aktualni === "knizka") kniha.jdi(+arg || kniha.strana);
  if (aktualni === "pribehy") pribeh(arg);
  if (aktualni === "mapy" && !galerie && !$("#les-ukazka").childElementCount)
    $("#les-ukazka").innerHTML = ukazkaPohlednic(["hostinec", "skola", "pozdrav"]);
  if (aktualni === "pohlednice" && !galerie && !$("#les-seznam").childElementCount)
    $("#les-seznam").innerHTML = POHLEDNICE.map(f => kartaPohlednice(f, true)).join("");
  if (galerie) prohlizec.otevri(v, arg);
  if (zmena && !zHistorie) zoomPro(pohled)?.fit();

  document.title = (detail ? detail.n : galerie ? $("#pr-nadpis").textContent : $("h2", pohled).textContent) + " – Odkud jsme";
  if (aktualni === "domu") document.title = "Odkud jsme – Rodokmen babičky Ivy";
  if (!detail && !galerie && (zmena || aktualni === "pribehy")) {
    const nadpis = $("h1,h2", pohled);
    nadpis.tabIndex = -1;
    nadpis.focus({ preventScroll: true });
  }
  if (zHistorie) {
    const stav = history.state;
    window.scrollTo(0, stav?.y || 0);
    if (detail) $("#osoba").scrollTop = stav?.osoba || 0;
    if (galerie) $("#pr-text").scrollTop = stav?.text || 0;
  } else if (zmena || aktualni === "pribehy") window.scrollTo(0, 0);
}
window.addEventListener("popstate", () => route(true));
document.addEventListener("click", e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.closest(".fan-links")) return;
  e.preventDefault();
  const hash = a.getAttribute("href");
  const dalsiOsoba = a.closest("#osoba") && hash.startsWith("#" + aktualni + "/");
  jdi(hash, dalsiOsoba || (aktualni === "pribehy" && hash.startsWith("#pribehy/")));
});

/* ---------- Rodokmen ---------- */
const ZAP = Object.fromEntries(D.zapisy.map(z => [z.klic, z]));
const SIPKA = '<svg class="ik" aria-hidden="true"><use href="#sipka"/></svg>';
const LIDE = Object.keys(D.osoby).map(Number);
const generace = ["Babička Iva", "Rodiče", "Prarodiče", "Pradědečkové a prababičky", "Prapradědečkové a praprababičky"];
const bezHacku = t => t.toLocaleLowerCase("cs").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function filtr(id, seznam, text, vykresli) {
  const pole = $("#" + id + "-dotaz");
  const zrus = $("#" + id + "-zrusit");
  const index = new Map(seznam.map(x => [x, bezHacku(text(x))]));
  function ukaz() {
    const slova = bezHacku(pole.value.trim()).split(/\s+/);
    const vysledek = seznam.filter(x => slova.every(s => index.get(x).includes(s)));
    zrus.hidden = !pole.value;
    $("#" + id + "-pocet").textContent = !pole.value ? "" :
      vysledek.length ? "Počet výsledků: " + vysledek.length : "Nic se nenašlo. Zkus jen část jména nebo smaž hledání.";
    vykresli(vysledek);
  }
  pole.addEventListener("input", ukaz);
  zrus.addEventListener("click", () => { pole.value = ""; ukaz(); if (pole.offsetWidth) pole.focus(); });
  ukaz();
}
function popisek(k) {
  const o = D.osoby[k];
  if (!o.y || o.y === "?") return "";
  return o.y.replace(/ – \?$/, "").replace(/^\* /, "");
}
function radek(k, cesta = "rodina", nadpis = "") {
  const o = D.osoby[k];
  const popis = [nadpis, popisek(k)].filter(Boolean).join(" · ");
  return `<a class="radek" href="#${cesta}/${k}">
    <i style="--rod:${o.barva || "#e4d7ba"}"></i><span><b>${esc(o.n)}</b><small>${esc(popis)}</small></span>${SIPKA}</a>`;
}
const vztahy = ["", "Babička Iva", "Tatínek", "Maminka", "Dědeček z tatínkovy strany", "Babička z tatínkovy strany",
  "Dědeček z maminčiny strany", "Babička z maminčiny strany"];
function seznamOsob() {
  filtr("rod", LIDE, k => {
    const o = D.osoby[k];
    // Za místem svatby následuje jméno druhého z manželů.
    const fakta = o.f.map(([typ, udaj]) => typ === "Svatba" ? udaj.split(",")[0] : udaj);
    return [o.n, o.rod, o.vztah, o.y, ...fakta].join(" ");
  }, vysledek => {
    const skupiny = new Map();
    for (const k of vysledek) {
      const g = Math.floor(Math.log2(k));
      if (!skupiny.has(g)) skupiny.set(g, []);
      skupiny.get(g).push(k);
    }
    $("#rod-seznam").innerHTML = [...skupiny].map(([g, lide]) => {
      const nadpis = g === 0 ? "" : `<h3>${generace[g] || g + ". generace předků"}</h3>`;
      return nadpis + `<div class="radky">${lide.map(k => radek(k, "rodina", vztahy[k] || D.osoby[k].rod)).join("")}</div>`;
    }).join("");
  });
}
function miniZapis(klic) {
  const z = ZAP[klic];
  if (!z) return "";
  return `<a class="mini-zapis" href="#zapisy/${esc(klic)}">${z.w ? `<img src="zapisy/n/${esc(klic)}.jpg" alt="" loading="lazy">` : ""}
    <span><b>${esc(z.nazev)}</b><small>${z.rok} · ${esc(z.druh)}</small></span></a>`;
}
function ukazOsobu(k) {
  $$(".fan-links .vybrany").forEach(a => a.classList.remove("vybrany"));
  const o = D.osoby[k];
  if (!o) return;
  $(`.fan-links a[href="#o${k}"]`)?.classList.add("vybrany");
  const rodice = [2*k,2*k+1].filter(i => D.osoby[i]);
  const dite = Math.floor(k / 2);
  const pribehy = PRIBEHY.filter(p => p.lide.includes(k));
  $("#osoba-obsah").innerHTML =
    `<h3 id="osoba-jmeno">${esc(o.n)}</h3>
    ${o.y && o.y !== "?" ? `<p class="ko-roky">${esc(o.y)}</p>` : ""}
    <p class="ko-vztah">${esc(o.vztah)}</p>
    ${o.rod ? `<span class="ko-rod"><i style="--rod:${o.barva}"></i>${esc(o.rod)}</span>` : ""}
    <ul class="fakta">${o.f.map(([t,v]) => `<li>${t ? `<b>${esc(t)}</b>` : ""}${esc(v)}</li>`).join("")}</ul>
    ${o.stav ? `<p class="ko-stav">Údaje: ${esc(o.stav)}</p>` : ""}
    ${rodice.length ? `<h4>Rodiče</h4><div class="radky">${rodice.map(i => radek(i, aktualni, i % 2 ? "Maminka" : "Tatínek")).join("")}</div>` : ""}
    ${D.osoby[dite] ? `<h4>${dite % 2 ? "Dcera" : "Syn"}</h4>${radek(dite, aktualni)}` : ""}
    ${pribehy.length ? `<h4>Rodinné příběhy</h4><div class="mini-zapisy">${pribehy.map(p => `<a class="radek" href="#pribehy/${p.id}">${p.nazev}${SIPKA}</a>`).join("")}</div>` : ""}
    ${o.r.length ? `<h4>Zápisy z matrik</h4><div class="mini-zapisy">${o.r.map(miniZapis).join("")}</div>` : ""}`;
  otevriOkno($("#osoba"));
}
function zavriOsobu() { zpet("#" + aktualni); }
$("[data-zavrit-osobu]").addEventListener("click", zavriOsobu);
$("#osoba").addEventListener("cancel", e => { e.preventDefault(); zavriOsobu(); });

/* ---------- Krátká čtení z veřejných zápisů. Odkazy vedou přímo k pramenům. ---------- */
const PRIBEHY = [
  {
    id: "postak", nazev: "Dva Josefové v jednom domě", misto: "Kosmonosy · 1908",
    foto: "ea249cfbb9", obec: "kosmonosy", lide: [2, 4, 5, 10, 3], zapisy: ["kosmonosy_krest_josef_kanka_1908", "kosmonosy_snatek_josef_kanka_zofie_krelinova_1900"],
    text: [
      "Babičko, když se tvůj tatínek 23. května 1908 v sedm ráno narodil, jeden Josef Kaňka už v domě číslo 179 bydlel. Byl to jeho tatínek, tvůj dědeček.",
      "U staršího Josefa stojí v matrice zvláštní slovo „postilion“. Byl to poštovní kočí. Ve stejném domě v Kosmonosích bydlel i švec Josef Křelina, tatínek tvé babičky Žofie.",
      "A na jednom řádku se tu potkávají i tvoji rodiče. Nad zápis o tatínkově křtu kdosi později tužkou připsal, že se 16. května 1943 v Chlumci nad Cidlinou oženil s Emilií Kolbabovou."
    ]
  },
  {
    id: "svatba", nazev: "Z Lišic na svatbu do Bydžova", misto: "Lišice a Nový Bydžov · 1922",
    foto: "180372a007", obec: "novy-bydzov", lide: [6, 7, 14], zapisy: ["novy_bydzov_snatek_vaclav_kolbaba_anna_janatova_1922"],
    text: [
      "Václav Kolbaba bydlel v Lišicích v čísle 54, Anna Janatová v čísle 67. Oba se ve vsi narodili. Za svatbou se ale tvoji prarodiče z maminčiny strany vydali až do Nového Bydžova.",
      "Dne 4. března 1922 se vzali na úřadě. V oddací knize stojí u obou, že byli bez vyznání. Anně šel za svědka její tatínek František Janata.",
      "Druhým svědkem byl František Kolbaba. V zápisu má stejné číslo domu jako ženich. Možná to byl Václavův bratr, ale ze samotného zápisu to jistě nevíme."
    ]
  },
  {
    id: "vandrovni-knizka", nazev: "V sedmnácti na vandr", misto: "Lovčice · 1851",
    foto: "161880bcc9", obec: "lovcice", prameny: [["lovcice", "Lovčická náves a kostel (PDF, strany 12 a 13)"]], lide: [24, 25], zapisy: ["lovcice_krest_vaclav_kolbaba_1833", "lovcice_snatek_vaclav_kolbaba_anna_hladikova_1864"],
    text: [
      "Václav Kolbaba, dědeček tvého dědečka Václava, se narodil pár dní před Vánocemi roku 1833 v Lovčicích. K jeho křtu se někdo v matrice vrátil ještě o sedmnáct let později.",
      "Německy připsal, že si Václav 14. května 1851 vyzvedl křestní list kvůli vandrovní knížce. Takovou knížku s sebou nosili tovaryši, když se vydali za prací a zkušenostmi.",
      "Kam všude Václav došel, nevíme. Ale když si v srpnu 1864 bral Annu Hladíkovou z Nepolis, v kolonce povolání už měl napsáno, že je švec."
    ]
  },
  {
    id: "podpis", nazev: "Podpis pod svatebním zápisem", misto: "Lovčice · 1871",
    foto: "a5e29e72cc", obec: "lovcice", lide: [48, 24], zapisy: ["lovcice_snatek_jiri_skolnik_anna_kolbabova_1871"],
    text: [
      "Většinu jmen v matrice zapsal farář. Na jedné stránce ale můžeš vidět, jak své jméno psal sám tvůj předek Josef Kolbaba.",
      "Na prvního máje roku 1871 se v Lovčicích vdávala jeho dcera Anna, sestra ševce Václava. Bylo jí třiadvacet let a ke svatbě s Jiřím Školníkem ještě potřebovala tatínkův souhlas.",
      "Josef už v té době žil na výměnku v Lovčicích v čísle 16. Když otevřeš zápis a přiblížíš si ho, hledej jeho podpis dole pod údaji o nevěstě."
    ]
  },
  {
    id: "ovcak", nazev: "U mistra ovčáckého", misto: "Katusice · 1869",
    foto: "5e8011b351", obec: "katusice", lide: [4, 8, 9, 18], zapisy: ["katusice_krest_josef_kanka_1869", "kosmonosy_snatek_josef_kanka_zofie_krelinova_1900"],
    text: [
      "Kdyby ses vydala za svým dědečkem Josefem Kaňkou do jeho rodiště, hledala bys v Katusicích číslo 5. Byl to panský dvůr. Josef se tam narodil v devět ráno 27. listopadu 1869.",
      "Jeho tatínek Pavel Kaňka sloužil na dvoře jako čeledín. A tatínek jeho maminky Anny, Václav Modrák, měl na starosti panské ovce. Farář ho zapsal jako mistra ovčáckého.",
      "O třicet let později se Josef ženil s Žofií Křelinovou. V zápisu o svatbě už najdeš Pavla jako rolníka z Husí Lhoty, z domu číslo 21."
    ]
  },
  {
    id: "janatovi", nazev: "Tři generace v čísle deset", misto: "Lišice · 1817 až 1838",
    foto: "f24a9f5624", obec: "lisice", lide: [114, 115, 57, 28], zapisy: ["lovcice_snatek_matej_janata_katerina_kuncova_1817", "lisice_krest_jan_janata_1838"],
    text: [
      "V květnu roku 1817 si Matěj Janata vzal Kateřinu Kuncovou. Bylo mu pětatřicet a v matrice ho zapsali jako „propuštěného vojáka“. Kateřině bylo devětadvacet. Manželé bydleli v Lišicích v domku číslo 10.",
      "O necelých jednadvacet let později se totéž číslo objevilo u narození jejich vnuka Jana. Jeho maminka se jmenovala Magdalena Janatová. Místo pro jméno otce zůstalo v matrice prázdné.",
      "Ke křtu šly tři sousedky z Lišic. Místo jejich podpisů můžeš v zápisu dodnes vidět křížky."
    ]
  },
  {
    id: "dostavnik", nazev: "Čtyřicet minut dostavníkem", misto: "Kosmonosy · 1908 až 1914",
    album: "posta", obec: "kosmonosy", lide: [4, 2, 3], zapisy: ["kosmonosy_krest_josef_kanka_1908"],
    prameny: [["posta", "Jízdní řád ze sbírky Poštovního muzea"], ["namesti", "Kosmonoské náměstí na starých fotografiích"]],
    text: [
      "Babičko, kdybys v roce 1914 vystoupila z vlaku na nádraží Josefův Důl–Kosmonosy, mohla ses do Kosmonos svézt s poštou. Vedle zásilek se do dostavníku vešlo i pár cestujících.",
      "V jízdním řádu ze srpna toho roku má dostavník číslo 2049. Od nádraží vyjížděl čtyřikrát denně a stejný počet jízd měl i zpátky. Jedna cesta trvala čtyřicet minut.",
      "Kdo seděl na kozlíku, jízdní řád neříká. Víme ale, že už o šest let dřív pracoval v Kosmonosích jako poštovní kočí tvůj dědeček Josef Kaňka. Jestli jezdil právě na téhle lince, nevíme.",
      "A pošta se v rodině objevila ještě jednou. V roce 1966 je jako poštovní doručovatelka zapsaná tvoje maminka Emilie."
    ]
  },
  {
    id: "lisice", nazev: "Tisíc padesát švestek", misto: "Lišice a Lišičky · 1937",
    foto: "180372a007", obec: "lisice", lide: [3, 6, 7], zapisy: ["novy_bydzov_snatek_vaclav_kolbaba_anna_janatova_1922"],
    prameny: [["lisice", "Lišice a Lišičky v Chlumeckých listech (PDF, strana 7)"], ["obce", "Pohledy z Lišic a Lovčic (PDF, strany 10 a 11)"]],
    text: [
      "Když tvoje maminka Emilie slavila třinácté narozeniny, psal se rok 1937. Z té doby se dochoval popis Lišic a Lišiček. Někdo si dal práci a spočítal i ovocné stromy.",
      "Nejvíc bylo švestek. Těch napočítali 1 050, skoro dvakrát tolik co jabloní. Hrušní bylo 320 a třešní jen 50. A kdyby ses místo na ovoce zeptala na koně, i na to známe odpověď. Bylo jich 36.",
      "Kousek od dvoutřídní školy stávala u silnice váha. Poznala bys ji podle malé věžičky. Vybavuješ si ji ještě?"
    ]
  },
  {
    id: "krasny-les", nazev: "Pozdrav z Krásného Lesa", misto: "Krásný Les u Frýdlantu · 1902 až 1953",
    foto: "13be76f10f", pohlednice: ["pozdrav", "skola", "skola-orbis"], obec: "krasny-les", lide: [2, 6], zapisy: [],
    prameny: [["pohlednice", "Prohlédnout staré pohlednice Krásného Lesa"], ["les", "Zastávka a škola v historii obce (PDF, strana 4)"]],
    text: [
      "Na starých pohlednicích se Krásný Les jmenuje Schönwald. Jedna z nich putovala poštou v roce 1917. Vedle sebe se na ni vešly zastávka, Neumannův mlýn, kostel se školou i kousek vesnice.",
      "Vlak tudy tou dobou jezdil teprve patnáct let. Trať z Frýdlantu do Jindřichovic otevřeli v srpnu 1902. Novou školu postavili v roce 1912 a už na pohlednici odeslané o tři roky později ji můžeš vidět.",
      "V roce 1952 už měl v Krásném Lese domov i tvůj tatínek Josef. Právě tehdy se v obci začal budovat kamenolom. Na leteckém snímku z dalšího roku se můžeš podívat, jak tehdy vesnice vypadala.",
      "S Krásným Lesem je spojený i tvůj dědeček z maminčiny strany, Václav Kolbaba. Zemřel tu v roce 1980."
    ]
  }
];
const vyberPribehu = $("#vyber-pribehu");
PRIBEHY.forEach((p,i) => vyberPribehu.add(new Option((i+1) + ". " + p.nazev, p.id)));
vyberPribehu.addEventListener("change", () => jdi("#pribehy/" + vyberPribehu.value, true));
function pribeh(id) {
  const p = PRIBEHY.find(x => x.id === id) || PRIBEHY[0];
  vyberPribehu.value = p.id;
  const i = PRIBEHY.indexOf(p);
  const dalsi = PRIBEHY[i+1];
  const fotka = p.album ? ALBUM.find(f => f.id === p.album) : D.fotky.find(f => f.src === "fotky/" + p.foto + ".jpg");
  const obrazek = fotka ? `<figure>
    <a href="${p.album ? "#album/" + p.album : "#mapy/" + (D.mapy.length + D.fotky.indexOf(fotka))}"><img src="${esc(fotka.src)}" alt="${esc(fotka.nazev)}"></a>
    <figcaption>${esc(fotka.nazev)}${fotka.id === "posta" ? " · Hohenlimburg v Německu, kočí Beckmann" : ""} · ${esc(fotka.kredit)} ${fotka.odkaz ? `<a href="${esc(fotka.odkaz)}" target="_blank" rel="noopener">zdroj</a>` : ""}</figcaption></figure>` : "";
  $("#pribeh").innerHTML = `<p class="kdy">${p.misto}</p><h3>${p.nazev}</h3>
    ${p.text.map(t => `<p>${t.replace(/(^|\s)([vksuzoai]) /gi, "$1$2\u00a0")}</p>`).join("")}
    ${p.pohlednice ? ukazkaPohlednic(p.pohlednice) : ""}
    ${obrazek}
    ${dalsi ? `<a class="tl hlavni" href="#pribehy/${dalsi.id}">Další příběh ${SIPKA}</a>` : '<a class="tl hlavni" href="#">Zpátky domů</a>'}
    ${p.obec ? odkazObce(p.obec) : ""}
    <h4>Odkud to víme</h4><div class="mini-zapisy">
      ${(p.prameny || []).map(([k, text]) => `<a class="radek" href="${esc(PRAMENY[k])}" target="_blank" rel="noopener">${text}${SIPKA}</a>`).join("")}
      ${p.zapisy.map(miniZapis).join("")}</div>
    <h4>Kdo v příběhu vystupuje</h4><div class="radky">${p.lide.filter(k => D.osoby[k]).map(k => radek(k, "rodina", vztahy[k])).join("")}</div>`;
  $("#pribehy-menu").innerHTML = `<h3>Všechny příběhy</h3>` + PRIBEHY.map((j,n) =>
    `<a href="#pribehy/${j.id}" ${j === p ? 'aria-current="page"' : ""}><span>${n+1}.</span>${j.nazev}</a>`).join("");
}

/* ---------- letokruh ---------- */
const letokruh = {
  init() {
    this.svg = $("#lk-plocha svg");
    this.zoom = new Zoom($("#lk-plocha"), {
      svg: this.svg, maxZoom: 14, pad: 8,
      onTap: t => {
        const a = t.closest && t.closest("a");
        if (!a) return false;
        this.otevri(+a.getAttribute("href").replace("#o", ""));
        return true;
      },
    });
    this.svg.addEventListener("click", e => {                 // klik obsluhuje Zoom (rozliší tažení); klávesnice zvlášť
      const a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      if (e.detail === 0) this.otevri(+a.getAttribute("href").replace("#o", ""));
    });
    $("#lk-rody").innerHTML = D.rody.map(r => `<span title="${esc(r.popis)}"><i style="--rod:${r.barva}"></i>${esc(r.jmeno)}</span>`).join("");
  },
  otevri(k) {
    if (D.osoby[k]) jdi("#letokruh/" + k);
  },
};

/* ---------- mapa předků (obrázek se stáhne, až když ji někdo otevře) ---------- */
const mapa = {
  init() {
    this.zoom = new Zoom($("#mp-plocha"), { maxZoom: 12, pad: 10 });
    // Středy a velikosti výřezů jsou podíly rozměrů plakátu A3.
    const mista = { lisice: [.655, .231, .35, .25], kosmonosy: [.217, .565, .35, .25], les: [.388, .105, .29, .21] };
    for (const b of $$("[data-misto]")) b.addEventListener("click", () => this.zoom.vyrez(...mista[b.dataset.misto]));
    this.zoom.setContent($("#mp-plocha .obsah-zoom"), D.mapa.w, D.mapa.h);
  },
  ukaz() { if (!$("#mp-img").getAttribute("src")) $("#mp-img").src = D.mapa.src; },
};

/* ---------- knížka ---------- */
const kniha = {
  strana: 1, ukazana: 0,
  init() {
    this.strana = clamp(Number(nacti("strana")) || 1, 1, D.kniha.stran);
    this.pokracovat();
    this.img = $("#kn-img");
    this.obal = $("#kn-plocha .obsah-zoom");
    this.zoom = new Zoom($("#kn-plocha"), { maxZoom: 8, onSwipe: d => this.jdi(this.strana + d) });
    this.img.addEventListener("load", () => this.zoom.setContent(this.obal, this.img.naturalWidth, this.img.naturalHeight));
    $("#kn-pred").addEventListener("click", () => this.jdi(this.strana - 1));
    $("#kn-dal").addEventListener("click", () => this.jdi(this.strana + 1));
    $("#kn-obsah-seznam").innerHTML = [{n:"", nazev:"Začít od obálky", strana:1}, ...D.kniha.obsah].map(o =>
      `<li><button data-strana="${o.strana}"><span class="c">${o.n ? o.n+"." : "↶"}</span><span>${esc(o.nazev)}</span><span class="s">${o.tisk ? "str. "+o.tisk : ""}</span></button></li>`).join("");
    $("#kn-obsah-seznam").addEventListener("click", e => {
      const b = e.target.closest("[data-strana]");
      if (b) { $("#kn-obsah").close(); this.jdi(+b.dataset.strana); }
    });
    const strana = $("#kn-strana");
    strana.max = D.kniha.stran - 4;
    strana.placeholder = "1–" + strana.max;
    $("#kn-skok").addEventListener("submit", e => {
      e.preventDefault();
      $("#kn-obsah").close();
      this.jdi(Number(strana.value) + 2);
    });
    $("#kn-obsah-tl").addEventListener("click", () => {
      strana.value = "";
      otevriOkno($("#kn-obsah"));
    });
    $("#kn-obsah-zavrit").addEventListener("click", () => { $("#kn-obsah").close(); });
  },
  pokracovat() {
    $("#kn-pokracovat").textContent = this.strana > 2 && this.strana < D.kniha.stran - 1
      ? "Pokračovat na str. " + (this.strana - 2) : "Čtení a listování";
  },
  popis(n) {
    const N = D.kniha.stran;
    if (n === 1) return "přední obálka";
    if (n === N) return "zadní obálka";
    if (n === 2 || n === N - 1) return "prázdná strana";
    return `strana ${n - 2} z ${N - 4}`;
  },
  jdi(n) {
    n = clamp(Math.round(n) || 1, 1, D.kniha.stran);
    this.strana = n;
    history.replaceState(history.state, "", "#knizka/" + n);
    if (n === this.ukazana) return;
    this.ukazana = n;
    const src = i => `kniha/${String(i).padStart(3, "0")}.jpg`;
    this.img.alt = "Odkud jsme – " + this.popis(n);
    this.img.src = src(n);
    uloz("strana", n);
    this.pokracovat();
    $("#kn-cislo").textContent = this.popis(n);
    $("#kn-pred").disabled = n <= 1;
    $("#kn-dal").disabled = n >= D.kniha.stran;
    for (const i of [n + 1, n - 1]) if (i >= 1 && i <= D.kniha.stran) new Image().src = src(i);   // listování bez čekání
  },
};

/* ---------- Pohlednice z Krásného Lesa ---------- */
$("#les-zpet").addEventListener("click", () => zpet("#mapy"));
function kartaPohlednice(f, sPopisem = false) {
  return `<a class="kz pohlednice" href="#pohlednice/${f.id}">
    <span class="pohlednice-ram">
      <img src="${esc(f.src)}" width="${f.w}" height="${f.h}" alt="" loading="lazy" referrerpolicy="no-referrer">
      <span class="bez" hidden>Obrázek se nenačetl. Klepni pro další pokus.</span>
    </span>
    <span class="kz-t"><span class="kz-rok">${esc(f.kdy)}</span>
    <span class="kz-n">${esc(f.nazev)}</span>
    ${sPopisem ? `<span class="pohlednice-popis">${esc(f.popis)}</span>` : ""}</span></a>`;
}
function ukazkaPohlednic(ids) {
  return `<div class="les-ukazka"><div class="mrizka">${ids.map(id =>
    kartaPohlednice(POHLEDNICE.find(f => f.id === id))).join("")}</div>
    <a class="tl hlavni" href="#pohlednice">Prohlédnout všech ${POHLEDNICE.length} snímků${SIPKA}</a>
    <small>Ze sbírky Rostislava Jelínka</small></div>`;
}
function textPohlednice(f) {
  return `<h4 class="les-nazev">${esc(f.nazev)}</h4><div class="kz-rok">${esc(f.kdy)}</div>
    <p class="pr-cs">${esc(f.popis)}</p>
    <p class="pr-mala">${f.kredit ? esc(f.kredit) + " · " : ""}
      <a href="${PRAMENY.pohlednice}" target="_blank" rel="noopener noreferrer">Sbírka Rostislava Jelínka</a></p>`;
}
// Když se původní web zrovna neozve, zůstanou dostupné popis, zdroj i listování.
document.addEventListener("error", e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.closest(".pohlednice-ram")) {
    img.hidden = true;
    img.nextElementSibling.hidden = false;
  } else if (img.closest("#pr-obsah") && prohlizec.druh === "pohlednice") {
    $(".pr-telo").classList.add("bez-snimku");
    $("#pr-text").insertAdjacentHTML("afterbegin", `<p role="status">Obrázek se nepodařilo načíst.</p>
      <button class="tl" id="les-znovu">Zkusit znovu</button>`);
    $("#les-znovu").onclick = () => prohlizec.otevri("pohlednice", POHLEDNICE[prohlizec.i].id);
  }
}, true);

/* ---------- Zápisy, mapy a fotografie ---------- */
function seznamy() {
  filtr("zap", D.zapisy, z => [z.rok,z.druh,z.nazev,z.cs,...z.osoby.map(k => D.osoby[k]?.n)].join(" "), zapisy => {
    prohlizec.vysledky = zapisy;
    $("#zap-seznam").innerHTML = zapisy.map(z =>
      `<a class="kz" href="#zapisy/${esc(z.klic)}">` +
      (z.w ? `<img src="zapisy/n/${esc(z.klic)}.jpg" alt="" loading="lazy">` : `<span class="bez">Snímek je jen v archivu</span>`) +
      `<span class="kz-t"><span class="kz-rok">${z.rok}</span><span class="kz-druh">${esc(z.druh)}</span><span class="kz-n">${esc(z.nazev)}</span></span></a>`).join("");
  });
  const karta = (f,i) => `<a class="kz" href="${i}"><img src="${esc(f.n)}" alt="" loading="lazy">
    <span class="kz-t"><span class="kz-n">${esc(f.nazev)}</span></span></a>`;
  $("#mapy-seznam").innerHTML = D.mapy.map((f,i) => karta(f, "#mapy/" + i)).join("");
  $("#fotky-seznam").innerHTML = D.fotky.map((f,i) => karta(f, "#mapy/" + (D.mapy.length + i))).join("");
  $("#album-seznam").innerHTML = ALBUM.map(f => karta(f, "#album/" + f.id)).join("");
  $("#dalsi-fotky").innerHTML = [
    ["lisice", "Lišice a Lišičky", "Fotky obou vsí a vzpomínka na rok 1937 · PDF"],
    ["namesti", "Kosmonosy", "Náměstí na starých fotografiích"],
    ["lovcice", "Lovčice", "Náves a pohled do kostela · PDF"]
  ].map(([k, obec, popis]) => `<a class="radek" href="${esc(PRAMENY[k])}" target="_blank" rel="noopener">
    <span><b>${obec}</b><small>${popis}</small></span>${SIPKA}</a>`).join("");
  $("#puvod-nahledu").innerHTML = zdrojeSnimku();
  const volba = $("#vyber-obec");
  for (const z of [...PROMENY].sort((a,b) => a.nazev.localeCompare(b.nazev, "cs"))) {
    volba.add(new Option(z.nazev, z.id));
  }
  volba.addEventListener("change", () => {
    if (volba.value) jdi("#promeny/" + volba.value);
    volba.value = "";
  });
}

/* ---------- Porovnání dvou leteckých snímků se společným přiblížením ---------- */
const porovnani = {
  init(zoom) {
    this.zoom = zoom;
    this.delic = $("#pr-delic");
    this.madlo = $("#pr-madlo");
    this.tlacitka = $$("#pr-obdobi button");
    this.tlacitka.forEach(b => b.addEventListener("click", () => {
      if (this.rezim === b.id) this.podil = 0.5;
      this.prepni(b.id);
    }));
    this.madlo.addEventListener("keydown", e => {
      const krok = e.shiftKey ? .1 : .01;
      const posun = { ArrowRight: krok, ArrowLeft: -krok, ArrowUp: krok, ArrowDown: -krok,
        PageUp: .1, PageDown: -.1, Home: -1, End: 1 }[e.key];
      if (posun == null) return;
      e.stopPropagation();
      e.preventDefault();
      this.posun(this.podil + posun);
    });
  },
  otevri(z, pokracovat) {
    this.rok = z.rok;
    this.podil = .5;
    this.stary = $("#pr-obsah img");
    this.stary.alt = z.nazev + " z výšky v roce " + z.rok;
    this.novy = new Image();
    this.novy.alt = z.nazev + " z výšky dnes";
    this.novy.src = z.dnes;
    this.stary.after(this.novy);
    $("#pr-drive").textContent = "Rok " + z.rok;
    $(".znacka-drive", this.delic).textContent = z.rok;
    this.madlo.setAttribute("aria-label", `Porovnání snímků, vlevo rok ${z.rok}, vpravo dnes`);
    this.prepni(pokracovat ? this.rezim : "pr-porovnat");
  },
  prepni(rezim) {
    this.rezim = rezim;
    for (const b of this.tlacitka) {
      b.classList.toggle("hlavni", b.id === rezim);
      b.setAttribute("aria-pressed", String(b.id === rezim));
    }
    this.stary.hidden = rezim === "pr-dnes";
    this.novy.hidden = rezim === "pr-drive";
    this.delic.hidden = rezim !== "pr-porovnat";
    $("#pr-rada").hidden = this.delic.hidden;
    this.novy.style.clipPath = "";
    this.zoom.apply();
  },
  posun(podil) {
    this.podil = clamp(podil, 0, 1);
    this.zoom.apply();
  },
  zvolTah(e) {
    if (this.delic.hidden) return;
    const z = this.zoom;
    const r = this.delic.getBoundingClientRect();
    // Dotykové prohlížeče někdy přisoudí madlu i klepnutí vedle něj.
    const m = this.madlo.getBoundingClientRect();
    const zaMadlo = e.clientX >= m.left && e.clientX <= m.right && e.clientY >= m.top && e.clientY <= m.bottom;
    if (!zaMadlo && (z.s > z.min * 1.001 || e.clientX < r.left || e.clientX > r.right ||
        e.clientY < r.top || e.clientY > r.bottom)) return;
    const rozdil = zaMadlo ? e.clientX - r.left - this.podil * r.width : 0;
    return x => this.posun((x - r.left - rozdil) / r.width);
  },
  vykresli() {
    if (this.delic.hidden) return;
    // Dělicí čára patří do viditelného výřezu. Ořez obrázku se počítá v jeho původních souřadnicích.
    const z = this.zoom, w = z.w * z.s;
    const x = Math.max(0, z.x), y = Math.max(0, z.y);
    const sirka = Math.min(z.W, z.x + w) - x, vyska = Math.min(z.H, z.y + z.h * z.s) - y;
    if (sirka <= 0 || vyska <= 0) return;
    const hrana = sirka * this.podil;
    this.novy.style.clipPath = `inset(0 0 0 ${(x + hrana - z.x) / z.s}px)`;
    Object.assign(this.delic.style, { left: x + "px", top: y + "px", width: sirka + "px", height: vyska + "px" });
    this.delic.style.setProperty("--hrana", hrana + "px");
    $(".znacka-drive", this.delic).hidden = hrana < 100;
    $(".znacka-dnes", this.delic).hidden = sirka - hrana < 100;
    const procenta = Math.round(this.podil * 100);
    this.madlo.setAttribute("aria-valuenow", procenta);
    this.madlo.setAttribute("aria-valuetext", `Rok ${this.rok} vlevo ${procenta} %, dnes vpravo ${100 - procenta} %`);
  }
};

/* ---------- prohlížeč jednoho zápisu, mapy nebo fotky ---------- */
const prohlizec = {
  init() {
    this.el = $("#prohlizec");
    this.obsah = $("#pr-obsah");
    this.zoom = new Zoom($("#pr-plocha"), {
      maxZoom: 10, onSwipe: d => { if (porovnani.delic.hidden) this.posun(d); },
      zvolTah: e => porovnani.zvolTah(e), poVykresleni: () => porovnani.vykresli()
    });
    porovnani.init(this.zoom);
    this.el.addEventListener("cancel", e => { e.preventDefault(); zpet("#" + aktualni); });
    $("#pr-zavrit").addEventListener("click", () => zpet("#" + aktualni));
    $("#pr-pred").addEventListener("click", () => this.posun(-1));
    $("#pr-dal").addEventListener("click", () => this.posun(1));
  },
  seznam(druh) {
    if (druh === "promeny") return PROMENY;
    if (druh === "pohlednice") return POHLEDNICE;
    if (druh === "album") return ALBUM;
    if (druh === "mapy") return [...D.mapy, ...D.fotky];
    return history.state?.zVysledku && this.vysledky.length ? this.vysledky : D.zapisy;
  },
  klic(druh, z, i) {
    if (druh === "zapisy") return z.klic;
    return druh === "mapy" ? String(i) : z.id;
  },
  najdi(druh, arg) {
    return this.seznam(druh).findIndex((z,i) => this.klic(druh, z, i) === arg);
  },
  otevri(druh, arg) {
    const sez = this.seznam(druh);
    const i = this.najdi(druh, arg);
    const pokracovat = this.el.open && this.druh === "promeny";
    this.druh = druh; this.i = i;
    porovnani.delic.hidden = true;
    const z = sez[i];
    $(".pr-telo").classList.toggle("bez-snimku", !z.w);
    $(".pr-telo").classList.toggle("foto", druh === "mapy" || druh === "album");
    $("#pr-obdobi").hidden = druh !== "promeny";
    $(".pr-telo").classList.toggle("porovnat", druh === "promeny");
    $(".pr-telo").classList.toggle("les", druh === "pohlednice");
    otevriOkno(this.el);
    $("#pr-nadpis").textContent = druh === "zapisy" ? `Matrika · ${z.rok}` :
      druh === "album" ? "Staré fotky" : druh === "mapy" && i >= D.mapy.length ? "Fotky a mapy" : z.nazev;
    $("#pr-cislo").textContent = `${i + 1} z ${sez.length}`;
    $("#pr-pred").disabled = i === 0;
    $("#pr-dal").disabled = i === sez.length - 1;
    if (z.w) {
      const src = druh === "zapisy" ? `zapisy/${z.klic}.jpg` : z.src;
      const tl = Math.max(3, z.w / 260);
      this.obsah.innerHTML = `<img referrerpolicy="no-referrer" src="${esc(src)}" alt="${esc(z.nazev)}">` + (z.ramy || []).map(([x0, y0, x1, y1]) =>
        `<span class="ram" style="left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%;` +
        `border-width:${tl}px;border-radius:${tl * 2}px"></span>`).join("");
      this.zoom.setContent(this.obsah, z.w, z.h);
    } else {
      this.obsah.innerHTML = "";
    }

    $("#pr-text").innerHTML = druh === "zapisy" ? textZapisu(z) : druh === "promeny" ? textObce(z) :
      druh === "pohlednice" ? textPohlednice(z) : textFotky(z);
    if (druh === "promeny") porovnani.otevri(z, pokracovat);
    $("#pr-text").scrollTop = 0;
  },
  posun(d) {
    const sez = this.seznam(this.druh);
    const i = clamp(this.i + d, 0, sez.length - 1);
    if (i !== this.i) jdi(`#${this.druh}/${this.klic(this.druh, sez[i], i)}`, true);
  },
};
function textZapisu(z) {
  const osoby = z.osoby.filter(k => D.osoby[k]).map(k =>
    `<a href="#letokruh/${k}">${esc(D.osoby[k].n)}<small>${esc(D.osoby[k].vztah)}</small></a>`).join("");
  return `<h4>${esc(z.nazev)}</h4><p class="pr-cs">${esc(z.cs)}</p>` +
    (z.w && z.ramy && z.ramy.length ? `<p class="pr-mala">Zápis je na snímku orámovaný oranžově.</p>` : "") +
    (osoby ? `<h4>Koho se týká</h4><div class="osoby-zapisu">${osoby}</div>` : "") +
    (z.orig ? `<details><summary>Původní znění zápisu</summary><div class="orig">${esc(z.orig)}</div></details>` : "") +
    `<p class="pr-mala">${!z.w ? "Snímek tohoto zápisu je jen v archivu. " : ""}Pramen: ${esc(z.pramen)}` +
    (z.odkaz ? ` · <a href="${esc(z.odkaz)}" target="_blank" rel="noopener">celý snímek v archivu</a>` : "") + `</p>`;
}
function odkazObce(id) {
  const z = PROMENY.find(m => m.id === id);
  return `<a class="radek" href="#promeny/${id}"><span><b>${z.nazev} dřív a dnes</b><small>Letecké snímky</small></span>${SIPKA}</a>`;
}
function odkazPribehu(id) {
  const p = PRIBEHY.find(p => p.id === id);
  return p ? `<a class="radek" href="#pribehy/${id}"><span><small>Přečíst příběh</small><b>${p.nazev}</b></span>${SIPKA}</a>` : "";
}
function zdrojeSnimku() {
  return `<details class="pr-mala"><summary>Původ snímků · CENIA a ČÚZK · CC BY 4.0</summary>
    <p><a href="${PRAMENY.cenia}" target="_blank" rel="noopener">Historická ortofotomapa</a> ©CENIA 2010 a ©GEODIS BRNO, spol. s r.o. 2010, Podkladové letecké snímky poskytl VGHMÚř Dobruška, ©MO ČR 2009.</p>
    <p><a href="${PRAMENY.roky}" target="_blank" rel="noopener">Rok snímkování</a> platí pro střed obrázku. Na okrajích mohou být spojené záběry z více let.</p>
    <p>Dnes · <a href="${esc(PRAMENY.cuzk)}" target="_blank" rel="noopener">Ortofoto ČR</a> © ČÚZK, Zeměměřický úřad. Snímek z novodobé mapy může být několik let starý.</p>
    <p>Oba výřezy byly upraveny pro web. Licence <a href="${PRAMENY.cc}" target="_blank" rel="noopener">CC BY 4.0</a>.</p></details>`;
}
function textObce(z) {
  return `<p id="pr-rada">Posuň kolečko doleva nebo doprava.</p>
    <p class="pr-cs">${esc(z.popis)}</p>
    <div class="mini-zapisy">${z.id === "krasny-les" ? `<a class="radek" href="#pohlednice">Staré pohlednice${SIPKA}</a>` : ""}
      ${odkazPribehu(z.pribeh)}${radek(z.osoba, "rodina", vztahy[z.osoba])}</div>
    ${zdrojeSnimku()}`;
}
function textFotky(f) {
  return (f.popis ? `<p class="pr-cs">${esc(f.popis)}</p>` : `<p class="pr-cs">${esc(f.nazev)}</p>`) +
    (f.pribeh ? odkazPribehu(f.pribeh) : "") + (f.obec ? odkazObce(f.obec) : "") +
    `<p class="pr-mala">${esc(f.kredit)}${f.licence ? ` · <a href="${PRAMENY.sa}" target="_blank" rel="noopener">${f.licence}</a>` : ""}${f.odkaz ? ` · <a href="${esc(f.odkaz)}" target="_blank" rel="noopener">zdroj</a>` : ""}</p>`;
}

/* ---------- tlačítka + − Celý a klávesnice ---------- */
function zoomPro(el) {
  if (el.closest("#prohlizec")) return prohlizec.zoom;
  if (el.closest("#v-knizka")) return kniha.zoom;
  if (el.closest("#v-letokruh")) return letokruh.zoom;
  if (el.closest("#v-mapa")) return mapa.zoom;
  return null;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-zoom]");
  if (b) { const z = zoomPro(b); if (z) z.step(+b.dataset.zoom); }
});

document.addEventListener("keydown", e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input,select") || $("#kn-obsah").open || $("#osoba").open) return;
  const pr = prohlizec.el.open;
  const z = pr ? prohlizec.zoom : zoomPro($(".pohled.aktivni"));
  if (e.key === "Escape" && !pr && aktualni !== "domu") jdi("#");
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    const d = e.key === "ArrowRight" ? 1 : -1;
    if (pr) prohlizec.posun(d);
    else if (aktualni === "knizka") kniha.jdi(kniha.strana + d);
  } else if (z && (e.key === "+" || e.key === "=")) z.step(1);
  else if (z && e.key === "-") z.step(-1);
  else if (z && e.key === "0") z.fit();
});

letokruh.init();
mapa.init();
kniha.init();
prohlizec.init();
seznamOsob();
seznamy();
route();

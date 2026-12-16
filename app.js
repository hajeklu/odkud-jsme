"use strict";
/* Web pro babičku: letokruh, mapa předků, knížka, zápisy, mapy a fotky. Všechno se přibližuje stejně (Zoom). Bez knihoven. */
const D = window.DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- přibližování: kolečko myši, tažení, dva prsty, dvojklik ---------- */
class Zoom {
  constructor(plocha, { svg = null, maxZoom = 8, pad = 14, onSwipe = null, onTap = null } = {}) {
    Object.assign(this, { plocha, svg, maxZoom, pad, onSwipe, onTap });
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
    return Math.min((this.W - 2 * this.pad) / this.w, (this.H - 2 * this.pad) / this.h);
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
    });
  }
  down(e) {
    if (e.button > 0) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptrs.size === 1) { this.moved = 0; this.multi = false; this.start = { x: e.clientX, y: e.clientY, t: Date.now(), target: e.target }; }
    else this.multi = true;
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    const r = this.plocha.getBoundingClientRect();
    if (this.ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      this.x += dx; this.y += dy; this.moved += Math.abs(dx) + Math.abs(dy);
      this.limit(); this.apply();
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
    if (!this.multi && this.onSwipe && this.s <= this.min * 1.05 && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy) && dt < 900) {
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

/* ---------- navigace (adresa za # = co je otevřené; tlačítko Zpět v prohlížeči funguje) ---------- */
const POHLEDY = ["domu", "letokruh", "mapa", "knizka", "zapisy", "mapy"];
let aktualni = null;
function jdi(hash, nahradit = false) {
  if (nahradit) history.replaceState({ app: 1 }, "", hash); else history.pushState({ app: 1 }, "", hash);
  route();
}
function zpet(nahradniHash) {
  if (history.state && history.state.app) history.back();
  else { history.replaceState(null, "", nahradniHash); route(); }
}
function route() {
  const [v, arg] = decodeURIComponent(location.hash.replace(/^#/, "")).split("/");
  const pohled = POHLEDY.includes(v) ? v : "domu";
  for (const id of POHLEDY) $("#v-" + id).classList.toggle("aktivni", id === pohled);
  if (pohled !== aktualni) { aktualni = pohled; window.scrollTo(0, 0); }
  if (pohled === "letokruh") letokruh.osoba(arg ? +arg : null);
  if (pohled === "mapa") mapa.ukaz();
  if (pohled === "knizka") kniha.jdi(arg ? +arg : kniha.strana, false);
  if ((pohled === "zapisy" || pohled === "mapy") && arg !== undefined) prohlizec.otevri(pohled, arg);
  else prohlizec.skryj();
}
window.addEventListener("popstate", route);
window.addEventListener("hashchange", route);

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
    $("#lk-rody").innerHTML = D.rody.map(r => `<span title="${esc(r.popis)}"><i style="background:${r.barva}"></i>${esc(r.jmeno)}</span>`).join("");
    $("[data-zavrit-osobu]").addEventListener("click", () => zpet("#letokruh"));
  },
  otevri(k) {
    if (!D.osoby[k]) return;
    jdi("#letokruh/" + k, !$("#osoba").hidden);   // další osoba nahradí předchozí: Zavřít pak kartu opravdu zavře
  },
  osoba(k) {
    $$("a.vybrany", this.svg).forEach(a => a.classList.remove("vybrany"));
    const o = D.osoby[k];
    if (!o) { $("#osoba").hidden = true; return; }
    const a = $(`a[href="#o${k}"]`, this.svg);
    if (a) a.classList.add("vybrany");
    $("#osoba-obsah").innerHTML =
      `<h3>${esc(o.n)}</h3><p class="ko-roky">${esc(o.y)}</p><p class="ko-vztah">${esc(o.vztah)}</p>` +
      (o.rod ? `<span class="ko-rod" style="background:${o.barva}">rod ${esc(o.rod)}</span>` : "") +
      `<ul class="fakta">${o.f.map(([t, v]) => `<li>${t ? `<b>${esc(t)}</b>` : ""}${esc(v)}</li>`).join("")}</ul>` +
      (o.stav ? `<p class="ko-stav">Údaje: ${esc(o.stav)}</p>` : "") +
      (o.r.length ? `<h4>Zápisy z matrik</h4><div class="mini-zapisy">${o.r.map(miniZapis).join("")}</div>` : "");
    $("#osoba").hidden = false;
    $("#osoba").scrollTop = 0;
  },
};
const ZAP = Object.fromEntries(D.zapisy.map(z => [z.klic, z]));
function miniZapis(klic) {
  const z = ZAP[klic];
  if (!z) return "";
  return `<button class="mini-zapis" data-zapis="${esc(klic)}">${z.w ? `<img src="zapisy/n/${esc(klic)}.jpg" alt="" loading="lazy">` : ""}` +
    `<span><b>${z.rok} · ${esc(z.druh)}</b><br>${esc(z.nazev)}</span></button>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-zapis]");
  if (b) jdi("#zapisy/" + b.dataset.zapis);
});

/* ---------- mapa předků (obrázek se stáhne, až když ji někdo otevře) ---------- */
const mapa = {
  init() {
    this.zoom = new Zoom($("#mp-plocha"), { maxZoom: 9, pad: 10 });
    this.zoom.setContent($("#mp-plocha .obsah-zoom"), D.mapa.w, D.mapa.h);
  },
  ukaz() { if (!$("#mp-img").getAttribute("src")) $("#mp-img").src = D.mapa.src; },
};

/* ---------- knížka ---------- */
const kniha = {
  strana: 1, ukazana: 0,
  init() {
    this.img = $("#kn-img");
    this.obal = $("#kn-plocha .obsah-zoom");
    this.zoom = new Zoom($("#kn-plocha"), { maxZoom: 6, onSwipe: d => this.jdi(this.strana + d) });
    this.img.addEventListener("load", () => this.zoom.setContent(this.obal, this.img.naturalWidth, this.img.naturalHeight));
    $("#kn-pred").addEventListener("click", () => this.jdi(this.strana - 1));
    $("#kn-dal").addEventListener("click", () => this.jdi(this.strana + 1));
    $("#kn-obsah-seznam").innerHTML = D.kniha.obsah.map(o =>
      `<li><button data-strana="${o.strana}"><span class="c">${o.n}.</span><span>${esc(o.nazev)}</span><span class="s">str. ${o.tisk}</span></button></li>`).join("");
    $("#kn-obsah-seznam").addEventListener("click", e => {
      const b = e.target.closest("[data-strana]");
      if (b) { $("#kn-obsah").hidden = true; this.jdi(+b.dataset.strana); }
    });
    $("#kn-obsah-tl").addEventListener("click", () => { $("#kn-obsah").hidden = false; });
    $("#kn-obsah-zavrit").addEventListener("click", () => { $("#kn-obsah").hidden = true; });
    $("#kn-obsah").addEventListener("click", e => { if (e.target.id === "kn-obsah") $("#kn-obsah").hidden = true; });
  },
  popis(n) {
    const N = D.kniha.stran;
    if (n === 1) return "přední obálka";
    if (n === N) return "zadní obálka";
    if (n === 2 || n === N - 1) return "prázdná strana";
    return `strana ${n - 2} z ${N - 4}`;
  },
  jdi(n, zapsat = true) {
    n = clamp(Math.round(n) || 1, 1, D.kniha.stran);
    this.strana = n;
    if (zapsat) history.replaceState(history.state, "", "#knizka/" + n);
    if (n === this.ukazana) return;
    this.ukazana = n;
    const src = i => `kniha/${String(i).padStart(3, "0")}.jpg`;
    this.img.src = src(n);
    $("#kn-cislo").textContent = this.popis(n);
    $("#kn-pred").disabled = n <= 1;
    $("#kn-dal").disabled = n >= D.kniha.stran;
    for (const i of [n + 1, n - 1]) if (i >= 1 && i <= D.kniha.stran) new Image().src = src(i);   // listování bez čekání
  },
};

/* ---------- seznamy zápisů a fotek ---------- */
function seznamy() {
  $("#zap-seznam").innerHTML = D.zapisy.map(z =>
    `<button class="kz" data-zapis="${esc(z.klic)}">` +
    (z.w ? `<img src="zapisy/n/${esc(z.klic)}.jpg" alt="" loading="lazy">` : `<span class="bez">Snímek tohoto zápisu je jen v archivu</span>`) +
    `<span class="kz-t"><span class="kz-rok">${z.rok}</span><span class="kz-druh">${esc(z.druh)}</span><span class="kz-n">${esc(z.nazev)}</span></span></button>`).join("");
  const karta = (f, i) => `<button class="kz" data-foto="${i}"><img src="${esc(f.n)}" alt="" loading="lazy">` +
    `<span class="kz-t"><span class="kz-n">${esc(f.nazev)}</span></span></button>`;
  $("#mapy-seznam").innerHTML = D.mapy.map((f, i) => karta(f, i)).join("");
  $("#fotky-seznam").innerHTML = D.fotky.map((f, i) => karta(f, D.mapy.length + i)).join("");
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-foto]");
    if (b) jdi("#mapy/" + b.dataset.foto);
  });
}

/* ---------- prohlížeč jednoho zápisu, mapy nebo fotky ---------- */
const prohlizec = {
  init() {
    this.el = $("#prohlizec");
    this.obsah = $("#pr-obsah");
    this.zoom = new Zoom($("#pr-plocha"), { maxZoom: 10, onSwipe: d => this.posun(d) });
    $("#pr-zavrit").addEventListener("click", () => zpet("#" + this.druh));
    $("#pr-pred").addEventListener("click", () => this.posun(-1));
    $("#pr-dal").addEventListener("click", () => this.posun(1));
  },
  seznam(druh) { return druh === "zapisy" ? D.zapisy : [...D.mapy, ...D.fotky]; },
  otevri(druh, arg) {
    const sez = this.seznam(druh);
    const i = druh === "zapisy" ? sez.findIndex(z => z.klic === arg) : +arg;
    if (!sez[i]) { this.skryj(); return; }
    this.druh = druh; this.i = i;
    const z = sez[i];
    this.el.hidden = false;
    document.body.style.overflow = "hidden";
    $("#pr-nadpis").textContent = druh === "zapisy" ? `${z.rok} · ${z.nazev}` : z.nazev;
    $("#pr-cislo").textContent = `${i + 1} z ${sez.length}`;
    $("#pr-pred").disabled = i === 0;
    $("#pr-dal").disabled = i === sez.length - 1;
    if (z.w) {
      const src = druh === "zapisy" ? `zapisy/${z.klic}.jpg` : z.src;
      const tl = Math.max(3, z.w / 260);
      this.obsah.innerHTML = `<img src="${esc(src)}" alt="">` + (z.ramy || []).map(([x0, y0, x1, y1]) =>
        `<span class="ram" style="left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%;` +
        `border-width:${tl}px;border-radius:${tl * 2}px"></span>`).join("");
      this.zoom.setContent(this.obsah, z.w, z.h);
    } else {
      this.obsah.innerHTML = "";
      this.zoom.setContent(this.obsah, 1, 1);
    }
    $("#pr-plocha").classList.toggle("prazdna", !z.w);
    $("#pr-text").innerHTML = druh === "zapisy" ? textZapisu(z) : textFotky(z);
    $("#pr-text").scrollTop = 0;
  },
  posun(d) {
    const sez = this.seznam(this.druh);
    const i = clamp(this.i + d, 0, sez.length - 1);
    if (i !== this.i) jdi(`#${this.druh}/${this.druh === "zapisy" ? sez[i].klic : i}`, true);
  },
  skryj() {
    if (!this.el || this.el.hidden) return;
    this.el.hidden = true;
    document.body.style.overflow = "";
  },
};
function textZapisu(z) {
  const osoby = z.osoby.filter(k => D.osoby[k]).map(k =>
    `<a href="#letokruh/${k}">${esc(D.osoby[k].n)}<small>${esc(D.osoby[k].vztah)}</small></a>`).join("");
  return `<h4>Co v zápisu stojí</h4><p class="pr-cs">${esc(z.cs)}</p>` +
    (z.w && z.ramy && z.ramy.length ? `<p class="pr-mala">Zápis je na snímku orámovaný oranžově.</p>` : "") +
    (osoby ? `<h4>Koho se týká</h4><div class="osoby-zapisu">${osoby}</div>` : "") +
    (z.orig ? `<details><summary>Přepis, jak to farář napsal</summary><div class="orig">${esc(z.orig)}</div></details>` : "") +
    `<p class="pr-mala" style="margin-top:16px">Pramen: ${esc(z.pramen)}` +
    (z.odkaz ? ` · <a href="${esc(z.odkaz)}" target="_blank" rel="noopener">celý snímek v archivu</a>` : "") + `</p>`;
}
function textFotky(f) {
  return (f.popis ? `<p class="pr-cs">${esc(f.popis)}</p>` : `<p class="pr-cs">${esc(f.nazev)}</p>`) +
    `<p class="pr-mala">${esc(f.kredit)}${f.odkaz ? ` · <a href="${esc(f.odkaz)}" target="_blank" rel="noopener">zdroj</a>` : ""}</p>`;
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
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const pr = !prohlizec.el.hidden;
  const z = pr ? prohlizec.zoom : aktualni === "knizka" ? kniha.zoom : aktualni === "letokruh" ? letokruh.zoom : aktualni === "mapa" ? mapa.zoom : null;
  if (e.key === "Escape") {
    if (!$("#kn-obsah").hidden) $("#kn-obsah").hidden = true;
    else if (pr) zpet("#" + prohlizec.druh);
    else if (aktualni === "letokruh" && !$("#osoba").hidden) zpet("#letokruh");
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    const d = e.key === "ArrowRight" ? 1 : -1;
    if (pr) prohlizec.posun(d); else if (aktualni === "knizka") kniha.jdi(kniha.strana + d);
  } else if ((e.key === "+" || e.key === "=") && z) z.step(1);
  else if (e.key === "-" && z) z.step(-1);
});

letokruh.init();
mapa.init();
kniha.init();
prohlizec.init();
seznamy();
route();

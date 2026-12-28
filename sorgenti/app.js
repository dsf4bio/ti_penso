// Tutto il JavaScript del sito. Le pagine funzionano anche senza: qui si aggiungono
// filtri, lista dei preferiti, conto alla rovescia e consenso per le statistiche.
{
const DATI = __DATI__; // generato da strumenti/genera.mjs
const $ = (id) => document.getElementById(id);
const leggi = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

let timer;
const avviso = (testo) => {
  $("toast").textContent = testo; $("toast").hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $("toast").hidden = true; }, 2600);
};

/* ---------- Lista dei preferiti (stessa memoria del sito precedente) ---------- */
const CHIAVE = "tipenso-lista";
let salvati = [], lista = [], memoria = true; // "salvati" tiene anche i prodotti nascosti: se tornano, tornano nella lista
function rileggiLista() {
  if (memoria) { const v = leggi(CHIAVE); salvati = Array.isArray(v) ? v : []; }
  lista = salvati.filter((id) => DATI.ids.includes(id));
  $("n").textContent = lista.length;
}
let aggiornaIdee = () => {};
rileggiLista();
// La lista può cambiare in un'altra scheda, o prima di tornare indietro a questa pagina
addEventListener("storage", (e) => { if (!e.key || e.key === CHIAVE) { rileggiLista(); aggiornaIdee(); } });
addEventListener("pageshow", (e) => { if (e.persisted) { rileggiLista(); aggiornaIdee(); } });

/* ---------- Idee ---------- */
const griglia = $("grid");
if (griglia) {
  const home = document.body.dataset.home !== undefined;
  const PASSO = +griglia.dataset.passo;
  const schede = [...griglia.children].map((el) => ({
    el, id: el.id.slice(2), per: el.dataset.per.split(" "), prezzo: +el.dataset.prezzo, cuore: el.querySelector(".heart"),
  }));
  const titoloBase = $("title").textContent;
  const stato = { per: "", budget: "", vista: "", quante: PASSO }; // vista: "" | "mia" | "condivisa"
  let condivisa = [];
  const idee = (n) => (n === 1 ? "1 idea" : n + " idee");
  const giu = () => $("idee").scrollIntoView();

  // Se la fascia ha poche idee, aggiunge quelle dal prezzo più vicino: mai una pagina vuota
  function scegli() {
    if (stato.vista) {
      const ids = stato.vista === "mia" ? lista : condivisa;
      return { giuste: schede.filter((s) => ids.includes(s.id)), vicine: [] };
    }
    const base = schede.filter((s) => !stato.per || s.per.includes(stato.per));
    const b = DATI.budget.find((x) => x.id === stato.budget);
    if (!b) return { giuste: base, vicine: [] };
    const max = b.max ?? Infinity;
    const dentro = (s) => s.prezzo >= b.min && s.prezzo < max;
    const distanza = (s) => (s.prezzo < b.min ? b.min - s.prezzo : s.prezzo - max);
    const giuste = base.filter(dentro);
    const vicine = giuste.length >= 4 ? [] : base.filter((s) => !dentro(s)).sort((x, y) => distanza(x) - distanza(y)).slice(0, 6 - giuste.length);
    return { giuste, vicine };
  }

  function titolo() {
    if (stato.vista === "mia") return "La mia lista";
    if (stato.vista === "condivisa") return "Una lista per te";
    const p = DATI.per.find((x) => x.id === stato.per), b = DATI.budget.find((x) => x.id === stato.budget);
    if (!home) return [titoloBase, p && p.elenco[0].toLowerCase() + p.elenco.slice(1), b && b.elenco].filter(Boolean).join(", ");
    return p ? p.elenco + (b ? ", " + b.elenco : "") : b ? "Regali " + b.elenco : titoloBase;
  }

  function mostra() {
    const { giuste, vicine } = scegli(), tutte = [...giuste, ...vicine], viste = new Set(tutte.slice(0, stato.quante));
    tutte.forEach((s) => griglia.append(s.el));
    schede.forEach((s) => { s.el.hidden = !viste.has(s); s.cuore.setAttribute("aria-pressed", lista.includes(s.id)); });
    document.querySelectorAll("[data-filtro] [data-v]").forEach((b) => {
      b.setAttribute("aria-pressed", stato[b.closest("[data-filtro]").dataset.filtro] === b.dataset.v);
    });
    $("title").textContent = titolo();
    $("sub").textContent = stato.vista === "mia" ? (tutte.length === 1 ? "1 idea salvata" : tutte.length ? tutte.length + " idee salvate" : "")
      : !vicine.length ? idee(giuste.length)
      : giuste.length ? `${idee(giuste.length)} in questa fascia, più ${vicine.length} dal prezzo vicino`
      : "Niente in questa fascia: ecco le idee dal prezzo più vicino";
    $("empty").hidden = tutte.length > 0;
    const restano = tutte.length - stato.quante;
    $("more").hidden = restano <= 0;
    $("more").textContent = restano === 1 ? "Mostra un’altra idea" : `Mostra altre ${Math.min(PASSO, restano)}`;
    $("reset").hidden = !(stato.per || stato.budget || stato.vista);
    $("reset").textContent = stato.vista ? "Torna alle idee" : "Ricomincia";
    $("share").hidden = !(stato.vista === "mia" && lista.length);
    if ($("go")) $("go").textContent = stato.per || stato.budget ? (tutte.length === 1 ? "Vedi l’idea" : `Vedi le ${idee(tutte.length)}`) : "Mostrami le idee";
  }
  const imposta = (nuovo) => { Object.assign(stato, { per: "", budget: "", vista: "", quante: PASSO }, nuovo); mostra(); };
  const pulisciIndirizzo = () => { if (location.search || location.hash) history.replaceState(null, "", location.pathname); };

  document.querySelectorAll("[data-filtro]").forEach((gruppo) => {
    const chiave = gruppo.dataset.filtro;
    gruppo.querySelectorAll("a").forEach((a) => {
      a.setAttribute("role", "button");
      a.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); a.click(); } });
    });
    gruppo.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (!b || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (stato.vista) pulisciIndirizzo();
      imposta({ per: stato.per, budget: stato.budget, [chiave]: stato[chiave] === b.dataset.v ? "" : b.dataset.v });
    });
  });
  $("reset").addEventListener("click", () => { pulisciIndirizzo(); imposta({}); $("title").focus({ preventScroll: true }); });
  $("more").addEventListener("click", () => {
    const prima = stato.quante; stato.quante += PASSO; mostra();
    griglia.querySelectorAll(".card:not([hidden])")[prima]?.querySelector("a").focus({ preventScroll: true });
  });
  griglia.addEventListener("click", (e) => {
    const cuore = e.target.closest(".heart");
    if (!cuore) return;
    const id = cuore.closest(".card").id.slice(2), aggiungi = cuore.getAttribute("aria-pressed") !== "true";
    rileggiLista();
    salvati = salvati.filter((x) => x !== id).concat(aggiungi ? id : []);
    memoria = scrivi(CHIAVE, salvati);
    rileggiLista();
    cuore.setAttribute("aria-pressed", aggiungi);
    avviso(aggiungi ? "Salvato nella lista" : "Tolto dalla lista");
    if (stato.vista === "mia") mostra();
  });
  $("share").addEventListener("click", () => {
    const url = location.origin + "/?lista=" + lista.join(",");
    if (navigator.share) navigator.share({ title: "La mia lista su Ti penso", url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => avviso("Link della lista copiato"), () => avviso(url));
    else avviso(url);
  });

  // Indirizzi: #lista apre la propria lista; ?lista=, ?per=, ?budget= e #p-... arrivano anche dai link del vecchio sito
  function daIndirizzo() {
    const q = new URLSearchParams(location.search), h = location.hash.slice(1);
    if (home && (h === "privacy" || h === "cookie")) { location.replace("/" + h); return; }
    condivisa = (q.get("lista") || "").split(",").filter((id) => DATI.ids.includes(id));
    if (home && h === "lista") { imposta({ vista: "mia" }); giu(); return; }
    if (home && condivisa.length) { imposta({ vista: "condivisa", quante: 99 }); giu(); return; }
    if (h.startsWith("p-") && schede.some((s) => "p-" + s.id === h)) { imposta({ quante: 999 }); $(h).scrollIntoView(); return; }
    const per = q.get("per") === "inverno" ? "fuori" : q.get("per"), budget = q.get("budget");
    imposta({ per: home && DATI.per.some((x) => x.id === per) ? per : "", budget: home && DATI.budget.some((x) => x.id === budget) ? budget : "" });
  }
  addEventListener("hashchange", () => { if (/^#(lista|privacy|cookie|p-.+)$/.test(location.hash)) daIndirizzo(); });
  daIndirizzo();
  aggiornaIdee = mostra;
}

/* ---------- Prossima ricorrenza: calcolata sul giorno di chi visita ---------- */
if ($("later")) {
  const ora = new Date(), oggi = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate());
  const nellAnno = (quando, anno) => {
    if (/^\d\d-\d\d$/.test(quando)) return new Date(anno, +quando.slice(0, 2) - 1, +quando.slice(3));
    return new Date(anno, 4, 8 + ((7 - new Date(anno, 4, 1).getDay()) % 7)); // seconda domenica di maggio
  };
  const voci = [...$("later").children].map((el) => {
    let data = nellAnno(el.dataset.quando, oggi.getFullYear());
    if (data < oggi) data = nellAnno(el.dataset.quando, oggi.getFullYear() + 1);
    el.querySelector("span").textContent = data.toLocaleDateString("it-IT", { day: "numeric", month: "long" });
    return { el, data, nome: el.querySelector("b").textContent, giorni: Math.round((data - oggi) / 864e5) };
  }).sort((a, b) => a.data - b.data);
  voci.forEach((v) => $("later").append(v.el));
  const [prima] = voci;
  prima.el.hidden = true;
  $("days").textContent = prima.giorni || "Oggi";
  $("when").textContent = prima.giorni ? `${prima.giorni === 1 ? "giorno" : "giorni"} ${prima.el.dataset.mancano}, ${prima.el.querySelector("span").textContent}` : prima.nome;
  $("occ").textContent = prima.el.dataset.elenco.replace(/^i/, "I");
  $("occ").href = prima.el.querySelector("a").getAttribute("href");
  $("next").hidden = false;
}

/* ---------- Statistiche: Google Analytics parte solo dopo "Accetta" ---------- */
const CONSENSO = "tipenso-cookie-consenso";
const consenso = () => { const c = leggi(CONSENSO); return c && c.version === DATI.versioneConsenso ? c : null; };
function avviaStatistiche() {
  if (!DATI.analytics || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtag("js", new Date());
  gtag("config", DATI.analytics, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(DATI.analytics);
  document.head.append(s);
}
function cancellaCookie() {
  const h = location.hostname;
  document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => /^_ga/.test(n)).forEach((n) => {
    ["", h, "." + h, "." + h.replace(/^www\./, "")].forEach((d) => { document.cookie = n + "=; Max-Age=0; path=/" + (d ? "; domain=" + d : ""); });
  });
}
function decidi(si) {
  const prima = consenso();
  scrivi(CONSENSO, { version: DATI.versioneConsenso, analytics: si, date: new Date().toISOString().slice(0, 10) });
  $("cookie").hidden = true;
  if (si) avviaStatistiche();
  else if (prima?.analytics) { cancellaCookie(); location.reload(); }
}
if (consenso()?.analytics) avviaStatistiche();
if (!consenso()) $("cookie").hidden = false;
$("si").addEventListener("click", () => decidi(true));
$("no").addEventListener("click", () => decidi(false));
$("chiudi").addEventListener("click", () => { if (consenso()) $("cookie").hidden = true; else decidi(false); });
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-preferenze]")) { $("cookie").hidden = false; $("si").focus(); }
  const link = e.target.closest('a[rel~="sponsored"]');
  if (link && window.gtag) gtag("event", "clic_amazon", { prodotto: link.closest(".card").querySelector("h3").textContent.slice(0, 100) });
});
}

// Genera tutto il sito nella cartella "dist" a partire da dati/ e sorgenti/.
// Vercel lo lancia da solo a ogni modifica. In locale: node strumenti/genera.mjs
// Se un prodotto ha un errore la generazione si ferma e online resta la versione precedente.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import DISEGNI from "../sorgenti/disegni.js";

const RADICE = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(RADICE, "dist");
const leggi = (f) => readFileSync(join(RADICE, f), "utf8");
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ferma = (righe) => { console.error("\n❌ Sito non generato. Da sistemare:\n- " + righe.join("\n- ") + "\n"); process.exit(1); };

function leggiJson(file) {
  try { return JSON.parse(leggi(file)); } catch (e) {
    return ferma([`${file} non è scritto correttamente (spesso è una virgola o una virgoletta di troppo o mancante): ${e.message}`]);
  }
}
const SITO = leggiJson("dati/sito.json");
const TUTTI = leggiJson("dati/prodotti.json");
const PRODOTTI = TUTTI.filter((p) => p.mostra);

/* ---------- Controlli ---------- */
const errori = [], avvisi = [];
const visti = new Map(), link = new Map();
const oggi = new Date();
TUTTI.forEach((p, i) => {
  const chi = p.nome || p.id || `prodotto n. ${i + 1}`;
  const no = (t) => errori.push(`${chi}: ${t}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id || "")) no(`"id" mancante o non valido: solo minuscole, numeri e trattini`);
  if (visti.has(p.id)) no(`"id" ${p.id} già usato da ${visti.get(p.id)}`);
  visti.set(p.id, chi);
  if (typeof p.mostra !== "boolean") no(`"mostra" deve essere true o false, senza virgolette`);
  if (!p.mostra) return;
  if (!p.nome) no(`manca "nome"`);
  if (!p.perche) no(`manca "perche"`);
  if (typeof p.prezzo !== "number" || !(p.prezzo > 0)) no(`"prezzo" deve essere un numero col punto e senza virgolette, es. 49.99`);
  if (!Array.isArray(p.per) || !p.per.length) no(`"per" è vuoto`);
  else p.per.forEach((x) => { if (!SITO.per.some((g) => g.id === x)) no(`"per" contiene "${x}": usa ${SITO.per.map((g) => g.id).join(", ")}`); });
  if (!Array.isArray(p.occasioni)) no(`"occasioni" deve essere un elenco, anche vuoto: []`);
  else p.occasioni.forEach((x) => { if (!SITO.occasioni.some((g) => g.id === x)) no(`"occasioni" contiene "${x}": usa ${SITO.occasioni.map((g) => g.id).join(", ")}`); });
  if (!/^https:\/\/\S+$/.test(p.link || "")) no(`"link" mancante o con spazi`);
  else if (link.has(p.link)) no(`stesso link di ${link.get(p.link)}`);
  link.set(p.link, chi);
  if (p.foto && !/^https:\/\/\S+$/.test(p.foto)) no(`"foto" non è un indirizzo valido (lascia "" per usare solo il disegno)`);
  if (!Object.hasOwn(DISEGNI, p.disegno)) no(`"disegno" ${p.disegno} non esiste: usa ${Object.keys(DISEGNI).join(", ")}`);
  const giorno = /^\d{4}-\d\d-\d\d$/.test(p.controllato || "") ? new Date(p.controllato + "T12:00:00Z") : NaN;
  if (isNaN(giorno)) no(`"controllato" deve essere una data come 2026-12-28`);
});
if (!PRODOTTI.length) errori.push("nessun prodotto con \"mostra\": true");
if (errori.length) ferma(errori);

const vecchi = PRODOTTI.filter((p) => (oggi - new Date(p.controllato + "T12:00:00Z")) / 864e5 > SITO.avvisaPrezziDopoGiorni);
if (vecchi.length) avvisi.push(`${vecchi.length} prezzi non controllati da più di ${SITO.avvisaPrezziDopoGiorni} giorni: ${vecchi.slice(0, 5).map((p) => p.nome).join(", ")}${vecchi.length > 5 ? "…" : ""}`);

SITO.occasioni.forEach((o) => {
  const ok = o.domanda === "budget" || (Array.isArray(o.domanda) && o.domanda.every((x) => SITO.per.some((g) => g.id === x)));
  if (!ok) ferma([`dati/sito.json, ${o.nome}: "domanda" deve essere "budget" oppure un elenco tra ${SITO.per.map((g) => g.id).join(", ")}`]);
});

/* ---------- Pezzi comuni ---------- */
const BASE = SITO.indirizzo;
const CSS = leggi("sorgenti/stile.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*/g, "\n").replace(/\n+/g, "\n").trim();
const JS = leggi("sorgenti/app.js").replace("__DATI__", () => JSON.stringify({
  ids: PRODOTTI.map((p) => p.id),
  per: SITO.per.map(({ id, elenco }) => ({ id, elenco })),
  budget: SITO.budget.map(({ id, elenco, min, max }) => ({ id, elenco, min, max })),
  analytics: SITO.analytics, versioneConsenso: SITO.versioneConsenso,
}).replace(/</g, "\\u003c")).trim();
const FIOCCO = leggi("sorgenti/fiocco.svg").trim();
const CUORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S2.500 14.500 2.500 8.500A4.800 4.800 0 0 1 12 6.700a4.800 4.800 0 0 1 9.500 1.800C21.500 14.500 12 20.500 12 20.500z"/></svg>';
const fascia = (p) => SITO.budget.find((b) => p.prezzo >= b.min && p.prezzo < (b.max ?? Infinity));
const data = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const idee = (n) => (n === 1 ? "1 idea" : n + " idee");
const voce = (p) => `<li><a href="/${p.pagina ?? p.id}">${esc(p.voce).replace(/ €/g, "\u00a0€")}</a></li>`;

const PIEDE = `<footer><div class="in">
<nav aria-label="Tutte le pagine">
<div><h2>Per chi</h2><ul>${SITO.per.map((x) => voce({ ...x, voce: x.h1 })).join("")}</ul></div>
<div><h2>Budget</h2><ul>${SITO.budget.map((x) => voce({ ...x, voce: x.h1 })).join("")}</ul></div>
<div><h2>Occasioni</h2><ul>${SITO.occasioni.map((x) => voce({ ...x, voce: x.nome })).join("")}</ul></div>
<div><h2>Informazioni</h2><ul><li><a href="/come-funziona">Come funziona</a></li><li><a href="/privacy">Privacy</a></li><li><a href="/cookie">Cookie</a></li><li><button type="button" data-preferenze>Preferenze cookie</button></li></ul></div>
</nav>
<p>In qualità di Affiliato Amazon, ricevo un guadagno dagli acquisti idonei. Ti penso è una vetrina indipendente e non è un negozio di Amazon. Amazon e il logo Amazon sono marchi di Amazon.com, Inc. o delle sue società affiliate.</p>
</div></footer>
<div class="toast" id="toast" role="status" hidden></div>
<section class="cookie" id="cookie" aria-label="Cookie e statistiche" hidden>
<button class="x" id="chiudi" type="button" aria-label="Chiudi e rifiuta le statistiche">×</button>
<p>Possiamo contare le visite con Google Analytics? Parte solo se accetti e puoi cambiare idea quando vuoi. <a href="/cookie">Cookie</a> e <a href="/privacy">privacy</a></p>
<div><button id="si" type="button">Accetta</button><button id="no" type="button">Rifiuta</button></div>
</section>`;

function scheda(p, i, quante, subito) {
  const foto = p.foto ? `<img src="${esc(p.foto)}" alt="${esc(p.nome)}" width="600" height="600"${i < subito ? "" : ' loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
  return `<article class="card" id="p-${p.id}" data-per="${p.per.join(" ")}" data-prezzo="${p.prezzo}"${i < quante ? "" : " hidden"}><div class="pic"><svg aria-hidden="true"><use href="#d-${p.disegno}"/></svg>${foto}</div><div class="txt"><h3>${esc(p.nome)}</h3><p>${esc(p.perche)}</p><div class="row"><span class="price">${esc(fascia(p).etichetta)}</span><a class="buy" href="${esc(p.link)}" target="_blank" rel="sponsored nofollow noopener" aria-label="Vedi su Amazon: ${esc(p.nome)}">Vedi su Amazon</a></div></div><button class="heart" type="button" aria-pressed="false" aria-label="Salva nella lista: ${esc(p.nome)}">${CUORE}</button></article>`;
}

// Le domande del cartellino. Nella home sono anche link alle pagine, così funzionano senza JavaScript.
function domanda(titolo, chiave, voci, comeLink) {
  return `<fieldset><legend>${titolo}</legend><div class="chips" data-filtro="${chiave}">${voci.map((v) => comeLink
    ? `<a href="/${v.pagina}" data-v="${v.id}">${esc(v.etichetta)}</a>`
    : `<button type="button" data-v="${v.id}" aria-pressed="false">${esc(v.etichetta)}</button>`).join("")}</div></fieldset>`;
}

function elenco(lista, titolo, quante, subito) {
  const usati = [...new Set(lista.map((p) => p.disegno))];
  const meno = lista.reduce((m, p) => (p.controllato < m ? p.controllato : m), lista[0].controllato);
  const restano = lista.length - quante;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${usati.map((d) => `<symbol id="d-${d}" viewBox="0 0 100 100">${DISEGNI[d]}</symbol>`).join("")}</svg>
<section class="ideas" id="idee" aria-labelledby="title"><div class="in">
<div class="top"><div><h2 id="title" tabindex="-1">${esc(titolo)}</h2><p id="sub" aria-live="polite">${idee(lista.length)}</p></div><div class="acts"><button class="link" id="share" type="button" hidden>Condividi la lista</button><button class="link" id="reset" type="button" hidden>Ricomincia</button></div></div>
<p class="empty" id="empty" hidden>La lista è vuota. Tocca il cuore su un regalo per salvarlo qui.</p>
<div class="grid" id="grid" data-passo="${quante}">
${lista.map((p, i) => scheda(p, i, quante, subito)).join("\n")}
</div>
<button class="more" id="more" type="button"${restano > 0 ? "" : " hidden"}>Mostra altre ${Math.min(quante, Math.max(restano, 0))}</button>
<p class="note">Fasce di prezzo indicative, controllate il ${data(meno)}: prezzo e disponibilità aggiornati sono su Amazon. Se compri dai nostri link riceviamo una piccola commissione, per te il prezzo non cambia.</p>
</div></section>`;
}

function pagina({ percorso, titolo, descrizione, h1, testo = "", cartellino = "", corpo, colori, home, noindex, dati = [] }) {
  const url = BASE + percorso;
  const stile = colori ? ` style="--carta:${colori.carta};--ribbon:${colori.nastro};--ribbon-2:${colori.nastroScuro}"` : "";
  const grafo = noindex ? "" : `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [
    ...(home ? [{ "@type": "Organization", "@id": BASE + "#organization", name: SITO.nome, url: BASE, logo: BASE + "icone/icona-512.png" },
      { "@type": "WebSite", "@id": BASE + "#website", name: SITO.nome, url: BASE, inLanguage: "it-IT", publisher: { "@id": BASE + "#organization" } }]
      : [{ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: SITO.nome, item: BASE }, { "@type": "ListItem", position: 2, name: h1, item: url }] }]),
    ...dati] }).replace(/</g, "\\u003c")}</script>`;
  return `<!DOCTYPE html>
<html lang="it"${stile}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descrizione)}">
${noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITO.nome)}">
<meta property="og:locale" content="it_IT">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descrizione)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${BASE}img/og-tipenso-2.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Ti penso: trova un regalo in due tocchi">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="${colori?.carta ?? "#ffc825"}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#3b1527" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icone/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/font/gabarito-1.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS}</style>
<noscript><style>.card[hidden]{display:flex!important}.more,.heart,button[data-preferenze],fieldset:has(button){display:none!important}</style></noscript>
${grafo}
</head>
<body${home ? " data-home" : ""}>
<a class="skip" href="#idee">Vai al contenuto</a>
<header><div class="in"><a class="logo" href="/">Ti penso</a><a class="mine" href="/#lista"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21S2 14.600 2 8.300A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.300C22 14.600 12 21 12 21z"/></svg>La mia lista <span id="n">0</span></a></div></header>
<main>
<div class="gift${cartellino ? "" : " basso"}">
<i class="h"></i><i class="v"></i>
${FIOCCO}
<div class="in">
<div class="hero"><h1>${esc(h1)}</h1>${testo ? `<p class="lead">${esc(testo)}</p>` : ""}${cartellino ? `<div class="tag">${cartellino}</div>` : ""}</div>
</div></div>
${corpo}
</main>
${PIEDE}
<script>${JS}</script>
</body>
</html>
`;
}

/* ---------- Pagine ---------- */
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
cpSync(join(RADICE, "statici"), DIST, { recursive: true });
const pesi = [], mappa = [];
function scrivi(nome, html, inMappa = true) {
  writeFileSync(join(DIST, nome + ".html"), html);
  pesi.push([nome, html.length, gzipSync(html).length]);
  if (inMappa) mappa.push(nome === "index" ? "" : nome);
}
const comeElenco = (lista, url) => ({ "@type": "ItemList", numberOfItems: lista.length, itemListElement: lista.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nome, url: url + "#p-" + p.id })) });

const quandoTesto = (q) => (/^\d\d-\d\d$/.test(q) ? new Date(`2000-${q}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "UTC" }) : q);
const RICORRENZE = `<section class="dates" aria-label="Prossime ricorrenze"><div class="in">
<div class="next" id="next" hidden><span class="big" id="days"></span><p id="when"></p><a id="occ" href="/${SITO.occasioni[0].id}">Idee per la prossima ricorrenza</a></div>
<ul id="later">${SITO.occasioni.map((o) => `<li data-quando="${esc(o.quando)}" data-mancano="${esc(o.mancano)}" data-elenco="${esc(o.elenco)}"><a href="/${o.id}"><b>${esc(o.nome)}</b><span>${esc(quandoTesto(o.quando))}</span></a></li>`).join("")}</ul>
</div></section>`;

scrivi("index", pagina({
  percorso: "", home: true, ...SITO.home,
  cartellino: domanda("Per chi è?", "per", SITO.per, true) + domanda("Quanto vuoi spendere?", "budget", SITO.budget, true) + '<a class="go" id="go" href="#idee">Mostrami le idee</a>',
  corpo: elenco(PRODOTTI, SITO.home.elenco, 6, 0) + RICORRENZE,
  dati: [comeElenco(PRODOTTI, BASE)],
}));

function paginaRegali(voce, percorso, lista, cartellino, colori) {
  if (!lista.length) { avvisi.push(`pagina ${percorso} non creata: nessun prodotto`); return; }
  if (lista.length < 4) avvisi.push(`pagina ${percorso}: solo ${idee(lista.length)}`);
  scrivi(percorso, pagina({ ...voce, percorso, cartellino, colori, corpo: elenco(lista, voce.elenco[0].toUpperCase() + voce.elenco.slice(1), 12, 2), dati: [comeElenco(lista, BASE + percorso)] }));
}
const QUANTO = domanda("Quanto vuoi spendere?", "budget", SITO.budget);
const PER_CHI = (lista, solo) => domanda("Per chi è?", "per", SITO.per.filter((g) => (!solo || solo.includes(g.id)) && lista.some((p) => p.per.includes(g.id))));
SITO.per.forEach((g) => paginaRegali(g, g.pagina, PRODOTTI.filter((p) => p.per.includes(g.id)), QUANTO));
SITO.budget.forEach((b) => { const l = PRODOTTI.filter((p) => fascia(p) === b); paginaRegali(b, b.pagina, l, PER_CHI(l)); });
SITO.occasioni.forEach((o) => { const l = PRODOTTI.filter((p) => p.occasioni.includes(o.id)); paginaRegali(o, o.id, l, o.domanda === "budget" ? QUANTO : PER_CHI(l, o.domanda), o); });

const testo = (nome) => `<div class="text" id="idee"><div class="in">${leggi(`sorgenti/testi/${nome}.html`).replace(/\{\{(\w+)\}\}/g, (_, k) => { if (SITO[k] === undefined) ferma([`sorgenti/testi/${nome}.html usa {{${k}}}, che non c'è in dati/sito.json`]); return esc(SITO[k]); })}</div></div>`;
scrivi("come-funziona", pagina({ percorso: "come-funziona", titolo: "Come funziona Ti penso", descrizione: "Come scegliamo le idee regalo, come funzionano i prezzi, i link affiliati e la lista dei preferiti di Ti penso.", h1: "Come funziona", corpo: testo("come-funziona") }));
scrivi("privacy", pagina({ percorso: "privacy", titolo: "Informativa sulla privacy | Ti penso", descrizione: "Quali dati vengono trattati quando visiti Ti penso e quali sono i tuoi diritti.", h1: "Informativa sulla privacy", corpo: testo("privacy") }));
scrivi("cookie", pagina({ percorso: "cookie", titolo: "Cookie policy | Ti penso", descrizione: "Quali cookie usa Ti penso e come cambiare la tua scelta sulle statistiche.", h1: "Cookie policy", corpo: testo("cookie") }));
scrivi("404", pagina({ percorso: "404", noindex: true, titolo: "Pagina non trovata | Ti penso", descrizione: "", h1: "Questa pagina non c’è", testo: "Le idee regalo però sono tutte qui.", corpo: '<div class="text" id="idee"><div class="in"><a class="go" href="/" style="max-width:320px">Trova un regalo</a></div></div>' }), false);

writeFileSync(join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${mappa.map((u) => `  <url><loc>${BASE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);

/* ---------- Riepilogo ---------- */
const kb = (n) => (n / 1024).toFixed(0) + " KB";
console.log(`✅ ${pesi.length} pagine, ${PRODOTTI.length} prodotti mostrati su ${TUTTI.length}. Home ${kb(pesi[0][2])} compressa, pagina più pesante ${kb(Math.max(...pesi.map((p) => p[2])))}.`);
avvisi.forEach((a) => console.warn("⚠️  " + a));

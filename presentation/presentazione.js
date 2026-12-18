/* La presentazione: un mazzo che scorre, e un telefono solo che passa da un lato all'altro.
   Il prototipo dentro il telefono è vivo: si clicca e si naviga durante il discorso. */

/* Da dove si prende il prototipo. Di default è il repo stesso, una cartella sopra: così la
   presentazione gira in locale con tutto dentro, compreso quello che non è ancora online.
   Con ?proto=... si punta altrove, per esempio alla copia pubblicata. */
const PROTOTIPO = new URLSearchParams(location.search).get("proto") || "../";

const stage = document.querySelector(".stage");
const mazzo = document.querySelector(".mazzo");
const lastre = [...document.querySelectorAll(".lastra")];
const schermo = document.querySelector(".telefono__schermo");
const splash = document.querySelector(".telefono__splash");
const torna = document.querySelector(".telefono__torna");
const apri = document.querySelector(".apri");
const chiudi = document.querySelector(".telefono__chiudi");
// Su schermo stretto il prototipo è uno schermo che si apre, non un riquadro accanto al testo.
const stretto = matchMedia("(max-width: 1100px)");
const pallini = document.querySelector(".pallini");
const prima = document.querySelector(".prima");

let attiva = -1;

function carica(schermata) {
  if (!schermata) return;
  // Confronto sull'indirizzo pieno: così un ritorno alla stessa schermata non la ricarica
  // mentre la persona ci sta dentro.
  const indirizzo = new URL(PROTOTIPO + schermata, location.href).href;
  if (schermo.src !== indirizzo) schermo.src = indirizzo;
}

function vaiA(i, comportamento = "smooth") {
  lastre[Math.max(0, Math.min(i, lastre.length - 1))].scrollIntoView({ behavior: comportamento });
}

function attiva_(i) {
  if (i === attiva) return;
  attiva = i;
  const lastra = lastre[i];
  lastre.forEach((l, n) => l.classList.toggle("viva", n === i));
  stage.dataset.phone = lastra.dataset.phone || "right";
  // Cambiando capitolo lo schermo aperto si chiude: il capitolo nuovo si legge, non si guarda.
  stage.classList.remove("telefono-aperto");
  // Una ferma sopra il prototipo vivo, solo dove la lastra la chiede: la copertina, non il resto.
  splash.hidden = !lastra.dataset.splash;
  if (lastra.dataset.splash) splash.src = lastra.dataset.splash;
  carica(lastra.dataset.screen);
  [...pallini.children].forEach((b, n) => b.setAttribute("aria-current", String(n === i)));
}

/* I pallini: durante il discorso servono per saltare a un capitolo senza scorrere. */
lastre.forEach((lastra, i) => {
  const b = document.createElement("button");
  b.type = "button";
  const titolo = lastra.querySelector(".titolone");
  b.setAttribute("aria-label", `Capitolo ${i + 1}: ${titolo ? titolo.textContent.trim() : ""}`);
  b.addEventListener("click", () => vaiA(i));
  pallini.append(b);
});

/* Quale lastra è in campo: da lì il lato del telefono e la schermata da caricare. */
const osservatore = new IntersectionObserver(
  (voci) => {
    for (const voce of voci) if (voce.isIntersecting) attiva_(lastre.indexOf(voce.target));
  },
  { root: mazzo, threshold: 0.55 }
);
lastre.forEach((l) => osservatore.observe(l));

/* I bottoni dentro il testo portano il telefono su una schermata precisa: sono le scorciatoie
   che servono mentre si parla, per non cercarla a mano davanti a tutti. */
document.addEventListener("click", (e) => {
  const vaiSchermata = e.target.closest("[data-screen]");
  if (vaiSchermata && vaiSchermata.tagName === "BUTTON") {
    carica(vaiSchermata.dataset.screen);
    // Su schermo stretto una scorciatoia che non apre niente sembra un bottone rotto.
    if (stretto.matches) stage.classList.add("telefono-aperto");
  }

  const vediPrima = e.target.closest("[data-prima]");
  if (vediPrima) {
    prima.querySelector("img").src = vediPrima.dataset.prima;
    // Uno screenshot senza didascalia, in presentazione, è una domanda dalla commissione.
    prima.querySelector(".prima__nota").textContent = vediPrima.dataset.nota || "";
    prima.showModal();
  }
});
prima.addEventListener("click", (e) => { if (e.target === prima || e.target.closest(".prima__chiudi")) prima.close(); });

apri.addEventListener("click", () => stage.classList.add("telefono-aperto"));
chiudi.addEventListener("click", () => stage.classList.remove("telefono-aperto"));

torna.addEventListener("click", () => {
  schermo.src = "about:blank";
  carica(lastre[attiva].dataset.screen);
});

/* Le frecce: con il trackpad, davanti a una stanza, si sbaglia capitolo. */
addEventListener("keydown", (e) => {
  if (prima.open) return;
  if (e.key === "Escape" && stage.classList.contains("telefono-aperto")) {
    stage.classList.remove("telefono-aperto");
    return;
  }
  if (stage.classList.contains("telefono-aperto")) return;
  const dentroIlTelefono = document.activeElement === schermo;
  if (dentroIlTelefono) return;
  const avanti = ["ArrowDown", "ArrowRight", "PageDown", " "];
  const indietro = ["ArrowUp", "ArrowLeft", "PageUp"];
  if (avanti.includes(e.key)) { e.preventDefault(); vaiA(attiva + 1); }
  else if (indietro.includes(e.key)) { e.preventDefault(); vaiA(attiva - 1); }
  else if (e.key === "Home") { e.preventDefault(); vaiA(0); }
  else if (e.key === "End") { e.preventDefault(); vaiA(lastre.length - 1); }
});

attiva_(0);
mazzo.focus();

/* Verifica: ogni lastra sa da che parte sta il telefono, le schermate che chiede esistono come
   indirizzi, e le immagini del "com'è oggi" sono scritte come percorsi di file. */
(function controlla() {
  const lati = new Set(["left", "right", "hidden"]);
  for (const [i, lastra] of lastre.entries()) {
    const lato = lastra.dataset.phone || "right";
    if (!lati.has(lato)) console.error(`presentazione: la lastra ${i} chiede il telefono a "${lato}"`);
    if (lato !== "hidden" && !lastra.dataset.screen) {
      console.error(`presentazione: la lastra ${i} mostra il telefono ma non dice quale schermata`);
    }
    if (lastra.dataset.splash && !/\.(png|jpg|jpeg|webp)$/i.test(lastra.dataset.splash)) {
      console.error(`presentazione: la lastra ${i} chiede uno splash che non è un'immagine: ${lastra.dataset.splash}`);
    }
  }
  for (const b of document.querySelectorAll("button[data-screen]")) {
    try { new URL(PROTOTIPO + b.dataset.screen, location.href); }
    catch { console.error(`presentazione: schermata illeggibile "${b.dataset.screen}"`); }
  }
  for (const b of document.querySelectorAll("[data-prima]")) {
    if (!/\.(png|jpg|jpeg|webp)$/i.test(b.dataset.prima)) {
      console.error(`presentazione: "com'è oggi" non è un'immagine: ${b.dataset.prima}`);
    }
    if (!b.dataset.nota) console.error(`presentazione: manca la didascalia di ${b.dataset.prima}`);
  }
  if (lastre.length !== pallini.children.length) console.error("presentazione: pallini e lastre non coincidono");
  // Su schermo stretto il prototipo si raggiunge solo da questi tre: se mancano, non si raggiunge.
  for (const [nome, el] of [["apri", apri], ["chiudi", chiudi], ["torna", torna]]) {
    if (!el) console.error(`presentazione: manca il bottone "${nome}"`);
  }
})();

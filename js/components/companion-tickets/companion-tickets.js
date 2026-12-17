/* <companion-tickets> — U14 of knowledge-base/specs/companion-ticket-transfer.md.

   One person pays for the people travelling with them, and each of those people ends up
   holding their own valid ticket. Reads MOCK_COMPANIONS (data/companion-tickets.js) and
   MOCK_FARE_RULES (data/fare-rules.js).

   The payment itself is out of scope (README §9 · foundation.md §1): pressing the button
   renders the state after a payment that has gone through, and no payment means is
   designed here.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file. Shadow DOM,
   the choice spec 00 leaves to the first component; custom properties cross the boundary,
   so the global tokens still apply (R04) and no raw value is written here.
   Vanilla, no library, no build step (foundation.md §2). */

const COMPANION_LABELS = {
  intro: (type) => `Paghi tu, e ognuno riceve il suo ${type.toLowerCase()}.`,
  recipientPrefix: "Il biglietto arriva su",
  noTicket: "Nessun biglietto",
  addContact: "Aggiungi un recapito",
  saveContact: "Salva",
  others: "Altri biglietti",
  othersNote: "Per chi non è in elenco, senza nome.",
  more: "Un biglietto in più",
  fewer: "Un biglietto in meno",
  contactOf: (n) => `Dove arriva il biglietto ${n}`,
  contact: "Dove arriva il biglietto",
  contactHint: "Telefono o email",
  contactWrong: "Scrivi un numero di telefono o un'email.",
  beforePaying: "Per chi non ha un recapito non viene emesso nulla e non paghi nulla.",
  limit: (max) => `Le regole tariffarie permettono di pagare per ${max} persone alla volta. Togline una per continuare.`,
  price: (cents) => `€ ${(cents / 100).toFixed(2).replace(".", ",")}`,
  pay: (n, price) => `Paga ${n === 1 ? "1 biglietto" : `${n} biglietti`} · ${price}`,
  payNone: "Scegli per chi pagare",
  issuedTitle: "Biglietti emessi",
  issuedIntro: "Ognuno usa il suo biglietto dal proprio telefono: nessuno paga di nuovo al tornello.",
  issuedOther: (n) => `Altro biglietto ${n}`,
  delivered: (where) => `Consegnato su ${where}`,
  notDelivered: (where) => `Non consegnato su ${where}`,
  notDeliveredNote: "Il biglietto è emesso ma non è arrivato. Riprova, o cambia il recapito.",
  retry: "Riprova la consegna",
  again: "Paga per altre persone",
  validFor: "Valido"
};

/* Un recapito a cui un biglietto può arrivare: un'email o un numero di telefono. */
function isContact(text) {
  const value = text.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || (/^\+?[\d\s.-]+$/.test(value) && value.replace(/\D/g, "").length >= 8);
}

// Un numero non si spezza su due righe.
const unbroken = (text) => text.replaceAll(" ", " ");

class CompanionTickets extends HTMLElement {
  connectedCallback() {
    this.companions = MOCK_COMPANIONS.map((c) => ({ ...c }));
    this.ticket = MOCK_FARE_RULES.companionTicket;
    this.max = MOCK_FARE_RULES.maxCompanionsPerPayment;
    this.start();
    this.attachShadow({ mode: "open" });
    this.render();
  }

  /* Nessuno è scelto in partenza: un pagamento pronto che nessuno ha chiesto è un costo a sorpresa. */
  start() {
    this.paid = null;
    this.selected = new Set();
    // I biglietti per chi non è in elenco: senza nome, ognuno con il suo recapito (U14).
    this.others = [];
    this.adding = null;
  }

  get count() {
    return this.selected.size + this.others.length;
  }

  get overLimit() {
    return this.max !== null && this.count > this.max;
  }

  toggle(name) {
    if (this.selected.has(name)) this.selected.delete(name);
    else this.selected.add(name);
    this.render();
    this.focusOn(`[data-name="${name}"]`);
  }

  step(by) {
    if (by > 0) this.others.push("");
    else this.others.pop();
    this.render();
    // Aggiunto un biglietto si scrive dove va; toltone uno si resta sul pulsante, se c'è ancora.
    if (by > 0) this.focusOn(`[data-other="${this.others.length - 1}"]`);
    else this.focusOn(this.others.length ? "[data-step='-1']" : "[data-step='1']");
  }

  focusOn(selector) {
    this.shadowRoot.querySelector(selector)?.focus();
  }

  pay() {
    if (this.count === 0 || this.overLimit) return;
    // No ticket without a recipient: the fields still to be filled are asked for before paying.
    const missing = this.others.findIndex((contact) => !isContact(contact));
    if (missing !== -1) {
      this.shadowRoot.querySelectorAll("[data-other]").forEach((input) => this.checkField(input));
      this.focusOn(`[data-other="${missing}"]`);
      return;
    }
    this.paid = [
      ...this.companions.filter((c) => c.canReceive && this.selected.has(c.name)),
      ...this.others.map((contact, i) => ({ name: COMPANION_LABELS.issuedOther(i + 1), recipient: contact.trim() }))
    ];
    this.render();
    this.toTop();
  }

  retry(index, contact) {
    this.paid[index] = { ...this.paid[index], recipient: contact.trim(), deliveryFails: false };
    this.render();
    const card = this.shadowRoot.querySelectorAll(".ticket")[index].querySelector(".name");
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
  }

  reset() {
    this.start();
    this.render();
    this.toTop();
  }

  /* La schermata è un'altra: si ricomincia dall'alto, anche con la tastiera. */
  toTop() {
    const first = this.shadowRoot.querySelector("h2, .muted");
    first.tabIndex = -1;
    first.focus({ preventScroll: true });
    this.scrollIntoView({ block: "start" });
  }

  el(tag, className, text = "") {
    return Object.assign(document.createElement(tag), { className, textContent: text });
  }

  button(className, text, onClick) {
    const button = this.el("button", className, text);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  }

  /* Un campo per il recapito, con il suo errore sotto quando serve. */
  field(label, value) {
    const box = this.el("label", "field");
    const input = this.el("input", "");
    input.type = "text";
    input.value = value;
    input.placeholder = COMPANION_LABELS.contactHint;
    input.autocomplete = "off";
    const wrong = this.el("span", "sub sub--warn", "");
    wrong.setAttribute("role", "alert");
    // L'errore se ne va mentre si corregge.
    input.addEventListener("input", () => { if (isContact(input.value)) this.checkField(input); });
    box.append(this.el("span", "sub", label), input, wrong);
    return { box, input };
  }

  checkField(input) {
    const ok = isContact(input.value);
    input.setAttribute("aria-invalid", String(!ok));
    input.nextElementSibling.textContent = ok ? "" : COMPANION_LABELS.contactWrong;
    return ok;
  }

  render() {
    this.shadowRoot.replaceChildren(this.styleTag(), this.paid ? this.issuedView() : this.selectView());
  }

  personRow(c) {
    const L = COMPANION_LABELS;
    const li = this.el("li", "row" + (c.canReceive ? "" : " row--blocked"));
    const check = this.el("input", "");
    check.type = "checkbox";
    check.checked = this.selected.has(c.name);
    check.disabled = !c.canReceive;
    check.dataset.name = c.name;
    check.id = `pick-${c.name.replace(/\s+/g, "-")}`;
    check.addEventListener("change", () => this.toggle(c.name));

    const label = this.el("label", "row__label");
    label.setAttribute("for", check.id);
    label.append(
      this.el("span", "name", `${c.name} · ${c.relation}`),
      c.canReceive
        ? this.el("span", "sub", `${L.recipientPrefix} ${unbroken(c.recipient)}`)
        : this.el("span", "sub sub--warn", `${L.noTicket}: ${c.cannotReceiveReason}`)
    );
    li.append(check, label);
    if (c.canReceive) return li;

    const more = this.el("div", "row__more");
    if (this.adding !== c.name) {
      more.append(this.button("link", L.addContact, () => {
        this.adding = c.name;
        this.render();
        this.focusOn(".row__more input");
      }));
    } else {
      const { box, input } = this.field(L.contact, "");
      const save = () => {
        if (!this.checkField(input)) return input.focus();
        Object.assign(c, { recipient: input.value.trim(), canReceive: true });
        this.adding = null;
        this.selected.add(c.name);
        this.render();
        this.focusOn(`[data-name="${c.name}"]`);
      };
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") save(); });
      more.append(box, this.button("action action--quiet", L.saveContact, save));
    }
    li.append(more);
    return li;
  }

  othersBox() {
    const L = COMPANION_LABELS;
    const box = this.el("div", "others");
    const head = this.el("div", "others__head");
    const words = this.el("div", "");
    words.append(this.el("p", "name", L.others), this.el("p", "sub", L.othersNote));
    const stepper = this.el("div", "stepper");
    const less = this.button("", "−", () => this.step(-1));
    less.setAttribute("aria-label", L.fewer);
    less.disabled = this.others.length === 0;
    less.dataset.step = "-1";
    const count = this.el("output", "", this.others.length);
    const plus = this.button("", "+", () => this.step(1));
    plus.setAttribute("aria-label", L.more);
    plus.dataset.step = "1";
    stepper.append(less, count, plus);
    head.append(words, stepper);
    box.append(head);
    this.others.forEach((contact, i) => {
      const { box: field, input } = this.field(L.contactOf(i + 1), contact);
      input.dataset.other = i;
      input.addEventListener("input", () => { this.others[i] = input.value; });
      box.append(field);
    });
    return box;
  }

  selectView() {
    const L = COMPANION_LABELS;
    const box = document.createElement("div");
    const list = document.createElement("ul");
    list.append(...this.companions.map((c) => this.personRow(c)));
    box.append(this.el("p", "muted", L.intro(this.ticket.type)), list, this.othersBox());

    if (this.companions.some((c) => !c.canReceive)) box.append(this.el("p", "told", L.beforePaying));
    if (this.overLimit) box.append(this.el("p", "told told--warn", L.limit(this.max)));

    const pay = this.button("action", this.count === 0 ? L.payNone : L.pay(this.count, L.price(this.count * this.ticket.priceCents)), () => this.pay());
    pay.disabled = this.count === 0 || this.overLimit;
    const foot = this.el("div", "foot");
    foot.append(pay);
    box.append(foot);
    return box;
  }

  /* Il codice non si vede qui: ogni biglietto si usa dal telefono di chi lo riceve. */
  issuedView() {
    const L = COMPANION_LABELS;
    const box = document.createElement("div");
    const list = document.createElement("ul");
    this.paid.forEach((c, i) => {
      const li = this.el("li", "ticket" + (c.deliveryFails ? " ticket--undelivered" : ""));
      li.append(
        this.el("p", "name", c.name),
        this.el("p", c.deliveryFails ? "sub sub--warn" : "sub sub--ok", (c.deliveryFails ? L.notDelivered : L.delivered)(unbroken(c.recipient)))
      );
      if (c.deliveryFails) {
        const { box: field, input } = this.field(L.contact, c.recipient);
        const retry = () => (this.checkField(input) ? this.retry(i, input.value) : input.focus());
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") retry(); });
        li.append(this.el("p", "sub", L.notDeliveredNote), field, this.button("action action--quiet", L.retry, retry));
      }
      list.append(li);
    });
    box.append(this.el("h2", "", L.issuedTitle), this.el("p", "muted", `${this.ticket.type} · ${this.ticket.zones} · ${L.validFor} ${this.ticket.validFor}. ${L.issuedIntro}`), list, this.button("action action--quiet", L.again, () => this.reset()));
    return box;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; scroll-margin-top: var(--space-xl); }
      [tabindex="-1"]:focus { outline: none; }
      h2 { font-size: 18px; margin: 0 0 var(--space-xs); }
      p { margin: 0; }
      .muted { color: var(--muted); font-size: var(--text-size-body); margin-bottom: var(--space-lg); }
      ul {
        list-style: none;
        margin: 0 0 var(--space-lg);
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      .row {
        position: relative;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        padding: var(--space-md) var(--space-lg);
        display: grid;
        grid-template-columns: auto 1fr;
        gap: var(--space-md);
        align-items: start;
      }
      .row--blocked { border-style: dashed; }
      .row > input {
        margin: 0;
        width: var(--control-size);
        height: var(--control-size);
        accent-color: var(--accent);
      }
      .row__label { display: grid; gap: var(--space-xs); min-width: 0; }
      /* Si tocca tutta la scheda, non solo il quadratino (style.md regola 6). */
      .row:not(.row--blocked) .row__label::after { content: ""; position: absolute; inset: 0; cursor: pointer; }
      .row:has(input:checked) { border-color: var(--accent); }
      .row:has(> input:focus-visible) { outline: var(--focus-ring); outline-offset: 2px; }
      .name { font-weight: 600; }
      .sub { color: var(--muted); font-size: var(--text-size-small); overflow-wrap: anywhere; }
      .sub--warn { color: var(--warn); }
      .sub--ok { color: var(--ok); }

      .row__more { grid-column: 2; display: grid; gap: var(--space-sm); justify-items: start; }
      .row__more > * { width: 100%; }
      .link { width: auto; min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 700; text-align: left; text-decoration: underline; cursor: pointer; }
      .link:focus-visible, .stepper button:focus-visible, .action:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }

      .others { display: grid; gap: var(--space-md); margin-bottom: var(--space-lg); padding: var(--space-md) var(--space-lg); background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-lg); }
      .others__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
      .stepper { flex: none; display: flex; align-items: center; }
      .stepper button { width: 44px; height: 44px; border: 1px solid var(--accent); border-radius: var(--radius-md); background: var(--card); color: var(--accent); font: inherit; font-size: var(--text-size-head); font-weight: 700; cursor: pointer; }
      .stepper button:disabled { border-color: var(--line); color: var(--muted); cursor: not-allowed; }
      .stepper output { min-width: 36px; text-align: center; font-weight: 700; }
      .field { display: grid; gap: var(--space-xs); }
      .field input { width: 100%; min-height: 48px; padding: 0 var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--card); color: var(--text); font: inherit; }
      .field input[aria-invalid="true"] { border-color: var(--warn); }
      .field input:focus-visible { outline: var(--focus-ring); outline-offset: 1px; }
      .field [role="alert"]:empty { display: none; }

      .told { color: var(--muted); font-size: var(--text-size-small); margin: 0 0 var(--space-lg); }
      .told--warn { color: var(--warn); }

      .ticket {
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        padding: var(--space-lg);
        display: grid;
        gap: var(--space-sm);
      }
      .ticket--undelivered { border-color: var(--warn); }

      /* L'azione resta in vista e la lista le scorre sotto, come nell'app ATM. */
      .foot { position: sticky; bottom: -28px; margin-bottom: -28px; padding: var(--space-md) 0 28px; background: var(--bg); }
      .action {
        width: 100%;
        background: var(--accent);
        color: var(--card);
        font: inherit;
        font-weight: 700;
        padding: var(--space-lg);
        border: 1px solid var(--accent);
        border-radius: var(--radius-md);
        cursor: pointer;
      }
      .action:disabled {
        background: var(--card);
        color: var(--muted);
        border: 1px solid var(--line);
        cursor: not-allowed;
      }
      .action--quiet {
        background: var(--card);
        color: var(--accent);
        margin-top: var(--space-xs);
      }
    `;
    return style;
  }
}

// Self-check: a companion marked as reachable but with no recipient would be a ticket
// issued with nowhere to go, which U14 forbids.
for (const c of MOCK_COMPANIONS) {
  if (c.canReceive && !isContact(c.recipient || "")) {
    console.error(`data/companion-tickets.js: "${c.name}" può ricevere il biglietto ma non ha un recapito`);
  }
  if (!c.canReceive && !c.cannotReceiveReason) {
    console.error(`data/companion-tickets.js: "${c.name}" non può ricevere il biglietto, ma il motivo non è scritto`);
  }
}
for (const [text, want] of [["+39 340 778 2210", true], ["a@b.it", true], ["", false], ["a@b", false], ["12 34", false], ["ciao", false]]) {
  if (isContact(text) !== want) console.error(`companion-tickets: "${text}" come recapito è giudicato male`);
}

customElements.define("companion-tickets", CompanionTickets);

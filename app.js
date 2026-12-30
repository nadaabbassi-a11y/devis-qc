const TPS = 0.05;
const TVQ = 0.09975;
const clientConfig = window.DEVIS_CONFIG || null;
const STORAGE_KEY = clientConfig ? `devis-qc-${clientConfig.slug}` : "devis-qc-draft";

const form = document.getElementById("form");
const linesEl = document.getElementById("lines");
const sheet = document.getElementById("sheet");
const statusEl = document.getElementById("status");

function money(value) {
  return new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(value);
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const date = new Date(iso + "T12:00:00");
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function emptyLine() {
  return { description: "", qty: "1", price: "" };
}

function lineRow(line, index) {
  const row = document.createElement("div");
  row.className = "line";
  row.innerHTML = `
    <label>Description <input data-line="${index}" data-field="description" value="${escapeAttr(line.description)}"></label>
    <label>Qté <input data-line="${index}" data-field="qty" inputmode="decimal" value="${escapeAttr(line.qty)}"></label>
    <label>Prix <input data-line="${index}" data-field="price" inputmode="decimal" value="${escapeAttr(line.price)}"></label>
    <button type="button" class="ghost" data-remove="${index}" aria-label="Retirer la ligne">Retirer</button>
  `;
  return row;
}

function escapeAttr(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

let lines = [emptyLine()];

function readForm() {
  const data = new FormData(form);
  return {
    company: data.get("company") || "",
    phone: data.get("phone") || "",
    email: data.get("email") || "",
    address: data.get("address") || "",
    tpsNumber: data.get("tpsNumber") || "",
    tvqNumber: data.get("tvqNumber") || "",
    client: data.get("client") || "",
    clientAddress: data.get("clientAddress") || "",
    number: data.get("number") || "",
    date: data.get("date") || "",
    validUntil: data.get("validUntil") || "",
    notes: data.get("notes") || "",
    taxable: form.taxable.checked,
    lines: lines.map((line) => ({
      description: line.description,
      qty: Number(String(line.qty).replace(",", ".")) || 0,
      price: Number(String(line.price).replace(",", ".")) || 0,
    })),
  };
}

function totals(quote) {
  const subtotal = roundMoney(quote.lines.reduce((sum, line) => sum + line.qty * line.price, 0));
  const tps = quote.taxable ? roundMoney(subtotal * TPS) : 0;
  const tvq = quote.taxable ? roundMoney(subtotal * TVQ) : 0;
  return { subtotal, tps, tvq, total: roundMoney(subtotal + tps + tvq) };
}

function renderLines() {
  linesEl.innerHTML = "";
  lines.forEach((line, index) => linesEl.appendChild(lineRow(line, index)));
}

function renderSheet() {
  const quote = readForm();
  const sum = totals(quote);
  const rows = quote.lines
    .filter((line) => line.description || line.price)
    .map((line) => {
      const amount = roundMoney(line.qty * line.price);
      return `<tr>
        <td>${escapeHtml(line.description || "—")}</td>
        <td>${escapeHtml(line.qty)}</td>
        <td>${money(line.price)}</td>
        <td>${money(amount)}</td>
      </tr>`;
    })
    .join("");

  sheet.innerHTML = `
    <header>
      <div>
        <h2>${escapeHtml(quote.company || "Votre entreprise")}</h2>
        <p class="muted">${escapeHtml(quote.address)}</p>
        <p class="muted">${escapeHtml([quote.phone, quote.email].filter(Boolean).join(" · "))}</p>
        <p class="muted">${quote.tpsNumber ? "TPS " + escapeHtml(quote.tpsNumber) : ""} ${quote.tvqNumber ? "TVQ " + escapeHtml(quote.tvqNumber) : ""}</p>
      </div>
      <div>
        <p><strong>Devis ${escapeHtml(quote.number || "—")}</strong></p>
        <p class="muted">${escapeHtml(quote.date || "")}</p>
        <p class="muted">Valide jusqu’au ${escapeHtml(quote.validUntil || "—")}</p>
      </div>
    </header>
    <p><strong>Client</strong><br>${escapeHtml(quote.client || "—")}<br><span class="muted">${escapeHtml(quote.clientAddress)}</span></p>
    <table>
      <thead><tr><th>Description</th><th>Qté</th><th>Prix</th><th>Montant</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted">Ajoutez une ligne de travaux.</td></tr>`}</tbody>
    </table>
    <div class="totals">
      <div><span>Sous-total</span><span>${money(sum.subtotal)}</span></div>
      ${quote.taxable ? `<div><span>TPS 5 %</span><span>${money(sum.tps)}</span></div>
      <div><span>TVQ 9,975 %</span><span>${money(sum.tvq)}</span></div>` : `<div><span>Taxes</span><span>Non ajoutées</span></div>`}
      <div class="grand"><span>Total</span><span>${money(sum.total)}</span></div>
    </div>
    <p class="muted" style="margin-top:1.2rem">${escapeHtml(quote.notes)}</p>
  `;
}

function saveDraft() {
  const quote = readForm();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...quote, lines }));
}

function fillForm(quote) {
  for (const [key, value] of Object.entries(quote)) {
    if (key === "lines" || key === "taxable") continue;
    if (form.elements[key]) form.elements[key].value = value ?? "";
  }
  form.taxable.checked = quote.taxable !== false;
  lines = (quote.lines && quote.lines.length ? quote.lines : [emptyLine()]).map((line) => ({
    description: line.description || "",
    qty: String(line.qty ?? "1"),
    price: line.price === 0 || line.price ? String(line.price) : "",
  }));
  renderLines();
  renderSheet();
}

function setStatus(text) {
  statusEl.textContent = text;
}

function sampleQuote() {
  const date = todayISO();
  return {
    company: "Plomberie Nord",
    phone: "514 555 0148",
    email: "atelier@example.com",
    address: "Montréal, QC",
    tpsNumber: "123456789 RT0001",
    tvqNumber: "1234567890 TQ0001",
    client: "Camille Roy",
    clientAddress: "Rosemont, Montréal",
    number: "D-1042",
    date,
    validUntil: addDays(date, 30),
    notes: "Devis valide 30 jours. Acompte de 30 % à la signature.",
    taxable: true,
    lines: [
      { description: "Remplacement du robinet de cuisine", qty: 1, price: 180 },
      { description: "Main-d’œuvre", qty: 2, price: 85 },
    ],
  };
}

function encodeQuote(quote) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(quote))));
}

function decodeQuote(value) {
  return JSON.parse(decodeURIComponent(escape(atob(value))));
}

document.getElementById("add-line").addEventListener("click", () => {
  lines.push(emptyLine());
  renderLines();
  renderSheet();
  saveDraft();
});

linesEl.addEventListener("input", (event) => {
  const input = event.target;
  if (!input.dataset.field) return;
  lines[Number(input.dataset.line)][input.dataset.field] = input.value;
  renderSheet();
  saveDraft();
});

linesEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  lines.splice(Number(button.dataset.remove), 1);
  if (!lines.length) lines = [emptyLine()];
  renderLines();
  renderSheet();
  saveDraft();
});

form.addEventListener("input", () => {
  renderSheet();
  saveDraft();
});

document.getElementById("load-sample").addEventListener("click", () => {
  fillForm(sampleQuote());
  saveDraft();
  setStatus("Exemple chargé. Les numéros de taxes sont fictifs.");
});

function printQuote() {
  window.print();
}

document.getElementById("print").addEventListener("click", printQuote);
document.getElementById("print-2").addEventListener("click", printQuote);

document.getElementById("share").addEventListener("click", async () => {
  const quote = readForm();
  const url = `${location.origin}${location.pathname}#${encodeQuote(quote)}`;
  try {
    await navigator.clipboard.writeText(url);
    setStatus("Lien copié. La personne qui l’ouvre voit ce devis.");
  } catch {
    setStatus(url);
  }
});

function loadFromHash() {
  if (location.hash.length <= 1) return false;
  try {
    fillForm(decodeQuote(location.hash.slice(1)));
    setStatus("Devis ouvert depuis le lien.");
    return true;
  } catch {
    setStatus("Ce lien de devis est illisible.");
    return false;
  }
}

window.addEventListener("hashchange", loadFromHash);

function applyClientConfig() {
  if (!clientConfig) return;
  const offer = document.getElementById("offre");
  if (offer) offer.hidden = true;
  const brand = document.querySelector(".brand");
  if (brand) brand.textContent = clientConfig.company || "Devis";
  document.title = `${clientConfig.company || "Devis"} — devis`;
}

function boot() {
  const date = todayISO();
  form.date.value = date;
  form.validUntil.value = addDays(date, 30);
  form.number.value = "D-1001";
  applyClientConfig();

  if (loadFromHash()) return;

  if (clientConfig && !localStorage.getItem(STORAGE_KEY)) {
    fillForm({
      company: clientConfig.company || "",
      phone: clientConfig.phone || "",
      email: clientConfig.email || "",
      address: clientConfig.address || "",
      tpsNumber: clientConfig.tpsNumber || "",
      tvqNumber: clientConfig.tvqNumber || "",
      client: "",
      clientAddress: "",
      number: "D-1001",
      date,
      validUntil: addDays(date, 30),
      notes: "Devis valide 30 jours. Acompte de 30 % à la signature.",
      taxable: true,
      lines: [{ description: "", qty: 1, price: "" }],
    });
    return;
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      fillForm(JSON.parse(saved));
      return;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  renderLines();
  renderSheet();
}

boot();

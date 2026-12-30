import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "client";
}

function page(config) {
  const json = JSON.stringify(config).replaceAll("<", "\\u003c");
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(config.company)} — devis</title>
  <link rel="stylesheet" href="../../app.css?v=6">
  <script>window.DEVIS_CONFIG = ${json};</script>
</head>
<body>
  <header class="top no-print">
    <div>
      <p class="brand">${escapeHtml(config.company)}</p>
      <h1>Votre devis, prêt à envoyer.</h1>
    </div>
    <div class="top-actions">
      <button type="button" class="primary" id="print">Imprimer ou PDF</button>
    </div>
  </header>
  <main class="layout">
    <form class="panel no-print" id="form" autocomplete="on">
      <section>
        <h2>Votre entreprise</h2>
        <label>Nom <input name="company" required></label>
        <label>Téléphone <input name="phone"></label>
        <label>Courriel <input name="email" type="email"></label>
        <label>Adresse <input name="address"></label>
        <div class="pair">
          <label>N° TPS <input name="tpsNumber"></label>
          <label>N° TVQ <input name="tvqNumber"></label>
        </div>
      </section>
      <section>
        <h2>Client et devis</h2>
        <label>Client <input name="client" required></label>
        <label>Adresse du client <input name="clientAddress"></label>
        <div class="pair">
          <label>N° de devis <input name="number"></label>
          <label>Date <input name="date" type="date"></label>
        </div>
        <label>Valide jusqu’au <input name="validUntil" type="date"></label>
      </section>
      <section>
        <div class="section-head">
          <h2>Travaux</h2>
          <button type="button" class="ghost" id="add-line">Ajouter une ligne</button>
        </div>
        <div id="lines"></div>
        <label class="check"><input name="taxable" type="checkbox" checked> Ajouter la TPS et la TVQ</label>
      </section>
      <section>
        <h2>Note</h2>
        <label>Conditions <textarea name="notes" rows="3">Devis valide 30 jours. Acompte de 30 % à la signature.</textarea></label>
      </section>
      <div class="form-actions">
        <button type="button" class="ghost" id="share">Copier le lien du devis</button>
        <button type="button" class="primary" id="print-2">Imprimer ou PDF</button>
      </div>
      <p class="status" id="status" role="status"></p>
    </form>
    <article class="sheet" id="sheet" aria-live="polite"></article>
  </main>
  <button type="button" class="ghost no-print" id="load-sample" hidden>Voir un exemple</button>
  <script src="../../app.js?v=6"></script>
</body>
</html>
`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const raw = process.argv[2];
if (!raw) {
  console.error("Usage: node fulfill.mjs '{\"company\":\"...\",\"phone\":\"...\",\"email\":\"...\",\"address\":\"...\"}'");
  process.exit(1);
}

const input = JSON.parse(raw);
const config = {
  slug: slugify(input.company),
  company: input.company || "",
  phone: input.phone || "",
  email: input.email || "",
  address: input.address || "",
  tpsNumber: input.tpsNumber || "",
  tvqNumber: input.tvqNumber || "",
};

const dir = join(root, "c", config.slug);
await mkdir(dir, { recursive: true });
await writeFile(join(dir, "index.html"), page(config));
console.log(`https://nadaabbassi-a11y.github.io/devis-qc/c/${config.slug}/`);

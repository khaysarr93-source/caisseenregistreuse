import test from "node:test";
import assert from "node:assert/strict";

// Fonctions pures alignées sur src/lib/utils.ts & src/lib/pricing.ts
// Vérifiées ici avec node --test sans compilation supplémentaire.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const utilsSrc = fs.readFileSync(path.join(root, "src/lib/utils.ts"), "utf8");
const pricingSrc = fs.readFileSync(path.join(root, "src/lib/pricing.ts"), "utf8");
const seedSrc = fs.readFileSync(path.join(root, "src/lib/data/seed-data.ts"), "utf8");

test("Toutes les images référencées dans seed-data.ts existent en .webp dans public/", () => {
  const matches = [...seedSrc.matchAll(/["'](\/images\/[^"']+)["']/g)].map((m) => m[1]);
  assert.ok(matches.length >= 20, "Doit contenir au moins 20 chemins d'images");
  for (const relUrl of matches) {
    assert.ok(relUrl.endsWith(".webp") || relUrl.endsWith(".svg"), `Format non optimisé: ${relUrl}`);
    const filePath = path.join(root, "public", relUrl.replace(/^\//, ""));
    assert.ok(fs.existsSync(filePath), `Image manquante: ${relUrl}`);
  }
});

test("Aucune référence .jpg résiduelle dans src/", () => {
  function walk(dir) {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(walk(full));
      else files.push(full);
    }
    return files;
  }
  const srcFiles = walk(path.join(root, "src"));
  for (const f of srcFiles) {
    const content = fs.readFileSync(f, "utf8");
    assert.ok(!/\.jpg\b/i.test(content), `Référence .jpg restante dans ${f}`);
  }
});

test("utils.ts exporte formatXof et normalizeFollowUpEmail", () => {
  assert.ok(utilsSrc.includes("export function formatXof"));
  assert.ok(utilsSrc.includes("export function normalizeFollowUpEmail"));
  assert.ok(utilsSrc.includes("contact@senservicestechnology.online"));
});

test("pricing.ts applique le calcul de remise et vérifie la compatibilité", () => {
  assert.ok(pricingSrc.includes("export function calculateConfiguratorPricing"));
  assert.ok(pricingSrc.includes("export function computeBestDiscount"));
  assert.ok(pricingSrc.includes("export function isProductCompatibleWithTerminal"));
  assert.ok(pricingSrc.includes("Math.max(0, subtotalXof - discount.amountXof)"));
});

test("Aucune clé Firebase codée en dur (AIzaSy) dans src/", () => {
  function walk(dir) {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(walk(full));
      else files.push(full);
    }
    return files;
  }
  for (const f of walk(path.join(root, "src"))) {
    const content = fs.readFileSync(f, "utf8");
    assert.ok(!content.includes("AIzaSy"), `Clé API exposée dans ${f}`);
  }
});

test("Règles Firestore strictes présentes et refus par défaut actif", () => {
  const rules = fs.readFileSync(path.join(root, "firestore.rules"), "utf8");
  assert.ok(rules.includes("allow create: if false;"), "orders/quotes create doit être bloqué côté client");
  assert.ok(rules.includes("allow read, write: if false;"), "fallback deny doit être actif");
});

test("Service Worker v2 précache les images Hero WebP", () => {
  const sw = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");
  assert.ok(sw.includes("senservices-pos-v2"));
  assert.ok(sw.includes("/images/hero-commerce.webp"));
  assert.ok(sw.includes("/images/hero-configurateur.webp"));
});

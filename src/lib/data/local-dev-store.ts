import fs from "fs";
import path from "path";
import type { Order, OrderStatus, Quote } from "@/types/pos";

const DATA_DIR = path.join(process.cwd(), ".local-data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const QUOTES_FILE = path.join(DATA_DIR, "quotes.json");

export function isLocalDevFallbackEnabled(): boolean {
  return process.env.VERCEL !== "1" && !process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(filePath: string, data: T[]) {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

export function saveLocalOrder(order: Order): void {
  const list = readJsonArray<Order>(ORDERS_FILE).filter(
    (o) => o.orderNumber !== order.orderNumber
  );
  list.unshift(order);
  writeJsonArray(ORDERS_FILE, list.slice(0, 200));
}

export function saveLocalQuote(quote: Quote): void {
  const list = readJsonArray<Quote>(QUOTES_FILE).filter(
    (q) => q.quoteNumber !== quote.quoteNumber
  );
  list.unshift(quote);
  writeJsonArray(QUOTES_FILE, list.slice(0, 200));
}

export function listLocalOrders(): Order[] {
  return readJsonArray<Order>(ORDERS_FILE);
}

export function listLocalQuotes(): Quote[] {
  return readJsonArray<Quote>(QUOTES_FILE);
}

export function findLocalOrder(orderNumber: string): Order | null {
  const upper = orderNumber.trim().toUpperCase();
  return (
    listLocalOrders().find((o) => o.orderNumber.toUpperCase() === upper) || null
  );
}

export function findLocalQuote(quoteNumber: string): Quote | null {
  const upper = quoteNumber.trim().toUpperCase();
  return (
    listLocalQuotes().find((q) => q.quoteNumber.toUpperCase() === upper) || null
  );
}

export function updateLocalRecordStatus(
  docType: "order" | "quote",
  docId: string,
  status: OrderStatus
): boolean {
  const filePath = docType === "order" ? ORDERS_FILE : QUOTES_FILE;
  if (docType === "order") {
    const list = readJsonArray<Order>(filePath);
    const idx = list.findIndex((o) => o.id === docId || o.orderNumber === docId);
    if (idx < 0) return false;
    list[idx] = { ...list[idx], status, updatedAt: new Date().toISOString() };
    writeJsonArray(filePath, list);
    return true;
  }
  const list = readJsonArray<Quote>(filePath);
  const idx = list.findIndex((q) => q.id === docId || q.quoteNumber === docId);
  if (idx < 0) return false;
  list[idx] = { ...list[idx], status, updatedAt: new Date().toISOString() };
  writeJsonArray(filePath, list);
  return true;
}

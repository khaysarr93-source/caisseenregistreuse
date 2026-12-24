import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatXof(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
}

export function formatWhatsAppNumber(raw: string): string {
  return raw.replace(/[^0-9]/g, "");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = formatWhatsAppNumber(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDateFr(isoDate?: string): string {
  if (!isoDate) return "";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function generateDocNumber(prefix: "POS" | "DEV"): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${year}-${suffix}`;
}

export function normalizeFollowUpEmail(raw?: string): string {
  const candidate = (raw || "").trim();
  if (!candidate) return "contact@senservicestechnology.online";
  if (candidate.includes("@")) return candidate;
  // Convertit automatiquement "contact.domaine.tld" vers "contact@domaine.tld" pour l'envoi SMTP/Resend
  if (candidate.includes(".")) {
    const firstDot = candidate.indexOf(".");
    return `${candidate.slice(0, firstDot)}@${candidate.slice(firstDot + 1)}`;
  }
  return candidate;
}

import type { jsPDF } from "jspdf";
import type { SiteSettings } from "@/types/pos";

export type Rgb = [number, number, number];

export function hexToRgb(hex: string | undefined, fallback: Rgb = [15, 43, 91]): Rgb {
  const clean = (hex || "").replace("#", "").trim();
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return fallback;
  return [r, g, b];
}

/**
 * Nettoie les caractères Unicode non supportés par la police Helvetica WinAnsi
 * de jsPDF tout en préservant les accents français (é, è, ê, à, ç, ô, î, ù...).
 */
export function sanitizePdfText(raw: string | undefined | null): string {
  if (!raw) return "";
  return String(raw)
    .replace(/[\u00a0\u202f\u2009]/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u00ab\u00bb]/g, "")
    .replace(/\u2022/g, "|")
    .replace(/\u21b3/g, ">")
    .replace(/\u00d7/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatPdfXof(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
}

export function formatPdfDate(isoDate?: string): string {
  if (!isoDate) return "";
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return sanitizePdfText(isoDate);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} a ${hh}:${min}`;
  } catch {
    return sanitizePdfText(isoDate);
  }
}

export function drawPdfHeader(
  doc: jsPDF,
  params: {
    primary: Rgb;
    accent: Rgb;
    brandName: string;
    slogan: string;
    address: string;
    phone: string;
    whatsapp: string;
    badgeTitle: string;
    docNumber: string;
    subtitleRight?: string;
  }
): number {
  const headerH = 38;

  // Bandeau principal
  doc.setFillColor(params.primary[0], params.primary[1], params.primary[2]);
  doc.rect(0, 0, 210, headerH, "F");

  // Filet inférieur couleur accent
  doc.setFillColor(params.accent[0], params.accent[1], params.accent[2]);
  doc.rect(0, headerH, 210, 1.8, "F");

  // Marque & coordonnées (largeur bornée à 116 mm pour éviter tout chevauchement)
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17.5);
  doc.text(sanitizePdfText(params.brandName), 14, 14.5, { maxWidth: 116 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(219, 234, 254);
  doc.text(sanitizePdfText(params.slogan), 14, 20.5, { maxWidth: 116 });

  const line1 = `${sanitizePdfText(params.address)}  |  pos.senservicestechnology.com`;
  const line2 = `Tel : ${sanitizePdfText(params.phone)}  |  WhatsApp : ${sanitizePdfText(params.whatsapp)}`;
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(line1, 14, 27.5, { maxWidth: 116 });
  doc.text(line2, 14, 32.5, { maxWidth: 116 });

  // Cartouche numéro document à droite (x = 136..196)
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(136, 7.5, 60, 23, 2.5, 2.5, "F");

  doc.setFillColor(params.accent[0], params.accent[1], params.accent[2]);
  doc.roundedRect(136, 7.5, 60, 7.5, 2, 2, "F");
  doc.rect(136, 11.5, 60, 3.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  doc.text(sanitizePdfText(params.badgeTitle), 166, 12.6, { align: "center" });

  doc.setTextColor(params.primary[0], params.primary[1], params.primary[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(sanitizePdfText(params.docNumber), 166, 22, { align: "center" });

  if (params.subtitleRight) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(params.subtitleRight), 166, 27.2, { align: "center" });
  }

  return headerH + 8;
}

export interface InfoCardData {
  title: string;
  lines: { label?: string; value: string; bold?: boolean }[];
}

export function drawInfoCards(
  doc: jsPDF,
  left: InfoCardData,
  right: InfoCardData,
  startY: number,
  primary: Rgb
): number {
  const cardW = 88;
  const leftX = 14;
  const rightX = 108;
  const innerW = cardW - 8;
  const lineH = 4.6;

  const prepareLines = (card: InfoCardData) => {
    const wrapped: { text: string; bold?: boolean }[] = [];
    for (const item of card.lines) {
      const full = item.label
        ? `${sanitizePdfText(item.label)} : ${sanitizePdfText(item.value)}`
        : sanitizePdfText(item.value);
      if (!full) continue;
      doc.setFont("helvetica", item.bold ? "bold" : "normal");
      doc.setFontSize(8.5);
      const chunks = doc.splitTextToSize(full, innerW) as string[];
      for (const ch of chunks) {
        wrapped.push({ text: ch, bold: item.bold });
      }
    }
    return wrapped;
  };

  const leftWrapped = prepareLines(left);
  const rightWrapped = prepareLines(right);
  const maxLines = Math.max(leftWrapped.length, rightWrapped.length, 3);
  const cardH = 12 + maxLines * lineH + 4;

  const renderCard = (x: number, card: InfoCardData, rows: { text: string; bold?: boolean }[]) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, startY, cardW, cardH, 2.2, 2.2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(primary[0], primary[1], primary[2]);
    doc.text(sanitizePdfText(card.title).toUpperCase(), x + 4.5, startY + 6.5);

    doc.setDrawColor(226, 232, 240);
    doc.line(x + 4.5, startY + 8.5, x + cardW - 4.5, startY + 8.5);

    let cy = startY + 13.5;
    for (const row of rows) {
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(row.bold ? 15 : 51, row.bold ? 23 : 65, row.bold ? 42 : 85);
      doc.text(row.text, x + 4.5, cy);
      cy += lineH;
    }
  };

  renderCard(leftX, left, leftWrapped);
  renderCard(rightX, right, rightWrapped);

  return startY + cardH + 7;
}

export function drawPageFooters(
  doc: jsPDF,
  settings: SiteSettings,
  primary: Rgb
) {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 280, 196, 280);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(primary[0], primary[1], primary[2]);
    doc.text(sanitizePdfText(settings.brandName), 14, 285);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    const contactFooter = `${sanitizePdfText(settings.address)} | Tel : ${sanitizePdfText(settings.phone)} | ${sanitizePdfText(settings.emailFollowUp)} | pos.senservicestechnology.com`;
    doc.text(contactFooter, 14, 289.5, { maxWidth: 158 });

    doc.setFont("helvetica", "bold");
    doc.text(`Page ${p} / ${totalPages}`, 196, 287.2, { align: "right" });
  }
}

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawInfoCards,
  drawPageFooters,
  drawPdfHeader,
  formatPdfDate,
  formatPdfXof,
  hexToRgb,
  sanitizePdfText,
} from "@/lib/pdf/pdfHelpers";
import type { Order, SiteSettings } from "@/types/pos";

export function generateOrderPdf(order: Order, settings: SiteSettings) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const primary = hexToRgb(settings.colors.primary, [15, 43, 91]);
  const accent = hexToRgb(settings.colors.accent, [249, 115, 22]);

  // 1. En-tête brandé sans chevauchement
  const afterHeaderY = drawPdfHeader(doc, {
    primary,
    accent,
    brandName: settings.brandName,
    slogan: settings.slogan,
    address: settings.address,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    badgeTitle: "BON DE COMMANDE",
    docNumber: order.orderNumber,
    subtitleRight: `Statut : ${sanitizePdfText(order.status)}`,
  });

  // 2. Cartes Facturation / Livraison & Détails commande
  const afterCardsY = drawInfoCards(
    doc,
    {
      title: "Facturation & livraison",
      lines: [
        { value: order.customer.fullName, bold: true },
        ...(order.customer.company
          ? [{ label: "Société", value: order.customer.company }]
          : []),
        { label: "Tél", value: order.customer.phone },
        { label: "E-mail", value: order.customer.email },
        {
          label: "Adresse",
          value: order.customer.address || `${order.city}, ${order.country}`,
        },
      ],
    },
    {
      title: "Détails de la commande",
      lines: [
        { label: "Numéro", value: order.orderNumber, bold: true },
        { label: "Date", value: formatPdfDate(order.createdAt) },
        { label: "Paiement", value: order.paymentMethod },
        { label: "Zone", value: `${order.city}, ${order.country}` },
        { label: "Statut", value: order.status },
      ],
    },
    afterHeaderY,
    primary
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.text("DETAIL DES ARTICLES ET PACKS COMMANDES", 14, afterCardsY);

  // 3. Tableau propre (largeur totale exacte = 182 mm)
  const rows: string[][] = [];
  for (const item of order.items) {
    rows.push([
      sanitizePdfText(item.title),
      item.type === "pack" ? "Pack POS" : "Article",
      String(item.quantity),
      formatPdfXof(item.unitPriceXof),
      formatPdfXof(item.lineTotalXof),
    ]);
    if (item.configItems && item.configItems.length > 0) {
      for (const sub of item.configItems) {
        rows.push([
          `  > ${sanitizePdfText(sub.title)}`,
          "Inclus",
          String(sub.quantity * item.quantity),
          formatPdfXof(sub.unitPriceXof),
          "-",
        ]);
      }
    }
  }

  autoTable(doc, {
    startY: afterCardsY + 3,
    head: [["Désignation", "Type", "Qté", "P.U. TTC", "Total TTC"]],
    body: rows,
    theme: "striped",
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255],
      fontSize: 8.6,
      fontStyle: "bold",
      cellPadding: 3.2,
    },
    bodyStyles: {
      fontSize: 8.3,
      textColor: [30, 41, 59],
      cellPadding: 2.8,
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 78, halign: "left" },
      1: { cellWidth: 22, halign: "left", textColor: [71, 85, 105] },
      2: { cellWidth: 14, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 34, halign: "right" },
      4: { cellWidth: 34, halign: "right", fontStyle: "bold", textColor: [15, 23, 42] },
    },
    didParseCell: (data) => {
      if (data.section === "head") {
        if (data.column.index === 2) data.cell.styles.halign = "center";
        if (data.column.index >= 3) data.cell.styles.halign = "right";
      }
      if (data.section === "body" && data.cell.raw === "Inclus") {
        data.cell.styles.textColor = [100, 116, 139];
      }
    },
    margin: { left: 14, right: 14, bottom: 26 },
  });

  let y =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ||
      afterCardsY + 40) + 8;

  const hasDiscount = order.discountXof > 0;
  const totalBoxH = 10 + (hasDiscount ? 2 : 1) * 6.5 + 14;
  if (y + totalBoxH + 18 > 274) {
    doc.addPage();
    y = 20;
  }

  // Notes client / Paiement à gauche
  const leftW = 88;
  const noteLines = [
    `- Mode choisi : ${sanitizePdfText(order.paymentMethod)}.`,
    `- Suivi : ${sanitizePdfText(settings.emailFollowUp)}.`,
    ...(order.notes
      ? [`- Instructions : ${sanitizePdfText(order.notes)}`]
      : []),
  ];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const wrappedNotes: string[] = [];
  for (const l of noteLines) {
    wrappedNotes.push(...(doc.splitTextToSize(l, leftW - 8) as string[]));
  }
  const noteBoxH = Math.max(totalBoxH, 12 + wrappedNotes.length * 4.2 + 3);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, leftW, noteBoxH, 2.2, 2.2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.text("REGLEMENT & INSTRUCTIONS", 18.5, y + 6.5);
  doc.line(18.5, y + 8.5, 14 + leftW - 4.5, y + 8.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  let ny = y + 13.5;
  for (const line of wrappedNotes) {
    doc.text(line, 18.5, ny);
    ny += 4.2;
  }

  // Récapitulatif à droite
  const rightX = 108;
  const rightW = 88;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightX, y, rightW, totalBoxH, 2.2, 2.2, "FD");

  let ty = y + 7.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text("Sous-total TTC", rightX + 4.5, ty);
  doc.text(formatPdfXof(order.subtotalXof), rightX + rightW - 4.5, ty, { align: "right" });
  ty += 6.5;

  if (hasDiscount) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(5, 150, 105);
    doc.text("Remise", rightX + 4.5, ty);
    doc.text(`-${formatPdfXof(order.discountXof)}`, rightX + rightW - 4.5, ty, {
      align: "right",
    });
  }

  const barY = y + totalBoxH - 12;
  doc.setFillColor(primary[0], primary[1], primary[2]);
  doc.roundedRect(rightX, barY, rightW, 12, 2, 2, "F");
  doc.rect(rightX, barY, rightW, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("TOTAL A PAYER TTC", rightX + 4.5, barY + 7.6);
  doc.setFontSize(10.5);
  doc.text(formatPdfXof(order.totalXof), rightX + rightW - 4.5, barY + 7.6, {
    align: "right",
  });

  drawPageFooters(doc, settings, primary);

  doc.save(`${order.orderNumber}-Proforma-SenServices.pdf`);
}

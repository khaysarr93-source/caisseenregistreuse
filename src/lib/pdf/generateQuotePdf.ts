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
import type { Quote, QuoteConfigLine, SiteSettings } from "@/types/pos";

function groupLabel(group: QuoteConfigLine["group"]): string {
  switch (group) {
    case "terminal":
      return "Terminal POS";
    case "software":
      return "Logiciel";
    case "service":
      return "Service";
    case "ups":
      return "Onduleur";
    case "consumable":
      return "Consommable";
    default:
      return "Périphérique";
  }
}

export function generateQuotePdf(quote: Quote, settings: SiteSettings) {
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
    badgeTitle: "DEVIS ESTIMATIF",
    docNumber: quote.quoteNumber,
    subtitleRight: "Validité : 15 jours • FCFA",
  });

  // 2. Cartes Destinataire & Informations du devis (hauteur auto-adaptative)
  const afterCardsY = drawInfoCards(
    doc,
    {
      title: "Destinataire",
      lines: [
        { value: quote.customer.fullName || "Client / Prospect", bold: true },
        ...(quote.customer.company
          ? [{ label: "Société", value: quote.customer.company }]
          : []),
        ...(quote.customer.phone
          ? [{ label: "Tél", value: quote.customer.phone }]
          : []),
        ...(quote.customer.email
          ? [{ label: "E-mail", value: quote.customer.email }]
          : []),
        ...(quote.customer.address
          ? [{ label: "Adresse", value: quote.customer.address }]
          : []),
      ],
    },
    {
      title: "Informations du devis",
      lines: [
        { label: "Numéro", value: quote.quoteNumber, bold: true },
        { label: "Date", value: formatPdfDate(quote.createdAt) },
        { label: "Secteur", value: quote.sectorLabel },
        {
          label: "Canal",
          value: quote.channel === "whatsapp" ? "WhatsApp" : "Configurateur web",
        },
        { label: "Devise", value: "FCFA (XOF) - TTC" },
      ],
    },
    afterHeaderY,
    primary
  );

  // Titre section tableau
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.text("DETAIL DES EQUIPEMENTS, LOGICIEL ET SERVICES", 14, afterCardsY);

  // 3. Tableau propre (largeur totale exacte = 182 mm)
  const tableRows = quote.config.map((line) => [
    sanitizePdfText(line.title),
    groupLabel(line.group),
    String(line.quantity),
    formatPdfXof(line.unitPriceXof),
    formatPdfXof(line.lineTotalXof),
  ]);

  autoTable(doc, {
    startY: afterCardsY + 3,
    head: [["Désignation", "Catégorie", "Qté", "P.U. TTC", "Total TTC"]],
    body: tableRows,
    theme: "striped",
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255],
      fontSize: 8.6,
      fontStyle: "bold",
      cellPadding: 3.2,
    },
    bodyStyles: {
      fontSize: 8.4,
      textColor: [30, 41, 59],
      cellPadding: 3,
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
      0: { cellWidth: 74, halign: "left" },
      1: { cellWidth: 26, halign: "left", textColor: [71, 85, 105] },
      2: { cellWidth: 14, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 34, halign: "right" },
      4: { cellWidth: 34, halign: "right", fontStyle: "bold", textColor: [15, 23, 42] },
    },
    didParseCell: (data) => {
      if (data.section === "head") {
        if (data.column.index === 2) data.cell.styles.halign = "center";
        if (data.column.index >= 3) data.cell.styles.halign = "right";
      }
    },
    margin: { left: 14, right: 14, bottom: 26 },
  });

  let y =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ||
      afterCardsY + 40) + 8;

  // Hauteur dynamique du bloc bas (Modalités + Récapitulatif + Signatures)
  const hasDiscount = quote.discountXof > 0;
  const totalBoxRows = hasDiscount ? 3 : 2;
  const totalBoxH = 10 + totalBoxRows * 6.5 + 14;
  const bottomNeeded = Math.max(totalBoxH, 44) + 32;

  if (y + bottomNeeded > 274) {
    doc.addPage();
    y = 20;
  }

  // 4A. Colonne gauche : Modalités de règlement & livraison (x = 14..102)
  const leftX = 14;
  const leftW = 88;
  const modalLines = [
    "- Paiements : Wave, Orange Money, Virement, Especes.",
    `- Zone : ${sanitizePdfText(settings.coverageZone)}.`,
    `- Horaires : ${sanitizePdfText(settings.hours)}.`,
    "- Garantie materiel neuf : 12 mois | Venant pro : 6 mois.",
    ...(quote.notes
      ? [`- Note client : ${sanitizePdfText(quote.notes)}`]
      : []),
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const wrappedModals: string[] = [];
  for (const m of modalLines) {
    wrappedModals.push(...(doc.splitTextToSize(m, leftW - 8) as string[]));
  }
  const modalBoxH = Math.max(totalBoxH, 12 + wrappedModals.length * 4.2 + 3);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(leftX, y, leftW, modalBoxH, 2.2, 2.2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.text("MODALITES DE REGLEMENT & LIVRAISON", leftX + 4.5, y + 6.5);
  doc.line(leftX + 4.5, y + 8.5, leftX + leftW - 4.5, y + 8.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  let my = y + 13.5;
  for (const line of wrappedModals) {
    doc.text(line, leftX + 4.5, my);
    my += 4.2;
  }

  // 4B. Colonne droite : Récapitulatif financier (x = 108..196)
  const rightX = 108;
  const rightW = 88;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightX, y, rightW, totalBoxH, 2.2, 2.2, "FD");

  let ty = y + 7.5;
  const drawTotalRow = (label: string, value: string, color: [number, number, number] = [51, 65, 85], bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(label, rightX + 4.5, ty);
    doc.text(value, rightX + rightW - 4.5, ty, { align: "right" });
    ty += 6.5;
  };

  drawTotalRow("Sous-total matériel", formatPdfXof(quote.hardwareSubtotalXof));
  drawTotalRow("Logiciel & services", formatPdfXof(quote.softwareServicesSubtotalXof));

  if (hasDiscount) {
    drawTotalRow(
      `Remise pack (-${quote.discountPercent}%)`,
      `-${formatPdfXof(quote.discountXof)}`,
      [5, 150, 105],
      true
    );
  }

  // Bandeau Total TTC
  const barY = y + totalBoxH - 12;
  doc.setFillColor(primary[0], primary[1], primary[2]);
  doc.roundedRect(rightX, barY, rightW, 12, 2, 2, "F");
  doc.rect(rightX, barY, rightW, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("TOTAL ESTIMATIF TTC", rightX + 4.5, barY + 7.6);
  doc.setFontSize(10.5);
  doc.text(formatPdfXof(quote.estimatedTotalXof), rightX + rightW - 4.5, barY + 7.6, {
    align: "right",
  });

  // 5. Zone Bon pour accord / Signatures
  const sigY = y + Math.max(modalBoxH, totalBoxH) + 8;
  const sigH = 22;
  const drawSigBox = (x: number, title: string, subtitle: string) => {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, sigY, 88, sigH, 2, 2, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(primary[0], primary[1], primary[2]);
    doc.text(title, x + 4.5, sigY + 5.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, x + 4.5, sigY + 10);
  };

  drawSigBox(14, "BON POUR ACCORD - CLIENT", "Date, signature et cachet");
  drawSigBox(108, sanitizePdfText(settings.brandName).toUpperCase(), "Service commercial POS");

  // 6. Pied de page paginé sur toutes les pages
  drawPageFooters(doc, settings, primary);

  doc.save(`${quote.quoteNumber}-SenServices-POS.pdf`);
}

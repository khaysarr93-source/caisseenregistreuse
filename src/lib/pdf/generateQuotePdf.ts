import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateFr, formatXof } from "@/lib/utils";
import type { Quote, SiteSettings } from "@/types/pos";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [15, 43, 91];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function generateQuotePdf(quote: Quote, settings: SiteSettings) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const primary = hexToRgb(settings.colors.primary || "#0F2B5B");
  const accent = hexToRgb(settings.colors.accent || "#F97316");

  // En-tête navy
  doc.setFillColor(primary[0], primary[1], primary[2]);
  doc.rect(0, 0, 210, 36, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(settings.brandName, 14, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(settings.slogan.replace(/[«»]/g, ""), 14, 21);
  doc.text(
    `${settings.address}  •  Tél : ${settings.phone}  •  WhatsApp : ${settings.whatsapp}`,
    14,
    28
  );

  // Badge Devis à droite
  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.roundedRect(142, 9, 54, 18, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("DEVIS ESTIMATIF", 169, 16, { align: "center" });
  doc.setFontSize(10);
  doc.text(quote.quoteNumber, 169, 23, { align: "center" });

  // Informations Client & Dossier
  doc.setTextColor(17, 24, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Destinataire", 14, 48);
  doc.text("Informations du devis", 120, 48);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  const clientLines = [
    quote.customer.fullName || "Client / Prospect",
    quote.customer.company ? `Société : ${quote.customer.company}` : null,
    quote.customer.phone ? `Tél : ${quote.customer.phone}` : null,
    quote.customer.email ? `E-mail : ${quote.customer.email}` : null,
    quote.customer.address ? `Adresse : ${quote.customer.address}` : null,
  ].filter(Boolean) as string[];
  clientLines.forEach((line, i) => doc.text(line, 14, 54 + i * 5));

  doc.text(`Date : ${formatDateFr(quote.createdAt)}`, 120, 54);
  doc.text(`Secteur : ${quote.sectorLabel}`, 120, 59);
  doc.text(`Validité : 15 jours`, 120, 64);
  doc.text(`Devise : FCFA (XOF)`, 120, 69);

  // Tableau des équipements & services
  const tableRows = quote.config.map((line) => [
    line.title,
    line.group === "terminal"
      ? "Terminal POS"
      : line.group === "software"
        ? "Logiciel"
        : line.group === "service"
          ? "Service"
          : line.group === "ups"
            ? "Onduleur"
            : line.group === "consumable"
              ? "Consommable"
              : "Périphérique",
    String(line.quantity),
    formatXof(line.unitPriceXof),
    formatXof(line.lineTotalXof),
  ]);

  autoTable(doc, {
    startY: 84,
    head: [["Désignation", "Catégorie", "Qté", "P.U. TTC", "Total TTC"]],
    body: tableRows,
    theme: "grid",
    headStyles: {
      fillColor: primary,
      textColor: 255,
      fontSize: 9,
      fontStyle: "bold",
    },
    bodyStyles: {
      fontSize: 8.8,
      textColor: [31, 41, 55],
    },
    columnStyles: {
      0: { cellWidth: 82 },
      1: { cellWidth: 28 },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 29, halign: "right" },
      4: { cellWidth: 29, halign: "right" },
    },
    margin: { left: 14, right: 14 },
  });

  // Totaux
  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 140) +
    10;

  doc.setFillColor(244, 246, 250);
  doc.roundedRect(114, finalY, 82, 34, 3, 3, "F");

  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.setFont("helvetica", "normal");
  doc.text("Sous-total matériel :", 118, finalY + 8);
  doc.text(formatXof(quote.hardwareSubtotalXof), 192, finalY + 8, { align: "right" });

  doc.text("Logiciel & services :", 118, finalY + 14);
  doc.text(formatXof(quote.softwareServicesSubtotalXof), 192, finalY + 14, {
    align: "right",
  });

  if (quote.discountXof > 0) {
    doc.setTextColor(5, 150, 105);
    doc.text(`Remise (-${quote.discountPercent}%) :`, 118, finalY + 20);
    doc.text(`-${formatXof(quote.discountXof)}`, 192, finalY + 20, { align: "right" });
  }

  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Total estimatif TTC :", 118, finalY + 28);
  doc.text(formatXof(quote.estimatedTotalXof), 192, finalY + 28, { align: "right" });

  // Conditions
  const notesY = finalY + 46;
  doc.setTextColor(55, 65, 81);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Modalités de règlement & livraison", 14, notesY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text(
    "• Paiements acceptés : Wave, Orange Money, Virement bancaire et Espèces.",
    14,
    notesY + 6
  );
  doc.text(
    `• Zones couvertes : ${settings.coverageZone}.`,
    14,
    notesY + 11
  );
  doc.text(
    `• Horaires : ${settings.hours}.`,
    14,
    notesY + 16
  );
  doc.text(
    `• Suivi commercial : ${settings.emailFollowUp} • pos.senservicestechnology.com`,
    14,
    notesY + 21
  );

  doc.save(`${quote.quoteNumber}-SenServices-POS.pdf`);
}

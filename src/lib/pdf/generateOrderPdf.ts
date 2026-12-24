import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateFr, formatXof } from "@/lib/utils";
import type { Order, SiteSettings } from "@/types/pos";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [15, 43, 91];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function generateOrderPdf(order: Order, settings: SiteSettings) {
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

  // Badge Proforma / Bon de commande
  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.roundedRect(136, 9, 60, 18, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("BON DE COMMANDE", 166, 16, { align: "center" });
  doc.setFontSize(10);
  doc.text(order.orderNumber, 166, 23, { align: "center" });

  // Client & infos commande
  doc.setTextColor(17, 24, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Facturation / Livraison", 14, 48);
  doc.text("Détails commande", 120, 48);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  const clientLines = [
    order.customer.fullName,
    order.customer.company ? `Société : ${order.customer.company}` : null,
    `Tél : ${order.customer.phone}`,
    `E-mail : ${order.customer.email}`,
    order.customer.address
      ? `Adresse : ${order.customer.address}`
      : `Zone : ${order.city}, ${order.country}`,
  ].filter(Boolean) as string[];
  clientLines.forEach((line, i) => doc.text(line, 14, 54 + i * 5));

  doc.text(`Date : ${formatDateFr(order.createdAt)}`, 120, 54);
  doc.text(`Statut : ${order.status}`, 120, 59);
  doc.text(`Paiement : ${order.paymentMethod}`, 120, 64);
  doc.text(`Livraison : ${order.city}, ${order.country}`, 120, 69);

  // Lignes articles & packs
  const rows: string[][] = [];
  for (const item of order.items) {
    rows.push([
      item.title,
      item.type === "pack" ? "Pack POS" : "Article",
      String(item.quantity),
      formatXof(item.unitPriceXof),
      formatXof(item.lineTotalXof),
    ]);
    if (item.configItems && item.configItems.length > 0) {
      for (const sub of item.configItems) {
        rows.push([
          `   ↳ ${sub.title}`,
          "Inclus",
          String(sub.quantity * item.quantity),
          formatXof(sub.unitPriceXof),
          "—",
        ]);
      }
    }
  }

  autoTable(doc, {
    startY: 84,
    head: [["Désignation", "Type", "Qté", "P.U. TTC", "Total TTC"]],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: primary,
      textColor: 255,
      fontSize: 9,
      fontStyle: "bold",
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [31, 41, 55],
    },
    columnStyles: {
      0: { cellWidth: 86 },
      1: { cellWidth: 22 },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 30, halign: "right" },
      4: { cellWidth: 30, halign: "right" },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || 140) + 10;

  doc.setFillColor(244, 246, 250);
  doc.roundedRect(114, finalY, 82, 30, 3, 3, "F");

  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.setFont("helvetica", "normal");
  doc.text("Sous-total :", 118, finalY + 8);
  doc.text(formatXof(order.subtotalXof), 192, finalY + 8, { align: "right" });

  if (order.discountXof > 0) {
    doc.setTextColor(5, 150, 105);
    doc.text("Remise :", 118, finalY + 14);
    doc.text(`-${formatXof(order.discountXof)}`, 192, finalY + 14, {
      align: "right",
    });
  }

  doc.setTextColor(primary[0], primary[1], primary[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Total TTC :", 118, finalY + 23);
  doc.text(formatXof(order.totalXof), 192, finalY + 23, { align: "right" });

  if (order.notes) {
    doc.setTextColor(55, 65, 81);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Instructions client :", 14, finalY + 42);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.text(doc.splitTextToSize(order.notes, 180), 14, finalY + 48);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `Suivi central : ${settings.emailFollowUp} • pos.senservicestechnology.com • Paiements : Wave / Orange Money / Virement / Espèces`,
    14,
    285
  );

  doc.save(`${order.orderNumber}-Proforma-SenServices.pdf`);
}

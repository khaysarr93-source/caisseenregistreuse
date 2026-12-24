import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, getServerCatalogData } from "@/lib/firebase/server";
import { SECTORS } from "@/lib/data/seed-data";
import { calculateConfiguratorPricing } from "@/lib/pricing";
import { sendQuoteEmail } from "@/lib/email/mailer";
import { generateDocNumber } from "@/lib/utils";
import {
  isLocalDevFallbackEnabled,
  saveLocalQuote,
} from "@/lib/data/local-dev-store";
import type { Quote, SectorId } from "@/types/pos";

interface IncomingQuotePayload {
  sector?: SectorId;
  terminalId?: string | null;
  terminalQty?: number;
  selectedPeripherals?: { productId: string; quantity: number }[];
  softwareId?: string | null;
  selectedServiceIds?: string[];
  packOverridePercent?: number;
  channel?: "web" | "whatsapp";
  notes?: string;
  customer?: {
    fullName?: string;
    company?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as IncomingQuotePayload;
    const channel = body.channel === "whatsapp" ? "whatsapp" : "web";
    const fullName = body.customer?.fullName?.trim() || "Prospect Configurateur";
    const phone = body.customer?.phone?.trim() || "";
    const email = body.customer?.email?.trim() || "";

    if (channel === "web" && (!email || !email.includes("@"))) {
      return NextResponse.json(
        { error: "Veuillez saisir une adresse e-mail valide pour recevoir votre devis." },
        { status: 400 }
      );
    }

    const sector: SectorId = SECTORS.some((s) => s.id === body.sector)
      ? (body.sector as SectorId)
      : "commerce";
    const sectorLabel = SECTORS.find((s) => s.id === sector)?.label || sector;

    // Recalcul strict côté serveur (ignore tout prix envoyé par le client)
    const { settings, products, source } = await getServerCatalogData();

    const calc = calculateConfiguratorPricing({
      terminalId: body.terminalId || null,
      terminalQty: Number(body.terminalQty) || 1,
      selectedPeripherals: Array.isArray(body.selectedPeripherals)
        ? body.selectedPeripherals
        : [],
      softwareId: body.softwareId || null,
      selectedServiceIds: Array.isArray(body.selectedServiceIds)
        ? body.selectedServiceIds
        : [],
      products,
      discountRules: settings.discountRules,
      packOverridePercent: body.packOverridePercent,
    });

    if (calc.lines.length === 0) {
      return NextResponse.json(
        { error: "Veuillez sélectionner au moins un équipement pour générer un devis." },
        { status: 400 }
      );
    }

    const quoteNumber = generateDocNumber("DEV");
    const now = new Date().toISOString();

    const quoteDoc: Quote = {
      id: quoteNumber,
      quoteNumber,
      sector,
      sectorLabel,
      config: calc.lines,
      hardwareSubtotalXof: calc.hardwareSubtotalXof,
      softwareServicesSubtotalXof: calc.softwareServicesSubtotalXof,
      discountPercent: calc.discountPercent,
      discountXof: calc.discountXof,
      discountLabel: calc.discountLabel || undefined,
      estimatedTotalXof: calc.estimatedTotalXof,
      customer: {
        fullName,
        company: body.customer?.company?.trim() || "",
        phone,
        email,
        address: body.customer?.address?.trim() || "",
      },
      channel,
      status: "Nouveau",
      notes: body.notes?.trim() || "",
      createdAt: now,
      updatedAt: now,
    };

    let persisted = false;
    let storageMode: "firestore" | "local-dev" | "none" = "none";
    const adminDb = getAdminDb();
    if (adminDb) {
      await adminDb.collection("quotes").doc(quoteNumber).set(quoteDoc);
      persisted = true;
      storageMode = "firestore";
    } else if (isLocalDevFallbackEnabled()) {
      saveLocalQuote(quoteDoc);
      persisted = true;
      storageMode = "local-dev";
    }

    const emailResult = await sendQuoteEmail(quoteDoc, settings);

    return NextResponse.json({
      ok: true,
      quote: quoteDoc,
      persisted,
      storageMode,
      pricingSource: source,
      email: emailResult,
    });
  } catch (err) {
    console.error("[api/quotes] Erreur:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la génération du devis." },
      { status: 500 }
    );
  }
}

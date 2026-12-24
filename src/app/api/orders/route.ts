import { NextRequest, NextResponse } from "next/server";
import {
  getAdminDb,
  getServerCatalogData,
  stripUndefinedDeep,
} from "@/lib/firebase/server";
import { calculateConfiguratorPricing, computeBestDiscount } from "@/lib/pricing";
import { sendOrderConfirmationEmail } from "@/lib/email/mailer";
import { generateDocNumber } from "@/lib/utils";
import {
  isLocalDevFallbackEnabled,
  saveLocalOrder,
} from "@/lib/data/local-dev-store";
import type { Order, OrderItem, PaymentMethod } from "@/types/pos";

const VALID_PAYMENTS: PaymentMethod[] = [
  "Wave",
  "Orange Money",
  "Virement bancaire",
  "Espèces",
];

interface IncomingOrderItem {
  type: "product" | "pack";
  productId?: string;
  packId?: string;
  quantity: number;
  title?: string;
  configItems?: { productId: string; quantity: number }[];
  softwareId?: string | null;
  serviceIds?: string[];
  terminalId?: string | null;
  terminalQty?: number;
}

interface IncomingOrderPayload {
  customer?: {
    fullName?: string;
    company?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  city?: string;
  country?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  items?: IncomingOrderItem[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as IncomingOrderPayload;

    const fullName = body.customer?.fullName?.trim();
    const phone = body.customer?.phone?.trim();
    const email = body.customer?.email?.trim();
    const city = body.city?.trim() || "Dakar";
    const country = body.country?.trim() || "Sénégal";

    if (!fullName || !phone || !email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Veuillez renseigner un nom, un téléphone et une adresse e-mail valides." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Votre panier est vide." },
        { status: 400 }
      );
    }

    const paymentMethod: PaymentMethod = VALID_PAYMENTS.includes(
      body.paymentMethod as PaymentMethod
    )
      ? (body.paymentMethod as PaymentMethod)
      : "Wave";

    // Recalcul strict côté serveur depuis Firestore (ou seed fallback en dev local)
    const { settings, products, packs, source } = await getServerCatalogData();
    const productMap = new Map(products.map((p) => [p.id, p]));
    const packMap = new Map(packs.map((p) => [p.id, p]));

    const verifiedItems: OrderItem[] = [];
    let totalTerminals = 0;
    let subtotalXof = 0;
    let combinedDiscountXof = 0;

    for (const raw of body.items) {
      const qty = Math.max(1, Math.min(50, Math.floor(Number(raw.quantity) || 1)));

      if (raw.type === "product" && raw.productId) {
        const prod = productMap.get(raw.productId);
        if (!prod) continue;
        if (prod.configuratorType === "terminal") totalTerminals += qty;
        const lineTotal = prod.priceXof * qty;
        subtotalXof += lineTotal;
        verifiedItems.push({
          type: "product",
          productId: prod.id,
          title: prod.title,
          quantity: qty,
          unitPriceXof: prod.priceXof,
          lineTotalXof: lineTotal,
        });
      } else if (raw.type === "pack") {
        // Pack prédéfini OU pack configuré sur mesure
        let packDiscountOverride: number | undefined;
        let peripherals: { productId: string; quantity: number }[] = [];
        let terminalId = raw.terminalId || null;
        let terminalQty = raw.terminalQty || 1;
        let softwareId = raw.softwareId || null;
        let serviceIds = raw.serviceIds || [];
        let packTitle = raw.title?.trim() || "Pack caisse configuré";

        if (raw.packId && packMap.has(raw.packId)) {
          const preset = packMap.get(raw.packId)!;
          packTitle = preset.title;
          packDiscountOverride = preset.discountPercent;
          softwareId = preset.softwareId || null;
          serviceIds = preset.serviceIds || [];
          const firstTerminal = preset.items.find(
            (i) => productMap.get(i.productId)?.configuratorType === "terminal"
          );
          if (firstTerminal) {
            terminalId = firstTerminal.productId;
            terminalQty = firstTerminal.quantity;
            peripherals = preset.items.filter(
              (i) => i.productId !== firstTerminal.productId
            );
          } else {
            peripherals = preset.items;
          }
        } else if (Array.isArray(raw.configItems) && raw.configItems.length > 0) {
          const foundTerminal = raw.configItems.find(
            (i) => productMap.get(i.productId)?.configuratorType === "terminal"
          );
          if (foundTerminal) {
            terminalId = foundTerminal.productId;
            terminalQty = foundTerminal.quantity;
          }
          peripherals = raw.configItems.filter(
            (i) =>
              i.productId !== terminalId &&
              productMap.get(i.productId)?.configuratorType !== "software" &&
              productMap.get(i.productId)?.configuratorType !== "service"
          );
          const foundSw = raw.configItems.find(
            (i) => productMap.get(i.productId)?.configuratorType === "software"
          );
          if (foundSw) softwareId = foundSw.productId;
          serviceIds = raw.configItems
            .filter((i) => productMap.get(i.productId)?.configuratorType === "service")
            .map((i) => i.productId);
        }

        const calc = calculateConfiguratorPricing({
          terminalId,
          terminalQty,
          selectedPeripherals: peripherals,
          softwareId,
          selectedServiceIds: serviceIds,
          products,
          discountRules: settings.discountRules,
          packOverridePercent: packDiscountOverride,
        });

        if (calc.lines.length === 0) continue;
        totalTerminals += calc.terminalCount * qty;
        const unitPackTotal = calc.estimatedTotalXof;
        const lineSubtotal = calc.subtotalXof * qty;
        subtotalXof += lineSubtotal;
        combinedDiscountXof += calc.discountXof * qty;

        verifiedItems.push({
          type: "pack",
          ...(raw.packId ? { packId: raw.packId } : {}),
          title: packTitle,
          quantity: qty,
          unitPriceXof: unitPackTotal,
          lineTotalXof: unitPackTotal * qty,
          discountPercent: calc.discountPercent,
          configItems: calc.lines.map((l) => ({
            productId: l.productId,
            title: l.title,
            quantity: l.quantity,
            unitPriceXof: l.unitPriceXof,
          })),
        });
      }
    }

    if (verifiedItems.length === 0) {
      return NextResponse.json(
        { error: "Aucun article valide trouvé dans le catalogue." },
        { status: 400 }
      );
    }

    // Remise globale supplémentaire si elle dépasse les remises déjà appliquées aux packs
    const globalDiscount = computeBestDiscount(
      subtotalXof,
      totalTerminals,
      settings.discountRules
    );
    const finalDiscountXof = Math.max(combinedDiscountXof, globalDiscount.amountXof);
    const finalTotalXof = Math.max(0, subtotalXof - finalDiscountXof);
    const discountLabel =
      globalDiscount.amountXof >= combinedDiscountXof && globalDiscount.label
        ? globalDiscount.label
        : finalDiscountXof > 0
          ? "Remise Pack automatique"
          : undefined;

    const orderNumber = generateDocNumber("POS");
    const now = new Date().toISOString();

    const orderDoc: Order = {
      id: orderNumber,
      orderNumber,
      customer: {
        fullName,
        company: body.customer?.company?.trim() || "",
        phone,
        email,
        address: body.customer?.address?.trim() || "",
      },
      items: verifiedItems,
      subtotalXof,
      discountXof: finalDiscountXof,
      ...(discountLabel ? { discountLabel } : {}),
      totalXof: finalTotalXof,
      paymentMethod,
      city,
      country,
      status: paymentMethod === "Espèces" ? "Nouveau" : "En attente paiement",
      notes: body.notes?.trim() || "",
      createdAt: now,
      updatedAt: now,
    };

    const cleanOrderDoc = stripUndefinedDeep(orderDoc);

    let persisted = false;
    let storageMode: "firestore" | "local-dev" | "none" = "none";
    const adminDb = getAdminDb();
    if (adminDb) {
      await adminDb.collection("orders").doc(orderNumber).set(cleanOrderDoc);
      persisted = true;
      storageMode = "firestore";
    } else if (isLocalDevFallbackEnabled()) {
      saveLocalOrder(cleanOrderDoc);
      persisted = true;
      storageMode = "local-dev";
    }

    let emailResult: {
      sent: boolean;
      provider: "resend" | "smtp" | "log";
      recipients: string[];
      error?: string;
    };
    try {
      emailResult = await sendOrderConfirmationEmail(cleanOrderDoc, settings);
    } catch (emailErr) {
      console.error("[api/orders] Erreur e-mail non bloquante:", emailErr);
      emailResult = {
        sent: false,
        provider: "log",
        recipients: [],
        error: emailErr instanceof Error ? emailErr.message : "Erreur e-mail",
      };
    }

    return NextResponse.json({
      ok: true,
      order: cleanOrderDoc,
      persisted,
      storageMode,
      pricingSource: source,
      email: emailResult,
    });
  } catch (err) {
    console.error("[api/orders] Erreur:", err);
    const code = (err as { code?: string | number })?.code;
    return NextResponse.json(
      {
        error: "Impossible d'enregistrer la commande pour le moment.",
        ...(code !== undefined ? { code: String(code) } : {}),
      },
      { status: 500 }
    );
  }
}

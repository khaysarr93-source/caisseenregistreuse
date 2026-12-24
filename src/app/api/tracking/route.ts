import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isAdminSdkConfigured } from "@/lib/firebase/server";
import {
  findLocalOrder,
  findLocalQuote,
  isLocalDevFallbackEnabled,
} from "@/lib/data/local-dev-store";
import type { Order, Quote } from "@/types/pos";

function matchesContact(
  customer: { email?: string; phone?: string } | undefined,
  contactInput: string
): boolean {
  if (!customer) return false;
  const cleanContact = contactInput.trim().toLowerCase();
  if (!cleanContact) return false;

  if (cleanContact.includes("@")) {
    return (customer.email || "").trim().toLowerCase() === cleanContact;
  }

  const inputDigits = cleanContact.replace(/\D/g, "");
  const phoneDigits = (customer.phone || "").replace(/\D/g, "");
  if (inputDigits.length < 4 || phoneDigits.length < 4) return false;
  return (
    phoneDigits.endsWith(inputDigits.slice(-4)) ||
    phoneDigits.includes(inputDigits)
  );
}

export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
    const contact = (req.nextUrl.searchParams.get("contact") || "").trim();

    if (!code || !contact) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner votre numéro de dossier (POS-2026-XXXX ou DEV-2026-XXXX) et votre e-mail ou téléphone.",
        },
        { status: 400 }
      );
    }

    const isQuote = code.startsWith("DEV-");

    if (!isAdminSdkConfigured()) {
      if (isLocalDevFallbackEnabled()) {
        if (isQuote) {
          const q = findLocalQuote(code);
          if (!q) {
            return NextResponse.json(
              {
                error:
                  "Aucun devis trouvé avec ce numéro dans le stockage local. Vérifiez le format (DEV-2026-XXXX).",
              },
              { status: 404 }
            );
          }
          if (!matchesContact(q.customer, contact)) {
            return NextResponse.json(
              { error: "L'e-mail ou le téléphone ne correspond pas à ce devis." },
              { status: 403 }
            );
          }
          return NextResponse.json({
            ok: true,
            source: "local-dev",
            tracking: {
              type: "quote",
              number: q.quoteNumber || code,
              status: q.status,
              createdAt: q.createdAt,
              updatedAt: q.updatedAt || q.createdAt,
              totalXof: q.estimatedTotalXof,
              sectorLabel: q.sectorLabel,
              channel: q.channel,
              itemsCount: q.config?.reduce((s, i) => s + (i.quantity || 1), 0) || 0,
              items: (q.config || []).map((i) => ({
                title: i.title,
                quantity: i.quantity,
              })),
            },
          });
        }

        const o = findLocalOrder(code);
        if (!o) {
          return NextResponse.json(
            {
              error:
                "Aucune commande trouvée avec ce numéro dans le stockage local. Vérifiez le format (POS-2026-XXXX).",
            },
            { status: 404 }
          );
        }
        if (!matchesContact(o.customer, contact)) {
          return NextResponse.json(
            { error: "L'e-mail ou le téléphone ne correspond pas à cette commande." },
            { status: 403 }
          );
        }
        return NextResponse.json({
          ok: true,
          source: "local-dev",
          tracking: {
            type: "order",
            number: o.orderNumber || code,
            status: o.status,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt || o.createdAt,
            totalXof: o.totalXof,
            city: o.city,
            country: o.country,
            paymentMethod: o.paymentMethod,
            itemsCount: o.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0,
            items: (o.items || []).map((i) => ({
              title: i.title,
              quantity: i.quantity,
            })),
          },
        });
      }

      return NextResponse.json(
        {
          ok: false,
          mode: "unconfigured",
          error:
            "Le suivi automatisé en ligne s'activera dès la configuration de FIREBASE_SERVICE_ACCOUNT_KEY sur le serveur Vercel. En attendant, contactez notre équipe sur WhatsApp avec votre numéro.",
        },
        { status: 503 }
      );
    }

    const db = getAdminDb()!;
    const collectionName = isQuote ? "quotes" : "orders";
    const snap = await db.collection(collectionName).doc(code).get();

    if (!snap.exists) {
      return NextResponse.json(
        {
          error:
            "Aucun dossier trouvé avec ce numéro. Vérifiez le format (ex. POS-2026-1234 ou DEV-2026-1234).",
        },
        { status: 404 }
      );
    }

    if (isQuote) {
      const q = snap.data() as Quote;
      if (!matchesContact(q.customer, contact)) {
        return NextResponse.json(
          { error: "L'e-mail ou le téléphone ne correspond pas à ce devis." },
          { status: 403 }
        );
      }

      return NextResponse.json({
        ok: true,
        tracking: {
          type: "quote",
          number: q.quoteNumber || code,
          status: q.status,
          createdAt: q.createdAt,
          updatedAt: q.updatedAt || q.createdAt,
          totalXof: q.estimatedTotalXof,
          sectorLabel: q.sectorLabel,
          channel: q.channel,
          itemsCount: q.config?.reduce((s, i) => s + (i.quantity || 1), 0) || 0,
          items: (q.config || []).map((i) => ({
            title: i.title,
            quantity: i.quantity,
          })),
        },
      });
    }

    const o = snap.data() as Order;
    if (!matchesContact(o.customer, contact)) {
      return NextResponse.json(
        { error: "L'e-mail ou le téléphone ne correspond pas à cette commande." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      tracking: {
        type: "order",
        number: o.orderNumber || code,
        status: o.status,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt || o.createdAt,
        totalXof: o.totalXof,
        city: o.city,
        country: o.country,
        paymentMethod: o.paymentMethod,
        itemsCount: o.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0,
        items: (o.items || []).map((i) => ({
          title: i.title,
          quantity: i.quantity,
        })),
      },
    });
  } catch (err) {
    console.error("[api/tracking] Erreur:", err);
    return NextResponse.json(
      { error: "Erreur lors de la recherche de votre dossier." },
      { status: 500 }
    );
  }
}

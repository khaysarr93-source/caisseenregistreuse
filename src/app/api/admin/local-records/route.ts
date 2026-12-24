import { NextRequest, NextResponse } from "next/server";
import {
  isLocalDevFallbackEnabled,
  listLocalOrders,
  listLocalQuotes,
  updateLocalRecordStatus,
} from "@/lib/data/local-dev-store";
import type { OrderStatus } from "@/types/pos";

const VALID_STATUSES: OrderStatus[] = [
  "Nouveau",
  "En attente paiement",
  "Confirmé",
  "En installation",
  "Livré",
  "Annulé",
];

export async function GET() {
  if (!isLocalDevFallbackEnabled()) {
    return NextResponse.json(
      { error: "Stockage local désactivé en production." },
      { status: 403 }
    );
  }
  return NextResponse.json({
    ok: true,
    orders: listLocalOrders(),
    quotes: listLocalQuotes(),
  });
}

export async function PATCH(req: NextRequest) {
  if (!isLocalDevFallbackEnabled()) {
    return NextResponse.json(
      { error: "Stockage local désactivé en production." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as {
      docType?: "order" | "quote";
      docId?: string;
      status?: OrderStatus;
    };
    if (
      !body.docId ||
      (body.docType !== "order" && body.docType !== "quote") ||
      !VALID_STATUSES.includes(body.status as OrderStatus)
    ) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }
    const updated = updateLocalRecordStatus(
      body.docType,
      body.docId,
      body.status as OrderStatus
    );
    if (!updated) {
      return NextResponse.json({ error: "Dossier local introuvable." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, status: body.status });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, getServerCatalogData } from "@/lib/firebase/server";
import { sendStatusUpdateEmail } from "@/lib/email/mailer";
import type { OrderStatus } from "@/types/pos";

const VALID_STATUSES: OrderStatus[] = [
  "Nouveau",
  "En attente paiement",
  "Confirmé",
  "En installation",
  "Livré",
  "Annulé",
];

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        {
          error:
            "Firebase Admin SDK n'est pas encore configuré sur ce serveur (FIREBASE_SERVICE_ACCOUNT_KEY).",
        },
        { status: 503 }
      );
    }

    if (!token) {
      return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    }

    const decoded = await adminAuth.verifyIdToken(token);
    const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
    const userData = userSnap.data() as { role?: string; isActive?: boolean } | undefined;

    if (
      !userSnap.exists ||
      !userData?.isActive ||
      !["super_admin", "commercial", "technicien"].includes(userData.role || "")
    ) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = (await req.json()) as {
      docType?: "order" | "quote";
      docId?: string;
      status?: OrderStatus;
      note?: string;
      notifyClient?: boolean;
    };

    if (!body.docId || (body.docType !== "order" && body.docType !== "quote")) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }

    if (!VALID_STATUSES.includes(body.status as OrderStatus)) {
      return NextResponse.json({ error: "Statut non autorisé." }, { status: 400 });
    }

    const collectionName = body.docType === "order" ? "orders" : "quotes";
    const docRef = adminDb.collection(collectionName).doc(body.docId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
    }

    const docData = docSnap.data() as {
      orderNumber?: string;
      quoteNumber?: string;
      customer?: { email?: string; fullName?: string };
    };

    await docRef.update({
      status: body.status,
      updatedAt: new Date().toISOString(),
    });

    let emailResult = null;
    if (body.notifyClient !== false && docData.customer?.email) {
      const { settings } = await getServerCatalogData();
      emailResult = await sendStatusUpdateEmail({
        docNumber: docData.orderNumber || docData.quoteNumber || body.docId,
        docType: body.docType,
        status: body.status as string,
        customerEmail: docData.customer.email,
        customerName: docData.customer.fullName || "Client",
        note: body.note,
        settings,
      });
    }

    return NextResponse.json({ ok: true, status: body.status, email: emailResult });
  } catch (err) {
    console.error("[api/admin/status] Erreur:", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du statut." },
      { status: 500 }
    );
  }
}

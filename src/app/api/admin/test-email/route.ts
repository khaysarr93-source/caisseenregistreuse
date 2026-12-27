import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, getServerCatalogData } from "@/lib/firebase/server";
import { sendTestEmail } from "@/lib/email/mailer";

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

    const body = (await req.json().catch(() => ({}))) as { to?: string };
    const { settings } = await getServerCatalogData();
    const targetEmail = (body.to || settings.emailFollowUp || "").trim();

    if (!targetEmail || !targetEmail.includes("@")) {
      return NextResponse.json(
        { error: "Veuillez renseigner une adresse e-mail de test valide." },
        { status: 400 }
      );
    }

    const result = await sendTestEmail(targetEmail, settings);
    return NextResponse.json({
      ok: result.sent,
      email: result,
    });
  } catch (err) {
    console.error("[api/admin/test-email] Erreur:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors du test d'envoi e-mail.",
      },
      { status: 500 }
    );
  }
}

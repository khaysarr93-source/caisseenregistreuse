import nodemailer from "nodemailer";
import { formatXof, normalizeFollowUpEmail } from "@/lib/utils";
import type { EmailTemplate, Order, Quote, SiteSettings } from "@/types/pos";

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "smtp" | "log";
  recipients: string[];
  error?: string;
  meta?: {
    host?: string;
    port?: number;
    secure?: boolean;
    fallbackUsed?: boolean;
  };
}

function interpolate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapBrandedHtml(params: {
  brandName: string;
  primaryColor: string;
  accentColor: string;
  heading: string;
  intro: string;
  bodyHtml: string;
  footer: string;
}): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#F4F6FA;font-family:Inter,Arial,sans-serif;color:#111827;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FA;padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;">
          <tr>
            <td style="background:${escapeHtml(params.primaryColor)};padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">${escapeHtml(params.brandName)}</div>
              <h1 style="margin:8px 0 0 0;font-size:20px;font-weight:700;line-height:1.3;">${escapeHtml(params.heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#374151;">${escapeHtml(params.intro)}</p>
              ${params.bodyHtml}
              <hr style="border:none;border-top:1px solid #E5E7EB;margin:22px 0;" />
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;">${escapeHtml(params.footer)}</p>
            </td>
          </tr>
          <tr>
            <td style="background:#F9FAFB;padding:14px 28px;border-top:1px solid #E5E7EB;font-size:11px;color:#6B7280;text-align:center;">
              <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${escapeHtml(params.accentColor)};color:#FFFFFF;font-weight:600;margin-right:6px;">POS</span>
              pos.senservicestechnology.com • Sénégal et sous-région
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function dispatchEmail(params: {
  to: string[];
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<EmailSendResult> {
  const uniqueTo = Array.from(
    new Set(params.to.map((e) => e.trim()).filter((e) => e.includes("@")))
  );
  if (uniqueTo.length === 0) {
    return { sent: false, provider: "log", recipients: [], error: "Aucun destinataire valide" };
  }

  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = process.env.SMTP_PASS || "";
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const from =
    (process.env.EMAIL_FROM || "").trim() ||
    `SenServices Technology POS <${smtpUser || "contact@senservicestechnology.online"}>`;

  // Option 1 : Resend API
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: uniqueTo,
          subject: params.subject,
          html: params.html,
          reply_to: params.replyTo,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Resend HTTP ${res.status}: ${text}`);
      }
      return { sent: true, provider: "resend", recipients: uniqueTo };
    } catch (err) {
      console.error("[mailer] Erreur Resend:", err);
      return {
        sent: false,
        provider: "resend",
        recipients: uniqueTo,
        error: err instanceof Error ? err.message : "Erreur Resend",
      };
    }
  }

  // Option 2 : SMTP Nodemailer (avec timeouts, SNI TLS et repli auto 465 -> 587 STARTTLS)
  if (smtpHost && smtpUser && smtpPass) {
    const portRaw = (process.env.SMTP_PORT || "465").trim();
    const port = Number(portRaw) || 465;
    const secureEnv = (process.env.SMTP_SECURE || "").trim().toLowerCase();
    const secure =
      secureEnv !== "" ? secureEnv === "true" : port === 465;

    const sendWithConfig = async (targetPort: number, targetSecure: boolean) => {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: targetPort,
        secure: targetSecure,
        ...(targetPort === 587 && !targetSecure ? { requireTLS: true } : {}),
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        tls: {
          servername: smtpHost,
        },
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from,
        to: uniqueTo.join(", "),
        subject: params.subject,
        html: params.html,
        replyTo: params.replyTo,
      });
    };

    try {
      await sendWithConfig(port, secure);
      return {
        sent: true,
        provider: "smtp",
        recipients: uniqueTo,
        meta: { host: smtpHost, port, secure, fallbackUsed: false },
      };
    } catch (err) {
      const errObj = err as {
        code?: string;
        responseCode?: number;
        message?: string;
      };
      const isAuthError =
        errObj?.code === "EAUTH" || errObj?.responseCode === 535;

      // Repli automatique 465 SSL -> 587 STARTTLS si erreur réseau/TLS (hors mauvais mot de passe)
      if (!isAuthError && port === 465) {
        try {
          await sendWithConfig(587, false);
          return {
            sent: true,
            provider: "smtp",
            recipients: uniqueTo,
            meta: {
              host: smtpHost,
              port: 587,
              secure: false,
              fallbackUsed: true,
            },
          };
        } catch (fallbackErr) {
          const fb = fallbackErr as {
            code?: string;
            responseCode?: number;
            message?: string;
          };
          console.error("[mailer] Erreur SMTP (465 & repli 587):", err, fallbackErr);
          const detail = [
            fb?.code ? `[${fb.code}]` : null,
            fb?.responseCode ? `(${fb.responseCode})` : null,
            fb?.message || errObj?.message || "Erreur SMTP",
          ]
            .filter(Boolean)
            .join(" ");
          return {
            sent: false,
            provider: "smtp",
            recipients: uniqueTo,
            error: detail,
            meta: { host: smtpHost, port: 587, secure: false, fallbackUsed: true },
          };
        }
      }

      console.error("[mailer] Erreur SMTP:", err);
      const detail = [
        errObj?.code ? `[${errObj.code}]` : null,
        errObj?.responseCode ? `(${errObj.responseCode})` : null,
        errObj?.message || "Erreur SMTP",
      ]
        .filter(Boolean)
        .join(" ");
      return {
        sent: false,
        provider: "smtp",
        recipients: uniqueTo,
        error: detail,
        meta: { host: smtpHost, port, secure, fallbackUsed: false },
      };
    }
  }

  // Mode développement / aperçu sans identifiants SMTP ou Resend
  console.info(
    `[mailer:preview] Envoi simulé -> Destinataires: ${uniqueTo.join(", ")} | Sujet: ${params.subject}`
  );
  return { sent: false, provider: "log", recipients: uniqueTo };
}

export async function sendOrderConfirmationEmail(
  order: Order,
  settings: SiteSettings
): Promise<EmailSendResult> {
  const followUp = normalizeFollowUpEmail(
    process.env.EMAIL_FOLLOW_UP || settings.emailFollowUp
  );
  const template: EmailTemplate = settings.emailTemplates.orderConfirmation;
  const vars = {
    orderNumber: order.orderNumber,
    docNumber: order.orderNumber,
    status: order.status,
    customerName: order.customer.fullName,
  };

  const rowsHtml = order.items
    .map(
      (item) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;">${escapeHtml(item.title)}</td>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;text-align:center;">${item.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;text-align:right;white-space:nowrap;">${formatXof(item.lineTotalXof)}</td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div style="background:#F4F6FA;border-radius:10px;padding:14px;margin-bottom:16px;font-size:13px;">
      <div><strong>N° commande :</strong> ${escapeHtml(order.orderNumber)}</div>
      <div><strong>Client :</strong> ${escapeHtml(order.customer.fullName)} ${order.customer.company ? `(${escapeHtml(order.customer.company)})` : ""}</div>
      <div><strong>Téléphone :</strong> ${escapeHtml(order.customer.phone)}</div>
      <div><strong>Ville / Pays :</strong> ${escapeHtml(order.city)}, ${escapeHtml(order.country)}</div>
      <div><strong>Paiement :</strong> ${escapeHtml(order.paymentMethod)}</div>
      <div><strong>Statut :</strong> ${escapeHtml(order.status)}</div>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px;">
      <thead>
        <tr style="background:#F9FAFB;">
          <th style="padding:8px;text-align:left;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Désignation</th>
          <th style="padding:8px;text-align:center;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Qté</th>
          <th style="padding:8px;text-align:right;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="text-align:right;font-size:14px;">
      ${order.discountXof > 0 ? `<div style="color:#059669;margin-bottom:4px;">Remise : -${formatXof(order.discountXof)}</div>` : ""}
      <div style="font-size:18px;font-weight:800;color:${escapeHtml(settings.colors.primary)};">Total TTC : ${formatXof(order.totalXof)}</div>
    </div>
  `;

  const html = wrapBrandedHtml({
    brandName: settings.brandName,
    primaryColor: settings.colors.primary,
    accentColor: settings.colors.accent,
    heading: `Commande ${order.orderNumber}`,
    intro: interpolate(template.intro, vars),
    bodyHtml,
    footer: interpolate(template.footer, vars),
  });

  return dispatchEmail({
    to: [order.customer.email, followUp],
    subject: interpolate(template.subject, vars),
    html,
    replyTo: followUp,
  });
}

export async function sendQuoteEmail(
  quote: Quote,
  settings: SiteSettings
): Promise<EmailSendResult> {
  const followUp = normalizeFollowUpEmail(
    process.env.EMAIL_FOLLOW_UP || settings.emailFollowUp
  );
  const template: EmailTemplate = settings.emailTemplates.quoteRequest;
  const vars = {
    quoteNumber: quote.quoteNumber,
    docNumber: quote.quoteNumber,
    status: quote.status,
    customerName: quote.customer.fullName,
  };

  const rowsHtml = quote.config
    .map(
      (line) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;">${escapeHtml(line.title)}</td>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;text-align:center;">${line.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #E5E7EB;font-size:13px;text-align:right;white-space:nowrap;">${formatXof(line.lineTotalXof)}</td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div style="background:#F4F6FA;border-radius:10px;padding:14px;margin-bottom:16px;font-size:13px;">
      <div><strong>N° devis :</strong> ${escapeHtml(quote.quoteNumber)}</div>
      <div><strong>Secteur :</strong> ${escapeHtml(quote.sectorLabel)}</div>
      <div><strong>Prospect :</strong> ${escapeHtml(quote.customer.fullName)} ${quote.customer.company ? `(${escapeHtml(quote.customer.company)})` : ""}</div>
      <div><strong>Contact :</strong> ${escapeHtml(quote.customer.phone)} • ${escapeHtml(quote.customer.email || "Non renseigné")}</div>
      <div><strong>Canal :</strong> ${quote.channel === "whatsapp" ? "WhatsApp" : "Configurateur Web"}</div>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px;">
      <thead>
        <tr style="background:#F9FAFB;">
          <th style="padding:8px;text-align:left;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Élément</th>
          <th style="padding:8px;text-align:center;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Qté</th>
          <th style="padding:8px;text-align:right;font-size:12px;color:#6B7280;border-bottom:2px solid #E5E7EB;">Montant</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="text-align:right;font-size:13px;line-height:1.7;">
      <div>Sous-total matériel : <strong>${formatXof(quote.hardwareSubtotalXof)}</strong></div>
      <div>Logiciel & services : <strong>${formatXof(quote.softwareServicesSubtotalXof)}</strong></div>
      ${quote.discountXof > 0 ? `<div style="color:#059669;">${escapeHtml(quote.discountLabel || "Remise pack")} : <strong>-${formatXof(quote.discountXof)}</strong></div>` : ""}
      <div style="font-size:18px;font-weight:800;color:${escapeHtml(settings.colors.primary)};margin-top:6px;">Total estimatif TTC : ${formatXof(quote.estimatedTotalXof)}</div>
    </div>
  `;

  const html = wrapBrandedHtml({
    brandName: settings.brandName,
    primaryColor: settings.colors.primary,
    accentColor: settings.colors.accent,
    heading: `Devis ${quote.quoteNumber}`,
    intro: interpolate(template.intro, vars),
    bodyHtml,
    footer: interpolate(template.footer, vars),
  });

  const recipients = quote.customer.email
    ? [quote.customer.email, followUp]
    : [followUp];

  return dispatchEmail({
    to: recipients,
    subject: interpolate(template.subject, vars),
    html,
    replyTo: followUp,
  });
}

export async function sendStatusUpdateEmail(params: {
  docNumber: string;
  docType: "order" | "quote";
  status: string;
  customerEmail: string;
  customerName: string;
  note?: string;
  settings: SiteSettings;
}): Promise<EmailSendResult> {
  const followUp = normalizeFollowUpEmail(
    process.env.EMAIL_FOLLOW_UP || params.settings.emailFollowUp
  );
  const template: EmailTemplate = params.settings.emailTemplates.statusUpdate;
  const vars = {
    docNumber: params.docNumber,
    status: params.status,
    customerName: params.customerName,
  };

  const bodyHtml = `
    <div style="background:#F4F6FA;border-radius:10px;padding:16px;font-size:14px;">
      <div><strong>Dossier :</strong> ${params.docType === "order" ? "Commande" : "Devis"} ${escapeHtml(params.docNumber)}</div>
      <div style="margin-top:6px;"><strong>Nouveau statut :</strong> <span style="color:${escapeHtml(params.settings.colors.secondary)};font-weight:700;">${escapeHtml(params.status)}</span></div>
      ${params.note ? `<div style="margin-top:8px;color:#374151;"><strong>Message :</strong> ${escapeHtml(params.note)}</div>` : ""}
    </div>
  `;

  const html = wrapBrandedHtml({
    brandName: params.settings.brandName,
    primaryColor: params.settings.colors.primary,
    accentColor: params.settings.colors.accent,
    heading: `Statut mis à jour — ${params.docNumber}`,
    intro: interpolate(template.intro, vars),
    bodyHtml,
    footer: interpolate(template.footer, vars),
  });

  return dispatchEmail({
    to: [params.customerEmail, followUp],
    subject: interpolate(template.subject, vars),
    html,
    replyTo: followUp,
  });
}

export async function sendTestEmail(
  toEmail: string,
  settings: SiteSettings
): Promise<EmailSendResult> {
  const followUp = normalizeFollowUpEmail(
    process.env.EMAIL_FOLLOW_UP || settings.emailFollowUp
  );
  const target = toEmail.trim() || followUp;

  const html = wrapBrandedHtml({
    brandName: settings.brandName,
    primaryColor: settings.colors.primary,
    accentColor: settings.colors.accent,
    heading: "Test d'envoi SMTP réussi",
    intro:
      "Cet e-mail de diagnostic confirme que votre serveur de messagerie est correctement connecté à la boutique SenServices Technology POS.",
    bodyHtml: `
      <div style="background:#F4F6FA;border-radius:10px;padding:14px;font-size:13px;line-height:1.6;">
        <div><strong>Destinataire :</strong> ${escapeHtml(target)}</div>
        <div><strong>Date (UTC) :</strong> ${escapeHtml(new Date().toISOString())}</div>
        <div><strong>Adresse de suivi :</strong> ${escapeHtml(followUp)}</div>
      </div>
    `,
    footer:
      "SenServices Technology — Test technique automatique depuis le back-office /admin.",
  });

  return dispatchEmail({
    to: [target],
    subject: "Test SMTP — SenServices Technology POS",
    html,
    replyTo: followUp,
  });
}

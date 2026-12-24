"use client";

import { useState } from "react";
import {
  MapPin,
  Clock,
  Phone,
  MessageCircle,
  Mail,
  Globe,
  Send,
  CheckCircle2,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl } from "@/lib/utils";

export default function ContactPage() {
  const { settings } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sector, setSector] = useState("Commerce / Supérette");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = [
      `Bonjour SenServices Technology 👋`,
      `Je souhaite demander un rappel / une démonstration POS :`,
      `• Nom : ${name}`,
      `• Téléphone : ${phone}`,
      `• Activité : ${sector}`,
      message ? `• Message : ${message}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    setSent(true);
    window.open(
      buildWhatsAppUrl(settings.whatsapp, text),
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-8 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
          Contact &amp; points de présence
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          {settings.brandName} vous accompagne à Dakar, Mbour, Thiès et partout en
          sous-région ({settings.coverageZone}).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coordonnées */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h2 className="text-base font-extrabold text-[var(--color-primary)]">
              Coordonnées officielles
            </h2>
            <ul className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-[var(--color-accent)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Agences</div>
                  <div>{settings.address}</div>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-[var(--color-secondary)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Horaires</div>
                  <div>{settings.hours}</div>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-[var(--color-secondary)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Téléphone</div>
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                    className="hover:text-[var(--color-secondary)] font-semibold"
                  >
                    {settings.phone}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-[var(--color-secondary)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">E-mail de suivi</div>
                  <a
                    href={`mailto:${settings.emailFollowUp}`}
                    className="hover:text-[var(--color-secondary)] break-all"
                  >
                    {settings.emailFollowUp}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Globe className="h-5 w-5 text-[var(--color-secondary)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Zone couverte</div>
                  <div>{settings.coverageZone}</div>
                </div>
              </li>
            </ul>

            <div className="pt-2 grid grid-cols-2 gap-2.5">
              <a
                href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                className="h-11 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Phone className="h-4 w-4" />
                Appeler
              </a>
              <a
                href={buildWhatsAppUrl(
                  settings.whatsapp,
                  "Bonjour SenServices Technology, j'aimerais discuter d'une installation de caisse enregistreuse."
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Formulaire rappel / démo */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-extrabold text-[var(--color-primary)]">
            Demander un rappel ou une démonstration
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Nos techniciens vous présentent les logiciels Suite Fox, Odoo ou Sage et vous
            conseillent sur le matériel adapté à votre point de vente.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom complet *"
              className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Téléphone / WhatsApp *"
              className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option>Commerce / Supérette</option>
            <option>Restaurant / Snack</option>
            <option>Pharmacie / Parapharmacie</option>
            <option>Pressing / Lavage</option>
            <option>Salon / Couture</option>
            <option>Multi-caisses / Entreprise</option>
          </select>

          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Décrivez votre besoin (nombre de caisses, ville, logiciel souhaité...)"
            className="w-full p-3.5 rounded-xl border border-slate-200 text-sm"
          />

          {sent && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Message structuré prêt sur WhatsApp. Notre équipe vous répond rapidement !
              </span>
            </div>
          )}

          <button
            type="submit"
            className="w-full sm:w-auto h-12 px-6 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            Envoyer ma demande sur WhatsApp
          </button>
        </form>
      </div>
    </div>
  );
}

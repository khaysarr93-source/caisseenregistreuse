"use client";

import Link from "next/link";
import {
  MapPin,
  Clock,
  Phone,
  Mail,
  Globe,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl } from "@/lib/utils";

export function Footer() {
  const { settings, categories } = useStore();
  const activeCategories = categories.filter((c) => c.isActive).slice(0, 6);
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "Bonjour SenServices Technology, j'aimerais échanger sur une solution d'encaissement."
  );

  return (
    <footer className="bg-[var(--color-primary)] text-white mt-12 pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="inline-block bg-white rounded-xl p-2 mb-4 keep-light">
            <img
              src={settings.logoUrl || "/images/logo-senservices.svg"}
              alt={settings.brandName}
              className="h-9 w-auto"
            />
          </div>
          <p className="text-sm font-medium text-sky-200 mb-2">
            {settings.slogan}
          </p>
          <p className="text-sm text-white/80 leading-relaxed">
            Solutions d&apos;encaissement certifiées, matériel POS, logiciels Suite Fox,
            Odoo &amp; Sage, installation sur site et maintenance au Sénégal et en
            sous-région.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-200 mb-4">
            Catégories
          </h3>
          <ul className="space-y-2 text-sm text-white/85">
            {activeCategories.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={`/catalogue?categorie=${cat.slug}`}
                  className="hover:text-[var(--color-accent)] transition"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-200 mb-4">
            Navigation rapide
          </h3>
          <ul className="space-y-2 text-sm text-white/85">
            <li>
              <Link href="/" className="hover:text-[var(--color-accent)] transition">
                Accueil boutique
              </Link>
            </li>
            <li>
              <Link
                href="/configurateur"
                className="hover:text-[var(--color-accent)] transition"
              >
                Configurateur de pack temps réel
              </Link>
            </li>
            <li>
              <Link
                href="/catalogue"
                className="hover:text-[var(--color-accent)] transition"
              >
                Catalogue complet (FCFA)
              </Link>
            </li>
            <li>
              <Link
                href="/panier"
                className="hover:text-[var(--color-accent)] transition"
              >
                Mon panier &amp; commande
              </Link>
            </li>
            <li>
              <Link
                href="/suivi"
                className="hover:text-[var(--color-accent)] transition"
              >
                Suivre ma commande / devis
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="hover:text-[var(--color-accent)] transition"
              >
                Contact &amp; points de présence
              </Link>
            </li>
            <li>
              <Link
                href="/admin"
                className="hover:text-[var(--color-accent)] transition"
              >
                Back-office Administration
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-200 mb-4">
            Coordonnées officielles
          </h3>
          <ul className="space-y-2.5 text-sm text-white/85">
            <li className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
              <span>{settings.hours}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-sky-300 shrink-0" />
              <a
                href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                className="hover:underline"
              >
                {settings.phone}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-300 shrink-0" />
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                WhatsApp {settings.whatsapp}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-sky-300 shrink-0" />
              <a
                href={`mailto:${settings.emailFollowUp}`}
                className="hover:underline break-all"
              >
                {settings.emailFollowUp}
              </a>
            </li>
          </ul>

          <div className="flex flex-wrap gap-2 mt-4">
            <a
              href={settings.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg transition"
            >
              <Globe className="h-3.5 w-3.5" />
              senservicestechnology.com
            </a>
            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Facebook
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
          <span>
            © {new Date().getFullYear()} {settings.brandName} — pos.senservicestechnology.com
          </span>
          <span>Paiements : Wave • Orange Money • Virement • Espèces</span>
        </div>
      </div>
    </footer>
  );
}

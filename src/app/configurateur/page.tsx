"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileDown,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
  X,
  AlertCircle,
  RotateCcw,
  Share2,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { SECTORS } from "@/lib/data/seed-data";
import {
  calculateConfiguratorPricing,
  isProductCompatibleWithTerminal,
} from "@/lib/pricing";
import { generateQuotePdf } from "@/lib/pdf/generateQuotePdf";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { buildWhatsAppUrl, cn, formatXof } from "@/lib/utils";
import type { ConfiguratorType, Product, Quote, SectorId } from "@/types/pos";

const WIZARD_STEPS = [
  {
    id: 0,
    shortLabel: "Secteur",
    title: "Choisissez votre secteur d'activité",
    subtitle:
      "Sélectionnez votre métier pour pré-remplir une recommandation modifiable, ou partez d'un pack vierge.",
  },
  {
    id: 1,
    shortLabel: "Terminal",
    title: "Terminal principal (Caisse / TPE)",
    subtitle:
      "Choisissez votre modèle principal et la quantité pour vos besoins multi-caisses.",
  },
  {
    id: 2,
    shortLabel: "Périphériques",
    title: "Périphériques compatibles & consommables",
    subtitle:
      "Compatibilité vérifiée automatiquement avec le terminal sélectionné.",
  },
  {
    id: 3,
    shortLabel: "Logiciel",
    title: "Logiciel de caisse",
    subtitle:
      "Suite Fox (FoxGescom, FoxPressing, FoxLavage), Odoo POS ou Sage — ou continuez sans logiciel.",
  },
  {
    id: 4,
    shortLabel: "Services",
    title: "Services, installation & onduleur",
    subtitle:
      "Ajoutez l'installation sur site, la formation, la maintenance ou un onduleur de protection.",
  },
  {
    id: 5,
    shortLabel: "Récapitulatif",
    title: "Votre pack est prêt !",
    subtitle:
      "Vérifiez chaque ligne de votre tableau récapitulatif, modifiez si besoin puis commandez ou recevez votre devis.",
  },
] as const;

function stepForGroup(group: ConfiguratorType): number {
  switch (group) {
    case "terminal":
      return 1;
    case "peripheral":
    case "consumable":
      return 2;
    case "software":
      return 3;
    case "service":
    case "ups":
      return 4;
    default:
      return 1;
  }
}

function labelForGroup(group: ConfiguratorType): string {
  switch (group) {
    case "terminal":
      return "Terminal";
    case "peripheral":
      return "Périphérique";
    case "consumable":
      return "Consommable";
    case "software":
      return "Logiciel";
    case "service":
      return "Service";
    case "ups":
      return "Onduleur";
    default:
      return "Article";
  }
}

function ConfigurateurContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings, products, packs, addToCart, showToast } = useStore();

  const initialSectorParam = searchParams.get("secteur") as SectorId | null;
  const initialTerminalParam = searchParams.get("terminal");
  const initialSoftwareParam = searchParams.get("logiciel");
  const validInitialSector: SectorId = SECTORS.some((s) => s.id === initialSectorParam)
    ? (initialSectorParam as SectorId)
    : "commerce";

  const initialStep =
    initialTerminalParam || initialSectorParam
      ? 1
      : initialSoftwareParam
        ? 3
        : 0;

  const [currentStep, setCurrentStep] = useState<number>(initialStep);
  const [sector, setSector] = useState<SectorId>(validInitialSector);
  const [terminalId, setTerminalId] = useState<string | null>(null);
  const [terminalQty, setTerminalQty] = useState<number>(1);
  const [peripheralQtys, setPeripheralQtys] = useState<Record<string, number>>({});
  const [softwareId, setSoftwareId] = useState<string | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [infoSoftware, setInfoSoftware] = useState<Product | null>(null);

  const initializedRef = useRef(false);
  const wizardTopRef = useRef<HTMLDivElement | null>(null);

  // Modale devis PDF / e-mail
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerCompany, setCustomerCompany] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [quoteFeedback, setQuoteFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const terminals = useMemo(
    () =>
      products.filter((p) => p.isActive && p.configuratorType === "terminal"),
    [products]
  );
  const peripherals = useMemo(
    () =>
      products.filter(
        (p) =>
          p.isActive &&
          (p.configuratorType === "peripheral" ||
            p.configuratorType === "consumable")
      ),
    [products]
  );
  const softwares = useMemo(
    () =>
      products.filter((p) => p.isActive && p.configuratorType === "software"),
    [products]
  );
  const servicesAndUps = useMemo(
    () =>
      products.filter(
        (p) =>
          p.isActive &&
          (p.configuratorType === "service" || p.configuratorType === "ups")
      ),
    [products]
  );

  // Pré-remplissage automatique à partir du pack secteur recommandé
  const applySectorPreset = useCallback(
    (targetSector: SectorId) => {
      setSector(targetSector);
      const preset = packs.find((pk) => pk.sector === targetSector);
      if (!preset) return;

      let foundTermId: string | null = null;
      let foundTermQty = 1;
      const newPeriphs: Record<string, number> = {};
      const newServices = [...(preset.serviceIds || [])];

      for (const item of preset.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (prod.configuratorType === "terminal" && !foundTermId) {
          foundTermId = prod.id;
          foundTermQty = item.quantity;
        } else if (prod.configuratorType === "ups") {
          if (!newServices.includes(prod.id)) newServices.push(prod.id);
        } else {
          newPeriphs[prod.id] = item.quantity;
        }
      }

      setTerminalId(foundTermId || terminals[0]?.id || null);
      setTerminalQty(foundTermQty);
      setPeripheralQtys(newPeriphs);
      setSoftwareId(preset.softwareId || null);
      setSelectedServiceIds(newServices);
    },
    [packs, products, terminals]
  );

  const startFromBlank = () => {
    setTerminalId(null);
    setTerminalQty(1);
    setPeripheralQtys({});
    setSoftwareId(null);
    setSelectedServiceIds([]);
    showToast("Pack vidé — composez librement étape par étape !");
    goToStep(1);
  };

  useEffect(() => {
    if (initializedRef.current) return;
    if (products.length > 0 && packs.length > 0) {
      initializedRef.current = true;
      applySectorPreset(validInitialSector);
      if (
        initialTerminalParam &&
        products.some(
          (p) => p.id === initialTerminalParam && p.configuratorType === "terminal"
        )
      ) {
        setTerminalId(initialTerminalParam);
      }
      if (
        initialSoftwareParam &&
        products.some(
          (p) => p.id === initialSoftwareParam && p.configuratorType === "software"
        )
      ) {
        setSoftwareId(initialSoftwareParam);
      }
    }
  }, [
    products,
    packs.length,
    validInitialSector,
    initialTerminalParam,
    initialSoftwareParam,
    applySectorPreset,
  ]);

  const goToStep = useCallback((stepIndex: number) => {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, stepIndex));
    setCurrentStep(clamped);
    if (wizardTopRef.current) {
      wizardTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const selectedTerminal = useMemo(
    () => terminals.find((t) => t.id === terminalId) || null,
    [terminals, terminalId]
  );

  const selectedPeripheralsList = useMemo(
    () =>
      Object.entries(peripheralQtys)
        .filter(([, qty]) => qty > 0)
        .map(([productId, quantity]) => ({ productId, quantity })),
    [peripheralQtys]
  );

  const currentPack = useMemo(
    () => packs.find((pk) => pk.sector === sector),
    [packs, sector]
  );

  const pricing = useMemo(
    () =>
      calculateConfiguratorPricing({
        terminalId,
        terminalQty,
        selectedPeripherals: selectedPeripheralsList,
        softwareId,
        selectedServiceIds,
        products,
        discountRules: settings.discountRules,
        packOverridePercent: currentPack?.discountPercent,
      }),
    [
      terminalId,
      terminalQty,
      selectedPeripheralsList,
      softwareId,
      selectedServiceIds,
      products,
      settings.discountRules,
      currentPack?.discountPercent,
    ]
  );

  const currentSectorObj = SECTORS.find((s) => s.id === sector) || SECTORS[0];
  const activeStepMeta = WIZARD_STEPS[currentStep];
  const progressPercent = Math.round(((currentStep + 1) / WIZARD_STEPS.length) * 100);

  const togglePeripheralQty = (productId: string, delta: number) => {
    setPeripheralQtys((prev) => {
      const next = Math.max(0, (prev[productId] || 0) + delta);
      return { ...prev, [productId]: next };
    });
  };

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Action 1 : Commander ce pack (ajout direct au panier)
  const handleOrderPack = () => {
    if (pricing.lines.length === 0) return;
    addToCart({
      id: `custom-${sector}-${Date.now()}`,
      type: "pack",
      sector,
      title: `Pack ${currentSectorObj.label} sur mesure (${pricing.terminalCount} caisse${pricing.terminalCount > 1 ? "s" : ""})`,
      unitPriceXof: pricing.estimatedTotalXof,
      quantity: 1,
      imageUrl: selectedTerminal?.images[0] || "/images/hero-configurateur.webp",
      discountPercent: pricing.discountPercent,
      configDetails: pricing.lines.map((l) => ({
        productId: l.productId,
        title: l.title,
        quantity: l.quantity,
        unitPriceXof: l.unitPriceXof,
        group: l.group,
      })),
    });
    router.push("/panier");
  };

  // Action 2 : Devis WhatsApp structuré + enregistrement prospect
  const handleWhatsAppQuote = () => {
    const linesText = pricing.lines
      .map(
        (l) =>
          `• ${l.quantity}× ${l.title} (${formatXof(l.lineTotalXof)})`
      )
      .join("\n");

    const message = [
      `Bonjour SenServices Technology 👋`,
      `Je souhaite un devis confirmé pour mon pack configuré en ligne :`,
      ``,
      `📌 Secteur : ${currentSectorObj.label}`,
      linesText,
      ``,
      `Sous-total matériel : ${formatXof(pricing.hardwareSubtotalXof)}`,
      `Logiciel & services : ${formatXof(pricing.softwareServicesSubtotalXof)}`,
      pricing.discountXof > 0
        ? `Remise (${pricing.discountPercent}%) : -${formatXof(pricing.discountXof)}`
        : null,
      `💰 Total estimatif TTC : ${formatXof(pricing.estimatedTotalXof)}`,
      ``,
      `Merci de me recontacter !`,
    ]
      .filter((v) => v !== null)
      .join("\n");

    // Enregistrement prospect non bloquant côté API
    fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sector,
        terminalId,
        terminalQty,
        selectedPeripherals: selectedPeripheralsList,
        softwareId,
        selectedServiceIds,
        packOverridePercent: currentPack?.discountPercent,
        channel: "whatsapp",
        customer: {
          fullName: customerName || "Prospect WhatsApp",
          phone: customerPhone || "",
          email: customerEmail || "",
        },
      }),
    }).catch(() => undefined);

    window.open(buildWhatsAppUrl(settings.whatsapp, message), "_blank", "noopener,noreferrer");
  };

  // Action 3 : Devis PDF par e-mail (API serveur + téléchargement PDF)
  const handleSubmitEmailQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteFeedback(null);
    setSubmittingQuote(true);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sector,
          terminalId,
          terminalQty,
          selectedPeripherals: selectedPeripheralsList,
          softwareId,
          selectedServiceIds,
          packOverridePercent: currentPack?.discountPercent,
          channel: "web",
          notes: customerNotes,
          customer: {
            fullName: customerName,
            company: customerCompany,
            phone: customerPhone,
            email: customerEmail,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        quote?: Quote;
        error?: string;
        email?: { sent?: boolean };
      };
      if (!res.ok || !data.ok || !data.quote) {
        throw new Error(data.error || "Erreur lors de la génération du devis.");
      }

      // Génération & téléchargement immédiat du PDF brandé
      generateQuotePdf(data.quote, settings);

      setQuoteFeedback({
        type: "success",
        text: data.email?.sent
          ? `Devis ${data.quote.quoteNumber} téléchargé et envoyé par e-mail à ${customerEmail} (copie à ${settings.emailFollowUp}).`
          : `Devis ${data.quote.quoteNumber} généré et téléchargé en PDF. (L'envoi SMTP/Resend s'activera dès la configuration des variables d'environnement sur Vercel.)`,
      });
    } catch (err) {
      setQuoteFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur inattendue.",
      });
    } finally {
      setSubmittingQuote(false);
    }
  };

  const nextDiscountRule = useMemo(() => {
    const activeSorted = [...(settings.discountRules || [])]
      .filter((r) => r.isActive && r.discountPercent > pricing.discountPercent)
      .sort((a, b) => a.discountPercent - b.discountPercent);
    return activeSorted[0] || null;
  }, [settings.discountRules, pricing.discountPercent]);

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    params.set("secteur", sector);
    if (terminalId) params.set("terminal", terminalId);
    if (softwareId) params.set("logiciel", softwareId);
    const shareUrl = `${window.location.origin}/configurateur?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Lien de configuration copié dans le presse-papiers !");
    } catch {
      showToast(shareUrl);
    }
  };

  const SummaryContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Secteur : {currentSectorObj.shortLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => applySectorPreset(sector)}
            title="Réinitialiser le pack recommandé"
            className="h-7 w-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-[var(--color-primary)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            title="Copier le lien de configuration"
            className="h-7 w-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-[var(--color-secondary)] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs font-bold text-[var(--color-secondary)] bg-[var(--color-secondary)]/10 px-2.5 py-0.5 rounded-full">
            {pricing.terminalCount} caisse{pricing.terminalCount > 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* Jauge du prochain palier de remise */}
      {nextDiscountRule && (
        <div className="rounded-xl bg-sky-50 border border-sky-200/80 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--color-primary)]">
            <span>Prochain palier : -{nextDiscountRule.discountPercent}%</span>
            <span>
              {Math.min(
                100,
                Math.round(
                  (pricing.subtotalXof / Math.max(1, nextDiscountRule.minAmountXof)) * 100
                )
              )}
              %
            </span>
          </div>
          <div className="h-2 rounded-full bg-sky-200/70 overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--color-secondary)] transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    (pricing.subtotalXof / Math.max(1, nextDiscountRule.minAmountXof)) * 100
                  )
                )}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-slate-600 leading-snug">
            {pricing.subtotalXof < nextDiscountRule.minAmountXof
              ? `Plus que ${formatXof(nextDiscountRule.minAmountXof - pricing.subtotalXof)}`
              : "Montant atteint"}
            {pricing.terminalCount < nextDiscountRule.minTerminals
              ? ` et ${nextDiscountRule.minTerminals - pricing.terminalCount} caisse(s) supplémentaire(s)`
              : ""}{" "}
            pour débloquer <strong>{nextDiscountRule.label}</strong>.
          </p>
        </div>
      )}

      {/* Lignes */}
      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 pr-1">
        {pricing.lines.map((line) => (
          <div
            key={`${line.group}-${line.productId}`}
            className="py-2 flex items-start justify-between gap-2 text-xs"
          >
            <div className="min-w-0">
              <div className="font-semibold text-slate-800 leading-snug">
                {line.quantity > 1 ? `${line.quantity}× ` : ""}
                {line.title}
              </div>
            </div>
            <span className="font-bold text-slate-900 whitespace-nowrap shrink-0">
              {formatXof(line.lineTotalXof)}
            </span>
          </div>
        ))}
        {pricing.lines.length === 0 && (
          <p className="py-4 text-xs text-slate-500 text-center">
            Sélectionnez un terminal pour démarrer votre configuration.
          </p>
        )}
      </div>

      {/* Totaux */}
      <div className="border-t border-slate-200 pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Sous-total matériel</span>
          <span className="font-semibold">{formatXof(pricing.hardwareSubtotalXof)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Logiciel &amp; services</span>
          <span className="font-semibold">
            {formatXof(pricing.softwareServicesSubtotalXof)}
          </span>
        </div>
        {pricing.discountXof > 0 && (
          <div className="flex justify-between text-emerald-600 font-semibold">
            <span className="truncate pr-2">
              {pricing.discountLabel || `Remise (-${pricing.discountPercent}%)`}
            </span>
            <span className="whitespace-nowrap">-{formatXof(pricing.discountXof)}</span>
          </div>
        )}
        <div className="pt-2 border-t border-slate-200 flex items-baseline justify-between">
          <span className="font-bold text-[var(--color-primary)]">
            Total estimatif TTC
          </span>
          <span className="text-xl font-extrabold text-[var(--color-accent)]">
            {formatXof(pricing.estimatedTotalXof)}
          </span>
        </div>
      </div>

      {/* 3 Actions demandées par le cahier des charges */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={handleOrderPack}
          disabled={pricing.lines.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-50 text-white font-bold text-sm h-12 px-4 shadow-sm transition cursor-pointer"
        >
          <ShoppingCart className="h-4 w-4" />
          Commander ce pack
        </button>

        <button
          type="button"
          onClick={handleWhatsAppQuote}
          disabled={pricing.lines.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm h-11 px-4 transition cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" />
          Recevoir ce devis par WhatsApp
        </button>

        <button
          type="button"
          onClick={() => {
            setQuoteFeedback(null);
            setQuoteModalOpen(true);
          }}
          disabled={pricing.lines.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white disabled:opacity-50 font-bold text-sm h-11 px-4 transition cursor-pointer"
        >
          <FileDown className="h-4 w-4" />
          Recevoir le devis PDF par e-mail
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 pb-40 lg:pb-12 space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] px-3 py-1 text-xs font-bold mb-2">
          Assistant guidé en 6 étapes • FCFA (XOF)
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
          Composer mon pack caisse étape par étape
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Sélectionnez vos équipements tableau par tableau puis cliquez sur « Suivant » jusqu&apos;au
          récapitulatif final.
        </p>
      </div>

      {/* Barre de progression & stepper cliquable */}
      <div
        ref={wizardTopRef}
        className="scroll-mt-24 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center rounded-full bg-[var(--color-primary)] text-white text-xs font-bold px-3 py-1 shrink-0">
              Étape {currentStep + 1} sur {WIZARD_STEPS.length}
            </span>
            <span className="text-sm sm:text-base font-extrabold text-[var(--color-primary)] truncate">
              {activeStepMeta.shortLabel}
            </span>
          </div>
          <span className="text-sm font-extrabold text-[var(--color-secondary)]">
            {progressPercent} %
          </span>
        </div>

        {/* Barre fluide */}
        <div
          className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progression de la configuration du pack"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-secondary)] to-[var(--color-accent)] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Stepper 6 boutons */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {WIZARD_STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(step.id)}
                className={cn(
                  "rounded-xl border px-2 py-2 flex items-center gap-2 text-left transition cursor-pointer min-h-[44px]",
                  isActive &&
                    "border-[var(--color-secondary)] bg-[var(--color-secondary)]/8 text-[var(--color-primary)] shadow-xs",
                  isCompleted &&
                    !isActive &&
                    "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300",
                  !isActive &&
                    !isCompleted &&
                    "border-slate-200 bg-slate-50/60 text-slate-500 hover:border-slate-300 hover:text-slate-700"
                )}
              >
                <span
                  className={cn(
                    "h-6 w-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0",
                    isActive && "bg-[var(--color-secondary)] text-white",
                    isCompleted && !isActive && "bg-emerald-600 text-white",
                    !isActive && !isCompleted && "bg-slate-200 text-slate-600"
                  )}
                >
                  {isCompleted && !isActive ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    step.id + 1
                  )}
                </span>
                <span className="text-[11px] sm:text-xs font-bold leading-tight truncate">
                  {step.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne gauche : Tableau actif (1 seule étape à la fois) */}
        <div className="lg:col-span-8">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-5">
            {/* En-tête du tableau courant */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-start sm:items-center gap-3">
                <span className="h-9 w-9 rounded-full bg-[var(--color-primary)] text-white text-sm font-extrabold flex items-center justify-center shrink-0">
                  {currentStep + 1}
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[var(--color-primary)]">
                    {activeStepMeta.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeStepMeta.subtitle}
                  </p>
                </div>
              </div>

              {/* Contrôle contextuel selon l'étape */}
              {currentStep === 0 && (
                <button
                  type="button"
                  onClick={startFromBlank}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:border-[var(--color-secondary)] px-3 h-9 text-xs font-bold text-slate-600 hover:text-[var(--color-primary)] transition self-start sm:self-auto shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Partir d&apos;un pack vierge
                </button>
              )}

              {currentStep === 1 && (
                <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-1 self-start sm:self-auto shrink-0">
                  <span className="text-xs font-bold text-slate-600 pl-2">
                    Postes :
                  </span>
                  <button
                    type="button"
                    onClick={() => setTerminalQty((q) => Math.max(1, q - 1))}
                    className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    aria-label="Réduire nombre de caisses"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-7 text-center text-sm font-extrabold text-[var(--color-primary)]">
                    {terminalQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTerminalQty((q) => Math.min(25, q + 1))}
                    className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    aria-label="Augmenter nombre de caisses"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}

              {currentStep === 3 && softwareId && (
                <button
                  type="button"
                  onClick={() => setSoftwareId(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:border-slate-300 px-3 h-9 text-xs font-bold text-slate-600 hover:text-slate-900 transition self-start sm:self-auto shrink-0 cursor-pointer"
                >
                  Continuer sans logiciel
                </button>
              )}
            </div>

            {/* ÉTAPE 0 : Secteur d'activité */}
            {currentStep === 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SECTORS.map((s) => {
                    const active = sector === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => applySectorPreset(s.id)}
                        className={cn(
                          "rounded-xl border-2 p-4 text-left flex flex-col gap-2 transition cursor-pointer",
                          active
                            ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5 shadow-xs"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <DynamicIcon
                            name={s.icon}
                            className={cn(
                              "h-6 w-6",
                              active ? "text-[var(--color-secondary)]" : "text-slate-500"
                            )}
                          />
                          {active && (
                            <span className="h-5 w-5 rounded-full bg-[var(--color-secondary)] text-white flex items-center justify-center">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-extrabold text-slate-900 leading-tight">
                          {s.label}
                        </span>
                        <span className="text-xs text-slate-500 leading-snug">
                          {s.description}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {pricing.lines.length > 0 && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        Pack recommandé <strong>{currentSectorObj.label}</strong> pré-chargé (
                        {pricing.lines.length} éléments • {formatXof(pricing.estimatedTotalXof)}).
                        Cliquez sur « Suivant » pour personnaliser.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ÉTAPE 1 : Terminal principal */}
            {currentStep === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {terminals.map((t) => {
                  const selected = terminalId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTerminalId(t.id)}
                      className={cn(
                        "rounded-xl border-2 p-3.5 text-left flex items-start gap-3 transition cursor-pointer",
                        selected
                          ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <img
                        src={t.images[0] || "/images/hero-commerce.webp"}
                        alt={t.title}
                        className="h-16 w-20 rounded-lg object-cover shrink-0 bg-slate-100"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 leading-snug">
                            {t.title}
                          </span>
                          {selected && (
                            <span className="h-5 w-5 rounded-full bg-[var(--color-secondary)] text-white flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {t.shortDescription}
                        </p>
                        <div className="mt-1.5 text-sm font-extrabold text-[var(--color-accent)]">
                          {formatXof(t.priceXof)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* ÉTAPE 2 : Périphériques compatibles & consommables */}
            {currentStep === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {peripherals.map((p) => {
                  const qty = peripheralQtys[p.id] || 0;
                  const compatible = isProductCompatibleWithTerminal(p, selectedTerminal);
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition",
                        qty > 0
                          ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                          : "border-slate-200 bg-white",
                        !compatible && "opacity-75"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={p.images[0] || "/images/products/prod-terminal.webp"}
                          alt={p.title}
                          className="h-12 w-14 rounded-lg object-cover shrink-0 bg-slate-100 border border-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-slate-900 leading-snug">
                              {p.title}
                            </h3>
                            <span
                              className={cn(
                                "text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0",
                                compatible
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              )}
                            >
                              {compatible ? "Compatible" : "À vérifier"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {p.shortDescription}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-sm font-extrabold text-[var(--color-accent)]">
                          {formatXof(p.priceXof)}
                        </span>
                        <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => togglePeripheralQty(p.id, -1)}
                            className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                            aria-label={`Retirer ${p.title}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePeripheralQty(p.id, 1)}
                            className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                            aria-label={`Ajouter ${p.title}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ÉTAPE 3 : Logiciel de caisse */}
            {currentStep === 3 && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {softwares.map((sw) => {
                    const selected = softwareId === sw.id;
                    return (
                      <div
                        key={sw.id}
                        onClick={() => setSoftwareId(selected ? null : sw.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSoftwareId(selected ? null : sw.id);
                          }
                        }}
                        className={cn(
                          "rounded-xl border-2 p-3.5 text-left flex flex-col justify-between gap-2.5 transition cursor-pointer",
                          selected
                            ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        )}
                      >
                        <div>
                          <div className="aspect-[16/9] rounded-lg overflow-hidden mb-2.5 bg-slate-50 border border-slate-100">
                            <img
                              src={sw.images[0] || "/images/products/prod-software.webp"}
                              alt={sw.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-bold text-slate-900">
                              {sw.title.split("—")[0].trim()}
                            </span>
                            {selected && (
                              <Check className="h-4 w-4 text-[var(--color-secondary)] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {sw.shortDescription}
                          </p>
                          {sw.features && sw.features.length > 0 && (
                            <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                              {sw.features.slice(0, 2).map((feat, i) => (
                                <li key={i} className="flex items-start gap-1">
                                  <Check className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                                  <span className="line-clamp-1">{feat}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                          <span className="text-sm font-extrabold text-[var(--color-accent)]">
                            {formatXof(sw.priceXof)}
                            {sw.priceSuffix ? (
                              <span className="text-[11px] font-semibold text-slate-500">
                                {" "}
                                {sw.priceSuffix}
                              </span>
                            ) : null}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInfoSoftware(sw);
                            }}
                            className="text-[11px] font-bold text-[var(--color-secondary)] hover:underline cursor-pointer"
                          >
                            Ce qu&apos;il fait →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {!softwareId && (
                  <p className="text-xs text-slate-500 italic">
                    Aucun logiciel sélectionné — vous pouvez en choisir un ou passer directement
                    à l&apos;étape Services.
                  </p>
                )}
              </div>
            )}

            {/* ÉTAPE 4 : Services, installation & onduleurs */}
            {currentStep === 4 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {servicesAndUps.map((opt) => {
                  const checked = selectedServiceIds.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={cn(
                        "rounded-xl border-2 p-3.5 flex items-start gap-3 cursor-pointer transition",
                        checked
                          ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleService(opt.id)}
                        className="mt-1 h-4 w-4 accent-[var(--color-secondary)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 leading-snug">
                            {opt.title}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {opt.shortDescription}
                        </div>
                        <div className="text-xs font-extrabold text-[var(--color-accent)] mt-1.5">
                          +{formatXof(opt.priceXof)}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {/* ÉTAPE 5 : Tableau récapitulatif final */}
            {currentStep === 5 && (
              <div className="space-y-5">
                {pricing.lines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-3">
                    <p className="text-sm font-semibold text-slate-600">
                      Votre pack est encore vide.
                    </p>
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-secondary)] text-white text-xs sm:text-sm font-bold px-4 h-10 cursor-pointer"
                    >
                      Choisir un terminal
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-2.5 sm:px-4">Équipement / Option</th>
                          <th className="py-3 px-2 text-center">Qté</th>
                          <th className="py-3 px-3 text-right hidden sm:table-cell">
                            Prix unit.
                          </th>
                          <th className="py-3 px-2.5 sm:px-4 text-right">Total</th>
                          <th className="py-3 px-2 sm:px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                        {pricing.lines.map((line) => (
                          <tr key={`${line.group}-${line.productId}`} className="hover:bg-slate-50/70">
                            <td className="py-3 px-2.5 sm:px-4">
                              <div className="font-bold text-slate-900 leading-snug break-words">
                                {line.title}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                                {labelForGroup(line.group)}
                              </div>
                            </td>
                            <td className="py-3 px-2 text-center font-bold text-slate-700">
                              {line.quantity}
                            </td>
                            <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap hidden sm:table-cell">
                              {formatXof(line.unitPriceXof)}
                            </td>
                            <td className="py-3 px-2.5 sm:px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatXof(line.lineTotalXof)}
                            </td>
                            <td className="py-3 px-2 sm:px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => goToStep(stepForGroup(line.group))}
                                className="text-[11px] font-bold text-[var(--color-secondary)] hover:underline cursor-pointer"
                              >
                                Modifier
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Totaux finaux */}
                {pricing.lines.length > 0 && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Sous-total matériel</span>
                      <span className="font-semibold">
                        {formatXof(pricing.hardwareSubtotalXof)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Logiciel &amp; services</span>
                      <span className="font-semibold">
                        {formatXof(pricing.softwareServicesSubtotalXof)}
                      </span>
                    </div>
                    {pricing.discountXof > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>
                          {pricing.discountLabel || `Remise (-${pricing.discountPercent}%)`}
                        </span>
                        <span>-{formatXof(pricing.discountXof)}</span>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-slate-200 flex items-baseline justify-between gap-2">
                      <span className="font-extrabold text-[var(--color-primary)]">
                        Total estimatif TTC
                      </span>
                      <span className="text-2xl font-extrabold text-[var(--color-accent)]">
                        {formatXof(pricing.estimatedTotalXof)}
                      </span>
                    </div>
                  </div>
                )}

                {/* 3 Actions finales directement accessibles dans l'étape Récapitulatif */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleOrderPack}
                    disabled={pricing.lines.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-50 text-white font-bold text-sm h-12 px-4 shadow-sm transition cursor-pointer"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    Commander ce pack
                  </button>
                  <button
                    type="button"
                    onClick={handleWhatsAppQuote}
                    disabled={pricing.lines.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm h-12 px-4 transition cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Devis WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteFeedback(null);
                      setQuoteModalOpen(true);
                    }}
                    disabled={pricing.lines.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white disabled:opacity-50 font-bold text-sm h-12 px-4 transition cursor-pointer"
                  >
                    <FileDown className="h-4 w-4" />
                    Devis PDF / e-mail
                  </button>
                </div>
              </div>
            )}

            {/* Pied de navigation Précédent / Suivant */}
            <div className="pt-5 mt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => goToStep(currentStep - 1)}
                disabled={currentStep === 0}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed bg-white text-slate-700 font-bold text-xs sm:text-sm h-11 px-4 transition cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                Précédent
              </button>

              <span className="hidden sm:block text-xs font-semibold text-slate-500">
                Étape {currentStep + 1}/{WIZARD_STEPS.length} • {pricing.lines.length}{" "}
                élément{pricing.lines.length > 1 ? "s" : ""} •{" "}
                <strong className="text-[var(--color-primary)]">
                  {formatXof(pricing.estimatedTotalXof)}
                </strong>
              </span>

              {currentStep < 4 && (
                <button
                  type="button"
                  onClick={() => goToStep(currentStep + 1)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-secondary)] hover:opacity-95 text-white font-bold text-xs sm:text-sm h-11 px-5 shadow-xs transition cursor-pointer"
                >
                  Suivant : {WIZARD_STEPS[currentStep + 1].shortLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {currentStep === 4 && (
                <button
                  type="button"
                  onClick={() => goToStep(5)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white font-bold text-xs sm:text-sm h-11 px-5 shadow-xs transition cursor-pointer"
                >
                  Voir le récapitulatif
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {currentStep === 5 && (
                <button
                  type="button"
                  onClick={handleOrderPack}
                  disabled={pricing.lines.length === 0}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-50 text-white font-bold text-xs sm:text-sm h-11 px-5 shadow-xs transition cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Commander ce pack
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Colonne droite : Récapitulatif dynamique sticky desktop */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-28 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <h2 className="text-lg font-extrabold text-[var(--color-primary)] mb-3">
            Récapitulatif en direct
          </h2>
          {SummaryContent}
        </aside>
      </div>

      {/* Barre basse dynamique mobile */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 bg-white border-t border-slate-200 shadow-[0_-8px_24px_rgba(15,43,91,0.12)]">
        {mobileDrawerOpen && (
          <div className="max-h-[65vh] overflow-y-auto p-4 border-b border-slate-100">
            {SummaryContent}
          </div>
        )}
        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className="text-left min-w-0 flex-1 cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <span>
                Étape {currentStep + 1}/6 • {pricing.lines.length} éléments
              </span>
              {mobileDrawerOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="text-base font-extrabold text-[var(--color-accent)] truncate">
              {formatXof(pricing.estimatedTotalXof)}
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {currentStep < 5 && !mobileDrawerOpen && (
              <button
                type="button"
                onClick={() => goToStep(currentStep + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-secondary)] text-white font-bold text-xs px-3 h-11 cursor-pointer"
              >
                Suivant
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className="rounded-xl bg-[var(--color-accent)] text-white font-bold text-xs px-3 h-11 cursor-pointer"
            >
              {mobileDrawerOpen ? "Fermer" : currentStep < 5 ? "Détails" : "Devis / Commander"}
            </button>
          </div>
        </div>
      </div>

      {/* Modale Devis PDF & E-mail */}
      {quoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="bg-[var(--color-primary)] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-[var(--color-accent)]" />
                <h3 className="font-bold text-base">Recevoir le devis PDF par e-mail</h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEmailQuote} className="p-5 space-y-3.5">
              <p className="text-xs text-slate-600">
                Votre devis est sauvegardé, téléchargé immédiatement en PDF et envoyé en
                copie à <span className="font-semibold">{settings.emailFollowUp}</span>.
              </p>

              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nom complet *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                value={customerCompany}
                onChange={(e) => setCustomerCompany(e.target.value)}
                placeholder="Entreprise / Commerce (optionnel)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Téléphone / WhatsApp *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Adresse e-mail *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Précisions (ville, délai souhaité, nombre de sites...)"
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />

              {quoteFeedback && (
                <div
                  className={cn(
                    "rounded-xl p-3 text-xs font-medium flex items-start gap-2",
                    quoteFeedback.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  )}
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{quoteFeedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingQuote}
                className="w-full h-12 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                {submittingQuote ? "Génération en cours..." : "Générer le PDF & Envoyer"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modale détail Logiciel (sans quitter la configuration) */}
      {infoSoftware && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInfoSoftware(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[var(--color-primary)] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-sky-200 font-bold">
                  Ce que fait ce logiciel
                </div>
                <h3 className="font-extrabold text-base leading-snug">
                  {infoSoftware.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInfoSoftware(null)}
                className="text-white/80 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
                <img
                  src={infoSoftware.images[0] || "/images/products/prod-software.webp"}
                  alt={infoSoftware.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {infoSoftware.longDescription || infoSoftware.shortDescription}
              </p>
              {infoSoftware.features && infoSoftware.features.length > 0 && (
                <ul className="space-y-2 text-xs sm:text-sm text-slate-800">
                  {infoSoftware.features.map((feat, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2.5"
                    >
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              )}
              {infoSoftware.pricingTiers && infoSoftware.pricingTiers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Formules officielles
                  </div>
                  <div className="space-y-1.5">
                    {infoSoftware.pricingTiers.map((tier) => (
                      <div
                        key={tier.name}
                        className={cn(
                          "rounded-xl border p-2.5 text-xs",
                          tier.highlight
                            ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                            : "border-slate-200 bg-white"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                          <span>{tier.name}</span>
                          <span className="text-[var(--color-accent)]">
                            {tier.priceLabel}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5 leading-snug">
                          {tier.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                <span className="text-lg font-extrabold text-[var(--color-accent)]">
                  {formatXof(infoSoftware.priceXof)}
                  {infoSoftware.priceSuffix ? (
                    <span className="text-xs font-semibold text-slate-500">
                      {" "}
                      {infoSoftware.priceSuffix}
                    </span>
                  ) : null}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {infoSoftware.officialUrl && (
                    <a
                      href={infoSoftware.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-11 px-4 rounded-xl border border-[var(--color-secondary)]/40 bg-[var(--color-secondary)]/5 text-[var(--color-secondary)] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[var(--color-secondary)]/10 transition"
                    >
                      Site officiel
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSoftwareId(infoSoftware.id);
                      setInfoSoftware(null);
                    }}
                    className="h-11 px-5 rounded-xl bg-[var(--color-secondary)] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    Choisir ce logiciel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConfigurateurPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Chargement du configurateur...
        </div>
      }
    >
      <ConfigurateurContent />
    </Suspense>
  );
}

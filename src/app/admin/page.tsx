"use client";

import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  Palette,
  Package,
  SlidersHorizontal,
  ClipboardList,
  Mail,
  Users,
  LogOut,
  Lock,
  Database,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { fetchUserProfile, seedFirestoreDefaults } from "@/lib/data/store";
import { AppearanceTab } from "@/components/admin/AppearanceTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { ConfiguratorTab } from "@/components/admin/ConfiguratorTab";
import { OrdersQuotesTab } from "@/components/admin/OrdersQuotesTab";
import { EmailsTab, UsersTab } from "@/components/admin/EmailsUsersTab";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/types/pos";

type AdminTab =
  | "appearance"
  | "catalog"
  | "configurator"
  | "orders"
  | "emails"
  | "users";

export default function AdminPage() {
  const { settings, categories, products, packs, dataSource, refreshCatalog } =
    useStore();

  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [recheckingProfile, setRecheckingProfile] = useState(false);
  const [profileCheckMsg, setProfileCheckMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [diagnostics, setDiagnostics] = useState<{
    firebaseClientConfigured: boolean;
    adminSdkConfigured: boolean;
    emailProvider: "resend" | "smtp" | "preview";
    localDevFallbackActive: boolean;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/diagnostics")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setDiagnostics(data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (user) {
        try {
          const p = await fetchUserProfile(user.uid);
          setProfile(p);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoginError("Firebase Auth n'est pas configuré.");
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setLoginError("Identifiants invalides ou compte introuvable.");
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg(null);
    try {
      await seedFirestoreDefaults();
      await refreshCatalog();
      setSeedMsg("Firestore initialisé avec les paramètres, 9 catégories, 22 produits et 5 packs.");
    } catch (err) {
      setSeedMsg(
        err instanceof Error
          ? `Erreur : ${err.message}`
          : "Impossible d'initialiser Firestore."
      );
    } finally {
      setSeeding(false);
    }
  };

  const isSuperAdmin = profile?.role === "super_admin" && profile.isActive;
  const isStaff = Boolean(
    profile?.isActive &&
      ["super_admin", "commercial", "technicien"].includes(profile.role)
  );

  if (authLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-slate-500">
        Vérification de la session Firebase...
      </div>
    );
  }

  if (!isFirebaseClientConfigured) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-amber-200 p-6 space-y-3 text-center">
          <AlertCircle className="h-8 w-8 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-[var(--color-primary)]">
            Configuration Firebase requise
          </h1>
          <p className="text-sm text-slate-600">
            Renseignez les variables <code>NEXT_PUBLIC_FIREBASE_*</code> dans{" "}
            <code>.env.local</code> ou dans les paramètres Environment Variables de Vercel.
          </p>
        </div>
      </div>
    );
  }

  if (!fbUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <form
          onSubmit={handleLogin}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4"
        >
          <div className="text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-[var(--color-primary)] text-white flex items-center justify-center mx-auto">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[var(--color-primary)]">
              Administration SenServices POS
            </h1>
            <p className="text-xs text-slate-500">
              Connexion sécurisée par Firebase Authentication
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Adresse e-mail administrateur"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          {loginError && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs p-3">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[var(--color-primary)] hover:opacity-95 text-white font-bold text-sm cursor-pointer"
          >
            Se connecter
          </button>
        </form>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: typeof Palette }[] = [
    { id: "orders", label: "Commandes & devis", icon: ClipboardList },
    { id: "appearance", label: "Apparence & accueil", icon: Palette },
    { id: "catalog", label: "Catalogue & catégories", icon: Package },
    { id: "configurator", label: "Règles configurateur", icon: SlidersHorizontal },
    { id: "emails", label: "E-mails & paramètres", icon: Mail },
    { id: "users", label: "Utilisateurs & rôles", icon: Users },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 space-y-5">
      {/* En-tête admin */}
      <div className="bg-[var(--color-primary)] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-wider text-sky-200 font-bold">
            Back-office • {profile?.role || "compte non attribué"}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            Panneau de configuration SenServices
          </h1>
          <p className="text-xs text-white/80 mt-0.5">
            Connecté : {fbUser.email} • Source actuelle :{" "}
            <strong className="uppercase">{dataSource}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && dataSource !== "firestore" && (
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white text-xs font-bold px-3.5 h-10 cursor-pointer"
            >
              <Database className="h-4 w-4" />
              {seeding
                ? "Initialisation..."
                : "Initialiser Firestore avec les données par défaut"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const auth = getFirebaseAuth();
              if (auth) void signOut(auth);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3.5 h-10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </div>

      {!isStaff && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 space-y-2.5">
          <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Profil administrateur requis dans Firestore
            </span>
            <button
              type="button"
              disabled={recheckingProfile}
              onClick={async () => {
                setRecheckingProfile(true);
                setProfileCheckMsg(null);
                try {
                  const p = await fetchUserProfile(fbUser.uid);
                  setProfile(p);
                  if (!p) {
                    setProfileCheckMsg(
                      `Document users/${fbUser.uid} toujours introuvable dans Firestore (vérifiez l'orthographe exacte de la collection « users » et de l'ID).`
                    );
                  } else if (!p.isActive || p.role !== "super_admin") {
                    setProfileCheckMsg(
                      `Document trouvé mais permissions insuffisantes (role="${p.role}", isActive=${String(p.isActive)}).`
                    );
                  } else {
                    setProfileCheckMsg("Profil Super Admin activé !");
                  }
                } catch (err) {
                  setProfileCheckMsg(
                    err instanceof Error
                      ? `Erreur lecture Firestore : ${err.message}`
                      : "Impossible de relire votre profil Firestore."
                  );
                } finally {
                  setRecheckingProfile(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold px-3 h-8 cursor-pointer"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", recheckingProfile && "animate-spin")} />
              Re-vérifier mon profil
            </button>
          </div>
          <p className="text-xs leading-relaxed">
            Votre compte Firebase Auth est valide (UID :{" "}
            <code className="font-mono font-bold select-all">{fbUser.uid}</code>), mais
            aucun document actif n&apos;existe encore dans{" "}
            <code className="font-mono">users/{fbUser.uid}</code>. Dans{" "}
            <strong>Firebase Console → Firestore Database</strong>, créez la collection{" "}
            <code>users</code> avec l&apos;ID exact{" "}
            <code className="font-mono font-bold select-all">{fbUser.uid}</code> et ces 4 champs :
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] bg-white/80 rounded-lg p-2.5 border border-amber-200 font-mono">
            <div><strong>role</strong> (string) : &quot;super_admin&quot;</div>
            <div><strong>isActive</strong> (boolean) : true</div>
            <div><strong>email</strong> (string) : {fbUser.email}</div>
            <div><strong>displayName</strong> (string) : Admin</div>
          </div>
          {profileCheckMsg && (
            <p className="text-xs font-bold text-amber-950">{profileCheckMsg}</p>
          )}
        </div>
      )}

      {seedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{seedMsg}</span>
        </div>
      )}

      {/* Cartes KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">
            Produits actifs
          </div>
          <div className="text-2xl font-extrabold text-[var(--color-primary)] mt-1">
            {products.filter((p) => p.isActive).length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">
            Alertes stock (≤ 5)
          </div>
          <div className="text-2xl font-extrabold text-[var(--color-accent)] mt-1">
            {products.filter((p) => p.isActive && p.stock <= 5).length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">
            Packs configurés
          </div>
          <div className="text-2xl font-extrabold text-[var(--color-secondary)] mt-1">
            {packs.filter((p) => p.isActive).length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">
            Source catalogue
          </div>
          <div className="text-lg font-extrabold uppercase text-emerald-600 mt-1.5">
            {dataSource}
          </div>
        </div>
      </div>

      {/* Barre d'état du système & Recette */}
      {diagnostics && (
        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="font-extrabold uppercase tracking-wider text-slate-500">
            État du système &amp; Recette :
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-semibold",
              diagnostics.firebaseClientConfigured ? "text-emerald-700" : "text-red-600"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                diagnostics.firebaseClientConfigured ? "bg-emerald-500" : "bg-red-500"
              )}
            />
            Firebase Web SDK : {diagnostics.firebaseClientConfigured ? "OK" : "Manquant"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-semibold",
              diagnostics.adminSdkConfigured ? "text-emerald-700" : "text-amber-700"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                diagnostics.adminSdkConfigured ? "bg-emerald-500" : "bg-amber-500"
              )}
            />
            Admin SDK :{" "}
            {diagnostics.adminSdkConfigured
              ? "Connecté"
              : diagnostics.localDevFallbackActive
                ? "Local dev (.local-data)"
                : "À configurer"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-semibold",
              diagnostics.emailProvider !== "preview" ? "text-emerald-700" : "text-amber-700"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                diagnostics.emailProvider !== "preview" ? "bg-emerald-500" : "bg-amber-500"
              )}
            />
            E-mails :{" "}
            {diagnostics.emailProvider === "resend"
              ? "Resend actif"
              : diagnostics.emailProvider === "smtp"
                ? "SMTP actif"
                : "Mode aperçu (log)"}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Images : Firestore (WebP auto, sans Storage)
          </span>
        </div>
      )}

      {/* Navigation par onglets */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 px-4 h-11 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer",
                active
                  ? "bg-[var(--color-secondary)] text-white border-[var(--color-secondary)] shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:border-[var(--color-secondary)]"
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Contenu de l'onglet actif */}
      {activeTab === "orders" && <OrdersQuotesTab settings={settings} />}
      {activeTab === "appearance" && (
        <AppearanceTab
          settings={settings}
          onSaved={refreshCatalog}
          canEdit={isSuperAdmin}
        />
      )}
      {activeTab === "catalog" && (
        <CatalogTab
          categories={categories}
          products={products}
          onSaved={refreshCatalog}
          canEdit={isSuperAdmin}
        />
      )}
      {activeTab === "configurator" && (
        <ConfiguratorTab
          settings={settings}
          packs={packs}
          products={products}
          onSaved={refreshCatalog}
          canEdit={isSuperAdmin}
        />
      )}
      {activeTab === "emails" && (
        <EmailsTab
          settings={settings}
          onSaved={refreshCatalog}
          canEdit={isSuperAdmin}
        />
      )}
      {activeTab === "users" && <UsersTab canEdit={isSuperAdmin} />}
    </div>
  );
}

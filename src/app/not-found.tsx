import Link from "next/link";
import { Home, LayoutGrid, SlidersHorizontal } from "lucide-react";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
      <div className="inline-flex items-center justify-center h-20 w-20 rounded-3xl bg-[var(--color-primary)] text-white text-3xl font-extrabold shadow-md">
        404
      </div>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
        Page introuvable
      </h1>
      <p className="text-sm sm:text-base text-slate-600">
        La page ou le produit demandé n&apos;existe plus ou a été déplacé sur{" "}
        <strong>pos.senservicestechnology.com</strong>.
      </p>
      <div className="flex flex-wrap gap-3 justify-center pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm px-5 h-11"
        >
          <Home className="h-4 w-4" />
          Accueil
        </Link>
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-800 font-bold text-sm px-5 h-11"
        >
          <LayoutGrid className="h-4 w-4" />
          Catalogue
        </Link>
        <Link
          href="/configurateur"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] text-white font-bold text-sm px-5 h-11"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Configurateur
        </Link>
      </div>
    </div>
  );
}

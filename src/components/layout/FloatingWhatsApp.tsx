"use client";

import { usePathname } from "next/navigation";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl, cn } from "@/lib/utils";

export function FloatingWhatsApp() {
  const pathname = usePathname();
  const { settings } = useStore();

  // Masquer sur le back-office admin
  if (pathname?.startsWith("/admin")) return null;

  const isConfigurator = pathname?.startsWith("/configurateur");
  const href = buildWhatsAppUrl(
    settings.whatsapp,
    "Bonjour SenServices Technology, je souhaite un renseignement ou un devis pour une caisse enregistreuse."
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Contacter ${settings.brandName} sur WhatsApp`}
      title={`Discuter sur WhatsApp (${settings.whatsapp})`}
      className={cn(
        "fixed right-3.5 md:right-6 z-40 group flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20BD5A] text-white shadow-[0_6px_24px_rgba(37,211,102,0.45)] transition-all duration-200 hover:scale-105 active:scale-95",
        isConfigurator ? "bottom-44 md:bottom-28" : "bottom-40 md:bottom-28"
      )}
    >
      {/* Halo pulsant discret */}
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-[#25D366] opacity-30 animate-ping pointer-events-none"
      />
      <span className="relative flex h-14 w-14 items-center justify-center rounded-full shrink-0">
        <svg
          viewBox="0 0 32 32"
          fill="currentColor"
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path d="M16.004 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.256.59 4.46 1.71 6.404L3.2 28.8l6.58-1.725a12.74 12.74 0 0 0 6.224 1.61h.005c7.068 0 12.797-5.73 12.797-12.8 0-3.42-1.332-6.634-3.75-9.052A12.716 12.716 0 0 0 16.004 3.2zm0 23.318h-.004a10.57 10.57 0 0 1-5.388-1.474l-.386-.23-3.904 1.024 1.042-3.806-.252-.4a10.562 10.562 0 0 1-1.622-5.63c0-5.84 4.752-10.59 10.596-10.59 2.83 0 5.488 1.104 7.488 3.106a10.523 10.523 0 0 1 3.1 7.488c-.002 5.84-4.754 10.59-10.59 10.59zm5.808-7.934c-.318-.16-1.882-.93-2.174-1.036-.292-.106-.504-.16-.716.16-.212.318-.822 1.036-1.008 1.248-.186.212-.372.238-.69.08-.318-.16-1.344-.496-2.56-1.58-.946-.844-1.584-1.886-1.77-2.204-.186-.318-.02-.49.14-.648.144-.142.318-.372.478-.558.158-.186.212-.318.318-.53.106-.212.054-.398-.026-.558-.08-.16-.716-1.726-.982-2.364-.258-.62-.52-.536-.716-.546l-.61-.01c-.212 0-.558.08-.85.398-.292.318-1.114 1.088-1.114 2.654s1.14 3.078 1.3 3.29c.158.212 2.244 3.428 5.436 4.806.76.328 1.352.524 1.814.67.762.242 1.456.208 2.004.126.612-.092 1.882-.77 2.148-1.512.266-.742.266-1.38.186-1.512-.08-.132-.292-.212-.61-.372z" />
        </svg>
      </span>
      <span className="hidden md:inline-block pr-4 text-sm font-bold whitespace-nowrap">
        WhatsApp
      </span>
    </a>
  );
}

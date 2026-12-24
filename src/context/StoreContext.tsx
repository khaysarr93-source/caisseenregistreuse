"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { doc, onSnapshot } from "firebase/firestore";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from "@/lib/data/seed-data";
import {
  fetchPublicCatalog,
  loadCatalogCache,
  saveCatalogCache,
} from "@/lib/data/store";
import { getFirebaseDb, initFirebaseAnalytics } from "@/lib/firebase/client";
import type {
  CartItem,
  Category,
  Pack,
  Product,
  SiteSettings,
} from "@/types/pos";

const CART_STORAGE_KEY = "senservices_pos_cart_v1";

interface StoreContextValue {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  packs: Pack[];
  loading: boolean;
  dataSource: "firestore" | "cache" | "seed";
  isOnline: boolean;
  refreshCatalog: () => Promise<void>;
  // Panier & UX
  cart: CartItem[];
  cartCount: number;
  cartSubtotalXof: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (id: string, quantity: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function applyThemeColors(settings: SiteSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--color-primary", settings.colors.primary || "#0F2B5B");
  root.style.setProperty("--color-secondary", settings.colors.secondary || "#0077FF");
  root.style.setProperty("--color-accent", settings.colors.accent || "#F97316");
  root.style.setProperty("--color-bg", settings.colors.background || "#F4F6FA");
  root.style.setProperty("--color-surface", settings.colors.surface || "#FFFFFF");
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [packs, setPacks] = useState<Pack[]>(DEFAULT_PACKS);
  const [loading, setLoading] = useState(true);
  const [dataSource, setDataSource] = useState<"firestore" | "cache" | "seed">("seed");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const latestBundleRef = useRef({
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    packs: DEFAULT_PACKS,
  });

  useEffect(() => {
    latestBundleRef.current = { categories, products, packs };
  }, [categories, products, packs]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const bundle = await fetchPublicCatalog();
      setSettings(bundle.settings);
      setCategories([...bundle.categories].sort((a, b) => a.order - b.order));
      setProducts(bundle.products);
      setPacks(bundle.packs);
      setDataSource(bundle.source);
      applyThemeColors(bundle.settings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Hydratation immédiate depuis le cache local (rapide sur 4G)
    const cached = loadCatalogCache();
    if (cached) {
      setSettings(cached.settings);
      setCategories([...cached.categories].sort((a, b) => a.order - b.order));
      setProducts(cached.products);
      setPacks(cached.packs);
      setDataSource("cache");
      applyThemeColors(cached.settings);
    } else {
      applyThemeColors(DEFAULT_SETTINGS);
    }

    // Restauration du panier
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore
    }

    // Statut réseau
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Chargement Firestore + Analytics
    void refreshCatalog();
    void initFirebaseAnalytics();

    // Écoute temps réel sur settings/global (couleurs, logo, slides, remises)
    let unsubSettings: (() => void) | undefined;
    const db = getFirebaseDb();
    if (db) {
      try {
        unsubSettings = onSnapshot(
          doc(db, "settings", "global"),
          (snap) => {
            if (!snap.exists()) return;
            const remote = {
              ...DEFAULT_SETTINGS,
              ...(snap.data() as Partial<SiteSettings>),
            } as SiteSettings;
            setSettings(remote);
            setDataSource("firestore");
            applyThemeColors(remote);
            saveCatalogCache({
              settings: remote,
              categories: latestBundleRef.current.categories,
              products: latestBundleRef.current.products,
              packs: latestBundleRef.current.packs,
            });
          },
          () => {
            // Repli silencieux sur cache / seed si hors-ligne
          }
        );
      } catch {
        // ignore
      }
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (unsubSettings) unsubSettings();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [refreshCatalog]);

  useEffect(() => {
    applyThemeColors(settings);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const addToCart = useCallback(
    (item: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.id === item.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            quantity: copy[idx].quantity + item.quantity,
          };
          return copy;
        }
        return [...prev, item];
      });
      showToast(`Ajouté au panier : ${item.title}`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((id: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.id !== id);
      return prev.map((i) => (i.id === id ? { ...i, quantity } : i));
    });
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, i) => sum + i.quantity, 0),
    [cart]
  );

  const cartSubtotalXof = useMemo(
    () => cart.reduce((sum, i) => sum + i.unitPriceXof * i.quantity, 0),
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      settings,
      categories,
      products,
      packs,
      loading,
      dataSource,
      isOnline,
      refreshCatalog,
      cart,
      cartCount,
      cartSubtotalXof,
      cartDrawerOpen,
      setCartDrawerOpen,
      toastMessage,
      showToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    }),
    [
      settings,
      categories,
      products,
      packs,
      loading,
      dataSource,
      isOnline,
      refreshCatalog,
      cart,
      cartCount,
      cartSubtotalXof,
      cartDrawerOpen,
      toastMessage,
      showToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore doit être utilisé dans un StoreProvider.");
  return ctx;
}

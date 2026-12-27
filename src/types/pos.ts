export type BadgeType = "Nouveau" | "Populaire" | "Sur devis" | null;

export type SectorId =
  | "commerce"
  | "restaurant"
  | "pharmacie"
  | "pressing"
  | "salon";

export type ConfiguratorType =
  | "terminal"
  | "peripheral"
  | "software"
  | "service"
  | "consumable"
  | "ups";

export type PaymentMethod =
  | "Wave"
  | "Orange Money"
  | "Virement bancaire"
  | "Espèces";

export type OrderStatus =
  | "Nouveau"
  | "En attente paiement"
  | "Confirmé"
  | "En installation"
  | "Livré"
  | "Annulé";

export type UserRole = "super_admin" | "commercial" | "technicien";

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  imageUrl: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  order: number;
  isActive: boolean;
}

export interface DiscountRule {
  id: string;
  label: string;
  minAmountXof: number;
  minTerminals: number;
  discountPercent: number;
  isActive: boolean;
}

export interface EmailTemplate {
  subject: string;
  intro: string;
  footer: string;
}

export interface PaymentConfig {
  wavePhone: string;
  wavePaymentUrl: string;
  waveQrImageUrl: string;
  orangeMoneyPhone: string;
  orangeMoneyMerchantCode: string;
  orangeMoneyQrImageUrl: string;
  bankDetails: string;
  cashNote: string;
}

export interface SiteSettings {
  brandName: string;
  slogan: string;
  logoUrl: string;
  colors: ThemeColors;
  slides: HeroSlide[];
  emailFollowUp: string;
  phone: string;
  whatsapp: string;
  address: string;
  hours: string;
  coverageZone: string;
  websiteUrl: string;
  facebookUrl: string;
  discountRules: DiscountRule[];
  paymentConfig?: PaymentConfig;
  emailTemplates: {
    orderConfirmation: EmailTemplate;
    quoteRequest: EmailTemplate;
    statusUpdate: EmailTemplate;
  };
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  order: number;
  isActive: boolean;
  description?: string;
}

export interface PricingTier {
  name: string;
  priceLabel: string;
  summary: string;
  highlight?: boolean;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  priceXof: number;
  priceSuffix?: string;
  stock: number;
  images: string[];
  specs: Record<string, string>;
  compatibilities: string[];
  badge: BadgeType;
  shortDescription: string;
  longDescription?: string;
  features?: string[];
  officialUrl?: string;
  pricingTiers?: PricingTier[];
  configuratorType?: ConfiguratorType;
  isActive: boolean;
  featured?: boolean;
}

export interface PackItemRef {
  productId: string;
  quantity: number;
}

export interface Pack {
  id: string;
  sector: SectorId;
  sectorLabel: string;
  title: string;
  description: string;
  imageUrl: string;
  items: PackItemRef[];
  softwareId: string;
  serviceIds: string[];
  discountPercent: number;
  featured: boolean;
  isActive: boolean;
}

export interface CustomerInfo {
  fullName: string;
  company?: string;
  phone: string;
  email: string;
  address?: string;
}

export interface CartItem {
  id: string;
  type: "product" | "pack";
  title: string;
  unitPriceXof: number;
  quantity: number;
  imageUrl?: string;
  productId?: string;
  packId?: string;
  sector?: SectorId;
  configDetails?: {
    productId: string;
    title: string;
    quantity: number;
    unitPriceXof: number;
    group: ConfiguratorType;
  }[];
  discountPercent?: number;
}

export interface OrderItem {
  type: "product" | "pack";
  title: string;
  productId?: string;
  packId?: string;
  quantity: number;
  unitPriceXof: number;
  lineTotalXof: number;
  configItems?: {
    productId: string;
    title: string;
    quantity: number;
    unitPriceXof: number;
  }[];
  discountPercent?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customer: CustomerInfo;
  items: OrderItem[];
  subtotalXof: number;
  discountXof: number;
  discountLabel?: string;
  totalXof: number;
  paymentMethod: PaymentMethod;
  city: string;
  country: string;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface QuoteConfigLine {
  productId: string;
  title: string;
  group: ConfiguratorType;
  quantity: number;
  unitPriceXof: number;
  lineTotalXof: number;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  sector: SectorId;
  sectorLabel: string;
  config: QuoteConfigLine[];
  hardwareSubtotalXof: number;
  softwareServicesSubtotalXof: number;
  discountPercent: number;
  discountXof: number;
  discountLabel?: string;
  estimatedTotalXof: number;
  customer: CustomerInfo;
  channel: "web" | "whatsapp";
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface PricingCalculation {
  lines: QuoteConfigLine[];
  terminalCount: number;
  hardwareSubtotalXof: number;
  softwareServicesSubtotalXof: number;
  subtotalXof: number;
  discountPercent: number;
  discountXof: number;
  discountLabel: string | null;
  estimatedTotalXof: number;
}

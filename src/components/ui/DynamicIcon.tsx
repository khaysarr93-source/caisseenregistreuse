"use client";

import {
  MonitorSmartphone,
  PackageCheck,
  Printer,
  Inbox,
  ScanBarcode,
  Layers,
  ShieldCheck,
  Zap,
  ScrollText,
  Wrench,
  ShoppingCart,
  UtensilsCrossed,
  Pill,
  Shirt,
  Scissors,
  Box,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  MonitorSmartphone,
  PackageCheck,
  Printer,
  Inbox,
  ScanBarcode,
  Layers,
  ShieldZap: Zap,
  ShieldCheck,
  ScrollText,
  Wrench,
  ShoppingCart,
  UtensilsCrossed,
  Pill,
  Shirt,
  Scissors,
  Box,
};

export function DynamicIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] || Box;
  return <Icon className={className} />;
}

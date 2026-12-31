import React from "react";
import {
  Briefcase,
  Car,
  Coffee,
  Film,
  GraduationCap,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  PlusCircle,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react-native";

const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  "shopping-cart": ShoppingCart,
  car: Car,
  home: Home,
  zap: Zap,
  "shopping-bag": ShoppingBag,
  "heart-pulse": HeartPulse,
  film: Film,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  plane: Plane,
  "graduation-cap": GraduationCap,
  gift: Gift,
  coffee: Coffee,
  wallet: Wallet,
  tag: Tag,
  "plus-circle": PlusCircle,
};

export function CategoryIcon({
  name,
  size = 18,
  color = "#ffffff",
}: {
  name?: string | null;
  size?: number;
  color?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Tag;
  return <Icon size={size} color={color} strokeWidth={2} />;
}

import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import { CategoriesView } from "@/components/categories/categories-view";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function CategoriesPage() {
  const { categories } = await getCurrentUserContext();
  return <CategoriesView categories={categories} />;
}

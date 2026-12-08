import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getProduct } from "@/lib/catalog";

export default async function ProductLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProduct(id)) notFound();
  return children;
}

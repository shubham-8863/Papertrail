import type { Metadata } from "next";
import { OrderDetailClient } from "@/components/OrderDetailClient";

export const metadata: Metadata = {
  title: "Order Details",
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  return <OrderDetailClient reference={decodeURIComponent(reference)} />;
}

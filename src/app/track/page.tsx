import type { Metadata } from "next";
import { CustomerTrackingClient } from "@/components/CustomerTrackingClient";

export const metadata: Metadata = {
  title: "Track Order",
};

export default function TrackPage() {
  return <CustomerTrackingClient />;
}

import type { Metadata } from "next";
import { OperationsDashboard } from "@/components/OperationsDashboard";

export const metadata: Metadata = {
  title: "Operations Dashboard",
};

export default function HomePage() {
  return <OperationsDashboard />;
}

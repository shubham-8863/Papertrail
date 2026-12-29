"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppHeader() {
  const pathname = usePathname();
  const isOperations = pathname === "/" || pathname.startsWith("/orders");
  const isTracking = pathname.startsWith("/track");

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded bg-blue-700 text-xs font-bold tracking-tight text-white"
          >
            PT
          </span>
          <span className="text-base font-semibold tracking-tight">PaperTrail</span>
          <span className="hidden text-xs text-slate-500 sm:inline">
            Document Order Tracking
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1">
          <Link
            href="/"
            aria-current={isOperations ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              isOperations
                ? "bg-blue-50 text-blue-800"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Operations
          </Link>
          <Link
            href="/track"
            aria-current={isTracking ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              isTracking
                ? "bg-blue-50 text-blue-800"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Track order
          </Link>
        </nav>
      </div>
    </header>
  );
}

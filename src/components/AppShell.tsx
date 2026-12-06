"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/questions", label: "Question pool" },
  { href: "/questions/new", label: "New question" },
  { href: "/import", label: "Quick import" },
  { href: "/papers", label: "Papers" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isPrintRoute =
    pathname.endsWith("/print") || pathname.endsWith("/answers");

  if (isPrintRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <header className="no-print sticky top-0 z-40 h-14 border-b border-rule bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6">
          <Link
            href="/"
            aria-label="Physics Paper Studio home"
            className="flex items-baseline gap-3 shrink-0"
          >
            <span className="text-base font-semibold tracking-tight text-ink">
              Physics Paper Studio
            </span>
            <span className="hidden sm:inline font-mono text-xs text-muted">
              A4
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : item.href === "/questions"
                    ? pathname === "/questions" ||
                      (pathname.startsWith("/questions/") &&
                        pathname !== "/questions/new")
                    : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative px-3 py-1.5 text-sm font-medium whitespace-nowrap rounded transition-colors duration-200 ${
                    isActive
                      ? "bg-paper-2 text-ink"
                      : "text-muted hover:text-ink hover:bg-paper-2/60"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[11px] h-[2px] bg-accent"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}

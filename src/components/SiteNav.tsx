"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Home, LifeBuoy, MessageCircleHeart, Info, Sparkles } from "lucide-react";
import { Logo } from "./Logo";

export const NAV = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/chat", label: "المحادثة", icon: MessageCircleHeart },
  { href: "/library", label: "مكتبة الوعي", icon: BookOpen },
  { href: "/tools", label: "أدواتي", icon: Sparkles },
  { href: "/about", label: "عن مساحة تفهمك", short: "عنّا", icon: Info },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function UrgentHelpButton({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/help#urgent"
      className="inline-flex items-center gap-1.5 rounded-full border border-plum/25 bg-cream-light px-3.5 py-2 text-sm font-medium text-plum-deep transition hover:border-plum/50 hover:bg-beige"
    >
      <LifeBuoy className="size-4" aria-hidden />
      <span>{compact ? "مساعدة عاجلة" : "المساعدة العاجلة"}</span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-cream/85 backdrop-blur-md supports-[backdrop-filter]:bg-cream/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="مساحة تفهمك — الرئيسية" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="التنقل الرئيسي" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-full px-3.5 py-2 text-[0.95rem] transition ${
                      active ? "bg-beige font-medium text-plum-deep" : "text-ink-soft hover:bg-beige/60 hover:text-plum-deep"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <UrgentHelpButton compact />
      </div>
    </header>
  );
}

/** Mobile tab bar — thumb-reachable, safe-area aware. */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-cream-light/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[0.7rem] transition ${
                  active ? "font-semibold text-plum" : "text-ink-soft"
                }`}
              >
                <span className={`grid h-7 w-11 place-items-center rounded-full transition ${active ? "bg-pink/60" : ""}`}>
                  <Icon className="size-[19px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                </span>
                {"short" in item ? item.short : item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

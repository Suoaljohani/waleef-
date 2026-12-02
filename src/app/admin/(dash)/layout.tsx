import Link from "next/link";
import { BarChart3, BookCheck, Bot, CalendarHeart, FileText, Gauge, History, LogOut, MessageSquareHeart, Settings, ShieldAlert } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { can, requireAdmin, ROLE_LABELS, type Permission } from "@/lib/admin/auth";
import { logoutAction } from "../actions";

export const dynamic = "force-dynamic";

const NAV: { href: string; label: string; icon: typeof Gauge; perm: Permission }[] = [
  { href: "/admin", label: "نظرة عامة", icon: Gauge, perm: "overview" },
  { href: "/admin/sources", label: "مصادر المعرفة", icon: BookCheck, perm: "knowledge:read" },
  { href: "/admin/articles", label: "المقالات", icon: FileText, perm: "content:write" },
  { href: "/admin/weekly", label: "موضوع الأسبوع", icon: CalendarHeart, perm: "weekly:write" },
  { href: "/admin/ai", label: "إعدادات الذكاء الاصطناعي", icon: Bot, perm: "ai:config" },
  { href: "/admin/safety", label: "إعدادات السلامة", icon: ShieldAlert, perm: "safety:config" },
  { href: "/admin/analytics", label: "التحليلات المجمّعة", icon: BarChart3, perm: "analytics:read" },
  { href: "/admin/feedback", label: "التقييمات", icon: MessageSquareHeart, perm: "feedback:read" },
  { href: "/admin/settings", label: "إعدادات النظام", icon: Settings, perm: "system:config" },
  { href: "/admin/audit", label: "سجل التدقيق", icon: History, perm: "audit:read" },
];

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const items = NAV.filter((n) => can(admin.roles, n.perm) || (n.href === "/admin/articles" && can(admin.roles, "content:publish")));
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="border-b border-line/70 bg-plum text-cream md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:border-b-0">
        <div className="flex items-center gap-2 px-5 py-4">
          <span className="grid size-9 place-items-center rounded-xl bg-cream"><LogoMark size={26} /></span>
          <span className="font-semibold">إدارة مساحة تفهمك</span>
        </div>
        <nav aria-label="أقسام الإدارة" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {items.map((n) => (
            <Link key={n.href} href={n.href} className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-cream/85 transition hover:bg-cream/10 hover:text-cream">
              <n.icon className="size-4 text-pink" aria-hidden /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-cream/10 px-5 py-4 text-xs text-cream/70 md:block">
          <p className="font-medium text-cream">{admin.display_name}</p>
          <p className="ltr text-start">{admin.email}</p>
          <p className="mt-1">{admin.roles.map((r) => ROLE_LABELS[r]).join("، ")}</p>
          <form action={logoutAction} className="mt-3">
            <button className="inline-flex items-center gap-1.5 text-pink hover:underline"><LogOut className="size-3.5" aria-hidden /> خروج</button>
          </form>
        </div>
      </aside>
      <main id="main" className="flex-1">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { MobileTabBar, SiteHeader } from "@/components/SiteNav";
import { LogoMark } from "@/components/Logo";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1 pb-24 md:pb-0">
        {children}
      </main>
      <footer className="border-t border-line/60 bg-beige/50 pb-24 md:pb-0">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <LogoMark size={30} />
              <span className="font-semibold text-plum">مساحة تفهمك</span>
            </div>
            <p className="mt-3 max-w-sm text-sm text-ink-soft">
              منصة توعوية للعافية النفسية. ليست عيادة ولا أداة تشخيص، ولا تغني عن المختصين. في حالات الطوارئ اتصل على 997 أو 911 حيث تتوفر الخدمة.
            </p>
          </div>
          <nav aria-label="روابط المنصة" className="text-sm">
            <h2 className="mb-3 font-semibold text-plum-deep">المنصة</h2>
            <ul className="space-y-2 text-ink-soft">
              <li><Link className="hover:text-plum" href="/chat">تحدث مع وليف</Link></li>
              <li><Link className="hover:text-plum" href="/library">مكتبة الوعي</Link></li>
              <li><Link className="hover:text-plum" href="/tools">أدواتي</Link></li>
              <li><Link className="hover:text-plum" href="/about">عن مساحة تفهمك</Link></li>
            </ul>
          </nav>
          <nav aria-label="الدعم والخصوصية" className="text-sm">
            <h2 className="mb-3 font-semibold text-plum-deep">الدعم</h2>
            <ul className="space-y-2 text-ink-soft">
              <li><Link className="hover:text-plum" href="/help#urgent">المساعدة العاجلة</Link></li>
              <li><Link className="hover:text-plum" href="/help">المساعدة والموارد</Link></li>
              <li><Link className="hover:text-plum" href="/privacy">الخصوصية</Link></li>
            </ul>
          </nav>
        </div>
        <p className="border-t border-line/50 py-4 text-center text-xs text-taupe">مو لازم تكون بخير طول الوقت.</p>
      </footer>
      <MobileTabBar />
    </div>
  );
}

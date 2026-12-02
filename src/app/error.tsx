"use client";

import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="paper grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <LogoMark size={72} className="mx-auto opacity-80" />
        <h1 className="mt-6 text-2xl font-semibold text-plum">صار شي غير متوقع</h1>
        <p className="mt-2 text-ink-soft">مو منك. جرّب مرة ثانية، وإذا تحتاج مساعدة عاجلة الأرقام موجودة دائماً.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={reset} className="rounded-full bg-rose px-6 py-3 font-semibold text-ink hover:bg-rose-deep hover:text-cream">إعادة المحاولة</button>
          <Link href="/help#urgent" className="rounded-full border border-plum/30 px-6 py-3 text-plum hover:bg-beige">المساعدة العاجلة</Link>
        </div>
      </div>
    </main>
  );
}

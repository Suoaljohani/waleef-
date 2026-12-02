import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <main id="main" className="paper grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <LogoMark size={72} className="mx-auto opacity-80" />
        <h1 className="mt-6 text-2xl font-semibold text-plum">الصفحة اللي تدورها مو هنا</h1>
        <p className="mt-2 text-ink-soft">يمكن انتقلت أو ما عادت موجودة. خلنا نرجعك لمكان مريح.</p>
        <Link href="/" className="mt-6 inline-flex rounded-full bg-rose px-6 py-3 font-semibold text-ink hover:bg-rose-deep hover:text-cream">الرئيسية</Link>
      </div>
    </main>
  );
}

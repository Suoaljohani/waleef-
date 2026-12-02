import { CalendarCheck, Feather, HeartPulse, NotebookPen, Scale, Wind } from "lucide-react";

export const TOOLS = [
  { slug: "breathing", title: "تمرين التنفّس الموجّه", blurb: "دقائق من التنفّس البطيء تساعدك تهدّي الإيقاع.", duration: "١ - ٥ دقائق", icon: Wind, tint: "bg-pink/50" },
  { slug: "mood", title: "تأمل المزاج", blurb: "سمّ اللي تحس فيه بكلمات قريبة منك.", duration: "٣ دقائق", icon: HeartPulse, tint: "bg-beige" },
  { slug: "check-in", title: "الوقفة اليومية", blurb: "أربع أسئلة سريعة تلاحظ فيها يومك.", duration: "دقيقتين", icon: CalendarCheck, tint: "bg-taupe/25" },
  { slug: "stress", title: "تأمل الضغط", blurb: "فكّك اللي ضاغطك: وش بيدك ووش مو بيدك.", duration: "٥ دقائق", icon: Feather, tint: "bg-rose/30" },
  { slug: "balance", title: "التوازن بين العمل والحياة", blurb: "وين تروح طاقتك، ووين تتمنى تروح؟", duration: "٥ دقائق", icon: Scale, tint: "bg-beige" },
  { slug: "journal", title: "دفتر التأمل الشخصي", blurb: "اكتب لنفسك. ما يوصلنا شي منه.", duration: "براحتك", icon: NotebookPen, tint: "bg-pink/40" },
] as const;

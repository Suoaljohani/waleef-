import { notFound } from "next/navigation";
import { Breathing } from "@/components/tools/Breathing";
import { BalanceReflection, DailyCheckin, MoodReflection, StressReflection } from "@/components/tools/Reflections";
import { Journal } from "@/components/tools/Journal";
import { TOOLS } from "../registry";

const MAP = {
  breathing: Breathing,
  mood: MoodReflection,
  "check-in": DailyCheckin,
  stress: StressReflection,
  balance: BalanceReflection,
  journal: Journal,
} as const;

export function generateStaticParams() {
  return TOOLS.map((t) => ({ tool: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const t = TOOLS.find((x) => x.slug === tool);
  return { title: t?.title ?? "أدواتي" };
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const C = MAP[tool as keyof typeof MAP];
  if (!C) notFound();
  return <C />;
}

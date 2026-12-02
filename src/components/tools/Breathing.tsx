"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Choice, GhostButton, PrimaryButton, ToolShell } from "./shared";

const PATTERNS = {
  calm: { name: "هادئ (٤ - ٢ - ٦)", steps: [["شهيق", 4], ["توقّف", 2], ["زفير", 6]] as [string, number][] },
  box: { name: "المربع (٤ - ٤ - ٤ - ٤)", steps: [["شهيق", 4], ["توقّف", 4], ["زفير", 4], ["توقّف", 4]] as [string, number][] },
  simple: { name: "بسيط (٤ - ٤)", steps: [["شهيق", 4], ["زفير", 4]] as [string, number][] },
};
type Key = keyof typeof PATTERNS;

export function Breathing() {
  const [pattern, setPattern] = useState<Key>("calm");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const [cycles, setCycles] = useState(0);
  const [minutes, setMinutes] = useState(2);
  const startedAt = useRef(0);

  const steps = PATTERNS[pattern].steps;
  const [label, dur] = steps[step];

  useEffect(() => {
    if (!running) return;
    setLeft(dur);
    const t = setInterval(() => {
      setLeft((l) => {
        if (l > 1) return l - 1;
        const next = (step + 1) % steps.length;
        if (next === 0) {
          setCycles((c) => c + 1);
          if (Date.now() - startedAt.current > minutes * 60_000) setRunning(false);
        }
        setStep(next);
        return 0;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, step, dur, steps.length, minutes]);

  const scale = !running ? 0.7 : label === "شهيق" ? 1 : label === "زفير" ? 0.62 : undefined;

  return (
    <ToolShell title="تمرين التنفّس الموجّه" intro="دقيقتين من التنفّس البطيء ممكن تساعدك تهدّي الإيقاع وترجع لنفسك. اتبع الدائرة، وإذا حسّيت بأي دوخة توقّف وتنفّس بشكل طبيعي.">
      <Card className="text-center">
        <div className="relative mx-auto grid aspect-square w-64 place-items-center sm:w-72">
          <div
            className="absolute inset-0 rounded-full bg-pink/50 ring-1 ring-rose/40"
            style={{
              transform: `scale(${scale ?? (label === "توقّف" && step > 0 && steps[step - 1][0] === "شهيق" ? 1 : 0.62)})`,
              transition: running ? `transform ${dur}s ease-in-out` : "transform .6s ease",
            }}
            aria-hidden
          />
          <div className="absolute inset-[22%] rounded-full bg-plum/90" aria-hidden />
          <div className="relative text-cream" aria-live="polite">
            <p className="text-2xl font-semibold">{running ? label : "جاهز؟"}</p>
            {running && <p className="ltr mt-1 text-4xl font-light">{left || dur}</p>}
          </div>
        </div>
        <p className="mt-6 text-sm text-ink-soft">{running ? `الدورة ${cycles + 1}` : "اختر النمط والمدة، ثم ابدأ."}</p>

        {!running && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="نمط التنفس">
              {(Object.keys(PATTERNS) as Key[]).map((k) => (
                <Choice key={k} selected={pattern === k} onClick={() => setPattern(k)}>{PATTERNS[k].name}</Choice>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="المدة">
              {[1, 2, 3, 5].map((m) => (
                <Choice key={m} selected={minutes === m} onClick={() => setMinutes(m)}>{m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : `${m} دقائق`}</Choice>
              ))}
            </div>
          </div>
        )}
        <div className="mt-6 flex justify-center gap-3">
          {running ? (
            <GhostButton onClick={() => { setRunning(false); setStep(0); }}>إيقاف</GhostButton>
          ) : (
            <PrimaryButton onClick={() => { setStep(0); setCycles(0); startedAt.current = Date.now(); setRunning(true); }}>ابدأ</PrimaryButton>
          )}
        </div>
        {!running && cycles > 0 && <p className="mt-4 text-plum" role="status">خلصت {cycles} دورات. كيف تحس الحين؟</p>}
      </Card>
    </ToolShell>
  );
}

"use client";

import { useState } from "react";
import { Card, Choice, GhostButton, PrimaryButton, TalkToWaleef, Textarea, ToolShell } from "./shared";

/* ───────────── Mood reflection ───────────── */
const FEELINGS = [
  { group: "مريحة", items: ["مرتاح", "ممتن", "هادي", "متفائل", "فخور"] },
  { group: "ثقيلة", items: ["متوتر", "قلقان", "مرهق", "حزين", "متضايق"] },
  { group: "حادّة", items: ["معصّب", "محبط", "مستنزف", "مُهمَل", "مشوّش"] },
  { group: "غير واضحة", items: ["فاضي من داخل", "مو عارف", "خليط مشاعر"] },
];

export function MoodReflection() {
  const [picked, setPicked] = useState<string[]>([]);
  const [intensity, setIntensity] = useState(3);
  const [where, setWhere] = useState("");
  const [need, setNeed] = useState("");
  const [done, setDone] = useState(false);
  const toggle = (f: string) => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : p.length < 3 ? [...p, f] : p));
  const words = ["خفيف", "واضح شوي", "متوسط", "قوي", "قوي جداً"];
  const summary = `أحس إني ${picked.join(" و")}${where ? `، والشعور مرتبط بـ: ${where}` : ""}${need ? `. أحس إني أحتاج: ${need}` : ""}.`;

  return (
    <ToolShell title="تأمل المزاج" intro="تسمية الشعور خطوة أولى لفهمه. اختر لين ثلاث كلمات تقرب من اللي تحس فيه الحين — ما فيه إجابة صح أو غلط.">
      {!done ? (
        <Card className="space-y-7">
          {FEELINGS.map((g) => (
            <fieldset key={g.group}>
              <legend className="mb-2 text-sm font-semibold text-taupe">{g.group}</legend>
              <div className="flex flex-wrap gap-2">
                {g.items.map((f) => (
                  <Choice key={f} selected={picked.includes(f)} onClick={() => toggle(f)}>{f}</Choice>
                ))}
              </div>
            </fieldset>
          ))}
          <label className="block">
            <span className="mb-2 block font-medium text-ink">قد إيش الشعور حاضر الحين؟ <span className="text-plum">{words[intensity - 1]}</span></span>
            <input type="range" min={1} max={5} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full accent-[#6D405B]" aria-valuetext={words[intensity - 1]} />
          </label>
          <Textarea id="where" label="تحس الشعور مرتبط بموقف أو شخص أو فكرة معينة؟ (اختياري)" value={where} onChange={(e) => setWhere(e.target.value)} />
          <Textarea id="need" label="وش تحس إنك تحتاجه الحين؟ (راحة، كلام، وقت لنفسك…)" value={need} onChange={(e) => setNeed(e.target.value)} />
          <PrimaryButton disabled={!picked.length} onClick={() => setDone(true)}>خلّصت</PrimaryButton>
        </Card>
      ) : (
        <Card className="space-y-4">
          <p className="text-sm font-semibold text-taupe">تأملك</p>
          <p className="text-xl leading-relaxed text-ink">{summary}</p>
          <p className="text-ink-soft">مجرد إنك وقفت وسمّيت اللي تحس فيه، هذا وعي. المشاعر تتغير، وكونك لاحظتها يعطيك مساحة تختار كيف تتعامل معها.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <TalkToWaleef text={summary} />
            <GhostButton onClick={() => { setDone(false); setPicked([]); setWhere(""); setNeed(""); }}>من جديد</GhostButton>
          </div>
        </Card>
      )}
    </ToolShell>
  );
}

/* ───────────── Daily check-in ───────────── */
const CHECKIN = [
  { id: "energy", q: "طاقتك اليوم؟", options: ["منخفضة", "متوسطة", "جيدة"] },
  { id: "sleep", q: "نومك البارحة؟", options: ["متقطع", "مقبول", "مريح"] },
  { id: "connect", q: "تواصلت مع أحد يهمك اليوم؟", options: ["لا", "شوي", "إيه"] },
  { id: "pace", q: "إيقاع يومك؟", options: ["مزحوم", "متوازن", "هادي"] },
];

export function DailyCheckin() {
  const [a, setA] = useState<Record<string, string>>({});
  const [one, setOne] = useState("");
  const [done, setDone] = useState(false);
  const complete = CHECKIN.every((c) => a[c.id]);

  return (
    <ToolShell title="الوقفة اليومية" intro="أربع أسئلة سريعة تساعدك تلاحظ يومك. الهدف ملاحظة، مو تقييم.">
      {!done ? (
        <Card className="space-y-6">
          {CHECKIN.map((c) => (
            <fieldset key={c.id}>
              <legend className="mb-2 font-medium text-ink">{c.q}</legend>
              <div className="flex flex-wrap gap-2">
                {c.options.map((o) => (
                  <Choice key={o} selected={a[c.id] === o} onClick={() => setA((x) => ({ ...x, [c.id]: o }))}>{o}</Choice>
                ))}
              </div>
            </fieldset>
          ))}
          <Textarea id="one" label="شي واحد صغير ممكن تسويه لنفسك اليوم؟" value={one} onChange={(e) => setOne(e.target.value)} placeholder="مثلاً: مشي عشر دقايق، مكالمة لشخص أحبه، نوم بدري…" />
          <PrimaryButton disabled={!complete} onClick={() => setDone(true)}>خلّصت</PrimaryButton>
        </Card>
      ) : (
        <Card className="space-y-4">
          <ul className="grid gap-2 sm:grid-cols-2">
            {CHECKIN.map((c) => (
              <li key={c.id} className="rounded-2xl bg-beige/70 px-4 py-3">
                <span className="block text-xs text-taupe">{c.q}</span>
                <span className="font-semibold text-ink">{a[c.id]}</span>
              </li>
            ))}
          </ul>
          {one && <p className="rounded-2xl bg-pink/30 px-4 py-3 text-ink">خطوتك اليوم: <strong className="font-semibold">{one}</strong></p>}
          <p className="text-ink-soft">لاحظ وش تغيّر بين يوم ويوم بدون ما تحكم على نفسك. الأيام الثقيلة جزء طبيعي من الحياة.</p>
          <GhostButton onClick={() => { setA({}); setOne(""); setDone(false); }}>وقفة جديدة</GhostButton>
        </Card>
      )}
    </ToolShell>
  );
}

/* ───────────── Stress reflection ───────────── */
export function StressReflection() {
  const [step, setStep] = useState(0);
  const [what, setWhat] = useState("");
  const [inControl, setInControl] = useState("");
  const [outControl, setOutControl] = useState("");
  const [small, setSmall] = useState("");
  const steps = [
    { label: "وش الشي اللي ضاغطك هالفترة؟ اكتبه بكلماتك.", value: what, set: setWhat, id: "what" },
    { label: "وش الجزء اللي تقدر تأثر فيه، ولو بشكل بسيط؟", value: inControl, set: setInControl, id: "in" },
    { label: "وش الجزء اللي خارج سيطرتك؟", value: outControl, set: setOutControl, id: "out" },
    { label: "وش خطوة صغيرة وواقعية ممكن تسويها هالأسبوع في الجزء اللي تقدر عليه؟", value: small, set: setSmall, id: "small" },
  ];
  const s = steps[step];
  const summary = `الضغط: ${what}\nأقدر أأثر في: ${inControl}\nخارج سيطرتي: ${outControl}\nخطوتي الصغيرة: ${small}`;

  return (
    <ToolShell title="تأمل الضغط" intro="أحياناً الضغط يبان كتلة وحدة. هالتمرين يساعدك تفككه: وش اللي بيدك، ووش اللي مو بيدك.">
      {step < steps.length ? (
        <Card>
          <p className="mb-4 text-sm text-taupe">الخطوة {step + 1} من {steps.length}</p>
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-beige" aria-hidden>
            <div className="h-full rounded-full bg-rose transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <Textarea key={s.id} id={s.id} label={s.label} value={s.value} onChange={(e) => s.set(e.target.value)} rows={4} autoFocus />
          <div className="mt-5 flex gap-3">
            {step > 0 && <GhostButton onClick={() => setStep(step - 1)}>السابق</GhostButton>}
            <PrimaryButton disabled={!s.value.trim()} onClick={() => setStep(step + 1)}>{step === steps.length - 1 ? "عرض التأمل" : "التالي"}</PrimaryButton>
          </div>
        </Card>
      ) : (
        <Card className="space-y-4">
          <dl className="space-y-3">
            {[["اللي ضاغطني", what], ["أقدر أأثر في", inControl], ["خارج سيطرتي", outControl], ["خطوتي الصغيرة", small]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-beige/60 px-4 py-3">
                <dt className="text-xs text-taupe">{k}</dt>
                <dd className="mt-1 whitespace-pre-wrap text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-ink-soft">الجزء اللي خارج سيطرتك ما يحتاج تحمله كله اليوم. ركّز على الخطوة الصغيرة، وخلّ الباقي ياخذ وقته.</p>
          <div className="flex flex-wrap gap-3">
            <TalkToWaleef text={summary} />
            <GhostButton onClick={() => { setStep(0); setWhat(""); setInControl(""); setOutControl(""); setSmall(""); }}>من جديد</GhostButton>
          </div>
        </Card>
      )}
    </ToolShell>
  );
}

/* ───────────── Work-life balance ───────────── */
const AREAS = ["العمل", "العائلة", "الأصدقاء", "الراحة والنوم", "الصحة والحركة", "اهتماماتي الشخصية"];

export function BalanceReflection() {
  const [now, setNow] = useState<Record<string, number>>(Object.fromEntries(AREAS.map((a) => [a, 3])));
  const [want, setWant] = useState<Record<string, number>>(Object.fromEntries(AREAS.map((a) => [a, 3])));
  const [boundary, setBoundary] = useState("");
  const [done, setDone] = useState(false);
  const gaps = AREAS.map((a) => ({ a, d: want[a] - now[a] })).filter((g) => g.d !== 0).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const label = ["قليل جداً", "قليل", "متوسط", "كثير", "كثير جداً"];

  return (
    <ToolShell title="تأمل التوازن بين العمل والحياة" intro="لاحظ وين تروح طاقتك ووقتك، ووين تتمنى تروح. التوازن يختلف من شخص لشخص، وأنت أدرى بالشكل اللي يناسبك.">
      {!done ? (
        <Card className="space-y-6">
          {AREAS.map((a) => (
            <fieldset key={a} className="rounded-2xl bg-cream/70 p-4 ring-1 ring-line/60">
              <legend className="px-1 font-medium text-ink">{a}</legend>
              {([["الحين", now, setNow], ["اللي أتمناه", want, setWant]] as const).map(([k, val, set]) => (
                <label key={k} className="mt-2 flex items-center gap-3 text-sm">
                  <span className="w-20 shrink-0 text-ink-soft">{k}</span>
                  <input type="range" min={1} max={5} value={val[a]} onChange={(e) => set((x) => ({ ...x, [a]: Number(e.target.value) }))} className="flex-1 accent-[#C77F91]" aria-label={`${a} — ${k}`} aria-valuetext={label[val[a] - 1]} />
                  <span className="w-20 shrink-0 text-xs text-plum">{label[val[a] - 1]}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <PrimaryButton onClick={() => setDone(true)}>شوف التأمل</PrimaryButton>
        </Card>
      ) : (
        <Card className="space-y-5">
          {gaps.length === 0 ? (
            <p className="text-lg text-ink">يبدو إن توزيع وقتك وطاقتك قريب من اللي تتمناه حالياً. هذا شي يستاهل تلاحظه وتحافظ عليه.</p>
          ) : (
            <>
              <p className="text-sm text-taupe">أكثر الفجوات وضوحاً</p>
              <ul className="space-y-2">
                {gaps.slice(0, 3).map((g) => (
                  <li key={g.a} className="rounded-2xl bg-beige/60 px-4 py-3 text-ink">
                    <strong className="font-semibold">{g.a}</strong>: {g.d > 0 ? "تتمنى تعطيه وقت وطاقة أكثر" : "تتمنى يأخذ منك أقل"}
                  </li>
                ))}
              </ul>
            </>
          )}
          <Textarea id="boundary" label="وش حد صغير ممكن تجربه هالأسبوع؟" value={boundary} onChange={(e) => setBoundary(e.target.value)} placeholder="مثلاً: ما أفتح إيميل الدوام بعد الساعة ٨، أو ساعة بدون جوال مع العائلة" />
          <div className="flex flex-wrap gap-3">
            <TalkToWaleef text={`أبغى أفكر في التوازن بين العمل وحياتي. ${gaps[0] ? `أكثر شي أحس فيه فجوة: ${gaps[0].a}.` : ""} ${boundary ? `فكرت أجرب: ${boundary}` : ""}`} />
            <GhostButton onClick={() => setDone(false)}>تعديل</GhostButton>
          </div>
        </Card>
      )}
    </ToolShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Download, Lock, Trash2 } from "lucide-react";
import { Card, Choice, ToolShell } from "./shared";

const PROMPTS = [
  "وش أكثر لحظة أخذت من طاقتي اليوم؟ ووش أعطاني طاقة؟",
  "لو صديقي يمر باللي أمر فيه، وش بقول له؟",
  "وش الشي اللي أحتاج أسمح لنفسي فيه هالفترة؟",
  "ثلاث أشياء صغيرة ممتن لها اليوم.",
  "وش الفكرة اللي تتكرر في بالي؟ وهل هي حقيقة ولا تفسير؟",
  "كيف أبغى أحس آخر هالأسبوع، ووش ممكن يساعدني؟",
];

const KEY = "masaha.journal.v1";

/**
 * Private journal. By default NOTHING is saved anywhere — the text lives only in this tab.
 * The user can explicitly opt in to keep it in this browser, or download it as a text file.
 * Journal entries are never sent to the server.
 */
export function Journal() {
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [text, setText] = useState("");
  const [keepLocal, setKeepLocal] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        setText(saved);
        setKeepLocal(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    if (!keepLocal) return;
    try {
      localStorage.setItem(KEY, text);
    } catch {
      /* ignore */
    }
  }, [text, keepLocal]);

  const toggleKeep = () => {
    const next = !keepLocal;
    setKeepLocal(next);
    try {
      if (next) localStorage.setItem(KEY, text);
      else localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setStatus(next ? "صار يُحفظ على هذا الجهاز فقط." : "تم إيقاف الحفظ ومسح النسخة من هذا الجهاز.");
  };

  const download = () => {
    const blob = new Blob([`${prompt}\n\n${text}\n`], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `تأملاتي-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <ToolShell title="دفتر التأمل الشخصي" intro="مساحة تكتب فيها لنفسك. ما يوصلنا أي شي تكتبه — يبقى في هالصفحة بس، إلا إذا اخترت تحفظه على جهازك.">
      <Card className="space-y-5">
        <div>
          <p className="mb-2 text-sm text-taupe">اختر سؤال يفتح لك الكتابة</p>
          <div className="flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <Choice key={p} selected={prompt === p} onClick={() => setPrompt(p)}>{p.length > 34 ? p.slice(0, 32) + "…" : p}</Choice>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-2 block text-lg font-medium text-plum">{prompt}</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            dir="auto"
            placeholder="اكتب بحرية…"
            className="w-full resize-y rounded-2xl border border-line bg-cream px-4 py-3 leading-loose text-ink placeholder:text-taupe focus:border-rose focus:ring-2 focus:ring-rose/30 focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={toggleKeep} aria-pressed={keepLocal} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm ring-1 transition ${keepLocal ? "bg-plum text-cream ring-plum" : "text-ink ring-line hover:ring-rose"}`}>
            <Lock className="size-4" aria-hidden /> {keepLocal ? "محفوظ على هذا الجهاز" : "احفظ على هذا الجهاز فقط"}
          </button>
          <button onClick={download} disabled={!text.trim()} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-ink ring-1 ring-line transition hover:ring-rose disabled:opacity-50">
            <Download className="size-4" aria-hidden /> تنزيل كملف
          </button>
          <button onClick={() => { setText(""); try { localStorage.removeItem(KEY); } catch {} setKeepLocal(false); setStatus("تم المسح."); }} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-ink ring-1 ring-line transition hover:ring-rose">
            <Trash2 className="size-4" aria-hidden /> مسح
          </button>
        </div>
        <p role="status" className="min-h-5 text-sm text-plum">{status}</p>
      </Card>
    </ToolShell>
  );
}

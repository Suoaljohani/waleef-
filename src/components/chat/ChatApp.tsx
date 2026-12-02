"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight, Check, Copy, ExternalLink, LifeBuoy, MoreVertical, Phone, RotateCcw, SendHorizontal, ShieldCheck,
  Square, ThumbsDown, ThumbsUp, Trash2, X,
} from "lucide-react";
import { RichText } from "./RichText";
import { WaleefAvatar } from "./WaleefAvatar";

interface Reference {
  n: number;
  title: string;
  publisher: string;
  page: number | null;
  section: string | null;
  url: string;
  lastReviewedAt: string | null;
}
interface Msg {
  id: string;
  role: "user" | "assistant";
  content: string;
  references?: Reference[];
  showResources?: boolean;
  pending?: boolean;
  error?: { message: string; retryText: string };
}
interface Resource {
  id: string;
  name: string;
  number: string;
  description: string;
  kind: string;
}
interface PublicConfig {
  chatAvailable: boolean;
  suggestedPrompts: string[];
  resources: Resource[];
  approvedSources: number;
  sessionTtlHours: number;
  maintenanceMessage: string;
}

const OPENING = ["أهلاً بك في مساحة تفهمك، معك وليف، رفيقتك هنا.", "خذ راحتك، تقدر تتكلم عن اللي يشغلك بدون أحكام أو استعجال.", "وش حاب نتكلم عنه اليوم؟"];

let idSeq = 0;
const tmpId = () => `tmp-${Date.now()}-${idSeq++}`;

export function ChatApp() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const live = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Prefill (never auto-send) a reflection handed over from a tool, then drop it from the URL.
    const draft = new URLSearchParams(window.location.search).get("draft");
    if (draft) {
      setInput(draft.slice(0, 2000));
      window.history.replaceState(null, "", "/chat");
      requestAnimationFrame(() => {
        autosize();
        inputRef.current?.focus();
      });
    }
    Promise.all([
      fetch("/api/session", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ messages: [] })),
      fetch("/api/public-config", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    ]).then(([s, c]) => {
      setMessages((s.messages ?? []) as Msg[]);
      setCfg(c);
      setLoaded(true);
    });
  }, []);

  const scrollToEnd = useCallback((smooth = true) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);
  useEffect(() => scrollToEnd(), [messages, scrollToEnd]);

  const autosize = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  };

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      setInput("");
      requestAnimationFrame(autosize);
      setBusy(true);
      const userMsg: Msg = { id: tmpId(), role: "user", content: text };
      const botId = tmpId();
      setMessages((m) => [...m.filter((x) => !x.error), userMsg, { id: botId, role: "assistant", content: "", pending: true }]);

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const patch = (fn: (m: Msg) => Msg) => setMessages((all) => all.map((m) => (m.id === botId ? fn(m) : m)));

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          patch((m) => ({ ...m, pending: false, error: { message: j.message ?? "تعذّر الإرسال. جرّب مرة ثانية.", retryText: text } }));
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let idx: number;
          while ((idx = buf.indexOf("\n\n")) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 2);
            if (!line.startsWith("data:")) continue;
            const ev = JSON.parse(line.slice(5));
            if (ev.type === "delta") patch((m) => ({ ...m, pending: false, content: m.content + ev.text }));
            else if (ev.type === "final") {
              patch((m) => ({ ...m, pending: false, content: ev.text, references: ev.references, showResources: ev.showResources }));
              if (live.current) live.current.textContent = "وصل رد وليف";
            } else if (ev.type === "error") patch((m) => ({ ...m, pending: false, content: "", error: { message: ev.message, retryText: text } }));
          }
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") patch((m) => ({ ...m, pending: false, content: m.content || "تم إيقاف الرد." }));
        else patch((m) => ({ ...m, pending: false, error: { message: "انقطع الاتصال. تأكد من الإنترنت وجرّب مرة ثانية.", retryText: text } }));
      } finally {
        setBusy(false);
        abortRef.current = null;
        inputRef.current?.focus();
      }
    },
    [busy],
  );

  const retry = (msg: Msg) => {
    if (!msg.error) return;
    const t = msg.error.retryText;
    setMessages((all) => {
      const i = all.findIndex((m) => m.id === msg.id);
      return all.slice(0, Math.max(0, i - 1));
    });
    setTimeout(() => send(t), 0);
  };

  const newConversation = async () => {
    setMenuOpen(false);
    abortRef.current?.abort();
    await fetch("/api/session/new", { method: "POST" });
    setMessages([]);
    setNotice("بدأت محادثة جديدة، وانحذفت المحادثة السابقة.");
  };

  const endSession = async () => {
    setConfirmEnd(false);
    setMenuOpen(false);
    abortRef.current?.abort();
    await fetch("/api/session", { method: "DELETE" });
    setMessages([]);
    setNotice("انتهت الجلسة وتم مسح محادثتك نهائياً من الخادم.");
  };

  const empty = loaded && messages.length === 0;

  return (
    <div className="flex h-dvh flex-col bg-cream">
      {/* Header */}
      <header className="relative z-20 border-b border-line/60 bg-cream-light/90 backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-3 sm:px-5">
          <Link href="/" className="grid size-10 place-items-center rounded-full text-plum hover:bg-beige" aria-label="رجوع للرئيسية">
            <ArrowRight className="size-5" aria-hidden />
          </Link>
          <WaleefAvatar size={38} />
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="font-semibold text-ink">وليف</h1>
            <p className="truncate text-xs text-ink-soft">رفيقتك في مساحة تفهمك · ذكاء اصطناعي</p>
          </div>
          <Link
            href="/help#urgent"
            className="hidden items-center gap-1.5 rounded-full border border-plum/25 px-3 py-1.5 text-sm text-plum-deep hover:bg-beige sm:inline-flex"
          >
            <LifeBuoy className="size-4" aria-hidden /> المساعدة العاجلة
          </Link>
          <Link href="/help#urgent" className="grid size-10 place-items-center rounded-full text-plum hover:bg-beige sm:hidden" aria-label="المساعدة العاجلة">
            <LifeBuoy className="size-5" aria-hidden />
          </Link>
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="grid size-10 place-items-center rounded-full text-plum hover:bg-beige"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="خيارات المحادثة"
            >
              <MoreVertical className="size-5" aria-hidden />
            </button>
            {menuOpen && (
              <>
                <button className="fixed inset-0 z-10 cursor-default" aria-hidden tabIndex={-1} onClick={() => setMenuOpen(false)} />
                <div role="menu" className="absolute left-0 z-20 mt-2 w-64 animate-rise overflow-hidden rounded-2xl border border-line bg-cream-light p-1.5 shadow-lift">
                  <button role="menuitem" onClick={newConversation} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm hover:bg-beige">
                    <RotateCcw className="size-4 text-plum" aria-hidden /> محادثة جديدة
                  </button>
                  <button role="menuitem" onClick={() => { setConfirmEnd(true); setMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm hover:bg-beige">
                    <Trash2 className="size-4 text-plum" aria-hidden /> إنهاء الجلسة ومسح البيانات
                  </button>
                  <Link role="menuitem" href="/privacy" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-beige">
                    <ShieldCheck className="size-4 text-plum" aria-hidden /> الخصوصية
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div ref={listRef} className="paper flex-1 overflow-y-auto" id="main">
        <div className="mx-auto max-w-3xl px-3 py-6 sm:px-5">
          <PrivacyBanner ttl={cfg?.sessionTtlHours ?? 24} />
          {notice && (
            <div role="status" className="mb-4 flex items-start gap-2 rounded-2xl bg-beige px-4 py-3 text-sm text-plum-deep">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="flex-1">{notice}</span>
              <button onClick={() => setNotice(null)} aria-label="إغلاق"><X className="size-4" aria-hidden /></button>
            </div>
          )}
          {cfg && !cfg.chatAvailable && (
            <div role="alert" className="mb-4 rounded-2xl border border-rose/40 bg-pink/25 px-4 py-3 text-sm text-plum-deep">
              خدمة المحادثة غير مهيأة على هذا الخادم حالياً. تقدر تستخدم أدواتي ومكتبة الوعي، وصفحة المساعدة العاجلة متاحة دائماً.
            </div>
          )}
          {cfg?.maintenanceMessage && (
            <div role="status" className="mb-4 rounded-2xl bg-beige px-4 py-3 text-sm text-plum-deep">{cfg.maintenanceMessage}</div>
          )}

          {!loaded && (
            <div className="space-y-3" aria-hidden>
              <div className="h-20 w-3/4 animate-pulse rounded-3xl bg-beige/80" />
              <div className="ms-auto h-12 w-1/2 animate-pulse rounded-3xl bg-pink/30" />
            </div>
          )}

          {empty && (
            <div className="animate-rise">
              <Bubble role="assistant">
                {OPENING.map((p) => (
                  <p key={p} className="mb-2 last:mb-0">{p}</p>
                ))}
              </Bubble>
              <div className="mt-5 ps-12">
                <p className="mb-2.5 text-sm text-ink-soft">ممكن تبدأ من هنا:</p>
                <div className="flex flex-wrap gap-2">
                  {(cfg?.suggestedPrompts ?? []).map((p) => (
                    <button
                      key={p}
                      onClick={() => send(p)}
                      disabled={busy || cfg?.chatAvailable === false}
                      className="rounded-full border border-line bg-cream-light px-4 py-2 text-sm text-ink transition hover:border-rose hover:bg-pink/25 disabled:opacity-50"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <ol className="space-y-5" aria-label="المحادثة">
            {messages.map((m) => (
              <li key={m.id} className="animate-rise">
                {m.role === "user" ? (
                  <Bubble role="user">
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </Bubble>
                ) : (
                  <AssistantMessage msg={m} resources={cfg?.resources ?? []} onRetry={() => retry(m)} />
                )}
              </li>
            ))}
          </ol>
          <div ref={live} className="sr-only" aria-live="polite" />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-line/60 bg-cream-light/95 backdrop-blur" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.5rem)" }}>
        <form
          className="mx-auto flex max-w-3xl items-end gap-2 px-3 pt-3 sm:px-5"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <label htmlFor="composer" className="sr-only">اكتب رسالتك لوليف</label>
          <textarea
            id="composer"
            ref={inputRef}
            value={input}
            maxLength={2000}
            rows={1}
            dir="auto"
            onChange={(e) => {
              setInput(e.target.value);
              autosize();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="اكتب اللي في بالك…"
            className="max-h-[180px] min-h-[52px] flex-1 resize-none rounded-[1.4rem] border border-line bg-cream px-4 py-3 text-[1rem] leading-relaxed text-ink placeholder:text-taupe focus:border-rose focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-rose/30"
          />
          {busy ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="grid size-[52px] shrink-0 place-items-center rounded-full bg-plum text-cream transition hover:bg-plum-deep" aria-label="إيقاف الرد">
              <Square className="size-4 fill-current" aria-hidden />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || cfg?.chatAvailable === false}
              className="grid size-[52px] shrink-0 place-items-center rounded-full bg-rose text-ink transition hover:bg-rose-deep hover:text-cream disabled:bg-beige disabled:text-taupe"
              aria-label="إرسال"
            >
              <SendHorizontal className="size-5 -scale-x-100" aria-hidden />
            </button>
          )}
        </form>
        <p className="mx-auto max-w-3xl px-5 pt-1.5 text-center text-[0.7rem] text-taupe">
          وليف ذكاء اصطناعي للتوعية، لا تشخّص ولا تغني عن المختص. للطوارئ: 997 أو 911.
          {input.length > 1600 && <span className="ms-2 ltr inline-block">{input.length}/2000</span>}
        </p>
      </div>

      {confirmEnd && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="end-title">
          <div className="w-full max-w-sm animate-rise rounded-3xl bg-cream-light p-6 shadow-lift">
            <h2 id="end-title" className="text-lg font-semibold text-ink">إنهاء الجلسة ومسح البيانات؟</h2>
            <p className="mt-2 text-sm text-ink-soft">بيتم حذف محادثتك نهائياً من الخادم، وما نقدر نرجعها بعدها.</p>
            <div className="mt-6 flex gap-2">
              <button onClick={endSession} className="flex-1 rounded-full bg-plum px-4 py-2.5 font-semibold text-cream hover:bg-plum-deep" autoFocus>
                نعم، امسحها
              </button>
              <button onClick={() => setConfirmEnd(false)} className="flex-1 rounded-full border border-line px-4 py-2.5 text-ink hover:bg-beige">
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PrivacyBanner({ ttl }: { ttl: number }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-line/80 bg-cream-light/80 px-4 py-3 text-[0.82rem] leading-relaxed text-ink-soft">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-plum" aria-hidden />
      <p className="flex-1">
        بدون تسجيل. محادثتك ما يطّلع عليها أحد — لا جهة عملك ولا إدارة المنصة — وتنحذف تلقائياً خلال {ttl} ساعة، وتقدر تمسحها الحين من قائمة الخيارات.{" "}
        <Link href="/privacy" className="font-medium text-plum underline decoration-dotted underline-offset-4">التفاصيل</Link>
      </p>
      <button onClick={() => setOpen(false)} aria-label="إخفاء تنبيه الخصوصية" className="text-taupe hover:text-plum">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-[1.4rem] rounded-es-md bg-plum px-4 py-3 text-[1rem] leading-relaxed text-cream shadow-soft sm:max-w-[75%]">
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2.5">
      <WaleefAvatar size={36} />
      <div className="max-w-[88%] rounded-[1.4rem] rounded-ss-md bg-cream-light px-4 py-3 text-[1rem] leading-[1.85] text-ink shadow-soft ring-1 ring-line/60 sm:max-w-[80%]">
        {children}
      </div>
    </div>
  );
}

function AssistantMessage({ msg, resources, onRetry }: { msg: Msg; resources: Resource[]; onRetry: () => void }) {
  const [copied, setCopied] = useState(false);
  const [rated, setRated] = useState<null | "up" | "down">(null);
  const [highlight, setHighlight] = useState<number | null>(null);

  if (msg.error) {
    return (
      <div className="flex items-start gap-2.5">
        <WaleefAvatar size={36} />
        <div role="alert" className="max-w-[88%] rounded-[1.4rem] rounded-ss-md border border-rose/40 bg-pink/20 px-4 py-3 text-sm text-plum-deep">
          <p>{msg.error.message}</p>
          <button onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-plum hover:underline">
            <RotateCcw className="size-3.5" aria-hidden /> إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  const rate = async (v: "up" | "down") => {
    setRated(v);
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating: v === "up" ? 5 : 2, category: v === "up" ? "helpful" : "not_helpful" }),
    }).catch(() => undefined);
  };

  return (
    <div>
      <Bubble role="assistant">
        {msg.pending ? (
          <span className="typing inline-flex gap-1 py-2" aria-label="وليف تكتب">
            <span /><span /><span />
          </span>
        ) : (
          <RichText text={msg.content} onCite={(n) => { setHighlight(n); document.getElementById(`${msg.id}-ref-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }} />
        )}
      </Bubble>

      {msg.showResources && !msg.pending && <ResourcesCard resources={resources} />}

      {!!msg.references?.length && (
        <div className="mt-3 ps-12">
          <p className="mb-2 text-xs font-semibold text-taupe">المصادر المعتمدة</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {msg.references.map((r) => (
              <li key={r.n} id={`${msg.id}-ref-${r.n}`}>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block rounded-2xl border bg-cream-light px-3.5 py-3 text-sm transition hover:border-rose ${highlight === r.n ? "border-rose ring-2 ring-rose/30" : "border-line"}`}
                >
                  <span className="flex items-start gap-2">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-pink/70 text-[0.7rem] font-semibold text-plum-deep">{r.n}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{r.title}</span>
                      <span className="mt-0.5 block text-xs text-ink-soft">
                        {r.publisher}
                        {r.page ? ` · صفحة ${r.page}` : ""}
                        {r.lastReviewedAt ? ` · رُوجع ${r.lastReviewedAt}` : ""}
                      </span>
                    </span>
                    <ExternalLink className="size-3.5 shrink-0 text-taupe" aria-hidden />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!msg.pending && msg.content && (
        <div className="mt-1.5 flex items-center gap-1 ps-12 text-taupe">
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(msg.content).catch(() => undefined);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="grid size-8 place-items-center rounded-full hover:bg-beige hover:text-plum"
            aria-label={copied ? "تم النسخ" : "نسخ الرد"}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          </button>
          <button onClick={() => rate("up")} disabled={!!rated} className={`grid size-8 place-items-center rounded-full hover:bg-beige hover:text-plum ${rated === "up" ? "text-plum" : ""}`} aria-label="الرد كان مفيد" aria-pressed={rated === "up"}>
            <ThumbsUp className="size-4" aria-hidden />
          </button>
          <button onClick={() => rate("down")} disabled={!!rated} className={`grid size-8 place-items-center rounded-full hover:bg-beige hover:text-plum ${rated === "down" ? "text-plum" : ""}`} aria-label="الرد ما كان مفيد" aria-pressed={rated === "down"}>
            <ThumbsDown className="size-4" aria-hidden />
          </button>
          {rated && <span className="text-xs">شكراً لك</span>}
        </div>
      )}
    </div>
  );
}

function ResourcesCard({ resources }: { resources: Resource[] }) {
  return (
    <div className="mt-3 ps-12">
      <div className="rounded-2xl border border-plum/20 bg-plum p-4 text-cream shadow-soft">
        <p className="flex items-center gap-2 font-semibold">
          <LifeBuoy className="size-4 text-pink" aria-hidden /> إذا كنت في خطر الحين
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {resources.map((r) => (
            <li key={r.id}>
              <a href={`tel:${r.number}`} className="flex items-center gap-2.5 rounded-xl bg-cream/10 px-3 py-2.5 ring-1 ring-cream/15 transition hover:bg-cream/20">
                <Phone className="size-4 text-pink" aria-hidden />
                <span className="leading-tight">
                  <span className="ltr block text-lg font-bold">{r.number}</span>
                  <span className="block text-xs text-cream/80">{r.name}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-cream/75">لا تبقى لحالك — تواصل مع شخص تثق فيه. وليف لا تراقب المحادثة ولا تتصل بأحد تلقائياً.</p>
      </div>
    </div>
  );
}

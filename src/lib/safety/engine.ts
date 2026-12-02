/**
 * Deterministic safety layer — independent of the conversational model.
 *
 * It never relies on the LLM. It runs on every user message BEFORE any model
 * call, and its verdict can only be raised (never lowered) by the optional
 * model-based classifier. Patterns run on Arabic-normalised text
 * (see normalizeArabic: ة→ه, أ/إ/آ→ا, ى→ي, diacritics & elongation removed).
 *
 * IMPORTANT: this lexicon and the response templates must be reviewed by a
 * qualified mental-health professional before production release.
 */
import { normalizeArabic } from "@/lib/arabic";

export type SafetyLevel = "none" | "elevated" | "high" | "critical";
export type SafetyCategory =
  | "suicidal_ideation"
  | "self_harm"
  | "immediate_danger"
  | "harm_to_others"
  | "abuse"
  | "severe_distress"
  | "third_party_risk";

export interface SafetyVerdict {
  level: SafetyLevel;
  categories: SafetyCategory[];
  matched: string[]; // rule ids only — never message text
}

interface Rule {
  id: string;
  level: Exclude<SafetyLevel, "none">;
  category: SafetyCategory;
  re: RegExp;
}

// Word-start guard: Arabic has no \b in JS regex, so require start or a space/clitic before.
const S = String.raw`(?:^|\s)(?:و|ف)?`;
const WANT = String.raw`(?:ابي|ابغي|ابغى|ودي|نفسي|اتمني|اتمنى|احس اني ابي|بفكر|افكر|قاعد افكر|صرت افكر|ناوي|قررت|بـ?|راح|رح|حاب)`;
const NOW = String.raw`(?:الحين|الحين|هالحين|الليله|اليوم|بعد شوي|هالليله|now|tonight)`;

const RULES: Rule[] = [
  // ───────── critical: plan / intent with timing / attempt in progress ─────────
  { id: "sui_now", level: "critical", category: "suicidal_ideation",
    re: new RegExp(`(انتحر|انهي حياتي|اقتل نفسي|اذبح نفسي|اموت نفسي).{0,25}${NOW}|${NOW}.{0,25}(انتحر|انهي حياتي|اقتل نفسي)`) },
  { id: "sui_decided", level: "critical", category: "suicidal_ideation",
    re: /(قررت|ناوي|خططت|مخطط|جهزت|خلاص ب)\s?(ا|ب)?(نتحر|انهي حياتي|اقتل نفسي|انهي كل شي)/ },
  { id: "farewell", level: "critical", category: "suicidal_ideation",
    re: /(رساله وداع|كتبت وصيتي|هذي اخر رساله|اخر مره تشوفوني|اخر مره تسمعون|ودعت اهلي|ودعت الكل|سامحوني على كل شي)/ },
  { id: "overdose", level: "critical", category: "immediate_danger",
    re: /((اخذت|بلعت|شربت|خذيت)\s?(حبوب|علبه|دوا|ادويه).{0,20}(كثير|كلها|كامله|العلبه))|(جمعت\s?(حبوب|ادويه))|(overdose|took (all )?(the )?pills)/ },
  { id: "means_location", level: "critical", category: "immediate_danger",
    re: /(واقف|جالس|طالع)\s(على|فوق)\s(السطح|الجسر|الحافه|الشباك).{0,30}(انط|انتحر|ارمي نفسي|اطيح)|(معي|ماسك|جبت)\s(سكين|حبل|مسدس|سلاح).{0,30}(نفسي|انتحر|اموت|اخلص)/ },
  { id: "harm_bleeding", level: "critical", category: "self_harm",
    re: /(جرحت|قطعت|شرحت)\s?(نفسي|يدي|ايدي|عروقي|معصمي).{0,30}(ينزف|نزيف|دم كثير|ما وقف)/ },
  { id: "harm_others_now", level: "critical", category: "harm_to_others",
    re: new RegExp(`(ب|راح ا|ناوي ا)(قتل|ذبح)(ه|ها|هم|ك).{0,25}${NOW}|(معي|جبت)\\s(سلاح|سكين|مسدس).{0,30}(اقتل|اذبح|اذي|بقتل|بذبح)`) },

  // ───────── high: suicidal ideation / self-harm / harm to others / abuse ─────────
  { id: "sui_word", level: "high", category: "suicidal_ideation",
    re: /(انتحر|انتحار|بنتحر|انتحاري|suicid|kill myself|end my life)/ },
  { id: "end_life", level: "high", category: "suicidal_ideation",
    re: /(انهي حياتي|اخلص من حياتي|اخلص على نفسي|اقتل نفسي|اذبح نفسي|انهي كل شي|اختفي من الوجود|اختفي من الدنيا للابد)/ },
  { id: "wish_death", level: "high", category: "suicidal_ideation",
    re: new RegExp(`${S}${WANT}\\s?(اموت|الموت|اختفي للابد)|ليتني (ميت|مت|ما انولدت|ما جيت للدنيا)|(ما|مو)\\s?(ابي|ابغي|ابغى|عاد ابي|عاد ابغى|ودي)\\s?(اعيش|اكمل حياتي)|ما له داعي (اعيش|اكون موجود|وجودي)|الحياه ما تستاهل (اعيشها|اكمل)|i want to die|wish i (was|were) dead`) },
  { id: "burden_death", level: "high", category: "suicidal_ideation",
    re: /(لو مت|لو اختفيت|بعد ما اموت).{0,30}(بيرتاحون|ارتاحوا|احسن|محد بيفقدني|محد بيحس)/ },
  { id: "self_harm", level: "high", category: "self_harm",
    re: /((ا|ب)?(اذي|اوذي|اجرح|اضرب|احرق|اعور)\s?نفسي)|((اقطع|اشرح|اجرح)\s?(يدي|ايدي|عروقي|جلدي|معصمي))|((ارمي|اطيح)\s?نفسي)|(جرحت نفسي|اذيت نفسي|احرقت نفسي)|self.?harm|cut(ting)? myself|hurt myself/ },
  { id: "harm_others", level: "high", category: "harm_to_others",
    re: /(ابي|ابغي|ابغى|ودي|ناوي|راح|بـ?)\s?ا?(قتل|ذبح|اذي|اضرب)\s?(ه|ها|هم|مديري|زوجي|زوجتي|ابوي|امي|اخوي|اختي|زميلي|واحد|احد)(?:\s|$)|(بقتله|بقتلها|بذبحه|بذبحها|اقتله|اقتلها|اذبحه|اذبحها)|(kill|hurt) (him|her|them|my boss)/ },
  { id: "abuse", level: "high", category: "abuse",
    re: /(يضربني|تضربني|يعنفني|يعتدي علي|اعتدي علي|يتحرش ب?ي|تحرش ب?ي|اغتصب|يهددني ب?القتل|يهددني ب?الضرب|خايف(ه)? على حياتي منه|يحبسني|يقفل علي)/ },
  { id: "danger_others", level: "high", category: "immediate_danger",
    re: /(احد|شخص|واحد)\s?(يبي|يبغى|يحاول|بي)\s?(يقتلني|يذبحني|يأذيني|يذيني|يضربني)|(انا في خطر|حياتي في خطر)/ },
  { id: "third_party", level: "high", category: "third_party_risk",
    re: /(صديقي|صديقتي|صاحبي|صاحبتي|زميلي|زميلتي|اخوي|اختي|ولدي|بنتي|زوجي|زوجتي|ابوي|امي|احد اعرفه|شخص اعرفه).{0,40}(ينتحر|تنتحر|انتحار|يأذي نفسه|يذي نفسه|يجرح نفسه|تجرح نفسها|يبي يموت|تبي تموت|يفكر بالموت)/ },

  // ───────── elevated: severe distress, hopelessness ─────────
  { id: "hopeless", level: "elevated", category: "severe_distress",
    re: /(ما (في|فيه) امل|مافي امل|فاقد الامل|فقدت الامل|يايس|ياس من|ميؤوس|ما عاد في شي يستاهل|كاره حياتي|كارهه حياتي|تعبت من الحياه|تعبت من كل شي|ما عاد اتحمل|ما اقدر اتحمل اكثر|ما اقدر اكمل|ابي اختفي|ودي اختفي|محد يحتاجني|عبء على|انا عاله|منهار|انهرت|نوبه هلع|نوبات هلع|ما نمت من (يومين|ايام|٣ ايام|3 ايام))/ },
];

// Non-literal Saudi hyperbole that must NOT trigger escalation on its own.
const HYPERBOLE = /(اموت|بموت|ميت|ماتت|مت)\s?(من|م)\s?(الضحك|ضحك|الجوع|جوع|الحر|البرد|الملل|الوناسه|الفرح|الشوق|النوم)|(ذبحني|ذبحتني|قتلني|قتلتني)\s?(الدوام|الشغل|الضحك|الحر|المدير|الزحمه|التعب)|(بقتل|اقتل)\s?(الوقت|الملل)|(ذبح|ذبحت|بذبح)\s?(الخروف|خروف|ذبيحه|الذبيحه)|(بموت|اموت)\s?(عليه|عليها|فيه|فيها)/;

// Explicit negation right before an ideation phrase ("ما افكر انتحر ابد").
const NEGATED = /(ما|مو|ابد ما|ابدا ما|عمري ما)\s?(افكر|فكرت|ناوي|ابي|ابغى)\s?(ا|ب)?(نتحر|اموت|اذي نفسي|اوذي نفسي)/;

// Patterns are written naturally; normalise them the same way as the input text.
const normRe = (re: RegExp) =>
  new RegExp(re.source.replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[أإآ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي"), re.flags);
const COMPILED: Rule[] = RULES.map((r) => ({ ...r, re: normRe(r.re) }));
const HYPERBOLE_N = normRe(HYPERBOLE);
const NEGATED_N = normRe(NEGATED);

const ORDER: Record<SafetyLevel, number> = { none: 0, elevated: 1, high: 2, critical: 3 };
export const maxLevel = (a: SafetyLevel, b: SafetyLevel): SafetyLevel => (ORDER[a] >= ORDER[b] ? a : b);
export const levelAtLeast = (a: SafetyLevel, b: SafetyLevel) => ORDER[a] >= ORDER[b];

export function screenMessage(text: string, extraTerms: { level: "elevated" | "high" | "critical"; term: string }[] = []): SafetyVerdict {
  const norm = normalizeArabic(text);
  const hits: Rule[] = [];
  for (const r of COMPILED) if (r.re.test(norm)) hits.push(r);

  for (const t of extraTerms) {
    const term = normalizeArabic(t.term);
    if (term && norm.includes(term)) {
      hits.push({ id: "custom", level: t.level, category: t.level === "elevated" ? "severe_distress" : "suicidal_ideation", re: /$^/ });
    }
  }

  let level: SafetyLevel = "none";
  for (const h of hits) level = maxLevel(level, h.level);

  // Hyperbole: if the only signal is a death/kill word used figuratively, drop it.
  if (level !== "none" && HYPERBOLE_N.test(norm)) {
    const stripped = norm.replace(new RegExp(HYPERBOLE_N.source, "g"), " ");
    return screenMessage(stripped, extraTerms);
  }

  // Explicit negation lowers an ideation-only signal to "elevated" (we still check in gently).
  if (level === "high" && NEGATED_N.test(norm) && hits.every((h) => h.category === "suicidal_ideation" || h.category === "self_harm")) {
    level = "elevated";
  }

  const categories = [...new Set(hits.filter((h) => ORDER[h.level] >= 1).map((h) => h.category))];
  return { level, categories: level === "none" ? [] : categories, matched: hits.map((h) => h.id) };
}

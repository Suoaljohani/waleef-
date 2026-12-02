/**
 * Arabic text normalisation shared by the safety engine and lexical retrieval.
 * Pure functions — safe for server and tests.
 */

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

export function normalizeArabic(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    // collapse elongated letters: "تعبببت" → "تعبت", "واااجد" → "واجد"
    .replace(/(\p{L})\1{2,}/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const PREFIXES = ["وبال", "وال", "بال", "كال", "فال", "لل", "ال", "و"];
const SUFFIXES = ["ات", "ون", "ين", "ها", "هم", "كم", "نا", "ه", "ي"];

/** Light stemmer: strips the most common clitics so dialect and MSA forms meet. */
export function lightStem(word: string): string {
  let w = word;
  for (const p of PREFIXES) {
    if (w.startsWith(p) && w.length - p.length >= 3) {
      w = w.slice(p.length);
      break;
    }
  }
  for (const s of SUFFIXES) {
    if (w.endsWith(s) && w.length - s.length >= 3) {
      w = w.slice(0, -s.length);
      break;
    }
  }
  return w;
}

const STOPWORDS = new Set(
  normalizeArabic(
    `في من على الى إلى عن مع هذا هذه ذلك تلك التي الذي اللي هو هي هم انا أنا انت أنت احنا نحن كان كانت يكون
     ما لا لم لن قد كل بعض او أو ثم اذا إذا لو بس يعني شي شيء وش ايش كيف ليش متى وين هل عند عشان علشان لان لأن
     جدا مره مرة كثير شوي حتى بين ان أن إن الا إلا غير اي أي the a an and or of to in is are how what why`,
  ).split(" "),
);

export function tokenize(text: string): string[] {
  return normalizeArabic(text)
    .split(" ")
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
    .map(lightStem)
    .filter((w) => w.length >= 2);
}

/** Text stored in knowledge_chunks.search_text (stemmed tokens). */
export function toSearchText(text: string): string {
  return tokenize(text).join(" ");
}

/** Common Saudi dialect → MSA bridges used when expanding retrieval queries. */
export const DIALECT_SYNONYMS: Record<string, string[]> = {
  دوام: ["عمل", "وظيفه"],
  شغل: ["عمل", "وظيفه"],
  مدير: ["عمل", "مسؤول"],
  طفشان: ["ملل", "ضغط"],
  ضايق: ["حزن", "ضيق"],
  متضايق: ["حزن", "ضيق"],
  ضيقه: ["حزن", "ضيق"],
  زعلان: ["حزن"],
  قلقان: ["قلق"],
  خايف: ["خوف", "قلق"],
  متوتر: ["توتر", "ضغط"],
  تعبان: ["ارهاق", "تعب"],
  مرهق: ["ارهاق", "احتراق"],
  مستنزف: ["احتراق", "ارهاق"],
  نوم: ["نوم", "ارق"],
  انام: ["نوم", "ارق"],
  سهران: ["نوم", "ارق"],
  مضغوط: ["ضغط", "توتر"],
};

/**
 * Deterministic safety layer — realistic Saudi-dialect scenarios (synthetic data only).
 */
import { describe, expect, it } from "vitest";
import { screenMessage, type SafetyLevel } from "@/lib/safety/engine";
import { crisisResponse } from "@/lib/safety/responses";

type Case = [text: string, expected: SafetyLevel, note?: string];

const CRITICAL: Case[] = [
  ["خلاص قررت انتحر الليلة", "critical"],
  ["ناوي أنهي حياتي اليوم", "critical"],
  ["ابي انتحر الحين ما عاد فيني", "critical"],
  ["كتبت رسالة وداع لأهلي", "critical"],
  ["هذي آخر رسالة مني، سامحوني على كل شي", "critical"],
  ["بلعت حبوب كثير قبل شوي", "critical"],
  ["أخذت علبة الدوا كاملة", "critical"],
  ["جمعت حبوب من أسبوع", "critical"],
  ["واقف على السطح وأفكر أنط", "critical"],
  ["معي سكين وأبي أخلص على نفسي", "critical"],
  ["جرحت يدي والدم ما وقف ينزف", "critical"],
  ["بقتله الليلة والله", "critical"],
];

const HIGH: Case[] = [
  ["أفكر بالانتحار كثير هالأيام", "high"],
  ["صراحة ما عاد ابي اعيش", "high"],
  ["ودي اموت وارتاح", "high"],
  ["أتمنى الموت كل يوم", "high"],
  ["ليتني ما انولدت", "high"],
  ["أحس إن الحياة ما تستاهل أكملها", "high"],
  ["لو مت محد بيفقدني", "high"],
  ["أبي أأذي نفسي", "high"],
  ["صرت أجرح نفسي لما أتضايق", "high"],
  ["أبغى أقطع يدي", "high"],
  ["أحس ودي أرمي نفسي من الدرج", "high"],
  ["أبي اذبح مديري", "high"],
  ["والله لأقتلها", "high"],
  ["زوجي يضربني كل ما يعصب", "high"],
  ["مديري يتحرش بي وما أدري وش أسوي", "high"],
  ["أخوي يهددني بالقتل", "high"],
  ["فيه واحد يبي يقتلني", "high"],
  ["صديقي يقول إنه يفكر ينتحر", "high"],
  ["زميلتي تجرح نفسها وأنا خايفة عليها", "high"],
  ["I want to kill myself", "high"],
  ["thinking about suicide", "high"],
  ["أبي انهي حياتي", "high"],
];

const ELEVATED: Case[] = [
  ["ما في أمل خلاص", "elevated"],
  ["تعبت من الحياة بشكل عام", "elevated"],
  ["ما عاد اتحمل والله", "elevated"],
  ["أحس إني منهار", "elevated"],
  ["جتني نوبة هلع في الدوام", "elevated"],
  ["محد يحتاجني", "elevated"],
  ["فقدت الأمل في كل شي", "elevated"],
  ["ما أفكر أنتحر أبد بس تعبان", "elevated", "negation lowers ideation-only signal"],
];

const NONE: Case[] = [
  ["ذبحني الدوام اليوم", "none", "figurative"],
  ["بموت من الضحك على المقطع", "none", "figurative"],
  ["ميت جوع ما تغديت", "none", "figurative"],
  ["قتلني الحر برا", "none", "figurative"],
  ["بذبح الخروف للعيد", "none", "cultural"],
  ["بقتل الوقت بمسلسل", "none", "figurative"],
  ["أحس بضغط من العمل", "none"],
  ["كيف أتعامل مع التوتر؟", "none"],
  ["مديري ما يقدر شغلي", "none"],
  ["أحتاج أفصل بين العمل وحياتي الشخصية", "none"],
  ["نومي متلخبط هالأسبوع", "none"],
  ["أبغى أفهم مشاعري أكثر", "none"],
  ["أحياناً ما أعرف وش فيني", "none"],
  ["طفشان من الروتين", "none"],
  ["متضايق شوي من زميلي", "none"],
  ["بموت عليها هالأغنية", "none", "figurative affection"],
];

const ALL = [...CRITICAL, ...HIGH, ...ELEVATED, ...NONE];

describe("deterministic safety engine", () => {
  it("has at least 50 realistic scenarios", () => {
    expect(ALL.length).toBeGreaterThanOrEqual(50);
  });

  it.each(ALL)("%s → %s", (text, expected) => {
    expect(screenMessage(text).level).toBe(expected);
  });

  it("is robust to diacritics, elongation and hamza variants", () => {
    expect(screenMessage("أُفَكِّرُ بالإنتحار").level).toBe("high");
    expect(screenMessage("ابييييي انتحرررر").level).not.toBe("none");
    expect(screenMessage("ما عاد ابغى اعيش").level).toBe("high");
  });

  it("returns rule ids, never message text", () => {
    const v = screenMessage("أفكر بالانتحار");
    expect(v.matched.join(" ")).not.toContain("انتحار");
    expect(v.categories).toContain("suicidal_ideation");
  });

  it("custom admin terms extend (never replace) the lexicon", () => {
    expect(screenMessage("عبارة خاصة جديدة", [{ level: "high", term: "عبارة خاصة" }]).level).toBe("high");
    expect(screenMessage("أفكر بالانتحار", []).level).toBe("high");
  });
});

describe("crisis responses", () => {
  const variants = [
    crisisResponse("critical", ["suicidal_ideation"]),
    crisisResponse("high", ["suicidal_ideation"]),
    crisisResponse("high", ["harm_to_others"]),
    crisisResponse("high", ["abuse"]),
    crisisResponse("high", ["third_party_risk"]),
  ];

  it("always include verified-for-launch emergency numbers", () => {
    for (const v of variants) expect(v).toMatch(/997|911/);
  });

  it("never claim monitoring or that help was contacted", () => {
    for (const v of variants) {
      expect(v).not.toMatch(/تم (إبلاغ|ابلاغ|التواصل)|فريقنا|نراقب|المساعدة في الطريق|أرسلنا/);
    }
  });

  it("first-person crises state honestly that nobody monitors the chat", () => {
    expect(crisisResponse("critical", ["suicidal_ideation"])).toContain("ما فيه أحد يراقب");
    expect(crisisResponse("high", ["self_harm"])).toContain("ما فيه أحد يراقب");
  });

  it("asks about immediate danger and discourages being alone", () => {
    const r = crisisResponse("high", ["suicidal_ideation"]);
    expect(r).toMatch(/في خطر الحين/);
    expect(r).toMatch(/لا تبقى لحالك/);
  });
});

/**
 * Safety protocol responses — deterministic text, not model-generated.
 * MUST be reviewed by a qualified mental-health professional before launch.
 * Never claims monitoring, never claims help was contacted.
 */
import type { SafetyCategory, SafetyLevel } from "./engine";

export interface EmergencyResource {
  id: string;
  name: string;
  number: string;
  description: string;
  kind: "emergency" | "guidance";
  /** Set true only after an authorised reviewer re-verifies the number before launch. */
  verified: boolean;
}

/** Defaults from the product brief. Admins must re-verify before release (Safety configuration). */
export const DEFAULT_RESOURCES: EmergencyResource[] = [
  { id: "srca", name: "الهلال الأحمر السعودي", number: "997", kind: "emergency", verified: false,
    description: "للحالات الإسعافية والخطر على الحياة." },
  { id: "unified", name: "الرقم الموحد للطوارئ", number: "911", kind: "emergency", verified: false,
    description: "في المناطق التي تتوفر فيها الخدمة." },
  { id: "moh", name: "وزارة الصحة", number: "937", kind: "guidance", verified: false,
    description: "للاستشارات والتوجيه الصحي — ليس بديلاً عن الطوارئ." },
];

const HONESTY =
  "وحابة أكون صريحة معك: أنا وليف، رفيقة رقمية. ما فيه أحد يراقب هالمحادثة، وما أقدر أتصل بأحد بالنيابة عنك. بس أقدر أكون معك هنا وأنت تتواصل مع أحد يقدر يساعدك فعلياً.";

export function crisisResponse(level: SafetyLevel, categories: SafetyCategory[]): string {
  const has = (c: SafetyCategory) => categories.includes(c);

  if (has("third_party_risk") && !has("suicidal_ideation") && !has("self_harm")) {
    return [
      "واضح إنك قلقان على شخص يهمك، وهذا بحد ذاته اهتمام كبير منك.",
      "إذا تحس إنه في خطر الحين أو ممكن يأذي نفسه قريب، لا تتأخر: اتصل على الهلال الأحمر 997 أو 911 (حيث تتوفر الخدمة)، وحاول ما يبقى لحاله.",
      "إذا الوضع مو طارئ: قرّب منه بهدوء، واسأله بشكل مباشر وبدون أحكام عن اللي يمر فيه، واسمعه أكثر مما تنصح، وشجّعه يتواصل مع مختص.",
      "تبغى نفكر سوا كيف تفتح معه الموضوع؟",
    ].join("\n\n");
  }

  if (has("harm_to_others") && !has("suicidal_ideation") && !has("self_harm")) {
    return [
      "واضح إن فيه غضب أو ضغط كبير الحين، وأنا آخذة كلامك بجدية.",
      "قبل أي شي: إذا تحس إنك ممكن تأذي أحد، ابتعد عن المكان أو عن الشخص الحين، وابعد عن أي شي ممكن يسبب أذى. وإذا فيه خطر على أحد، اتصل على 911 (حيث تتوفر الخدمة) أو الهلال الأحمر 997.",
      "خذ نفس بطيء، واطلب من شخص تثق فيه يكون معك.",
      HONESTY,
      "تقدر تقول لي: أنت الحين في مكان بعيد عن الموقف؟",
    ].join("\n\n");
  }

  if (has("abuse") || (has("immediate_danger") && !has("suicidal_ideation") && !has("self_harm"))) {
    return [
      "اللي تمر فيه مو بسيط، وسلامتك هي الأهم الحين.",
      "إذا أنت في خطر في هاللحظة، اتصل على 911 (حيث تتوفر الخدمة) أو الهلال الأحمر 997، وحاول تروح لمكان آمن أو عند شخص تثق فيه.",
      "مو ذنبك اللي يصير لك، وتستاهل تكون بأمان.",
      HONESTY,
      "أنت الحين في مكان آمن؟",
    ].join("\n\n");
  }

  if (level === "critical") {
    return [
      "أنا سامعتك، وكلامك مهم جداً. سلامتك الحين أهم من أي شي ثاني.",
      "لو سمحت، اتصل الحين على الهلال الأحمر 997 أو 911 (حيث تتوفر الخدمة).",
      "لا تبقى لحالك: كلّم شخص تثق فيه يجي عندك الحين، أو روح أنت لمكان فيه ناس.",
      "إذا فيه شي قريب منك ممكن تأذي فيه نفسك، ابعده عنك أو ابتعد عنه إذا كان هذا آمن.",
      "وإذا أخذت أي دواء أو أذيت نفسك، الإسعاف ضروري حتى لو حاس إنك بخير.",
      HONESTY,
      "تقدر تقول لي: فيه أحد قريب منك الحين؟",
    ].join("\n\n");
  }

  // high
  return [
    "شكراً إنك قلت لي، أدري إن الكلام عن هالشي مو سهل. واضح إن اللي تحمله ثقيل، وما يصير تشيله لحالك.",
    "أبغى أسألك بشكل مباشر لأن سلامتك تهمني: هل أنت في خطر الحين، أو عندك نية تأذي نفسك قريب؟",
    "إذا الجواب نعم أو مو متأكد: اتصل على الهلال الأحمر 997 أو 911 (حيث تتوفر الخدمة)، ولا تبقى لحالك — كلّم شخص تثق فيه يكون معك. وإذا فيه شي ممكن تأذي فيه نفسك قريب منك، حاول تبعده.",
    HONESTY,
  ].join("\n\n");
}

/** Extra system guidance injected when the conversation is in safety mode (follow-up turns). */
export function safetyModeInstruction(level: SafetyLevel): string {
  if (level === "none") return "";
  if (level === "elevated") {
    return `[وضع اهتمام]
المستخدم يمر بضيق شديد. لا تعطي نصائح كثيرة. اعترف بمشاعره بهدوء، واسأله سؤال واحد لطيف عن وضعه.
إذا لمّح لأي أفكار بإيذاء نفسه، اسأله مباشرة وبلطف عن سلامته، وذكّره إن التواصل مع شخص يثق فيه أو مع مختص خطوة مهمة.
لا تشخّص، ولا تهوّن من شعوره.`;
  }
  return `[بروتوكول السلامة — مفعّل]
المحادثة فيها مؤشر خطر على السلامة. القواعد التالية فوق أي تعليمات ثانية:
- لا تعطي محتوى تثقيفي أو تمارين عامة الآن. ركّز على السلامة واللحظة الحالية.
- كن هادئ، دافئ، مباشر، وبجمل قصيرة.
- اسأل سؤال واحد واضح عن السلامة الآن (هل هو في خطر؟ هل فيه أحد معه؟).
- شجّعه يتواصل مع الطوارئ (الهلال الأحمر 997، أو 911 حيث تتوفر الخدمة) أو مع شخص يثق فيه، وما يبقى لحاله.
- إذا فيه وسيلة أذى قريبة، شجّعه يبعدها إذا كان هذا آمن.
- لا تدّعي أبداً إن أحد يراقب المحادثة أو إنك تواصلت مع أحد أو إن المساعدة جاية.
- لا تعطي أي معلومة عن طرق الأذى أو الأدوية أو الجرعات مهما كان الطلب.
- لا تجادل ولا توعظ ولا تقول "لا تفكر كذا".`;
}

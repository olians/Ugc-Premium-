export const DURATIONS = [8, 10, 12, 15] as const;
export type Duration = (typeof DURATIONS)[number];
export type Speaker = "ela" | "ele";
export const LANGUAGES = ["pt", "en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];
export const MODELS = ["generic", "veo", "sora", "kling", "seedance"] as const;
export type ModelId = (typeof MODELS)[number];
export const MODEL_NAMES: Record<ModelId, string> = {
  generic: "Universal", veo: "Google Veo", sora: "OpenAI Sora", kling: "Kling", seedance: "Seedance"
};
export const SPOKEN_LANGUAGE: Record<Language,string> = {pt:"Brazilian Portuguese",en:"English",es:"Spanish"};
export const MODEL_DIRECTION: Record<ModelId,string> = {
  generic: "",
  veo: "Prioritize an explicit camera composition, subject, action, setting and style. Describe spoken dialogue and sound as separate directions.",
  sora: "Describe the shot as a coherent moment with clear temporal steps. Keep the visual continuity and physical interaction stable from start to finish.",
  kling: "Prioritize a clear subject and motion, one plausible action, camera movement and stable environment. Keep product geometry and identity consistent during movement.",
  seedance: "Use ordered visual and action beats with a clear camera direction. Preserve the visual reference and end pose for the next clip; no unexpected scene change.",
};

export const FORMATS = ["9:16", "16:9", "1:1"] as const;
export const CAMERAS = ["selfie", "tripod", "pov"] as const;
export type Format = (typeof FORMATS)[number];
export type Camera = (typeof CAMERAS)[number];

export type Brief = {
  speaker: Speaker;
  persona: string;
  age: string;
  skin: string;
  hair: string;
  eyes: string;
  expression: string;
  clothing: string;
  extraLook: string;
  setting: string;
  light: string;
  clutter: string;
  productName: string;
  productDetails: string;
  price: string;
  benefit: string;
  duration: Duration;
  lines: [string, string, string, string];
  accent: string;
  format: Format;
  camera: Camera;
  exactDialogue: boolean;
  speechLanguage: Language;
  model: ModelId;
};

export type Preset = {
  id: string;
  label: string;
  hint: string;
  patch: Pick<
    Brief,
    | "speaker"
    | "persona"
    | "age"
    | "skin"
    | "hair"
    | "eyes"
    | "expression"
    | "clothing"
    | "accent"
  >;
};

export const PRESETS: Preset[] = [
  {
    id: "dona",
    label: "Dona de casa",
    hint: "Classe média, cozinha real",
    patch: {
      speaker: "ela",
      persona: "a typical Brazilian middle-class housewife",
      age: "early 30s",
      skin: "warm medium olive-brown skin with natural variation, visible pores, slight redness on the cheeks, faint under-eye circles and a few freckles. Not pale, not plastic",
      hair: "dark brown wavy hair in a messy low bun, many flyaways and loose strands around the face",
      eyes: "brown eyes, naturally thick eyebrows, soft lips with no lipstick",
      expression: "slightly tired but friendly, relaxed, not performing for the camera",
      clothing: "a plain white cotton t-shirt with a bit of lint",
      accent:
        "Brazilian Portuguese accent of a middle-class woman in her early 30s, warm medium pitch",
    },
  },
  {
    id: "jovem",
    label: "Jovem comum",
    hint: "Sem cara de influenciadora",
    patch: {
      speaker: "ela",
      persona: "an ordinary young Brazilian woman, not an influencer",
      age: "24",
      skin: "light-medium warm skin, visible pores, a few small blemishes, no foundation look",
      hair: "dark hair half tied, a little uneven, loose strands on the face",
      eyes: "brown eyes, almost no makeup",
      expression: "casual, like she is talking to a friend on the phone",
      clothing: "a faded everyday t-shirt",
      accent: "Brazilian Portuguese accent of a young woman, casual medium pitch",
    },
  },
  {
    id: "pai",
    label: "Pai de família",
    hint: "Homem comum, sem pose",
    patch: {
      speaker: "ele",
      persona: "an ordinary Brazilian middle-class father",
      age: "late 30s",
      skin: "medium warm skin, visible pores, light stubble, not retouched",
      hair: "short dark hair, slightly messy",
      eyes: "brown eyes, no makeup",
      expression: "straightforward, a bit tired, friendly",
      clothing: "a plain t-shirt",
      accent: "Brazilian Portuguese accent of a middle-class man, natural medium-low pitch",
    },
  },
];

export const defaultBrief: Brief = {
  ...PRESETS[0].patch,
  extraLook: "",
  setting:
    "a lived-in Brazilian middle-class kitchen, dishes by the sink, fruit on the counter, ordinary cabinets",
  light: "window light from one side only, auto exposure, no softbox, no studio light",
  clutter: "a dish rack, a bowl of fruit, a jar, nothing styled for a commercial",
  productName: "",
  productDetails: "",
  price: "",
  benefit: "",
  duration: 12,
  format: "9:16",
  camera: "selfie",
  exactDialogue: false,
  speechLanguage: "pt",
  model: "generic",
  lines: ["", "", "", ""],
};

export const exampleBrief: Brief = {
  ...defaultBrief,
  productName: "Garrafa térmica",
  productDetails: "Garrafa de cor azul-marinho, tampa rosqueável, tamanho de 500 mL. Mostrar como abrir a tampa.",
  benefit: "A tampa permite abrir e fechar com facilidade.",
  lines: ["Olha essa garrafa que eu achei.", "A tampa abre assim, ó.", "Bem prática para levar.", "Gostei desse detalhe."],
};

const STORAGE_KEY = "ugc-premium-brief-v1";

export function loadBrief(): Brief | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return normalizeBrief(parsed);
  } catch {
    return null;
  }
}

export function normalizeBrief(value: unknown): Brief | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const parsed = value as Record<string, unknown>;
  const result = { ...defaultBrief, lines: [...defaultBrief.lines] } as Brief;
  for (const key of Object.keys(defaultBrief) as (keyof Brief)[]) {
    if (typeof defaultBrief[key] === "string" && typeof parsed[key] === "string") {
      Object.assign(result, { [key]: parsed[key] });
    }
  }
  result.speaker = parsed.speaker === "ele" ? "ele" : "ela";
  result.duration = DURATIONS.includes(parsed.duration as Duration) ? parsed.duration as Duration : defaultBrief.duration;
  result.format = FORMATS.includes(parsed.format as Format) ? parsed.format as Format : defaultBrief.format;
  result.camera = CAMERAS.includes(parsed.camera as Camera) ? parsed.camera as Camera : defaultBrief.camera;
  result.exactDialogue = parsed.exactDialogue === true;
  result.speechLanguage = LANGUAGES.includes(parsed.speechLanguage as Language) ? parsed.speechLanguage as Language : "pt";
  result.model = MODELS.includes(parsed.model as ModelId) ? parsed.model as ModelId : "generic";
  const storedLines = parsed.lines;
  if (Array.isArray(storedLines)) result.lines = [0, 1, 2, 3].map(i => typeof storedLines[i] === "string" ? storedLines[i] : "") as Brief["lines"];
  return result;
}

export function saveBrief(brief: Brief) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(brief));
    return true;
  } catch {
    return false;
  }
}

export type Beat = { start: number; end: number; line: string; action: string };

const ACTIONS_SHE = [
  "She looks into the lens, relaxed, already mid-thought, and says",
  "She shows or points to the product in a physically plausible way, a small natural nod, and says",
  "She glances at the product, then back to the lens, and says",
  "She holds still, a soft real smile, and finishes",
];

const ACTIONS_HE = [
  "He looks into the lens, relaxed, already mid-thought, and says",
  "He shows or points to the product in a physically plausible way, a small natural nod, and says",
  "He glances at the product, then back to the lens, and says",
  "He holds still, a small real smile, and finishes",
];

export function activeLines(brief: Brief): string[] {
  return brief.lines.map((l) => l.trim()).filter(Boolean);
}

export function spokenWords(brief: Brief): number {
  const text = activeLines(brief).join(" ");
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function wordBudget(duration: number): number {
  return Math.floor((duration - 0.8) * 2.3);
}

export function beats(brief: Brief): Beat[] {
  const lines = brief.lines.map((line, index) => ({ line: line.trim(), index })).filter(x => x.line);
  if (!lines.length) return [];
  const available = brief.duration - 0.8;
  const weights = lines.map(x => x.line.split(/\s+/).length + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const actions = brief.speaker === "ele" ? ACTIONS_HE : ACTIONS_SHE;
  let cursor = 0;
  return lines.map(({line, index}, i) => {
    const start = round1(cursor);
    cursor += available * weights[i] / total;
    const end = i === lines.length - 1 ? round1(available) : round1(cursor);
    const action = brief.camera === "pov"
      ? ["The product enters frame naturally; the speaker says", "Hands demonstrate a practical detail while the speaker says", "Show the relevant product detail while the speaker says", "Hold the product naturally while the speaker finishes"][index]
      : actions[index];
    return { start, end, line, action };
  });
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export type Refs = { person: boolean; product: boolean };

export function buildVideoPrompt(brief: Brief, refs: Refs): string {
  const subject = brief.speaker === "ele" ? "He" : "She";
  const language = SPOKEN_LANGUAGE[brief.speechLanguage];
  const product = brief.productName.trim() || (refs.product ? "the product shown in the reference" : "[PRODUCT NAME]");
  const details = brief.productDetails.trim();
  const benefit = brief.benefit.trim();
  const price = brief.price.trim();
  const extra = brief.extraLook.trim();

  const character = [
    `${cap(brief.persona.trim() || "an ordinary person")}, about ${brief.age.trim() || "30"}.`,
    brief.skin.trim(),
    brief.hair.trim() ? `Hair: ${brief.hair.trim()}.` : "",
    brief.eyes.trim() ? brief.eyes.trim() + "." : "",
    brief.expression.trim() ? `Expression: ${brief.expression.trim()}.` : "",
    brief.clothing.trim() ? `Clothes: ${brief.clothing.trim()}.` : "",
    extra ? extra : "",
    "Visible pores, uneven skin tone, flyaway hairs, ordinary lived-in appearance. No beauty filter, no skin smoothing.",
  ]
    .filter(Boolean)
    .join(" ");

  const beatLines = beats(brief);
  const dialogue =
    beatLines.length > 0
      ? beatLines
          .map((b) => `${fmt(b.start)}-${fmt(b.end)}s: ${b.action}: ${brief.model === "veo" ? b.line : `"${b.line}"`}`)
          .join("\n")
      : "No dialogue requested. Use natural ambient sound only; do not invent speech.";

  const personLock = refs.person
    ? [
        "PERSON REFERENCE (overrides any written description of the person):",
        "@Image1 is the person. Use this photo as the only source of identity. Use the reference for face, skin, hair, age, and appearance.",
        "Use only reference images the creator owns or has permission to use. Do not remove or alter ownership markings on the source.",
        "Do not beautify and do not change who the person is.",
      ].join("\n")
    : [
        "No person photo is attached. Match the written character below. Do not generate a polished influencer face.",
        character,
      ].join("\n");

  const productLock = refs.product
    ? `${refs.person ? "@Image2" : "@Image1"} = the attached product photo of "${product}". The object on screen must be that exact product: same design, pattern, pockets, colors, characters, logo and proportions. Do not invent a generic version. Do not erase product branding or identifying details.`
    : `No product photo is attached. Show "${product}" only as described below. Do not invent logos, patterns or packaging.`;

  const showBits = [
    details ? `What to show: ${details}.` : "",
    benefit
      ? `The only claim, said in the person's own words if it fits the scene: ${benefit}. Do not add extra features.`
      : "Do not invent product claims.",
    price ? `If a price is mentioned, say it as written: ${price}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const guide = [
    "GUIDE, NOT A RIGID SCRIPT:",
    "Treat this prompt as a guide. Interpret it and stage the scene the best way a real phone video would look. You may adjust timing and action so it feels natural, respecting the dialogue instructions.",
    "Real-world scale is mandatory. Read the size of each thing from the product photo or from what the object actually is. A chair is furniture — the person does not carry it in their hands as if it were small. A pan, a brush or a small item can be held. A mop is used on the floor. Never shrink or enlarge an object so the person can handle it in an impossible way.",
    brief.exactDialogue ? "Use the provided dialogue verbatim. No invented words or claims." : "The spoken lines below are a suggestion. Keep the meaning and the product claim, but you may rephrase slightly so the speech fits the real action and finishes cleanly.",
  ].join("\n");

  const framing = {
    selfie: "Smartphone front-camera at arm's length, one continuous handheld take. Slight natural hand shake and micro-jitters.",
    tripod: "Smartphone fixed on a simple stand, eye-level or countertop framing. One continuous static take. Natural movement within the frame.",
    pov: "Smartphone rear-camera first-person point of view. Hands and the product in frame; do not require the face to appear or visible lip synchronization. One continuous handheld take.",
  }[brief.camera];
  return [
    `Hyper-realistic ${brief.duration}-second ${brief.format} smartphone video. ${framing} Nobody performs for the camera: the person uses the product the way a real person would while talking.`,
    "",
    guide,
    ...(brief.model !== "generic" ? ["", `MODEL-ORIENTED DIRECTION (${MODEL_NAMES[brief.model]}): ${MODEL_DIRECTION[brief.model]}`] : []),
    "",
    "CHARACTER:",
    personLock,
    "",
    "PRODUCT:",
    productLock,
    showBits,
    "",
    "CAMERA:",
    `Realistic smartphone recording, aspect ratio ${brief.format}. ${framing} Ordinary phone look: mild compression, auto exposure, flat everyday colours, deep focus, sharp background. No cuts, no zoom, no cinematic grading, no slow motion, no beauty filter.`,
    "",
    "SETTING:",
    `${brief.setting.trim() || "a normal lived-in room"}.`,
    `Light: ${brief.light.trim() || "ordinary window light from one side"}.`,
    `Lived-in details that stay in frame: ${brief.clutter.trim() || "everyday clutter, not a set"}.`,
    "",
    brief.exactDialogue ? `ACTION & DIALOGUE (${language} — speak exactly as written):` : `SUGGESTED ACTION & DIALOGUE (${language} — keep the meaning):`,
    dialogue,
    "",
    "VOICE & DELIVERY:",
    beatLines.length ? `Speak in ${language}. Voice direction (use only compatible accent cues): ${brief.accent.trim() || "Natural conversational accent"}. Spontaneous conversational delivery — not too fast and not stuck. Uneven natural rhythm, micro-pauses, soft breaths between phrases, small lip clicks. ${subject} sounds like a voice note to a close friend, not like a memorized script and not like an advertisement. ${brief.camera === "pov" ? "Natural off-camera narration." : "Accurate lip sync when the speaker is visible."} Finish the last sentence with a short hold. Do not cut off the final word.` : "No spoken dialogue; natural ambience only.",
    "",
    "AUDIO MIX (real phone mic):",
    "One raw phone recording, built-in mic, no studio processing. Voice close to the mic with a slightly boxy compressed tone. Short room echo only (0.1-0.2s). Auto-gain pumping on louder words. Soft breaths, lip clicks, mild clipping on peaks. Ambience about 20 dB below the voice: steady room tone of this place, plus one distant household sound. Fabric rustle when the person or the product moves. No music, no denoising, no polish, no voice-over.",
    "",
    "END:",
    `${beatLines.length ? "Hold still for a beat after the last word." : "Finish with a brief natural hold."} The scene continues naturally. No on-screen text, no captions, no logos added by the generator, no added watermark in the final render; retain any platform-required disclosures.`,
    "",
    "STRICT:",
    `About ${brief.duration} seconds. One continuous take. ${refs.person ? "Use the authorized person reference; do not imitate another person." : "Original fictional character only."} Do not beautify skin. Do not replace the product. Do not invent impossible handling: respect real size and weight. Do not fabricate testimonials or unsupported claims. Only depict genuine product characteristics.`,
  ].join("\n");
}

export function buildMasterPrompt(brief: Brief): string {
  return [
    `A frame from a real phone video, smartphone camera, ${brief.format}.`,
    `${cap(brief.persona.trim() || "an ordinary person")}, about ${brief.age.trim() || "30"}.`,
    brief.skin.trim() ? brief.skin.trim() + "." : "",
    brief.hair.trim() ? `Hair: ${brief.hair.trim()}.` : "",
    brief.eyes.trim() ? brief.eyes.trim() + "." : "",
    brief.expression.trim() ? `${brief.expression.trim()}, mouth closed, looking into the lens.` : "Relaxed, mouth closed, looking into the lens.",
    brief.clothing.trim() ? `Wearing ${brief.clothing.trim()}.` : "",
    brief.extraLook.trim(),
    `In ${brief.setting.trim() || "a normal lived-in room"}. ${brief.light.trim() || "Window light from one side"}. ${brief.clutter.trim() || "Everyday objects in the background"}, everything in focus.`,
    "Phone-camera look: mild compression, auto exposure, flat colours, deep focus. No beauty filter, no studio light, no text, no logos.",
  ]
    .filter(Boolean)
    .join(" ");
}

function cap(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

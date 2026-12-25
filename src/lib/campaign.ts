import { normalizeBrief, defaultBrief, MODEL_DIRECTION, MODEL_NAMES, SPOKEN_LANGUAGE, wordBudget,
  type Brief, type Language, type Refs } from "./brief.ts";

export const SHOTS = ["selfie","medium","close","pov","overhead","wide"] as const;
export const MOVEMENTS = ["handheld","static","push","pan","follow"] as const;
export const SCENE_DURATIONS = [4,5,6,8,10,12,15] as const;
export const TEMPLATES = ["quick","demo","story"] as const;
export type Shot = typeof SHOTS[number];
export type Movement = typeof MOVEMENTS[number];
export type Template = typeof TEMPLATES[number];
export type Scene = {id:string;title:string;duration:number;shot:Shot;movement:Movement;visual:string;dialogue:string;transition:string};
export type Campaign = { id:string; name:string; brief:Brief; template:Template; objective:string; scenes:Scene[]; continuity:string; };
export type Character = Pick<Brief,"speaker"|"persona"|"age"|"skin"|"hair"|"eyes"|"expression"|"clothing"|"extraLook"|"accent">;
export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now().toString(36);
export const L = (lang:Language,pt:string,en:string,es:string) => lang==="en"?en:lang==="es"?es:pt;

export function characterFromBrief(b:Brief):Character {
  const {speaker,persona,age,skin,hair,eyes,expression,clothing,extraLook,accent}=b;
  return {speaker,persona,age,skin,hair,eyes,expression,clothing,extraLook,accent};
}
export function characterLock(b:Brief, refs:Refs):string {
  return [
    refs.person ? "Use authorized Image 1 as the visual identity reference in every shot. Preserve face, age, skin, hair, body proportions and distinctive details. Never imitate a different person."
      : `Original fictional character: ${b.persona || "an ordinary person"}; age: ${b.age || "adult"}; skin: ${b.skin}; hair: ${b.hair}; eyes and face: ${b.eyes}; distinctive features: ${b.extraLook}.`,
    `Wardrobe: ${b.clothing || "ordinary clothing"}. ${refs.person?"The authorized photo takes priority for visible identity and wardrobe.":""} Expression: ${b.expression || "natural"}.`,
    `Voice: ${SPOKEN_LANGUAGE[b.speechLanguage]}; ${b.accent || "natural conversational tone"} (only compatible accent cues).`,
    "Maintain identity, wardrobe, body proportions, voice characteristics, product geometry and lighting across the campaign. No unrequested changes. A reference is guidance, not a guarantee of identity consistency."
  ].join("\n");
}
const productLabel=(b:Brief, lang:Language)=>b.productName.trim() || L(lang,"o produto","the product","el producto");
function cue(lang:Language,role:string,b:Brief):{title:string;visual:string;line:string;shot:Shot;movement:Movement;duration:number}{
  const p=productLabel(b,lang);
  const choices:Record<string,{title:string;visual:string;line:string;shot:Shot;movement:Movement;duration:number}>={
    hook:{title:L(lang,"Gancho","Hook","Gancho"),visual:L(lang,`Apresente ${p} em escala real e olhe para a câmera, sem exagero.`,`Introduce ${p} at real scale and look into the camera, without exaggeration.`,`Presenta ${p} a escala real y mira a la cámara sin exagerar.`),line:b.lines[0]||L(lang,"Olha só esse detalhe.","Look at this detail.","Mira este detalle."),shot:"selfie",movement:"handheld",duration:5},
    context:{title:L(lang,"Contexto","Context","Contexto"),visual:L(lang,"Mostre o ambiente cotidiano e situe o produto sem inventar um problema.","Establish the everyday setting and place the product without inventing a problem.","Muestra el entorno cotidiano y sitúa el producto sin inventar un problema."),line:"",shot:"wide",movement:"static",duration:5},
    demo:{title:L(lang,"Demonstração","Demonstration","Demostración"),visual:b.productDetails||L(lang,"Mostre uma utilização real e fisicamente plausível.","Show a real, physically plausible use.","Muestra un uso real y físicamente posible."),line:b.lines[1]||L(lang,"Vou mostrar como funciona.","Let me show you how it works.","Te muestro cómo funciona."),shot:"medium",movement:"static",duration:8},
    detail:{title:L(lang,"Detalhe","Detail","Detalle"),visual:L(lang,"Aproxime o enquadramento para mostrar uma característica verificável do produto.","Frame a verifiable product detail without changing its proportions.","Acerca el encuadre para mostrar un detalle verificable del producto."),line:b.lines[2]||b.benefit||"",shot:"close",movement:"handheld",duration:6},
    cta:{title:L(lang,"Fecho","Closing","Cierre"),visual:L(lang,"Retorne ao enquadramento inicial, mantenha identidade e produto. Finalize com uma pausa.","Return to the initial framing, preserving identity and product. Finish with a pause.","Vuelve al encuadre inicial, conserva identidad y producto. Termina con una pausa."),line:b.lines[3]||L(lang,"Confira os detalhes.","Check out the details.","Consulta los detalles."),shot:"selfie",movement:"static",duration:5}
  };
  return choices[role];
}
export function newCampaign(brief:Brief,template:Template="demo",lang:Language=brief.speechLanguage):Campaign{
  const roles=template==="quick"?["hook","demo","cta"]:template==="story"?["hook","context","demo","detail","cta"]:["hook","demo","detail","cta"];
  return {id:uid(),name:`${brief.productName.trim()||L(lang,"Nova campanha","New campaign","Nueva campaña")}`,brief:{...brief,lines:[...brief.lines]},template,objective:L(lang,"Apresentar o produto com realismo e demonstrar uma característica verificável.","Introduce the product realistically and demonstrate a verifiable feature.","Presentar el producto con realismo y demostrar una característica verificable."),continuity:L(lang,"Mesma pessoa, roupa, ambiente, iluminação e produto. Preserve a posição e direção do olhar entre cenas.","Same person, wardrobe, setting, lighting and product. Preserve position and eyeline between scenes.","Misma persona, ropa, entorno, iluminación y producto. Conserva posición y dirección de la mirada entre escenas."),scenes:roles.map(role=>({...cue(lang,role,brief),dialogue:role==="demo"&&template==="quick"?[cue(lang,role,brief).line,brief.lines[2]||brief.benefit].filter(Boolean).join(" "):cue(lang,role,brief).line,transition:L(lang,"Corte simples; mantenha continuidade.","Simple cut; maintain continuity.","Corte sencillo; mantén la continuidad."),id:uid()})).map(({line,...scene})=>scene)};
}
export function blankScene(lang:Language):Scene {return {id:uid(),title:L(lang,"Nova cena","New scene","Nueva escena"),duration:6,shot:"medium",movement:"static",visual:"",dialogue:"",transition:""};}
export function sceneTimeline(scenes:Scene[]){let cursor=0;return scenes.map(scene=>{const start=cursor;cursor+=scene.duration;return {...scene,start,end:cursor};});}
export function sceneWords(scene:Scene){return scene.dialogue.trim().split(/\s+/).filter(Boolean).length;}
export const sceneOverBudget=(s:Scene)=>sceneWords(s)>wordBudget(s.duration);
const shotDirection:Record<Shot,string>={selfie:"Front-facing smartphone selfie at arm's length",medium:"Medium smartphone shot at eye level",close:"Close-up of the real product detail",pov:"First-person point of view; hands and product",overhead:"Top-down overhead framing",wide:"Wide establishing shot"};
const movementDirection:Record<Movement,string>={handheld:"Natural handheld micro-movement",static:"Fixed camera; subject moves naturally",push:"Slow physical camera move closer, no digital zoom",pan:"Small controlled horizontal pan",follow:"Gentle handheld follow of the subject"};
export function buildScenePrompt(c:Campaign,scene:Scene,refs:Refs={person:false,product:false}):string{
  const b=c.brief, index=c.scenes.findIndex(s=>s.id===scene.id);
  const prior=index>0?c.scenes[index-1]:null;
  const next=index>=0&&index<c.scenes.length-1?c.scenes[index+1]:null;
  const product=b.productName.trim()||"[PRODUCT NAME]";
  const refProduct=refs.product?`Image ${refs.person?2:1} is the authorized product reference: preserve design, logos, dimensions, materials and colors. Do not invent or remove marks.`:"No product photo attached. Use the written product design only.";
  const dialogue=scene.dialogue.trim()
    ? `Dialogue in ${SPOKEN_LANGUAGE[b.speechLanguage]}: ${scene.dialogue.trim()}\n${b.exactDialogue?"Speak exactly as written.":"Keep the original meaning and claim; adjust rhythm only as necessary."} ${scene.shot==="pov"?"Use off-camera voice when appropriate.":"Synchronize lips when the speaker is visible."} Finish the last word naturally.`
    : "No spoken dialogue. Natural room tone only; do not invent speech.";
  return [
    `CAMPAIGN: ${c.name} | CLIP ${index+1}/${c.scenes.length} — ${scene.title}`,
    `Generate only this ${scene.duration}s clip, ${b.format}. Not the complete campaign.`,
    ...(b.model!=="generic"?[`MODEL DIRECTION — ${MODEL_NAMES[b.model]}: ${MODEL_DIRECTION[b.model]}`]:[]),
    `\nCAMERA: ${shotDirection[scene.shot]}. ${movementDirection[scene.movement]}. Real smartphone exposure, subtle compression, natural movement. No beauty filter.`,
    "\nCHARACTER CONTINUITY:",characterLock(b,refs),
    `\nPRODUCT: ${product}. ${b.productDetails || ""}\n${refProduct}`,
    b.benefit?`Verified claim only: ${b.benefit}. No additional claims.`:"Do not invent product features, testimonials or claims.",
    b.price?`Price, only if spoken: ${b.price}.`:"",
    `\nSETTING: ${b.setting || "ordinary lived-in environment"}. Light: ${b.light || "natural available light"}. Details: ${b.clutter || "natural background"}.`,
    `CAMPAIGN CONTINUITY: ${c.continuity || "Keep character, product and environment consistent."}`,
    prior?`Match the end of previous clip: ${prior.title}; ${prior.visual}. This is a handoff reference, not a second action to render.`:"First clip; establish identity, product scale and setting.",
    `\nACTION: ${scene.visual || "Show the product naturally and honestly."}`,
    `\nAUDIO: ${dialogue} Real built-in phone microphone and natural ambience. No added music or synthetic endorsements.`,
    `\nEND: ${scene.transition || "Hold briefly after the action."}`,
    next?`Prepare visual continuity for the next clip: ${next.title}. Do not render the next clip.`:"Closing clip; leave a natural hold for editing.",
    "Respect real scale, authorized reference rights, genuine product characteristics and platform-required disclosures. No invented claims, logos, captions or watermarks."
  ].filter(Boolean).join("\n");
}
export function campaignText(c:Campaign,refs:Refs={person:false,product:false}):string{
  return [`UGC PREMIUM | ${c.name}`,`Goal: ${c.objective}`,`Duration: ${c.scenes.reduce((n,s)=>n+s.duration,0)}s | ${c.brief.format} | ${MODEL_NAMES[c.brief.model]}`,
    ...sceneTimeline(c.scenes).map(s=>`\n=== ${s.start}–${s.end}s | ${s.title} ===\n${buildScenePrompt(c,s,refs)}`)].join("\n");
}
function str(x:unknown,max=20000){return typeof x==="string"?x.slice(0,max):"";}
function allowed<T extends string>(values:readonly T[],value:unknown,fallback:T):T{return values.includes(value as T)?value as T:fallback;}
export function normalizeCampaign(v:unknown):Campaign|null{
  if(!v||typeof v!=="object"||Array.isArray(v))return null;
  const r=v as Record<string,unknown>,brief=normalizeBrief(r.brief); if(!brief||!Array.isArray(r.scenes)||!r.scenes.length)return null;
  const seen=new Set<string>();
  const scenes:Scene[]=r.scenes.slice(0,30).filter(s=>s&&typeof s==="object"&&!Array.isArray(s)).map((s:any)=>{
    let id=str(s.id,100)||uid();if(seen.has(id))id=uid();seen.add(id);
    return {id,title:str(s.title,120)||"Scene",duration:SCENE_DURATIONS.includes(s.duration)?s.duration:6,shot:allowed(SHOTS,s.shot,"medium"),movement:allowed(MOVEMENTS,s.movement,"static"),visual:str(s.visual),dialogue:str(s.dialogue),transition:str(s.transition)};
  });
  if(!scenes.length)return null;
  return {id:str(r.id,100)||uid(),name:str(r.name,120)||"Campaign",brief,template:allowed(TEMPLATES,r.template,"demo"),objective:str(r.objective),continuity:str(r.continuity),scenes};
}

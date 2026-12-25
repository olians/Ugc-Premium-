import { normalizeBrief, defaultBrief, LANGUAGES, type Brief, type Language } from "./brief.ts";
import { normalizeCampaign, characterFromBrief, uid, type Campaign, type Character } from "./campaign.ts";

export type Slot="person"|"product";
export type RefImage={slot:Slot;label:string;dataUrl:string;width:number;height:number};
export type Images=Partial<Record<Slot,RefImage>>;
export type SavedCharacter={id:string;name:string;profile:Character;image?:RefImage;updatedAt:number};
export type SavedProject={id:string;name:string;updatedAt:number;images:Images}&({kind:"brief";brief:Brief}|{kind:"campaign";campaign:Campaign});
export type Library={version:2;projects:SavedProject[];characters:SavedCharacter[]};
const LIBRARY_KEY="ugc-premium-library-v2", DRAFT_KEY="ugc-premium-campaign-v2", LOCALE_KEY="ugc-premium-language";
export const emptyLibrary=():Library=>({version:2,projects:[],characters:[]});
export const readLocal=(key:string):unknown=>{try{const s=localStorage.getItem(key);return s?JSON.parse(s):null;}catch{return null;}};
export const writeLocal=(key:string,v:unknown):boolean=>{try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}};
export function loadLanguage():Language{const v=readLocal(LOCALE_KEY);return LANGUAGES.includes(v as Language)?v as Language:"pt";}
export const saveLanguage=(l:Language)=>writeLocal(LOCALE_KEY,l);
export const loadCampaign=()=>normalizeCampaign(readLocal(DRAFT_KEY));
export const saveCampaign=(c:Campaign|null)=>writeLocal(DRAFT_KEY,c);
const record=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const safeName=(v:unknown,fallback:string)=>typeof v==="string"&&v.trim()?v.trim().slice(0,120):fallback;
function safeDate(v:unknown){return typeof v==="number"&&Number.isFinite(v)&&v>0&&v<8.64e15?v:Date.now();}
function normalizeImage(v:unknown,slot:Slot):RefImage|undefined{
  const r=record(v);if(!r)return;
  const {dataUrl,width,height}=r;
  if(typeof dataUrl!=="string"||dataUrl.length>3000000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl))return;
  if(typeof width!=="number"||typeof height!=="number"||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1600||height>1600)return;
  return {slot,label:slot,dataUrl,width,height};
}
export function normalizeImages(v:unknown):Images{const r=record(v);return r?{person:normalizeImage(r.person,"person"),product:normalizeImage(r.product,"product")}:{};}
export function normalizeLibrary(v:unknown):Library|null{
  const r=record(v);if(!r||r.version!==2||!Array.isArray(r.projects)||!Array.isArray(r.characters))return null;
  const projects:SavedProject[]=[],characters:SavedCharacter[]=[];
  const ids=new Set<string>();
  const id=(x:unknown)=>{let s=safeName(x,uid());if(ids.has(s))s=uid();ids.add(s);return s;};
  for(const item of r.projects.slice(0,100)){
    const p=record(item);if(!p)continue;
    const base={id:id(p.id),name:safeName(p.name,"Project"),updatedAt:safeDate(p.updatedAt),images:normalizeImages(p.images)};
    if(p.kind==="brief"){const brief=normalizeBrief(p.brief);if(brief)projects.push({...base,kind:"brief",brief});}
    if(p.kind==="campaign"){const campaign=normalizeCampaign(p.campaign);if(campaign)projects.push({...base,kind:"campaign",campaign});}
  }
  for(const item of r.characters.slice(0,100)){
    const p=record(item);if(!p)continue;
    const b=normalizeBrief(p.profile);if(!b)continue;
    characters.push({id:id(p.id),name:safeName(p.name,"Character"),updatedAt:safeDate(p.updatedAt),profile:characterFromBrief(b),image:normalizeImage(p.image,"person")});
  }
  return {version:2,projects,characters};
}
export const loadLibrary=()=>normalizeLibrary(readLocal(LIBRARY_KEY))||emptyLibrary();
export const saveLibrary=(v:Library)=>writeLocal(LIBRARY_KEY,v);
export function mergeLibrary(current:Library, incoming:Library):Library{
  // Imported records are copies, never destructive overwrites.
  return {version:2,projects:[...incoming.projects.map(p=>({...p,id:uid()})),...current.projects],characters:[...incoming.characters.map(p=>({...p,id:uid()})),...current.characters]};
}
export function downloadFile(name:string,content:string,type="text/plain;charset=utf-8"){
  const url=URL.createObjectURL(new Blob([content],{type})), a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function copyText(text:string):Promise<boolean>{
  try{await navigator.clipboard.writeText(text);return true;}catch{
    const a=document.createElement("textarea");a.value=text;a.style.position="fixed";a.style.opacity="0";document.body.append(a);a.select();let ok=false;
    try{ok=document.execCommand("copy");}catch{/* unavailable */}finally{a.remove();}return ok;
  }
}
export function compressImage(file:File,slot:Slot):Promise<RefImage>{
  return new Promise((resolve,reject)=>{
    if(!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)||file.size>20*1024*1024){reject(new Error("invalid"));return;}
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{try{
      const scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight)),width=Math.max(1,Math.round(img.naturalWidth*scale)),height=Math.max(1,Math.round(img.naturalHeight*scale));
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("canvas");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);ctx.drawImage(img,0,0,width,height);
      resolve({slot,label:slot,dataUrl:canvas.toDataURL("image/jpeg",.86),width,height});
    }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("image"));};img.src=url;
  });
}

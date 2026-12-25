import type { Language } from "./brief";
import { L, sceneTimeline, buildScenePrompt, characterLock, type Campaign } from "./campaign";
import type { Images } from "./workspace";
export type PdfShot = { label: string; dataUrl: string; width: number; height: number };

export async function downloadBriefingPdf(opts: {
  title: string;
  prompt: string;
  shots: PdfShot[];
  format: string;
  duration: number;
  kind: "video" | "master";
  language?: Language;
}) {
  const t=(pt:string,en:string,es:string)=>L(opts.language||"pt",pt,en,es);
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({unit:"mm", format:"a4", compress:true});
  const w=doc.internal.pageSize.getWidth(), h=doc.internal.pageSize.getHeight(), margin=16, maxW=w-2*margin;
  let y=20;
  const text = (value:string, size=10, color=[48,55,47]) => {
    doc.setFont("helvetica","normal"); doc.setFontSize(size); doc.setTextColor(color[0],color[1],color[2]);
    const lineHeight = size * .44;
    for (const line of doc.splitTextToSize(value,maxW) as string[]) {
      space(lineHeight+1);
      doc.text(line,margin,y);y+=lineHeight;
    }
    y+=3;
  };
  function space(needed:number) { if(y+needed>h-margin-7){doc.addPage();y=margin+3;} }
  function heading(title:string) {
    space(15); doc.setFont("helvetica","bold");doc.setFontSize(12);doc.setTextColor(56,88,73);doc.text(title,margin,y);y+=8;
  }
  doc.setProperties({title: `UGC Premium — ${opts.title}`,subject:"Briefing de criação de conteúdo UGC",creator:"UGC Premium"});
  doc.setFont("helvetica","bold");doc.setFontSize(12);doc.setTextColor(184,65,22);doc.text("UGC PREMIUM",margin,y);y+=10;
  text(opts.kind==="video"?t("Briefing de vídeo","Video brief","Briefing de vídeo"):t("Briefing da foto master","Master image brief","Briefing de imagen maestra"),22,[35,40,33]);
  text(opts.title,14);
  text(opts.kind==="video"?`${opts.format} | ${opts.duration}s | ${opts.shots.length} ${t("referência(s)","reference(s)","referencia(s)")}`:`${t("Formato","Aspect ratio","Formato")}: ${opts.format}`,10);
  heading(t("Como usar","How to use","Cómo usar"));
  text(opts.kind==="video"
    ? t("Abra sua IA de vídeo e selecione o formato e duração indicados. Anexe as referências originais na ordem abaixo e cole o prompt completo. Revise o produto.","Open your video model and select the indicated ratio and duration. Attach references in the order below, then paste the prompt. Review the product.","Abre tu IA de vídeo y elige formato y duración. Adjunta las referencias en el orden indicado y pega el prompt. Revisa el producto.")
    : t("Cole o prompt em sua IA de imagem para criar a referência de personagem. Depois, use a imagem gerada no briefing de vídeo.","Paste the prompt into your image model, then use the generated image as your character reference.","Pega el prompt en tu IA de imagen y usa el resultado como referencia del personaje."));
  if(opts.shots.length){
    heading(t("Referências","References","Referencias"));
    for(const shot of opts.shots){
      const s=Math.min(maxW / shot.width, 87 / shot.height);
      const iw=shot.width*s,ih=shot.height*s;
      space(ih+15);text(shot.label,10);
      doc.addImage(shot.dataUrl,"JPEG",margin,y,iw,ih);
      y+=ih+8;
    }
  }
  heading("Prompt");
  doc.setFont("courier","normal");doc.setFontSize(9);doc.setTextColor(35,40,33);
  for(const paragraph of opts.prompt.split("\n")){
    const lines=paragraph?doc.splitTextToSize(paragraph,maxW):[""];
    for(const line of lines){space(4.3);doc.text(line,margin,y);y+=4.3;}
  }
  const pages=doc.getNumberOfPages();
  for(let page=1;page<=pages;page++){
    doc.setPage(page);doc.setDrawColor(220,224,214);doc.line(margin,h-13,w-margin,h-13);
    doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(90,96,88);
    doc.text(t("ugc.premium | Criado localmente","ugc.premium | Created locally","ugc.premium | Creado localmente"),margin,h-8);
    doc.text(`${page}/${pages}`,w-margin,h-8,{align:"right"});
  }
  const slug=opts.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45)||"briefing";
  doc.save(`ugc-premium-${opts.kind}-${slug}.pdf`);
}

export async function downloadCampaignPdf(c:Campaign,images:Images,language:Language){
  const {jsPDF}=await import("jspdf");
  const t=(pt:string,en:string,es:string)=>L(language,pt,en,es);
  const doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),m=16,maxW=w-m*2;
  let y=19;
  function page(){doc.addPage();y=19;}
  function need(n:number){if(y+n>h-23)page();}
  function write(value:string,size=10,bold=false,mono=false){
    doc.setFont(mono?"courier":"helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(39,45,38);
    const lineH=size*.46;for(const l of doc.splitTextToSize(value,maxW) as string[]){need(lineH+2);doc.text(l,m,y);y+=lineH;}y+=3;
  }
  function title(value:string){need(22);doc.setFont("helvetica","bold");doc.setFontSize(14);doc.setTextColor(56,88,73);for(const line of doc.splitTextToSize(value,maxW) as string[]){need(8);doc.text(line,m,y);y+=7;}y+=2;}
  const timeline=sceneTimeline(c.scenes),refs={person:!!images.person,product:!!images.product};
  doc.setProperties({title:"UGC Premium | "+c.name,subject:t("Storyboard e prompts","Storyboard and prompts","Storyboard y prompts"),creator:"UGC Premium"});
  doc.setTextColor(184,65,22);doc.setFont("helvetica","bold");doc.setFontSize(13);doc.text("UGC PREMIUM 2.0",m,y);y+=10;
  write(c.name||"Campaign",23,true);
  write(`${timeline.at(-1)?.end||0}s | ${c.scenes.length} ${t("cenas","scenes","escenas")} | ${c.brief.format} | ${c.brief.model.toUpperCase()}`,12,true);
  write(c.objective);
  title(t("Plano de filmagem","Shot list","Plan de rodaje"));
  const shotNames={selfie:"Selfie",medium:t("Plano médio","Medium shot","Plano medio"),close:"Close-up",pov:"POV",overhead:t("Zenital","Overhead","Cenital"),wide:t("Plano aberto","Wide shot","Plano general")};
  const motionNames={handheld:t("Mão livre","Handheld","En mano"),static:t("Fixa","Static","Fija"),push:t("Aproximação","Push-in","Acercamiento"),pan:t("Panorâmica","Pan","Panorámica"),follow:t("Acompanhamento","Follow","Seguimiento")};
  for(const [i,s] of timeline.entries()){
    need(18);doc.setFillColor(241,245,236);doc.roundedRect(m,y-5,maxW,10,2,2,"F");doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(39,45,38);doc.text(`${String(i+1).padStart(2,"0")} | ${s.start}-${s.end}s | ${shotNames[s.shot]} | ${motionNames[s.movement]}`,m+3,y+1);y+=10;
    write(s.title,11,true);write(s.visual||"-",9);if(s.dialogue)write(t("Fala: ","Dialogue: ","Diálogo: ")+s.dialogue,9);
  }
  page();title(t("Ficha de consistência","Continuity profile","Ficha de consistencia"));write(characterLock(c.brief,refs),10);write(c.continuity,10);
  for(const [i,slot] of (["person","product"] as const).filter(k=>images[k]).entries()){
    const shot=images[slot]!;const scale=Math.min(maxW/shot.width,83/shot.height);const iw=shot.width*scale,ih=shot.height*scale;
    need(ih+18);write(`Image ${i+1} - ${slot==="person"?t("Pessoa","Person","Persona"):t("Produto","Product","Producto")}`,11,true);doc.addImage(shot.dataUrl,"JPEG",m,y,iw,ih);y+=ih+8;
  }
  for(const [i,s] of timeline.entries()){
    page();title(`${t("Cena","Scene","Escena")} ${i+1}: ${s.title}`);
    write(`${s.start}-${s.end}s | ${s.duration}s | ${shotNames[s.shot]} | ${motionNames[s.movement]}`,10,true);
    write(t("Ação visual: ","Visual action: ","Acción visual: ")+s.visual);
    write(t("Fala: ","Dialogue: ","Diálogo: ")+(s.dialogue||"-"));
    title("Prompt");
    for(const paragraph of buildScenePrompt(c,s,refs).split("\n")){if(paragraph)write(paragraph,9,false,true);else y+=2;}
  }
  const count=doc.getNumberOfPages();
  for(let i=1;i<=count;i++){doc.setPage(i);doc.setDrawColor(220,224,214);doc.line(m,h-13,w-m,h-13);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(80,90,79);doc.text("UGC Premium | "+t("Criado localmente","Created locally","Creado localmente"),m,h-8);doc.text(`${i}/${count}`,w-m,h-8,{align:"right"});}
  const slug=c.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45)||"campaign";
  doc.save(`ugc-premium-storyboard-${slug}.pdf`);
}

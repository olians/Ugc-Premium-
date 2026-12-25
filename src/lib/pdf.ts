export type PdfShot = { label: string; dataUrl: string; width: number; height: number };

export async function downloadBriefingPdf(opts: {
  title: string;
  prompt: string;
  shots: PdfShot[];
  format: string;
  duration: number;
  kind: "video" | "master";
}) {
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
  text(opts.kind==="video"?"Briefing de vídeo":"Briefing da foto master",22,[35,40,33]);
  text(opts.title,14);
  text(opts.kind==="video"?`${opts.format} | ${opts.duration}s | ${opts.shots.length} referência(s)`:`Formato: ${opts.format}`,10);
  heading("Como usar");
  text(opts.kind==="video"
    ? "Abra sua IA de vídeo e selecione o formato e duração indicados. Anexe as referências originais na ordem abaixo, se houver, e cole o prompt completo. Revise o resultado e confirme as características reais do produto."
    : "Cole o prompt em sua IA de imagem para criar a referência de personagem. Depois, use a imagem gerada no briefing de vídeo.");
  if(opts.shots.length){
    heading("Referências");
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
    doc.text("ugc.premium | Criado localmente",margin,h-8);
    doc.text(`${page}/${pages}`,w-margin,h-8,{align:"right"});
  }
  const slug=opts.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45)||"briefing";
  doc.save(`ugc-premium-${opts.kind}-${slug}.pdf`);
}

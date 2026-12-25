import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Check, Clapperboard, Copy, Download, FileText, ImagePlus, Layers3, RotateCcw, ScanLine, ShieldCheck, Sparkles, X, Camera as CameraIcon, UserRound, Package, MessageSquare, MapPin } from "lucide-react";
import {
  PRESETS, DURATIONS, FORMATS, activeLines, beats, buildMasterPrompt, buildVideoPrompt,
  defaultBrief, exampleBrief, loadBrief, saveBrief, spokenWords, wordBudget,
  type Brief, type Camera,
} from "@/lib/brief";
import { downloadBriefingPdf, type PdfShot } from "@/lib/pdf";

type Slot = "person" | "product";
type RefImage = PdfShot & { slot: Slot };
type PromptType = "video" | "master";
const LINE_LABELS = ["Gancho", "Meio", "Demonstração", "Fecho"] as const;
const sections = [
  { id: "produto", title: "Produto", icon: Package },
  { id: "personagem", title: "Personagem", icon: UserRound },
  { id: "cena", title: "Cena", icon: MapPin },
  { id: "fala", title: "Fala", icon: MessageSquare },
  { id: "referencias", title: "Referências", icon: ImagePlus },
];

export function Studio() {
  const [brief, setBrief] = useState<Brief>(() => loadBrief() || defaultBrief);
  const [images, setImages] = useState<Partial<Record<Slot, RefImage>>>({});
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<PromptType | null>(null);
  const [activePrompt, setActivePrompt] = useState<PromptType>("video");
  const [busy, setBusy] = useState(false);
  const [loadingImages, setLoadingImages] = useState<Partial<Record<Slot, boolean>>>({});
  const timer = useRef<number | null>(null);
  const imageVersion = useRef({person: 0, product: 0});
  useEffect(() => { saveBrief(brief); }, [brief]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const refs = {person: Boolean(images.person), product: Boolean(images.product)};
  const video = useMemo(() => buildVideoPrompt(brief, refs), [brief, refs.person, refs.product]);
  const master = useMemo(() => buildMasterPrompt(brief), [brief]);
  const prompt = activePrompt === "video" ? video : master;
  const words = spokenWords(brief), budget = wordBudget(brief.duration), over = words > budget;
  const timeline = beats(brief);
  const shots = [images.person, images.product].filter((s): s is RefImage => Boolean(s))
    .map((s, i) => ({...s, label: `Imagem ${i + 1} — ${s.slot === "person" ? "pessoa" : "produto"}`}));
  const hasProduct = Boolean(brief.productName.trim() || images.product);
  const progress = Math.round([hasProduct, Boolean(brief.persona.trim() || images.person), Boolean(brief.setting.trim()), activeLines(brief).length > 0].filter(Boolean).length / 4 * 100);
  function patch(partial: Partial<Brief>) { setBrief(prev => ({...prev, ...partial})); }
  function setLine(index: number, value: string) {
    setBrief(prev => { const lines = [...prev.lines] as Brief["lines"]; lines[index] = value; return {...prev, lines}; });
  }
  function notify(message: string) {
    setStatus(message); if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {setStatus(""); setCopied(null);}, 3500);
  }
  function replaceBrief(example: boolean) {
    if (!window.confirm(example ? "Substituir o briefing e as fotos pelo exemplo?" : "Limpar o briefing e as fotos atuais?")) return;
    imageVersion.current.person++; imageVersion.current.product++;
    setImages({}); setLoadingImages({}); setError(""); setBrief(example ? exampleBrief : defaultBrief); setActivePrompt("video");
    notify(example ? "Exemplo carregado." : "Novo briefing iniciado.");
  }
  async function onFile(slot: Slot, file?: File) {
    if (!file) return;
    setError("");
    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type) || file.size > 20 * 1024 * 1024) {
      setError("Escolha uma imagem JPG, PNG, WebP, AVIF ou GIF de até 20 MB."); return;
    }
    const version = ++imageVersion.current[slot];
    setLoadingImages(prev => ({...prev, [slot]: true}));
    try {
      const shot = await compress(file, slot);
      if (imageVersion.current[slot] === version) { setImages(prev => ({...prev, [slot]: shot})); notify("Referência adicionada."); }
    } catch { if (imageVersion.current[slot] === version) setError("Não foi possível abrir essa imagem. Tente JPG ou PNG."); }
    finally { if (imageVersion.current[slot] === version) setLoadingImages(prev => ({...prev, [slot]: false})); }
  }
  function clearImage(slot: Slot) {
    imageVersion.current[slot]++;
    setLoadingImages(prev => ({...prev, [slot]: false}));
    setImages(prev => ({...prev, [slot]: undefined}));
  }
  async function copy(which: PromptType) {
    setError("");
    const value = which === "video" ? video : master;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("unsupported");
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea"); area.value = value; area.style.position = "fixed"; area.style.opacity = "0";
      document.body.appendChild(area); area.select();
      let success = false; try { success = document.execCommand("copy"); } catch { /* unsupported */ } finally { area.remove(); }
      if (!success) { setError("Não foi possível copiar automaticamente. Selecione o texto do prompt e copie manualmente."); return; }
    }
    setCopied(which); notify("Prompt copiado para a área de transferência.");
  }
  async function onPdf() {
    if (busy || Object.values(loadingImages).some(Boolean)) return;
    setBusy(true); setError("");
    try {
      await downloadBriefingPdf({ title: brief.productName || "Briefing", prompt, shots: activePrompt === "video" ? shots : [], format: brief.format, duration: brief.duration, kind: activePrompt });
      notify("PDF gerado com sucesso.");
    } catch { setError("Não foi possível gerar o PDF. Você ainda pode copiar o prompt."); }
    finally { setBusy(false); }
  }
  function TextField({label, field, placeholder, multiline = false}: {label: string; field: keyof Brief; placeholder?: string; multiline?: boolean}) {
    // Kept outside the render tree below: input components use stable identity.
    return <Field label={label}>{multiline ? <textarea rows={3} value={String(brief[field])} placeholder={placeholder} onChange={e => patch({[field]: e.target.value})}/> : <input value={String(brief[field])} placeholder={placeholder} onChange={e => patch({[field]: e.target.value})}/>}</Field>;
  }
  // Render the field directly rather than mounting a new component on each keystroke.
  const field = (label: string, key: keyof Brief, placeholder?: string, multiline = false) => TextField({label, field: key, placeholder, multiline});

  return (
    <div className="app">
      <a className="skip-link" href="#produto">Pular para o briefing</a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="wordmark" href="#top" aria-label="UGC Premium — início"><span className="brand-icon"><Clapperboard size={22}/></span><span>ugc<span className="brand-accent">.</span>premium</span></a>
          <div className="top-actions">
            <span className="local-note"><ShieldCheck size={16}/> Dados no dispositivo</span>
            <button type="button" className="quiet-button" onClick={() => replaceBrief(false)}><RotateCcw size={16}/> Novo <span className="desktop-text">briefing</span></button>
          </div>
        </div>
      </header>
      <main id="top" className="workspace">
        <div className="intro">
          <div><div className="eyebrow"><span className="dot"/> ESTÚDIO DE CRIAÇÃO</div><h1>Seu próximo vídeo<br className="hero-break"/> começa aqui<span className="brand-accent">.</span></h1>
          <p>Transforme referências, produto e roteiro em prompts de UGC realista para sua IA de vídeo favorita.</p></div>
          <button className="secondary example" type="button" onClick={() => replaceBrief(true)}><Sparkles size={17}/> Carregar exemplo</button>
        </div>
        <nav className="section-nav" aria-label="Seções do briefing">
          {sections.map(({id,title,icon:Icon}) => <a key={id} href={`#${id}`}><Icon size={17}/>{title}</a>)}
          <a className="mobile-preview" href="#prompt"><ScanLine size={17}/> Prompt <ArrowDown size={13}/></a>
        </nav>
        <div className="editor-grid">
          <form className="form-stack" onSubmit={e => e.preventDefault()}>
            <Section id="produto" icon={<Package size={21}/>} title="Produto" hint="O que será apresentado no vídeo?">
              {field("Nome do produto", "productName", "Ex.: Garrafa térmica de 500 mL")}
              {field("Características e demonstração", "productDetails", "Material, tamanho real, cor, detalhes e como usar…", true)}
              <div className="two-col">
                {field("Preço (opcional)", "price", "R$ 49,90")}
                {field("Benefício comprovável (opcional)", "benefit", "O que o produto realmente faz")}
              </div>
            </Section>
            <Section id="personagem" icon={<UserRound size={21}/>} title="Personagem" hint="Defina a pessoa ou anexe uma referência autorizada.">
              <div className="preset-row" aria-label="Presets de personagem">
                {PRESETS.map(p => <button key={p.id} type="button" className={`chip ${brief.persona === p.patch.persona ? "selected" : ""}`} aria-pressed={brief.persona === p.patch.persona} onClick={() => patch(p.patch)}>{p.label}</button>)}
              </div>
              {images.person && <p className="notice"><ImagePlus size={16}/> A identidade visual da foto terá prioridade no prompt de vídeo.</p>}
              <div className="two-col">
                {field("Quem é", "persona")}
                {field("Idade / faixa etária", "age")}
              </div>
              <FieldGroup label="Referência de gênero na fala"><div className="segmented">{(["ela", "ele"] as const).map(s => <button key={s} type="button" aria-pressed={brief.speaker === s} className={brief.speaker === s ? "selected" : ""} onClick={() => patch({speaker:s})}>{s === "ela" ? "Ela" : "Ele"}</button>)}</div></FieldGroup>
              <details className="details">
                <summary>Detalhes de aparência e voz</summary>
                <div className="details-content">
                  {field("Pele", "skin", "", true)}
                  {field("Cabelo", "hair", "", true)}
                  <div className="two-col">{field("Olhos e rosto", "eyes", "", true)}{field("Expressão", "expression", "", true)}</div>
                  {field("Roupa", "clothing")}
                  {field("Detalhe extra", "extraLook", "Óculos, acessórios, sinais naturais")}
                  {field("Sotaque e voz", "accent", "", true)}
                </div>
              </details>
            </Section>
            <Section id="cena" icon={<CameraIcon size={21}/>} title="Cena e enquadramento" hint="Escolha o formato e como o celular vai registrar o vídeo.">
              <FieldGroup label="Formato"><div className="segmented">{FORMATS.map(f => <button key={f} type="button" aria-pressed={brief.format === f} className={brief.format === f ? "selected" : ""} onClick={() => patch({format:f})}><span className={`format-icon format-${f.replace(":", "-")}`}/>{f}</button>)}</div></FieldGroup>
              <FieldGroup label="Câmera"><div className="segmented">{([["selfie","Selfie"],["tripod","Fixa"],["pov","POV"]] as [Camera,string][]).map(([v,l]) => <button key={v} type="button" aria-pressed={brief.camera===v} className={brief.camera===v ? "selected" : ""} onClick={() => patch({camera:v})}>{l}</button>)}</div></FieldGroup>
              {field("Ambiente", "setting", "", true)}
              {field("Iluminação", "light")}
              {field("Detalhes do cenário", "clutter")}
            </Section>
            <Section id="fala" icon={<MessageSquare size={21}/>} title="Roteiro e fala" hint="Uma conversa curta, espontânea, em português brasileiro.">
              <FieldGroup label="Duração"><div className="segmented">{DURATIONS.map(d => <button key={d} type="button" aria-pressed={brief.duration===d} className={brief.duration===d ? "selected" : ""} onClick={() => patch({duration:d})}>{d}s</button>)}</div></FieldGroup>
              <div className={`word-meter ${over ? "warning" : ""}`}><div className="meter-header"><strong>{words} / {budget} palavras</strong><span>{over ? "Acima do ideal" : words ? "Ritmo estimado" : "Sem fala definida"}</span></div><div className="meter-track"><div style={{width:`${Math.min(100, words/budget*100)}%`}}/></div><small>{over ? "Encurte o texto ou aumente a duração. A IA pode cortar a fala." : "Estimativa com pequena margem para pausas (não é garantia de sincronização)."}</small></div>
              {LINE_LABELS.map((label,i) => {
                const beatIndex = brief.lines.slice(0,i).filter(s => s.trim()).length;
                const beat = brief.lines[i].trim() ? timeline[beatIndex] : null;
                return <Field key={label} label={<span className="field-label-row"><span>{label}</span>{beat && <span className="timecode">{beat.start}–{beat.end}s</span>}</span>}><textarea rows={2} value={brief.lines[i]} onChange={e => setLine(i,e.target.value)} placeholder={["Chame a atenção sem exagero…","Mostre o produto…","Demonstre algo real…","Encerre naturalmente…"][i]}/></Field>;
              })}
              <label className="checkbox-row"><input type="checkbox" checked={brief.exactDialogue} onChange={e => patch({exactDialogue:e.target.checked})}/><span><strong>Preservar a fala exatamente como escrita</strong><small>Desmarque para permitir ajustes naturais de ritmo e palavras.</small></span></label>
            </Section>
            <Section id="referencias" icon={<ImagePlus size={21}/>} title="Imagens de referência" hint="Use imagens próprias ou autorizadas. Elas serão numeradas na ordem de anexação.">
              <div className="two-col">
                <Uploader label="Pessoa" note={images.person ? "Imagem 1 — pessoa" : "Rosto e identidade visual"} image={images.person} loading={loadingImages.person} onFile={f => void onFile("person", f)} onClear={() => clearImage("person")}/>
                <Uploader label="Produto" note={images.product ? `Imagem ${images.person ? 2 : 1} — produto` : "Aparência e proporção real"} image={images.product} loading={loadingImages.product} onFile={f => void onFile("product", f)} onClear={() => clearImage("product")}/>
              </div>
              <p className="privacy-info"><ShieldCheck size={17}/> Fotos ficam nesta sessão; texto salvo apenas neste navegador. Nada é enviado a um servidor.</p>
            </Section>
          </form>
          <aside id="prompt" className="preview-panel" aria-label="Prévia e exportação">
            <div className="preview-heading"><div className="preview-icon"><Layers3 size={21}/></div><div><h2>Seu prompt</h2><p>Atualizado em tempo real</p></div><span className="live-indicator" aria-label="Atualização ativa"/></div>
            <div className="completion"><div><span>Briefing preenchido</span><strong>{progress}%</strong></div><div className="completion-track"><div style={{width:`${progress}%`}}/></div></div>
            <div className="preview-tabs" aria-label="Tipo de prompt">{([["video","Vídeo",Clapperboard],["master","Foto master",ImagePlus]] as const).map(([id,label,Icon]) => <button key={id} type="button" aria-pressed={activePrompt===id} className={activePrompt===id ? "active" : ""} onClick={() => setActivePrompt(id)}><Icon size={16}/>{label}</button>)}</div>
            <div className="output-meta"><span>{activePrompt==="video" ? `${brief.duration}s · ${brief.format}` : `Imagem · ${brief.format}`}</span><span>{activePrompt==="video" ? `${shots.length} referência${shots.length===1?"":"s"}` : "Personagem original"}</span></div>
            <pre className="prompt-output" tabIndex={0} aria-label="Texto do prompt">{prompt}</pre>
            {!hasProduct && activePrompt==="video" && <p className="notice compact">Informe o produto antes de enviar à IA de vídeo.</p>}
            {over && activePrompt==="video" && <p className="notice compact warning">A fala pode ultrapassar a duração.</p>}
            <div className="export-buttons">
              <button className="primary" type="button" onClick={() => void copy(activePrompt)}>{copied===activePrompt ? <Check size={19}/> : <Copy size={18}/>} {copied===activePrompt ? "Copiado!" : "Copiar prompt"}</button>
              <button className="secondary" type="button" disabled={busy || Object.values(loadingImages).some(Boolean)} onClick={() => void onPdf()}><Download size={18}/>{busy ? "Gerando PDF…" : "Baixar PDF"}</button>
            </div>
            <p className="preview-hint">{activePrompt==="video" ? "Cole o prompt em sua IA de vídeo e envie as mesmas referências, na ordem indicada." : "Gere uma imagem base do personagem e depois use-a como referência de pessoa."}</p>
            <p className="error" role="alert">{error}</p>
          </aside>
        </div>
        <footer><div><strong>ugc.premium</strong><span>Ferramenta de briefing, não de geração de vídeo.</span></div><p>Crie personagens com consentimento, evite alegações falsas e identifique conteúdo sintético quando necessário.</p></footer>
      </main>
      <div className="mobile-bar"><a className="secondary" href="#prompt"><FileText size={18}/> Prévia</a><button className="primary" type="button" onClick={()=>void copy("video")}><Copy size={18}/>{copied==="video" ? "Copiado!" : "Copiar vídeo"}</button></div>
      <div className="toast" role="status" aria-live="polite">{status && <span><Check size={17}/>{status}</span>}</div>
    </div>
  );
}
function Section({id,icon,title,hint,children}:{id:string;icon:ReactNode;title:string;hint:string;children:ReactNode}) {
  return <section className="form-card" id={id}><header className="card-heading"><div className="card-icon">{icon}</div><div><h2>{title}</h2><p>{hint}</p></div></header><div className="card-body">{children}</div></section>;
}
function Field({label,children}:{label:ReactNode;children:ReactNode}) {
  return <div className="field"><label>{label}{children}</label></div>;
}
function FieldGroup({label,children}:{label:string;children:ReactNode}) {
  return <fieldset className="field-group"><legend>{label}</legend>{children}</fieldset>;
}
function Uploader({label,note,image,loading,onFile,onClear}:{label:string;note:string;image?:RefImage;loading?:boolean;onFile:(f?:File)=>void;onClear:()=>void}) {
  return <div className="upload-card"><div className="upload-head"><div><strong>{label}</strong><small>{note}</small></div>{image && <button type="button" className="icon-button" aria-label={`Remover imagem de ${label}`} onClick={onClear}><X size={18}/></button>}</div>
    {image && <img src={image.dataUrl} alt={`Referência de ${label.toLowerCase()}`}/>}
    <label className="upload-target"><ImagePlus size={21}/><span>{loading ? "Processando…" : image ? "Substituir imagem" : "Escolher imagem"}</span><small>Até 20 MB</small><input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" aria-label={`Imagem de ${label}`} onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/></label>
  </div>;
}
function compress(file: File, slot: Slot): Promise<RefImage> {
  return new Promise((resolve,reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1,1600 / Math.max(img.naturalWidth,img.naturalHeight));
        const width=Math.max(1,Math.round(img.naturalWidth*scale)), height=Math.max(1,Math.round(img.naturalHeight*scale));
        const canvas=document.createElement("canvas"); canvas.width=width; canvas.height=height;
        const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("canvas");
        ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);ctx.drawImage(img,0,0,width,height);
        resolve({slot,label:slot,dataUrl:canvas.toDataURL("image/jpeg",.9),width,height});
      } catch(e){reject(e);} finally{URL.revokeObjectURL(url);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("image"));};img.src=url;
  });
}

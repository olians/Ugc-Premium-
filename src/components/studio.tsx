import { useEffect, useMemo, useRef, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, Check, Clapperboard, Copy, Download, FileText, ImagePlus, Layers3, RotateCcw, ScanLine, ShieldCheck, Sparkles, X, Camera as CameraIcon, UserRound, Package, MessageSquare, MapPin, FolderPlus, UserPlus, Film } from "lucide-react";
import {
  PRESETS, DURATIONS, FORMATS, activeLines, beats, buildMasterPrompt, buildVideoPrompt,
  defaultBrief, exampleBrief, spokenWords, wordBudget, MODELS, MODEL_NAMES, LANGUAGES,
  type Brief, type Camera, type Language,
} from "@/lib/brief";
import { downloadBriefingPdf } from "@/lib/pdf";
import { translate, langNames, modelHint } from "@/lib/i18n";
import { type Slot, type RefImage, type Images, compressImage } from "@/lib/workspace";

type PromptType = "video" | "master";
const LINE_LABELS = ["Gancho", "Meio", "Demonstração", "Fecho"] as const;
const sections = [
  { id: "produto", title: "Produto", icon: Package },
  { id: "personagem", title: "Personagem", icon: UserRound },
  { id: "cena", title: "Cena", icon: MapPin, FolderPlus, UserPlus, Film },
  { id: "fala", title: "Fala", icon: MessageSquare },
  { id: "referencias", title: "Referências", icon: ImagePlus },
];

type Props={language:Language;brief:Brief;setBrief:Dispatch<SetStateAction<Brief>>;images:Images;setImages:Dispatch<SetStateAction<Images>>;onCampaign:()=>void;onSave:()=>void;onCharacter:()=>void;onReset:()=>void;};
export function Studio({language,brief,setBrief,images,setImages,onCampaign,onSave,onCharacter,onReset}:Props) {
  const t=(key:string)=>translate(language,key);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<PromptType | null>(null);
  const [activePrompt, setActivePrompt] = useState<PromptType>("video");
  const [busy, setBusy] = useState(false);
  const [loadingImages, setLoadingImages] = useState<Partial<Record<Slot, boolean>>>({});
  const timer = useRef<number | null>(null);
  const imageVersion = useRef({person: 0, product: 0});
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); imageVersion.current.person++;imageVersion.current.product++; }, []);
  const refs = {person: Boolean(images.person), product: Boolean(images.product)};
  const video = useMemo(() => buildVideoPrompt(brief, refs), [brief, refs.person, refs.product]);
  const master = useMemo(() => buildMasterPrompt(brief), [brief]);
  const prompt = activePrompt === "video" ? video : master;
  const words = spokenWords(brief), budget = wordBudget(brief.duration), over = words > budget;
  const timeline = beats(brief);
  const shots = [images.person, images.product].filter((s): s is RefImage => Boolean(s))
    .map((s, i) => ({...s, label: `${t("Imagem")} ${i + 1} — ${s.slot === "person" ? t("pessoa") : t("produto")}`}));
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
    if (!window.confirm(example ? t("Substituir o briefing e as fotos pelo exemplo?") : t("Limpar o briefing e as fotos atuais?"))) return;
    onReset();
    imageVersion.current.person++; imageVersion.current.product++;
    setImages({}); setLoadingImages({}); setError(""); setBrief(example ? {...exampleBrief,speechLanguage:language,...(language==="en"?{productName:"Insulated bottle",productDetails:"Navy 500 mL insulated bottle, screw cap. Show opening it.",benefit:"The cap opens and closes easily.",lines:["Look at this bottle.","The cap opens like this.","Easy to carry.","I like this detail."]}:language==="es"?{productName:"Botella térmica",productDetails:"Botella azul marino de 500 mL. Muestra cómo abrir la tapa.",benefit:"La tapa se abre y cierra fácilmente.",lines:["Mira esta botella.","La tapa se abre así.","Fácil de llevar.","Me gusta este detalle."]}:{})} as Brief : {...defaultBrief,speechLanguage:language}); setActivePrompt("video");
    notify(example ? t("Exemplo carregado.") : t("Novo briefing iniciado."));
  }
  async function onFile(slot: Slot, file?: File) {
    if (!file) return;
    setError("");
    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type) || file.size > 20 * 1024 * 1024) {
      setError(t("Escolha uma imagem JPG, PNG, WebP, AVIF ou GIF de até 20 MB.")); return;
    }
    const version = ++imageVersion.current[slot];
    setLoadingImages(prev => ({...prev, [slot]: true}));
    try {
      const shot = await compressImage(file, slot);
      if (imageVersion.current[slot] === version) { setImages(prev => ({...prev, [slot]: shot})); notify(t("Referência adicionada.")); }
    } catch { if (imageVersion.current[slot] === version) setError(t("Não foi possível abrir essa imagem. Tente JPG ou PNG.")); }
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
      if (!success) { setError(t("Não foi possível copiar automaticamente. Selecione o texto do prompt e copie manualmente.")); return; }
    }
    setCopied(which); notify(t("Prompt copiado para a área de transferência."));
  }
  async function onPdf() {
    if (busy || Object.values(loadingImages).some(Boolean)) return;
    setBusy(true); setError("");
    try {
      await downloadBriefingPdf({ title: brief.productName || "Briefing", prompt, shots: activePrompt === "video" ? shots : [], format: brief.format, duration: brief.duration, kind: activePrompt, language });
      notify(t("PDF gerado com sucesso."));
    } catch { setError(t("Não foi possível gerar o PDF. Você ainda pode copiar o prompt.")); }
    finally { setBusy(false); }
  }
  function TextField({label, field, placeholder, multiline = false}: {label: string; field: keyof Brief; placeholder?: string; multiline?: boolean}) {
    // Kept outside the render tree below: input components use stable identity.
    return <Field label={label}>{multiline ? <textarea rows={3} value={String(brief[field])} placeholder={placeholder} onChange={e => patch({[field]: e.target.value})}/> : <input value={String(brief[field])} placeholder={placeholder} onChange={e => patch({[field]: e.target.value})}/>}</Field>;
  }
  // Render the field directly rather than mounting a new component on each keystroke.
  const field = (label: string, key: keyof Brief, placeholder?: string, multiline = false) => TextField({label, field: key, placeholder, multiline});

  return (
    <div className="briefing-view">
      <main id="top" className="workspace">
        <div className="intro compact-intro">
          <div><h1>{t("Briefing individual")}<span className="brand-accent">.</span></h1>
          <p>{t("Transforme referências, produto e roteiro em prompts realistas.")}</p></div>
          <div className="action-row">
            <button className="quiet-button" type="button" onClick={() => replaceBrief(false)}><RotateCcw size={16}/>{t("Novo briefing")}</button>
            <button className="secondary" type="button" onClick={() => replaceBrief(true)}><Sparkles size={17}/>{t("Carregar exemplo")}</button>
            <button className="secondary" type="button" onClick={onSave}><FolderPlus size={17}/>{t("Salvar briefing")}</button>
            <button className="primary" type="button" onClick={onCampaign}><Film size={17}/>{t("Criar campanha")}</button>
          </div>
        </div>
        <nav className="section-nav" aria-label={t("Seções do briefing")}>
          {sections.map(({id,title,icon:Icon}) => <a key={id} href={`#${id}`}><Icon size={17}/>{t(title)}</a>)}
          <a className="mobile-preview" href="#prompt"><ScanLine size={17}/> Prompt <ArrowDown size={13}/></a>
        </nav>
        <div className="editor-grid">
          <form className="form-stack" onSubmit={e => e.preventDefault()}>
            <Section id="produto" icon={<Package size={21}/>} title={t("Produto")} hint={t("O que será apresentado no vídeo?")}>
              {field(t("Nome do produto"), "productName", t("Ex.: Garrafa térmica de 500 mL"))}
              {field(t("Características e demonstração"), "productDetails", t("Material, tamanho real, cor, detalhes e como usar…"), true)}
              <div className="two-col">
                {field(t("Preço (opcional)"), "price", "R$ 49,90")}
                {field(t("Benefício comprovável (opcional)"), "benefit", t("O que o produto realmente faz"))}
              </div>
            </Section>
            <Section id="personagem" icon={<UserRound size={21}/>} title={t("Personagem")} hint={t("Defina a pessoa ou anexe uma referência autorizada.")}>
              <div className="preset-row" aria-label={t("Presets de personagem")}>
                {PRESETS.map(p => <button key={p.id} type="button" className={`chip ${brief.persona === p.patch.persona ? "selected" : ""}`} aria-pressed={brief.persona === p.patch.persona} onClick={() => patch(p.patch)}>{t(p.label)}</button>)}
              </div>
              {images.person && <p className="notice"><ImagePlus size={16}/> {t("A identidade visual da foto terá prioridade no prompt de vídeo.")}</p>}
              <div className="two-col">
                {field(t("Quem é"), "persona")}
                {field(t("Idade / faixa etária"), "age")}
              </div>
              <FieldGroup label={t("Referência de gênero na fala")}><div className="segmented">{(["ela", "ele"] as const).map(s => <button key={s} type="button" aria-pressed={brief.speaker === s} className={brief.speaker === s ? "selected" : ""} onClick={() => patch({speaker:s})}>{s === "ela" ? t("Ela") : t("Ele")}</button>)}</div></FieldGroup>
              <button className="secondary" type="button" onClick={onCharacter}><UserPlus size={17}/>{t("Salvar personagem")}</button>
              <details className="details">
                <summary>{t("Detalhes de aparência e voz")}</summary>
                <div className="details-content">
                  {field(t("Pele"), "skin", "", true)}
                  {field(t("Cabelo"), "hair", "", true)}
                  <div className="two-col">{field(t("Olhos e rosto"), "eyes", "", true)}{field(t("Expressão"), "expression", "", true)}</div>
                  {field(t("Roupa"), "clothing")}
                  {field(t("Detalhe extra"), "extraLook", t("Óculos, acessórios, sinais naturais"))}
                  {field(t("Sotaque e voz"), "accent", "", true)}
                </div>
              </details>
            </Section>
            <Section id="cena" icon={<CameraIcon size={21}/>} title={t("Cena e enquadramento")} hint={t("Escolha o formato e como o celular vai registrar o vídeo.")}>
              <FieldGroup label={t("Formato")}><div className="segmented">{FORMATS.map(f => <button key={f} type="button" aria-pressed={brief.format === f} className={brief.format === f ? "selected" : ""} onClick={() => patch({format:f})}><span className={`format-icon format-${f.replace(":", "-")}`}/>{f}</button>)}</div></FieldGroup>
              <FieldGroup label={t("Câmera")}><div className="segmented">{([["selfie","Selfie"],["tripod",t("Fixa")],["pov","POV"]] as [Camera,string][]).map(([v,l]) => <button key={v} type="button" aria-pressed={brief.camera===v} className={brief.camera===v ? "selected" : ""} onClick={() => patch({camera:v})}>{l}</button>)}</div></FieldGroup>
              <Field label={t("Modelo de IA")}><select value={brief.model} onChange={e=>patch({model:e.target.value as Brief["model"]})}>{MODELS.map(m=><option key={m} value={m}>{MODEL_NAMES[m]}</option>)}</select></Field>
              <p className="muted-help">{modelHint(language,brief.model)} {language==="pt"?"Adapte duração e referências na ferramenta escolhida.":language==="en"?"Adjust duration and references in the chosen tool.":"Adapta duración y referencias en la herramienta elegida."}</p>
              {field(t("Ambiente"), "setting", "", true)}
              {field(t("Iluminação"), "light")}
              {field(t("Detalhes do cenário"), "clutter")}
            </Section>
            <Section id="fala" icon={<MessageSquare size={21}/>} title={t("Roteiro e fala")} hint={t("Uma conversa curta e espontânea no idioma escolhido.")}>
              <Field label={t("Idioma da fala")}><select value={brief.speechLanguage} onChange={e=>patch({speechLanguage:e.target.value as Language})}>{LANGUAGES.map(l=><option key={l} value={l}>{langNames[l]}</option>)}</select></Field>
              <FieldGroup label={t("Duração")}><div className="segmented">{DURATIONS.map(d => <button key={d} type="button" aria-pressed={brief.duration===d} className={brief.duration===d ? "selected" : ""} onClick={() => patch({duration:d})}>{d}s</button>)}</div></FieldGroup>
              <div className={`word-meter ${over ? "warning" : ""}`}><div className="meter-header"><strong>{words} / {budget} {t("palavras")}</strong><span>{over ? t("Acima do ideal") : words ? t("Ritmo estimado") : t("Sem fala definida")}</span></div><div className="meter-track"><div style={{width:`${Math.min(100, words/budget*100)}%`}}/></div><small>{over ? t("Encurte o texto ou aumente a duração. A IA pode cortar a fala.") : t("Estimativa com pequena margem para pausas (não é garantia de sincronização).")}</small></div>
              {LINE_LABELS.map((label,i) => {
                const beatIndex = brief.lines.slice(0,i).filter(s => s.trim()).length;
                const beat = brief.lines[i].trim() ? timeline[beatIndex] : null;
                return <Field key={label} label={<span className="field-label-row"><span>{t(label)}</span>{beat && <span className="timecode">{beat.start}–{beat.end}s</span>}</span>}><textarea rows={2} value={brief.lines[i]} onChange={e => setLine(i,e.target.value)} placeholder={[t("Chame a atenção sem exagero…"),t("Mostre o produto…"),t("Demonstre algo real…"),t("Encerre naturalmente…")][i]}/></Field>;
              })}
              <label className="checkbox-row"><input type="checkbox" checked={brief.exactDialogue} onChange={e => patch({exactDialogue:e.target.checked})}/><span><strong>{t("Preservar a fala exatamente como escrita")}</strong><small>{t("Desmarque para permitir ajustes naturais de ritmo e palavras.")}</small></span></label>
            </Section>
            <Section id="referencias" icon={<ImagePlus size={21}/>} title={t("Imagens de referência")} hint={t("Use imagens próprias ou autorizadas. Elas serão numeradas na ordem de anexação.")}>
              <div className="two-col">
                <Uploader language={language} label={t("Pessoa")} note={images.person ? `${t("Imagem")} 1 — ${t("pessoa")}` : t("Rosto e identidade visual")} image={images.person} loading={loadingImages.person} onFile={f => void onFile("person", f)} onClear={() => clearImage("person")}/>
                <Uploader language={language} label={t("Produto")} note={images.product ? `${t("Imagem")} ${images.person ? 2 : 1} — ${t("produto")}` : t("Aparência e proporção real")} image={images.product} loading={loadingImages.product} onFile={f => void onFile("product", f)} onClear={() => clearImage("product")}/>
              </div>
              <p className="privacy-info"><ShieldCheck size={17}/> {t("Fotos ficam nesta sessão; texto salvo apenas neste navegador. Nada é enviado a um servidor.")}</p>
            </Section>
          </form>
          <aside id="prompt" className="preview-panel" aria-label={t("Prévia e exportação")}>
            <div className="preview-heading"><div className="preview-icon"><Layers3 size={21}/></div><div><h2>{t("Seu prompt")}</h2><p>{t("Atualizado em tempo real")}</p></div><span className="live-indicator" aria-label={t("Atualização ativa")}/></div>
            <div className="completion"><div><span>{t("Briefing preenchido")}</span><strong>{progress}%</strong></div><div className="completion-track"><div style={{width:`${progress}%`}}/></div></div>
            <div className="preview-tabs" aria-label={t("Tipo de prompt")}>{([["video",t("Vídeo"),Clapperboard],["master",t("Foto master"),ImagePlus]] as const).map(([id,label,Icon]) => <button key={id} type="button" aria-pressed={activePrompt===id} className={activePrompt===id ? "active" : ""} onClick={() => setActivePrompt(id)}><Icon size={16}/>{label}</button>)}</div>
            <div className="output-meta"><span>{activePrompt==="video" ? `${brief.duration}s · ${brief.format}` : `${t("Imagem")} · ${brief.format}`}</span><span>{activePrompt==="video" ? `${shots.length} ${t("Referências").toLowerCase()}` : t("Personagem original")}</span></div>
            <pre className="prompt-output" tabIndex={0} aria-label={t("Texto do prompt")}>{prompt}</pre>
            {!hasProduct && activePrompt==="video" && <p className="notice compact">{t("Informe o produto antes de enviar à IA de vídeo.")}</p>}
            {over && activePrompt==="video" && <p className="notice compact warning">{t("A fala pode ultrapassar a duração.")}</p>}
            <div className="export-buttons">
              <button className="primary" type="button" onClick={() => void copy(activePrompt)}>{copied===activePrompt ? <Check size={19}/> : <Copy size={18}/>} {copied===activePrompt ? t("Copiado!") : t("Copiar prompt")}</button>
              <button className="secondary" type="button" disabled={busy || Object.values(loadingImages).some(Boolean)} onClick={() => void onPdf()}><Download size={18}/>{busy ? t("Gerando PDF…") : t("Baixar PDF")}</button>
            </div>
            <p className="preview-hint">{activePrompt==="video" ? t("Cole o prompt em sua IA de vídeo e envie as mesmas referências, na ordem indicada.") : t("Gere uma imagem base do personagem e depois use-a como referência de pessoa.")}</p>
            <p className="error" role="alert">{error}</p>
          </aside>
        </div>

      </main>
      <div className="mobile-bar"><a className="secondary" href="#prompt"><FileText size={18}/> {t("Prévia")}</a><button className="primary" type="button" onClick={()=>void copy("video")}><Copy size={18}/>{copied==="video" ? t("Copiado!") : t("Copiar vídeo")}</button></div>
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
export function Uploader({language,label,note,image,loading,onFile,onClear}:{language:Language;label:string;note:string;image?:RefImage;loading?:boolean;onFile:(f?:File)=>void;onClear:()=>void}) {
  const t=(key:string)=>translate(language,key);
  return <div className="upload-card"><div className="upload-head"><div><strong>{label}</strong><small>{note}</small></div>{image && <button type="button" className="icon-button" aria-label={`${t("Remover imagem de")} ${label}`} onClick={onClear}><X size={18}/></button>}</div>
    {image && <img src={image.dataUrl} alt={`${t("Referência de")} ${label.toLowerCase()}`}/>}
    <label className="upload-target"><ImagePlus size={21}/><span>{loading ? t("Processando…") : image ? t("Substituir imagem") : t("Escolher imagem")}</span><small>{t("Até 20 MB")}</small><input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" aria-label={`${t("Imagem de")} ${label}`} onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/></label>
  </div>;
}

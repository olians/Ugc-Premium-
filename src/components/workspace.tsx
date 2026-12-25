import { useEffect, useRef, useState } from "react";
import { Clapperboard, FileText, Film, FolderOpen, UserRound, ShieldCheck, Globe, Save, Download, Upload, Search, Trash2, ArrowRight, Copy, Check, X, ImagePlus, AlertTriangle, Plus } from "lucide-react";
import { Studio } from "./studio";
import { CampaignEditor } from "./campaign-editor";
import { defaultBrief, loadBrief, saveBrief, type Brief, type Language } from "@/lib/brief";
import { L, characterFromBrief, newCampaign, uid, type Campaign } from "@/lib/campaign";
import { langNames } from "@/lib/i18n";
import { type Images,type Library,type SavedProject,type SavedCharacter,loadLibrary,saveLibrary,loadLanguage,saveLanguage,loadCampaign,saveCampaign,normalizeLibrary,mergeLibrary,downloadFile } from "@/lib/workspace";

type View="brief"|"campaign"|"library";
type SaveKind="brief"|"campaign"|"character";
export function Workspace(){
  const [language,setLanguage]=useState<Language>(loadLanguage);
  const [view,setView]=useState<View>("brief");
  const [brief,setBrief]=useState<Brief>(()=>loadBrief()||defaultBrief);
  const [images,setImages]=useState<Images>({});
  const [campaign,setCampaign]=useState<Campaign|null>(loadCampaign);
  const [campaignImages,setCampaignImages]=useState<Images>({});
  const [library,setLibrary]=useState<Library>(loadLibrary);
  const [briefProject,setBriefProject]=useState<string|null>(null);
  const [campaignProject,setCampaignProject]=useState<string|null>(null);
  const [modal,setModal]=useState<{kind:SaveKind;from:"brief"|"campaign"}|null>(null);
  const [modalName,setModalName]=useState("");
  const [includePhotos,setIncludePhotos]=useState(false);
  const [saveCopy,setSaveCopy]=useState(false);
  const [notification,setNotification]=useState<{text:string;error:boolean}|null>(null);
  const [storageError,setStorageError]=useState(false);
  const timeout=useRef<number|null>(null),dialog=useRef<HTMLDialogElement>(null);
  const t=(pt:string,en:string,es:string)=>L(language,pt,en,es);
  useEffect(()=>{if(!saveBrief(brief))setStorageError(true);},[brief]);
  useEffect(()=>{if(!saveCampaign(campaign))setStorageError(true);},[campaign]);
  useEffect(()=>{saveLanguage(language);document.documentElement.lang=language==="pt"?"pt-BR":language;document.title=t("UGC Premium 2.0 — Estúdio de pré-produção","UGC Premium 2.0 — Pre-production studio","UGC Premium 2.0 — Estudio de preproducción");},[language]);
  useEffect(()=>()=>{if(timeout.current!==null)window.clearTimeout(timeout.current);},[]);
  useEffect(()=>{const d=dialog.current;if(!d)return;if(modal&&!d.open)d.showModal();if(!modal&&d.open)d.close();},[modal]);
  function notify(text:string,error=false){if(timeout.current!==null)window.clearTimeout(timeout.current);setNotification({text,error});timeout.current=window.setTimeout(()=>setNotification(null),4800);}
  function go(next:View){setView(next);window.scrollTo({top:0,behavior:"instant"});}
  function commitLibrary(next:Library):boolean{
    if(next.projects.length>100||next.characters.length>100||!saveLibrary(next)){notify(t("Não foi possível salvar no navegador. Exporte um backup e libere espaço ou remova fotos.","Could not save locally. Export a backup and free space or remove photos.","No se pudo guardar localmente. Exporta una copia y libera espacio o elimina fotos."),true);return false;}
    setLibrary(next);return true;
  }
  function startCampaign(){
    if(campaign&&!window.confirm(t("Substituir a campanha atual por uma nova baseada neste briefing? Salve a anterior antes.","Replace the current campaign with a new one based on this brief? Save the previous campaign first.","¿Reemplazar la campaña actual por una basada en este briefing? Guarda la anterior primero.")))return;
    setCampaign(newCampaign(brief,"demo",brief.speechLanguage));setCampaignImages({...images});setCampaignProject(null);go("campaign");
  }
  function openSave(kind:SaveKind,from:"brief"|"campaign"){
    const b=from==="campaign"&&campaign?campaign.brief:brief;
    const existing=kind==="brief"?library.projects.find(p=>p.id===briefProject):kind==="campaign"?library.projects.find(p=>p.id===campaignProject&&p.kind==="campaign"):null;
    setModalName(existing?.name||(kind==="character"?b.persona:kind==="campaign"?campaign?.name:b.productName)||t("Sem título","Untitled","Sin título"));
    setIncludePhotos(Boolean(existing&&Object.values(existing.images).some(Boolean)));setSaveCopy(false);setModal({kind,from});
  }
  function save(){
    if(!modal||!modalName.trim())return;const fromCampaign=modal.from==="campaign"&&campaign,b=fromCampaign?campaign!.brief:brief,refs=fromCampaign?campaignImages:images,now=Date.now(),name=modalName.trim().slice(0,120);
    if(modal.kind==="character"){
      const ch:SavedCharacter={id:uid(),name,updatedAt:now,profile:characterFromBrief(b),image:includePhotos?refs.person:undefined};
      if(!commitLibrary({...library,characters:[ch,...library.characters]}))return;
    }else{
      const existing=modal.kind==="campaign"?campaignProject:briefProject;
      const id=!saveCopy&&existing&&library.projects.some(p=>p.id===existing&&p.kind===modal.kind)?existing:uid();
      let proj:SavedProject;
      if(modal.kind==="campaign"&&campaign){proj={id,name,updatedAt:now,kind:"campaign",campaign:{...campaign,name},images:includePhotos?{...refs}:{}};}
      else {proj={id,name,updatedAt:now,kind:"brief",brief:{...brief,lines:[...brief.lines]},images:includePhotos?{...refs}:{}};}
      if(!commitLibrary({...library,projects:[proj,...library.projects.filter(p=>p.id!==id)]}))return;
      if(proj.kind==="campaign"){setCampaignProject(id);setCampaign(p=>p?{...p,name}:p);}else setBriefProject(id);
    }
    setModal(null);notify(t("Salvo na biblioteca local.","Saved to local library.","Guardado en la biblioteca local."));
  }
  function openProject(p:SavedProject){
    const isBrief=p.kind==="brief";
    if(!window.confirm(t("Abrir este projeto e substituir o rascunho atual?","Open this project and replace the current draft?","¿Abrir este proyecto y reemplazar el borrador actual?")))return;
    if(isBrief){setBrief(p.brief);setImages({...p.images});setBriefProject(p.id);go("brief");}
    else{setCampaign(p.campaign);setCampaignImages({...p.images});setCampaignProject(p.id);go("campaign");}
    notify(t("Projeto aberto.","Project opened.","Proyecto abierto."));
  }
  function applyCharacter(ch:SavedCharacter,target:"brief"|"campaign"){
    if(target==="campaign"&&!campaign){notify(t("Crie uma campanha primeiro.","Create a campaign first.","Crea una campaña primero."),true);return;}
    if(target==="campaign"){setCampaign(prev=>prev?{...prev,brief:{...prev.brief,...ch.profile}}:prev);setCampaignImages(prev=>({...prev,person:ch.image}));go("campaign");}
    else{setBrief(prev=>({...prev,...ch.profile}));setImages(prev=>({...prev,person:ch.image}));go("brief");}
    notify(t("Ficha de personagem aplicada.","Character profile applied.","Ficha del personaje aplicada."));
  }
  function remove(id:string,kind:"project"|"character"){
    if(!window.confirm(t("Excluir este item da biblioteca local? A ação não pode ser desfeita.","Delete this item from the local library? This cannot be undone.","¿Eliminar este elemento de la biblioteca local? No se puede deshacer.")))return;
    if(commitLibrary({...library,projects:kind==="project"?library.projects.filter(p=>p.id!==id):library.projects,characters:kind==="character"?library.characters.filter(c=>c.id!==id):library.characters}))notify(t("Item excluído.","Item deleted.","Elemento eliminado."));
  }
  async function importBackup(file?:File){
    if(!file)return;
    try{if(file.size>20*1024*1024)throw new Error("size");const incoming=normalizeLibrary(JSON.parse(await file.text()));if(!incoming)throw new Error("invalid");if(commitLibrary(mergeLibrary(library,incoming)))notify(t("Backup importado como cópias; os projetos existentes foram preservados.","Backup imported as copies; existing projects were preserved.","Copia importada como duplicados; se conservaron los proyectos existentes."));}
    catch{notify(t("Backup inválido. Escolha um JSON exportado pelo UGC Premium 2.0 (até 20 MB).","Invalid backup. Choose a UGC Premium 2.0 JSON export (up to 20 MB).","Copia no válida. Elige un JSON exportado por UGC Premium 2.0 (hasta 20 MB)."),true);}
  }
  const nav=[{id:"brief" as const,label:t("Briefing","Brief","Briefing"),icon:FileText},{id:"campaign" as const,label:t("Campanhas","Campaigns","Campañas"),icon:Film},{id:"library" as const,label:t("Biblioteca","Library","Biblioteca"),icon:FolderOpen}];
  const modalRefs=modal?.from==="campaign"?campaignImages:images,hasPhotos=modal?.kind==="character"?!!modalRefs.person:!!(modalRefs.person||modalRefs.product);
  const modalExisting=modal?.kind==="brief"?briefProject:modal?.kind==="campaign"?campaignProject:null;
  return <div className="app v2">
    <a className="skip-link" href="#workspace">{t("Pular para o conteúdo","Skip to content","Saltar al contenido")}</a>
    <header className="topbar"><div className="topbar-inner"><button className="wordmark" type="button" onClick={()=>go("brief")} aria-label="UGC Premium"><span className="brand-icon"><Clapperboard size={22}/></span><span>ugc<span className="brand-accent">.</span>premium</span><span className="version-tag">2.0</span></button><div className="top-actions"><span className="local-note"><ShieldCheck size={16}/>{t("Sem login · Local","No login · Local","Sin cuenta · Local")}</span><label className="language-select"><Globe size={17}/><span className="sr-only">{t("Idioma da interface","Interface language","Idioma de la interfaz")}</span><select value={language} onChange={e=>setLanguage(e.target.value as Language)}>{Object.entries(langNames).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label></div></div>
      <nav className="main-nav" aria-label={t("Navegação do estúdio","Studio navigation","Navegación del estudio")}><div>{nav.map(({id,label,icon:Icon})=><button key={id} aria-current={view===id?"page":undefined} className={view===id?"active":""} onClick={()=>go(id)}><Icon size={18}/>{label}{id==="library"&&(library.projects.length+library.characters.length)>0&&<small>{library.projects.length+library.characters.length}</small>}</button>)}</div></nav>
    </header>
    {storageError&&<div className="storage-alert" role="alert"><AlertTriangle size={17}/>{t("O navegador não conseguiu salvar um rascunho. Exporte ou salve manualmente.","The browser could not save a draft. Export or save manually.","El navegador no pudo guardar un borrador. Exporta o guarda manualmente.")}</div>}
    <div id="workspace">
      {view==="brief"&&<Studio language={language} brief={brief} setBrief={setBrief} images={images} setImages={setImages} onCampaign={startCampaign} onSave={()=>openSave("brief","brief")} onCharacter={()=>openSave("character","brief")} onReset={()=>setBriefProject(null)}/>}
      {view==="campaign"&&<CampaignEditor language={language} campaign={campaign} setCampaign={setCampaign} brief={brief} images={campaignImages} setImages={setCampaignImages} sourceImages={images} onSave={()=>openSave("campaign","campaign")} onCharacter={()=>openSave("character","campaign")} onReset={()=>setCampaignProject(null)} characters={library.characters} onUseCharacter={ch=>applyCharacter(ch,"campaign")} notify={notify}/>}
      {view==="library"&&<LibraryView language={language} library={library} onOpen={openProject} onApply={applyCharacter} onRemove={remove} onImport={f=>void importBackup(f)} onNew={()=>go("brief")} campaignExists={!!campaign}/>}
    </div>
    <footer className="site-footer"><div><strong>ugc.premium · 2.0</strong><span>{t("Gratuito. Sem conta. Sem rastreamento.","Free. No account. No tracking.","Gratis. Sin cuenta. Sin seguimiento.")}</span></div><p>{t("Estúdio de briefing e storyboard; não gera mídia por IA. Use referências autorizadas, alegações verdadeiras e identificação de conteúdo sintético quando exigida.","Brief and storyboard studio; does not generate AI media. Use authorized references, truthful claims and synthetic-content disclosures when required.","Estudio de briefing y storyboard; no genera medios con IA. Usa referencias autorizadas, afirmaciones verdaderas e identifica contenido sintético cuando se exija.")}</p></footer>
    <dialog className="save-dialog" ref={dialog} onCancel={()=>setModal(null)}>
      {modal&&<form onSubmit={e=>{e.preventDefault();save();}}><header><h2>{modal.kind==="character"?t("Salvar personagem","Save character","Guardar personaje"):modal.kind==="campaign"?t("Salvar campanha","Save campaign","Guardar campaña"):t("Salvar briefing","Save brief","Guardar briefing")}</h2><button type="button" className="icon-button" aria-label={t("Fechar","Close","Cerrar")} onClick={()=>setModal(null)}><X size={20}/></button></header><div className="field"><label>{t("Nome na biblioteca","Library name","Nombre en biblioteca")}<input autoFocus value={modalName} maxLength={120} required onChange={e=>setModalName(e.target.value)}/></label></div>
      {hasPhotos&&<label className="checkbox-row"><input type="checkbox" checked={includePhotos} onChange={e=>setIncludePhotos(e.target.checked)}/><span><strong>{t("Incluir fotos de referência","Include reference photos","Incluir fotos de referencia")}</strong><small>{t("As fotos ficarão salvas neste navegador e serão incluídas em backups exportados.","Photos are saved in this browser and included in exported backups.","Las fotos se guardarán en este navegador y se incluirán en copias exportadas.")}</small></span></label>}
      {modalExisting&&<label className="checkbox-row"><input type="checkbox" checked={saveCopy} onChange={e=>setSaveCopy(e.target.checked)}/><strong>{t("Salvar como nova cópia","Save as a new copy","Guardar como nueva copia")}</strong></label>}
      <p className="privacy-info"><ShieldCheck size={16}/>{t("Salvo somente neste dispositivo. Exporte um backup antes de limpar os dados do navegador.","Saved only on this device. Export a backup before clearing browser data.","Guardado solo en este dispositivo. Exporta una copia antes de borrar datos del navegador.")}</p><div className="action-row"><button className="secondary" type="button" onClick={()=>setModal(null)}>{t("Cancelar","Cancel","Cancelar")}</button><button className="primary" type="submit" disabled={!modalName.trim()}><Save size={17}/>{t("Salvar","Save","Guardar")}</button></div></form>}
    </dialog>
    <div className="toast" role="status" aria-live="polite">{notification&&<span className={notification.error?"toast-error":""}>{notification.error?<AlertTriangle size={17}/>:<Check size={17}/>} {notification.text}</span>}</div>
  </div>;
}
function LibraryView({language:lang,library,onOpen,onApply,onRemove,onImport,onNew,campaignExists}:{language:Language;library:Library;onOpen:(p:SavedProject)=>void;onApply:(c:SavedCharacter,target:"brief"|"campaign")=>void;onRemove:(id:string,kind:"project"|"character")=>void;onImport:(f?:File)=>void;onNew:()=>void;campaignExists:boolean}){
  const t=(pt:string,en:string,es:string)=>L(lang,pt,en,es);
  const [query,setQuery]=useState(""),[filter,setFilter]=useState<"all"|"brief"|"campaign"|"character">("all");
  const matches=(name:string)=>name.toLowerCase().includes(query.trim().toLowerCase());
  const projects=library.projects.filter(p=>(filter==="all"||filter===p.kind)&&matches(p.name)),characters=filter==="all"||filter==="character"?library.characters.filter(c=>matches(c.name)):[];
  const date=(n:number)=>new Date(n).toLocaleDateString(lang==="pt"?"pt-BR":lang);
  function exportBackup(data:Library,name:string){downloadFile(name,JSON.stringify(data,null,2),"application/json");}
  return <main className="workspace library-workspace">
    <div className="intro compact-intro"><div><h1>{t("Biblioteca local","Local library","Biblioteca local")}<span className="brand-accent">.</span></h1><p>{t("Reaproveite seus briefings, campanhas e fichas de personagem.","Reuse your briefs, campaigns and character profiles.","Reutiliza tus briefings, campañas y fichas de personaje.")}</p></div><div className="action-row"><label className="secondary import-label"><Upload size={17}/>{t("Importar backup","Import backup","Importar copia")}<input type="file" accept="application/json,.json" aria-label={t("Importar backup","Import backup","Importar copia")} onChange={e=>{onImport(e.target.files?.[0]);e.target.value="";}}/></label><button className="primary" onClick={()=>exportBackup(library,"ugc-premium-library-v2.json")}><Download size={17}/>{t("Exportar biblioteca","Export library","Exportar biblioteca")}</button></div></div>
    <div className="notice library-info"><ShieldCheck size={19}/><span>{t("Tudo fica neste navegador. O backup JSON permite transferir seus projetos para outro dispositivo sem conta. Se você incluiu fotos ao salvar, o backup também conterá essas imagens.","Everything stays in this browser. JSON backups transfer projects to another device without an account. If you saved photos, the backup contains those images too.","Todo queda en este navegador. La copia JSON permite transferir proyectos sin cuenta. Si guardaste fotos, la copia también incluye esas imágenes.")}</span></div>
    <div className="library-toolbar"><label className="search-field"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Buscar pelo nome…","Search by name…","Buscar por nombre…")} aria-label={t("Buscar biblioteca","Search library","Buscar biblioteca")}/></label><div className="preset-row">{([["all",t("Todos","All","Todos")],["brief",t("Briefings","Briefs","Briefings")],["campaign",t("Campanhas","Campaigns","Campañas")],["character",t("Personagens","Characters","Personajes")]] as const).map(([id,label])=><button key={id} className={`chip ${filter===id?"selected":""}`} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div></div>
    {!projects.length&&!characters.length&&<section className="empty-state"><FolderOpen size={42}/><h2>{t("Nenhum item por aqui","Nothing here yet","Aún no hay elementos")}</h2><p>{t("Crie um briefing, salve um personagem ou monte uma campanha para começar sua biblioteca.","Create a brief, save a character or build a campaign to start your library.","Crea un briefing, guarda un personaje o crea una campaña para iniciar tu biblioteca.")}</p><button className="primary" onClick={onNew}><Plus size={18}/>{t("Abrir briefing","Open brief","Abrir briefing")}</button></section>}
    {projects.length>0&&<section className="library-section"><h2>{t("Projetos","Projects","Proyectos")} <span>{projects.length}</span></h2><div className="library-grid">{projects.map(p=><article key={p.id} className="library-card"><div className="library-visual">{p.images.product?<img src={p.images.product.dataUrl} alt=""/>:p.images.person?<img src={p.images.person.dataUrl} alt=""/>:p.kind==="campaign"?<Film size={40}/>:<FileText size={40}/>}<span>{p.kind==="campaign"?t("Campanha","Campaign","Campaña"):t("Briefing","Brief","Briefing")}</span></div><div className="library-card-body"><h3>{p.name}</h3><p>{p.kind==="campaign"?`${p.campaign.scenes.length} ${t("cenas","scenes","escenas")} · ${p.campaign.brief.format}`:p.brief.productName||p.brief.persona}</p><small>{date(p.updatedAt)}</small><div className="library-buttons"><button className="primary" onClick={()=>onOpen(p)}>{t("Abrir","Open","Abrir")}<ArrowRight size={16}/></button><button className="icon-button" aria-label={t("Exportar projeto","Export project","Exportar proyecto")} title={t("Exportar projeto","Export project","Exportar proyecto")} onClick={()=>exportBackup({version:2,projects:[p],characters:[]},"ugc-project.json")}><Download size={18}/></button><button className="icon-button danger" title={t("Excluir projeto","Delete project","Eliminar proyecto")} aria-label={t("Excluir projeto","Delete project","Eliminar proyecto")} onClick={()=>onRemove(p.id,"project")}><Trash2 size={18}/></button></div></div></article>)}</div></section>}
    {characters.length>0&&<section className="library-section"><h2>{t("Personagens","Characters","Personajes")} <span>{characters.length}</span></h2><div className="library-grid">{characters.map(ch=><article className="library-card" key={ch.id}><div className="library-visual character">{ch.image?<img src={ch.image.dataUrl} alt=""/>:<UserRound size={46}/>}<span>{t("Ficha reutilizável","Reusable profile","Ficha reutilizable")}</span></div><div className="library-card-body"><h3>{ch.name}</h3><p>{ch.profile.persona} · {ch.profile.age}</p><small>{ch.image?t("Com foto salva","With saved photo","Con foto guardada"):t("Ficha de texto","Text profile","Ficha de texto")} · {date(ch.updatedAt)}</small><div className="library-buttons"><button className="primary" onClick={()=>onApply(ch,"brief")}>{t("Usar no briefing","Use in brief","Usar en briefing")}</button><button className="icon-button" title={t("Exportar personagem","Export character","Exportar personaje")} aria-label={t("Exportar personagem","Export character","Exportar personaje")} onClick={()=>exportBackup({version:2,projects:[],characters:[ch]},"ugc-character.json")}><Download size={18}/></button><button className="icon-button danger" title={t("Excluir personagem","Delete character","Eliminar personaje")} aria-label={t("Excluir personagem","Delete character","Eliminar personaje")} onClick={()=>onRemove(ch.id,"character")}><Trash2 size={18}/></button></div>{campaignExists&&<button className="secondary wide" onClick={()=>onApply(ch,"campaign")}><Film size={16}/>{t("Usar na campanha","Use in campaign","Usar en campaña")}</button>}</div></article>)}</div></section>}
  </main>;
}

import test from "node:test";
import assert from "node:assert/strict";
import { defaultBrief,exampleBrief,buildVideoPrompt,normalizeBrief,MODEL_NAMES } from "../src/lib/brief.ts";
import { newCampaign,sceneTimeline,buildScenePrompt,campaignText,normalizeCampaign,sceneOverBudget,characterFromBrief } from "../src/lib/campaign.ts";
import { normalizeLibrary,mergeLibrary,emptyLibrary,normalizeImages } from "../src/lib/workspace.ts";

test("campaign templates produce 3, 4, or 5 unique scenes and a continuous timeline",()=>{
  for(const [template,count] of [["quick",3],["demo",4],["story",5]]) {
    const c=newCampaign(exampleBrief,template,"pt");
    assert.equal(c.scenes.length,count);
    assert.equal(new Set(c.scenes.map(s=>s.id)).size,count);
    const t=sceneTimeline(c.scenes);assert.equal(t[0].start,0);
    for(let i=1;i<t.length;i++)assert.equal(t[i].start,t[i-1].end);
    assert.equal(t.at(-1).end,c.scenes.reduce((n,s)=>n+s.duration,0));
  }
});
test("quick campaign preserves dialogue lines from briefing",()=>{
 const c=newCampaign(exampleBrief,"quick");const text=c.scenes.map(s=>s.dialogue).join(" ");
 for(const line of exampleBrief.lines)assert.ok(text.includes(line));
});
test("scene prompts isolate single clip and repeat character/product lock",()=>{
 const c=newCampaign({...exampleBrief,model:"seedance",speechLanguage:"es"},"story","es");
 const p=buildScenePrompt(c,c.scenes[2],{person:true,product:true});
 assert.match(p,/CLIP 3\/5/);assert.match(p,/Generate only this/);assert.match(p,/authorized Image 1/);assert.match(p,/Image 2 is the authorized product/);assert.match(p,/Spanish/);assert.match(p,/previous clip/);assert.match(p,/Seedance/);assert.match(p,/Do not render the next clip/);
 assert.match(buildScenePrompt(c,c.scenes[2],{person:false,product:true}),/Image 1 is the authorized product/);
});
test("all-scene export follows scene order and consistent refs",()=>{
 const c=newCampaign(exampleBrief,"quick");
 const text=campaignText(c,{person:true,product:false});
 assert.match(text,/0–5s/);assert.match(text,/CLIP 1\/3/);assert.match(text,/CLIP 3\/3/);
 assert.equal((text.match(/authorized Image 1/g)||[]).length,3);
});
test("model presets and dialogue languages affect prompting; legacy brief migrates safely",()=>{
 const old=normalizeBrief({productName:"legacy",lines:["hello"]});
 assert.equal(old.model,"generic");assert.equal(old.speechLanguage,"pt");assert.equal(old.productName,"legacy");
 for(const model of ["veo","sora","kling","seedance"]){
  const p=buildVideoPrompt({...exampleBrief,model,speechLanguage:"en"},{person:false,product:false});
  assert.ok(p.includes(MODEL_NAMES[model]));assert.match(p,/DIALOGUE \(English/);
 }
 const veo=buildVideoPrompt({...exampleBrief,model:"veo"},{person:false,product:false});
 assert.match(veo,/and says: Olha/);assert.doesNotMatch(veo,/and says: "Olha/);
});
test("invalid campaigns normalize bounded scene parameters and deduplicate ids",()=>{
 const c=normalizeCampaign({name:"Test",brief:defaultBrief,scenes:[{id:"1",shot:"bad",movement:"bad",duration:99},{id:"1",shot:"close",duration:5}]});
 assert.equal(c.scenes[0].duration,6);assert.equal(c.scenes[0].shot,"medium");assert.notEqual(c.scenes[0].id,c.scenes[1].id);assert.equal(normalizeCampaign({brief:defaultBrief,scenes:[]}),null);
 assert.equal(sceneOverBudget({...c.scenes[0],dialogue:"word ".repeat(50)}),true);
});
test("library import and merging never overwrite originals; unsafe images discarded",()=>{
 const v={version:2,projects:[{id:"a",name:"test",kind:"brief",brief:exampleBrief,images:{person:{dataUrl:"https://bad.invalid",width:5,height:5}}}],characters:[{id:"c",name:"person",profile:characterFromBrief(exampleBrief)}]};
 const lib=normalizeLibrary(v);assert.equal(lib.projects.length,1);assert.equal(lib.characters.length,1);assert.equal(lib.projects[0].images.person,undefined);
 const merged=mergeLibrary(lib,lib);assert.equal(merged.projects.length,2);assert.notEqual(merged.projects[0].id,"a");assert.equal(merged.projects[1].id,"a");assert.equal(normalizeLibrary({version:1}),null);
 assert.equal(normalizeImages({person:{dataUrl:"data:image/svg+xml;base64,AAAA",width:3,height:4}}).person,undefined);
});
test("library saving handles localStorage quota failures",async()=>{
 const m=await import("../src/lib/workspace.ts");
 const original=globalThis.localStorage;
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{setItem(){throw new Error("quota")},getItem(){return null;}}});
 assert.equal(m.saveLibrary(emptyLibrary()),false);
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:original});
});

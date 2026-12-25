import test from "node:test";
import assert from "node:assert/strict";
import { buildVideoPrompt, buildMasterPrompt, defaultBrief, exampleBrief, normalizeBrief, beats, DURATIONS, wordBudget } from "../src/lib/brief.ts";
test("product-only is Image1; both use Image1 and Image2", () => {
  let p=buildVideoPrompt(exampleBrief,{person:false,product:true});
  assert.match(p, /@Image1 = the attached product/);assert.doesNotMatch(p,/@Image2/);
  p=buildVideoPrompt(exampleBrief,{person:true,product:true});
  assert.match(p,/@Image1 is the person/);assert.match(p,/@Image2 = the attached product/);
});
test("timing follows line length, retains beat identity and stays within duration", () => {
  for(const duration of DURATIONS){
    const timeline=beats({...defaultBrief,duration,lines:["Curto","","Essa é uma fala bem mais longa que a primeira","Fim"]});
    assert.equal(timeline.length,3);
    assert.ok(timeline[1].end-timeline[1].start>timeline[0].end-timeline[0].start);
    assert.ok(timeline[2].end<duration);
    assert.match(timeline[1].action,/glances/);
    assert.ok(wordBudget(duration)>0);
  }
});
test("formatted video and exact dialogue honor settings", () => {
  const p=buildVideoPrompt({...exampleBrief,format:"16:9",camera:"pov",exactDialogue:true},{person:false,product:false});
  assert.match(p,/16:9/);assert.match(p,/verbatim/);assert.match(p,/off-camera narration/);
  assert.match(buildMasterPrompt({...exampleBrief,format:"1:1"}),/1:1/);
});
test("invalid serialized data gets normalized safely", () => {
  const b=normalizeBrief({persona:10,format:"bad",camera:"bad",duration:99,lines:[null,"oi",3],speaker:"oops"});
  assert.equal(b.persona,defaultBrief.persona);assert.equal(b.format,"9:16");assert.deepEqual(b.lines,["","oi","",""]);
  assert.equal(normalizeBrief(null),null);
});
test("blank script cannot invent dialogue",()=>{
  assert.match(buildVideoPrompt(defaultBrief,{person:false,product:false}),/No dialogue requested/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
// Node cannot resolve the project's extensionless TypeScript imports; compile a small pure dependency graph.
const modules = new Map();
async function load(name){
  if(modules.has(name))return modules.get(name);
  const source=await readFile(new URL("../src/lib/"+name+".ts",import.meta.url),"utf8");
  let js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  for(const m of [...js.matchAll(/from ["']\.\/([\w-]+)["']/g)]){
    const url=await load(m[1]);js=js.replace(m[0],"from "+JSON.stringify(url));
  }
  const url="data:text/javascript;base64,"+Buffer.from(js).toString("base64");modules.set(name,url);return url;
}
const {parseTripInput,tripRange,isExplicitFree,rankTrips,tripDirections,tripDateMatch,interestMatches}=await import(await load("trip-finder"));
const base={country:"kr",zone:"",period:"weekend",from:"2027-01-01",to:"2027-01-03",interests:["outdoors"],companion:"family",budget:"prefer-free",transport:"transit",locale:"ko"};
const event=(extra={})=>({id:"fixture",title:"산천어 얼음축제",country:"kr",region:"강원",regionCode:"강원특별자치도",venue:"Fixture",address:"Fixture",latitude:38.1,longitude:127.7,startDate:"2027-01-02",endDate:"2027-01-03",approximate:false,status:"scheduled",category:"festival",tags:["nature","kids"],price:"무료",official:"https://example.com/event",source:null,...extra});
const range={from:"2027-01-02",to:"2027-01-03"};
test("input is strictly bounded; no arbitrary country, region or unvalidated answers",()=>{
  assert.deepEqual(parseTripInput(base),base);
  for(const extra of [{country:"unknown"},{zone:"unvalidated"}, {country:"tw",zone:"metro"},{interests:[]},{interests:["art","music","food"]},{interests:["anything","food"]},{interests:["food","food"]},{companion:"invalid"},{budget:"10"},{transport:"flight"},{locale:"xx"},{from:"2027-01-01,or(..."}])assert.equal(parseTripInput({...base,...extra}),null);
});
test("trip date windows never include yesterday, impossible calendar dates or oversized custom ranges",()=>{
  assert.deepEqual(tripRange(base,"2027-01-01"),range);
  assert.deepEqual(tripRange(base,"2027-01-03"),{from:"2027-01-03",to:"2027-01-03"});
  assert.deepEqual(tripRange({...base,period:"week"},"2027-12-31"),{from:"2027-12-31",to:"2028-01-06"});
  assert.deepEqual(tripRange({...base,period:"custom",from:"2027-01-01",to:"2027-01-31"},"2027-01-01"),{from:"2027-01-01",to:"2027-01-31"});
  for(const dates of [["2027-02-30","2027-03-01"],["2026-12-31","2027-01-03"],["2027-01-01","2027-02-01"],["2028-01-02","2028-01-03"],["2027-01-03","2027-01-01"]])assert.equal(tripRange({...base,period:"custom",from:dates[0],to:dates[1]},"2027-01-01"),null);
});
test("free requires explicit whole-listing fee; no inference from absent price or partial discount",()=>{
  for(const p of ["무료","Free Activities","gratuit","免費","無料"])assert.equal(isExplicitFree(p),true);
  for(const p of [null,"","무료 (일부 유료)","아동 무료","payant","$75","무료 체험 / 유료 입장"])assert.equal(isExplicitFree(p),false);
});
test("only real scheduled dates, including separate-day events",()=>{
  assert.deepEqual(tripDateMatch(event(),range.from,range.to),{kind:"overlap",...range});
  assert.deepEqual(tripDateMatch(event({endDate:null}),range.from,range.to),{kind:"listed",dates:["2027-01-02"]});
  assert.equal(tripDateMatch(event({status:"cancelled"}),range.from,range.to),null);
  assert.equal(tripDateMatch(event({approximate:true}),range.from,range.to),null);
  const pingxi=event({id:"16e39386-4728-4232-a890-d3bc0c2370c8",country:"tw",startDate:"2027-02-20",endDate:"2027-02-27"});
  assert.equal(tripDateMatch(pingxi,"2027-02-22","2027-02-26"),null);
  assert.deepEqual(tripDateMatch(pingxi,"2027-02-21","2027-02-27"),{kind:"listed",dates:["2027-02-27"]});
  assert.deepEqual(tripDateMatch(pingxi,"2027-02-20","2027-02-27"),{kind:"listed",dates:["2027-02-20","2027-02-27"]});
});
test("multi-day museum listing overlapping a closed Monday never suggests Monday as a listed operating day",()=>{
  // Synthetic museum exhibition: the official visitor guide shows ordinary Monday closures.
  // https://museum.seoul.go.kr/www/guide/vis/infomation.jsp
  const museum=event({id:"closed-monday-fixture",title:"박물관 전시",category:"exhibition",startDate:"2026-12-18",endDate:"2027-03-28"});
  const monday={from:"2027-01-04",to:"2027-01-04"};
  const [result]=rankTrips([museum],base,monday);
  assert.deepEqual(result.dateMatch,{kind:"overlap",...monday});
  assert.equal("visitDate" in result,false);
  assert.deepEqual(tripDateMatch(museum,"2027-01-03","2027-01-05"),{kind:"overlap",from:"2027-01-03",to:"2027-01-05"});
  assert.deepEqual(tripDateMatch(museum,"2027-03-27","2027-03-29"),{kind:"overlap",from:"2027-03-27",to:"2027-03-28"});
});
test("ranking honors interest, companion clues, free preference, country and region; fallbacks explicitly have no matches",()=>{
  const food=event({id:"food",title:"전통시장 먹거리",tags:["food"],price:"무료"});
  const paid=event({id:"paid",price:"20,000원",title:"야외 자연 체험"});
  const unknown=event({id:"unknown",price:null,title:"자연 트레킹"});
  const candidates=[food,paid,unknown,event(),event({id:"foreign",country:"tw"}),event({id:"bad",official:"javascript:alert(1)"}),event({id:"tentative",approximate:true}),event({id:"metro",regionCode:"서울특별시",title:"서울 야외 체험",tags:["nature"]})];
  const ranked=rankTrips(candidates,base,range);
  assert.equal(ranked[0].id,"fixture");assert.equal(ranked.length,3);assert.ok(ranked.every(x=>x.country==="kr"));
  assert.equal(ranked[0].companionHint,true);assert.ok(ranked[0].href.includes("event=fixture"));
  assert.deepEqual(rankTrips([food,paid,unknown],{...base,budget:"free"},range).map(x=>[x.id,x.matches.length]),[["food",0]]);
  assert.deepEqual(rankTrips(candidates,{...base,zone:"metro"},range).map(x=>x.id),["metro"]);
  assert.deepEqual(interestMatches(food,["food","culture"]),["food","culture"]);
  assert.equal(rankTrips([event(),event({id:"duplicate"})],base,range).length,1);
});
test("travel mode gives genuine map destinations, no invented journey times, and unavailable coordinates are omitted",()=>{
  const transit=tripDirections(event(),"transit","ko");
  assert.ok(transit.some(l=>l.label==="naver"));assert.ok(transit.some(l=>new URL(l.href).searchParams.get("travelmode")==="transit"));assert.ok(!transit.some(l=>l.label==="kakao"));
  const car=tripDirections(event(),"car","ko");assert.ok(car.some(l=>l.label==="kakao"));assert.ok(car.some(l=>new URL(l.href).searchParams.get("travelmode")==="driving"));assert.ok(!car.some(l=>l.label==="naver"));
  assert.equal(tripDirections(event({country:"tw"}),"car","en").length,1);
  assert.equal(tripDirections(event({latitude:0,longitude:0}),"any","ko").length,0);
});

test("five situation choices map to real bounded preferences and replacing an earlier answer does not accumulate interests",async()=>{
  const {TRIP_QUIZ_CHOICES,applyTripQuizAnswer,quizInterests}=await import(await load("trip-quiz"));
  assert.deepEqual(TRIP_QUIZ_CHOICES.map(items=>items.length),[4,4,4,3,3]);
  let state={input:base,answers:{}};
  for(const [question,value] of ["culture","art","family","prefer-free","transit"].entries()){
    state=applyTripQuizAnswer(state.input,state.answers,question,value);
    assert.ok(state);
  }
  assert.deepEqual(state.input.interests,["culture","art"]);
  assert.equal(state.input.companion,"family");assert.equal(state.input.transport,"transit");
  assert.equal(state.input.budget,"prefer-free");
  assert.ok(parseTripInput(state.input));
  assert.equal(state.input.country,base.country);assert.equal(state.input.period,base.period);
  state=applyTripQuizAnswer(state.input,state.answers,0,"food");
  assert.deepEqual(state.input.interests,["food","art"]);
  state=applyTripQuizAnswer(state.input,state.answers,1,"anything");
  assert.deepEqual(state.input.interests,["food"]);
  state=applyTripQuizAnswer(state.input,state.answers,0,"anything");
  assert.deepEqual(state.input.interests,["anything"]);
  assert.deepEqual(quizInterests({0:"car",1:"family"}),["anything"]);
  assert.equal(applyTripQuizAnswer(base,{},0,"car"),null);
  assert.equal(applyTripQuizAnswer(base,{},5,"any"),null);
});

test("every quiz answer combination is compatible with the existing recommendation schema",async()=>{
  const {TRIP_QUIZ_CHOICES,applyTripQuizAnswer}=await import(await load("trip-quiz"));
  let tested=0;
  function walk(question,state){
    if(question===TRIP_QUIZ_CHOICES.length){assert.ok(parseTripInput(state.input));tested++;return;}
    for(const value of TRIP_QUIZ_CHOICES[question])walk(question+1,applyTripQuizAnswer(state.input,state.answers,question,value));
  }
  walk(0,{input:base,answers:{}});
  assert.equal(tested,576);
});

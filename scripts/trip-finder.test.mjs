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

test("the 25 localized scenarios preserve exact semantic preference keys",async()=>{
  const {TRIP_QUIZ_BANK,tripScenario}=await import(await load("trip-quiz-bank"));
  const {TRIP_QUIZ_CHOICES}=await import(await load("trip-quiz"));
  assert.deepEqual(TRIP_QUIZ_BANK.map(bank=>bank.length),[5,5,5,5,5]);
  for(const locale of ["ko","en","zh-TW"]){
    const prompts=new Set();
    for(let step=0;step<5;step++)for(let index=0;index<5;index++){
      const deck=[0,0,0,0,0];deck[step]=index;
      const scenario=tripScenario(step,deck);
      assert.ok(scenario.prompt[locale].trim());
      prompts.add(scenario.prompt[locale]);
      assert.deepEqual(Object.keys(scenario.choices).sort(),[...TRIP_QUIZ_CHOICES[step]].sort());
      for(const value of TRIP_QUIZ_CHOICES[step])assert.ok(scenario.choices[value][locale].trim());
    }
    assert.equal(prompts.size,25);
  }
  assert.equal(tripScenario(0,[99]).prompt.ko,TRIP_QUIZ_BANK[0][0].prompt.ko);
});

test("all 3,125 question decks are reachable and a replay changes every question",async()=>{
  const {createTripQuizDeck,TRIP_QUIZ_BANK,tripScenario}=await import(await load("trip-quiz-bank"));
  const decks=new Set();
  for(let i=0;i<3125;i++){
    const indexes=Array.from({length:5},(_,step)=>Math.floor(i/5**step)%5);
    let pos=0;
    const deck=createTripQuizDeck(undefined,()=> (indexes[pos++]+.5)/5);
    assert.deepEqual(deck,indexes);
    decks.add(deck.join(","));
    for(let step=0;step<5;step++)assert.equal(tripScenario(step,deck),TRIP_QUIZ_BANK[step][deck[step]]);
    for(const fun of [()=>0,()=>.999]){
      const replay=createTripQuizDeck(deck,fun);
      assert.equal(replay.length,5);
      replay.forEach((v,step)=>{assert.notEqual(v,deck[step]);assert.ok(v>=0&&v<5)});
    }
  }
  assert.equal(decks.size,3125);
});

test("all 16 interest combinations produce distinct localized moods without changing ranking input",async()=>{
  const {tripMood}=await import(await load("trip-share"));
  const {quizInterests,TRIP_QUIZ_CHOICES}=await import(await load("trip-quiz"));
  for(const locale of ["ko","en","zh-TW"]){
    const moods=new Set();
    for(const first of TRIP_QUIZ_CHOICES[0])for(const second of TRIP_QUIZ_CHOICES[1]){
      const interests=quizInterests({0:first,1:second});
      const title=tripMood(interests,locale);
      assert.ok(title.trim());assert.equal(tripMood([...interests].reverse(),locale),title);
      moods.add(title);
      assert.ok(parseTripInput({...base,interests}));
    }
    assert.equal(moods.size,16);
  }
});

test("equal-relevance trip matches cover both chosen interests before repeating one",()=>{
  const nature=(id,regionCode="서울특별시")=>event({id,title:`자연 산책 ${id}`,venue:`Venue ${id}`,tags:["nature"],category:"festival",regionCode});
  const art=event({id:"z",title:"미술 전시",venue:"Gallery",category:"exhibition",tags:["painting"],regionCode:"경기도"});
  const input={...base,interests:["outdoors","art"],companion:"solo"};
  const ranked=rankTrips([nature("a"),nature("b"),nature("c"),art],input,range);
  assert.equal(ranked[0].id,"a");assert.equal(ranked[1].id,"z");
  assert.deepEqual(ranked[0].matches,["outdoors"]);assert.deepEqual(ranked[1].matches,["art"]);
  // Stronger matches retain priority even if a weaker candidate covers a different interest.
  const both=id=>event({id,title:`자연 미술전 ${id}`,venue:`Both ${id}`,tags:["nature","painting"],category:"exhibition"});
  assert.deepEqual(rankTrips([art,both("a"),both("b"),both("c")],input,range).map(r=>r.id),["a","b","c"]);
  assert.ok(rankTrips([nature("a"),{...art,price:null}],{...input,budget:"free"},range).every(r=>r.price==="무료"));
});

test("share URL only contains allowlisted public mood and explicit event ID; assets exist for all locales",async()=>{
  const {TRIP_MOOD_IDS,tripMoodId,tripMoodTitle,tripSharePath,tripShareImage,isTripMoodId}=await import(await load("trip-share"));
  const {analyticsPath}=await import(await load("analytics-path"));
  const id="d7132e3d-492e-4d8f-986f-a76bcef5aa20";
  assert.equal(TRIP_MOOD_IDS.length,16);
  assert.equal(tripMoodId(["outdoors","art"]),"outdoors-art");
  assert.equal(isTripMoodId("outdoors-art"),true);assert.equal(isTripMoodId("__proto__"),false);
  for(const mood of TRIP_MOOD_IDS)for(const locale of ["ko","en","zh-TW"]){
    assert.ok(tripMoodTitle(mood,locale).trim());
    const path=tripSharePath(mood,locale,id);const url=new URL(path,"https://lukearound.com");
    assert.deepEqual([...url.searchParams.keys()], ["lang","event"]);
    assert.equal(url.searchParams.get("event"),id);
    assert.equal(analyticsPath(url.pathname),null,"shared mood or event identifiers must never be included in analytics paths");
    assert.equal(new URL(tripSharePath(mood,locale,"bad?private=1"),"https://lukearound.com").searchParams.has("event"),false);
    const bytes=await readFile(new URL("../public"+tripShareImage(mood,locale),import.meta.url));
    assert.equal(bytes[0],0xff);assert.equal(bytes[1],0xd8);assert.ok(bytes.length<200000);
  }
});

test("editorial guides only pick public-candidate scheduled date overlaps; family pages exclude unrelated fallbacks",async()=>{
  const {travelGuideInput,travelGuidePicks,TRAVEL_GUIDE_PATHS}=await import(await load("travel-guides"));
  const today="2027-01-01";
  const family=event({id:"family",title:"어린이 인형극"});
  const ordinary=event({id:"ordinary",title:"성인 전시",tags:[],venue:"Gallery"});
  const cancelled=event({id:"cancelled",status:"cancelled"});
  const future=event({id:"future",startDate:"2027-01-20",endDate:"2027-01-20",venue:"Future"});
  const past=event({id:"past",startDate:"2026-12-31",endDate:"2026-12-31"});
  assert.equal(travelGuideInput(TRAVEL_GUIDE_PATHS[0],today,"ko").period,"month");
  assert.equal(travelGuideInput(TRAVEL_GUIDE_PATHS[1],today,"ko").period,"weekend");
  assert.deepEqual(travelGuidePicks(TRAVEL_GUIDE_PATHS[1],[ordinary,family,cancelled,future,past],today,"ko").map(r=>r.id),["family"]);
  assert.deepEqual(new Set(travelGuidePicks(TRAVEL_GUIDE_PATHS[0],[ordinary,family,cancelled,future,past],today,"ko").map(r=>r.id)),new Set(["ordinary","family","future"]));
  assert.deepEqual(travelGuidePicks(TRAVEL_GUIDE_PATHS[1],[ordinary],today,"ko"),[]);
});

test("LookKok map handoff accepts only supported country and broad zone, never exact location",async()=>{
  const {tripZoneForRegion,tripMapContext}=await import(await load("trip-finder"));
  assert.equal(tripZoneForRegion("서울특별시"),"metro");
  assert.equal(tripZoneForRegion("seoul","서울"),"metro");
  assert.equal(tripZoneForRegion("제주특별자치도"),"jeju");
  assert.equal(tripZoneForRegion("unknown"),"");
  assert.deepEqual(tripMapContext("tw","metro"),{country:"tw",zone:""});
  assert.deepEqual(tripMapContext("kr","metro"),{country:"kr",zone:"metro"});
  assert.deepEqual(tripMapContext("wrong","metro"),{country:"kr",zone:""});
  assert.deepEqual(tripMapContext(["kr"],"__proto__"),{country:"kr",zone:""});
});

test("recommendation input requires all five preferences and explicitly chosen valid dates",async()=>{
  const {TRIP_QUIZ_CHOICES,completeTripQuiz,applyTripQuizAnswer}=await import(await load("trip-quiz"));
  const {period:_period,from:_from,to:_to,...preferences}=base;
  let state={input:preferences,answers:{}};
  for(let i=0;i<5;i++){
    state=applyTripQuizAnswer(state.input,state.answers,i,TRIP_QUIZ_CHOICES[i][0]);
    assert.equal("period" in state.input,false,"no date is injected by an answer");
    assert.equal(completeTripQuiz(state.input,state.answers,null,"2027-01-01"),null);
    if(i<4)assert.equal(completeTripQuiz(state.input,state.answers,range,"2027-01-01"),null);
  }
  const selected={from:"2027-01-09",to:"2027-01-10"};
  const result=completeTripQuiz(state.input,state.answers,selected,"2027-01-02");
  assert.equal(result.period,"custom");
  assert.deepEqual(tripRange(result,"2027-01-03"),selected,"the exact displayed range is carried across local midnight");
  assert.equal(completeTripQuiz(state.input,state.answers,{from:"2026-12-31",to:"2027-01-09"},"2027-01-01"),null);
  assert.equal(completeTripQuiz(state.input,state.answers,{from:"2027-01-09",to:"2027-02-10"},"2027-01-01"),null);
});

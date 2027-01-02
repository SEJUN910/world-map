// Reproduce the 48 static social preview cards from the same public title catalog.
// Dev-only renderer: Python 3, Pillow, OFL Noto Sans CJK fonts. No production API.
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import ts from "typescript";
const modules=new Map();
async function load(name){
  if(modules.has(name))return modules.get(name);
  const source=await readFile(new URL(`../src/lib/${name}.ts`,import.meta.url),"utf8");
  let js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  for(const m of [...js.matchAll(/from ["']\.\/([\w-]+)["']/g)]){const url=await load(m[1]);js=js.replace(m[0],"from "+JSON.stringify(url));}
  const url="data:text/javascript;base64,"+Buffer.from(js).toString("base64");modules.set(name,url);return url;
}
const {TRIP_MOOD_IDS,tripMoodTitle,tripShareCopy:copy}=await import(await load("trip-share"));
const cards=TRIP_MOOD_IDS.flatMap(id=>["ko","en","zh-TW"].map(locale=>({id,locale,title:tripMoodTitle(id,locale),kicker:copy.title[locale],cta:copy.try[locale]})));
const r=spawnSync("python3",[new URL("./render-trip-share-cards.py",import.meta.url).pathname],{input:JSON.stringify(cards),encoding:"utf8",stdio:["pipe","inherit","inherit"]});
if(r.status!==0)throw new Error("Could not render trip share cards");

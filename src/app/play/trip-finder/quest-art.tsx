import type { ReactNode } from "react";
import type { QuizChoice } from "@/lib/trip-quiz";

// Original small, flat travel-pictograms. Illustrative game choices, never event photos.
export function QuestIcon({choice, step=0}:{choice:QuizChoice;step?:number}){
  const drawings:Record<QuizChoice,ReactNode>={
    outdoors:<><path fill="#8bbda8" d="M5 43 21 12l11 18 8-12 19 25Z"/><path fill="#fff4d9" d="m16 22 5-10 7 11-5-2-3 3Z"/><path fill="#41674b" d="m36 45 8-17 9 17h-6v8h-6v-8Z"/><path d="M6 48h22"/></>,
    food:<><path fill="#f4c360" d="M11 26h42v25H11z"/><path fill="#ed886d" d="m8 27 6-15h36l6 15v4H8Z"/><path fill="#fff4d9" d="M24 12h8l-1 19h-9Z"/><path fill="#8bbda8" d="M18 36h28v10H18z"/><path d="M32 36v10M11 51h42"/></>,
    culture:<><path fill="#d8a575" d="M11 28h42v22H11z"/><path fill="#ed886d" d="M6 28 32 11l26 17Z"/><path fill="#fff4d9" d="M20 31h8v19h-8zm16 0h8v19h-8z"/><path d="M6 51h52M32 11V6"/></>,
    art:<><rect fill="#f4c360" x="9" y="10" width="46" height="43" rx="3"/><path fill="#fff4d9" d="M15 16h34v31H15z"/><circle fill="#ed886d" cx="38" cy="24" r="5"/><path fill="#8bbda8" d="m15 46 13-15 8 8 7-7 6 14Z"/></>,
    music:<><path fill="#8fc2d1" d="M26 40V14l25-6v27l-8 3V19l-17 5v18Z"/><ellipse fill="#ed886d" cx="17" cy="44" rx="10" ry="7"/><ellipse fill="#f4c360" cx="41" cy="39" rx="10" ry="7"/><path d="m10 13 3 5m-7 2 5 2"/></>,
    night:<><path fill="#8fc2d1" d="M8 29 21 17l13 12v23H8z"/><path fill="#8bbda8" d="M31 36 44 24l12 12v16H31Z"/><path fill="#f4c360" d="M14 34h6v7h-6zm12 0h5v7h-5zm13 7h7v7h-7z"/><path fill="#f4c360" d="M49 5a11 11 0 1 0 9 15A9 9 0 0 1 49 5Z"/><path d="M7 52h50"/></>,
    anything:<><circle fill="#8fc2d1" cx="32" cy="32" r="23"/><path fill="#fff4d9" d="M32 14v3m0 30v3M14 32h3m30 0h3"/><path fill="#ed886d" d="m44 20-8 16-16 8 8-16Z"/><circle fill="#fff4d9" cx="32" cy="32" r="2"/></>,
    family:<><circle fill="#f4c360" cx="16" cy="18" r="8"/><circle fill="#8bbda8" cx="47" cy="18" r="8"/><path fill="#f4c360" d="M5 51V38a11 11 0 0 1 22 0v13Z"/><path fill="#8bbda8" d="M37 51V38a11 11 0 0 1 22 0v13Z"/><circle fill="#ed886d" cx="32" cy="31" r="6"/><path fill="#ed886d" d="M24 54V45a8 8 0 0 1 16 0v9Z"/></>,
    couple:<><circle fill="#f4c360" cx="19" cy="17" r="8"/><circle fill="#8fc2d1" cx="45" cy="17" r="8"/><path fill="#f4c360" d="M6 50V36a13 13 0 0 1 26 0v14Z"/><path fill="#8fc2d1" d="M32 50V36a13 13 0 0 1 26 0v14Z"/><path fill="#ed886d" d="M32 30c-13-9-9-19 0-12 9-7 13 3 0 12Z"/></>,
    friends:<><circle fill="#8fc2d1" cx="14" cy="20" r="7"/><circle fill="#ed886d" cx="32" cy="15" r="7"/><circle fill="#f4c360" cx="50" cy="20" r="7"/><path fill="#8fc2d1" d="M4 52V37a10 10 0 0 1 20 0v15Z"/><path fill="#f4c360" d="M40 52V37a10 10 0 0 1 20 0v15Z"/><path fill="#ed886d" d="M21 54V34a11 11 0 0 1 22 0v20Z"/></>,
    solo:<><circle fill="#f4c360" cx="32" cy="16" r="9"/><path fill="#8bbda8" d="M16 52V38a16 16 0 0 1 32 0v14Z"/><rect fill="#ed886d" x="24" y="30" width="16" height="22" rx="5"/><path d="M29 36h6m-8 9h10"/></>,
    free:<><path fill="#8fc2d1" d="M8 16h48v10a6 6 0 0 0 0 12v10H8V38a6 6 0 0 0 0-12Z"/><path strokeDasharray="2 4" d="M43 20v24"/><path d="m17 32 7 7 12-14"/></>,
    "prefer-free":<><path fill="#f4c360" d="M8 16h48v10a6 6 0 0 0 0 12v10H8V38a6 6 0 0 0 0-12Z"/><path strokeDasharray="2 4" d="M43 20v24"/><path d="m19 26 13 13m0-13L19 39"/><circle fill="#8bbda8" cx="24" cy="32" r="3"/></>,
    any:step===3?<><path fill="#ed886d" d="M8 16h48v10a6 6 0 0 0 0 12v10H8V38a6 6 0 0 0 0-12Z"/><path strokeDasharray="2 4" d="M43 20v24"/><path fill="#fff4d9" d="m25 22 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z"/></>:<><path fill="#8fc2d1" d="M10 35h27v16H10z"/><path fill="#f4c360" d="M31 14h21v22H31z"/><path d="M6 22h14l-4-4m4 4-4 4M43 45h14l-4-4m4 4-4 4"/><path fill="#ed886d" d="M15 12h9v9h-9z"/></>,
    transit:<><rect fill="#8fc2d1" x="13" y="6" width="38" height="43" rx="10"/><path fill="#fff4d9" d="M19 13h26v17H19z"/><circle fill="#f4c360" cx="22" cy="39" r="3"/><circle fill="#f4c360" cx="42" cy="39" r="3"/><path d="m21 49-6 8m28-8 6 8M19 54h26"/></>,
    car:<><path fill="#ed886d" d="m7 33 7-6 8-12h20l8 12 7 6v13H7Z"/><path fill="#8fc2d1" d="m19 27 6-9h14l6 9Z"/><circle fill="#fff4d9" cx="18" cy="46" r="7"/><circle fill="#fff4d9" cx="46" cy="46" r="7"/><path d="M7 36h10m30 0h10M32 18v9"/></>,
  };
  return <svg className="quest-icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="#253b34" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{drawings[choice]}</svg>;
}

export function QuestTrail({step,finished=false}:{step:number;finished?:boolean}){
  return <div className="quest-trail" aria-hidden="true">{Array.from({length:5},(_,i)=><span className="quest-trail-stop" key={i} data-state={finished||i<step?"done":i===step?"current":"upcoming"}>{finished||i<step?<span>✓</span>:<span>{i+1}</span>}</span>)}</div>;
}

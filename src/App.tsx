import { plainContent } from './model/text';
import { uniqueLanguages } from './model/languages';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UiLang } from './i18n';
import { newProfile } from './model/defaults';
import { loadProfile, saveDraft, saveProfile, requestPersistentStorage, backupJSON } from './model/store';
import type { Profile } from './model/types';
import { CvDocument } from './render/CvDocument';
import { CV_CSS } from './render/cvStyles';
import { App as AppCtx, type AppApi } from './ui/controls';
import { trackUsage } from './usage';
import { INITIAL_GUIDE, Studio } from './guided/Studio';
import {startEditorSession,ownsEditor,onEditorConflict} from './model/editor-session';
import {guideFromHash,legacyStep} from './model/navigation';
import {NavigationSync} from './guided/NavigationSync';
import {saveFile} from './platform';

export default function App(){
 const [initial,Initial]=useState<{profile:Profile;savedAt:number}|null>(null);const [failed,Failed]=useState(false);
 useEffect(()=>{startEditorSession();loadProfile().then(loaded=>{const profile=loaded??newProfile();const guide=guideFromHash(location.hash,profile,history.state?.cvGuide);if(guide){profile.guide=guide;profile.step=legacyStep(guide.stage)}Initial({profile,savedAt:loaded?.updatedAt??0})}).catch(()=>Failed(true))},[]);
 if(failed)return <main dir="rtl" className="draft-load-error"><h1>לא הצלחנו לטעון את הטיוטה</h1><p>הטיוטה לא אופסה ולא הוחלפה. אפשר לנסות לטעון שוב.</p><button className="btn" onClick={()=>location.reload()}>ניסיון נוסף</button></main>;
 return initial?<Loaded initial={initial.profile} initialSavedAt={initial.savedAt}/>:null;
}
function Loaded({initial,initialSavedAt}:{initial:Profile;initialSavedAt:number}){
 const [p,P]=useState(initial);const [pages,setPages]=useState(1);const [saved,Saved]=useState('saved');const [savedAt,SavedAt]=useState(initialSavedAt);const first=useRef(true);const [conflict,Conflict]=useState(!ownsEditor());const current=useRef(p);current.current=p;
 const [notice,Notice]=useState<{msg:string;undo?:()=>void;n:number}|null>(null);
 const [focusReq,Focus]=useState<{id:string;n:number}|null>(null);
 useEffect(()=>onEditorConflict(()=>Conflict(true)),[]);
 const update=useCallback((fn:(d:Profile)=>void)=>{if(!ownsEditor()){Conflict(true);return}P(prev=>{const d=structuredClone(prev);fn(d);d.languages=uniqueLanguages(d.languages);if(d.guide?.stage&&d.guide.stage>0)d.resumeGuide=structuredClone(d.guide);d.updatedAt=Math.max(Date.now(),prev.updatedAt+1);return plainContent(d)})},[]);
 const go=useCallback((oldStep:number,id?:string)=>{
  update(d=>{
   let g={...(d.guide??INITIAL_GUIDE),stage:[0,1,2,3,5,6,7][oldStep]??0,question:['role','role','name','roles','extras','review','design'][oldStep]??'role',item:'',edu:''};
   if(id?.startsWith('f-')){g.stage=2;g.question=id.slice(2)==='name'?'name':'contact'}
   if(id==='g-role'){g.stage=1;g.question='role'}
   if(id==='g-ad'){g.stage=1;g.question='ad'}
   if(id==='skill-input'){g.stage=8;g.question='skills'}
   if(id==='add-lang'){g.stage=8;g.question='languages'}
   if(id==='add-edu'){g.stage=4;g.question='education'}
   if(id==='add-link'){g.stage=2;g.question='contact'}
   if(id==='summary'){g.stage=6;g.question='summary'}
   const item=d.experience.find(x=>id?.startsWith(`x-${x.id}-`)||id?.startsWith(`b-${x.id}-`)||id===`coach-${x.id}`);
   if(item){g.stage=item.kind==='work'?3:5;g.item=item.id;const field=id?.startsWith('x-')?id.slice(`x-${item.id}-`.length):'writing';g.question=`item-${['title','org','start','end'].includes(field)?field:'writing'}`}
   const edu=d.education.find(x=>id?.startsWith(`ed-${x.id}-`));if(edu){g.stage=4;g.edu=edu.id;g.question=`edu-${id!.slice(`ed-${edu.id}-`.length)}`}
   d.guide=g;d.step=oldStep;
  });Focus(id?{id,n:Date.now()}:null);
 },[update]);
 useEffect(()=>{trackUsage('visit')},[]);
 useEffect(()=>{if(p.step>0)trackUsage('started');if((p.guide?.stage===7||(!p.guide&&p.step===6))&&p.personal.name.trim()&&(p.experience.some(x=>x.bullets.length)||p.education.some(x=>x.title.trim())||p.summary.trim()))trackUsage('ready')},[p]);
 useEffect(()=>{if(first.current){first.current=false;return}if(!ownsEditor()){Conflict(true);return}const journal=saveDraft(p);Saved('saving');let active=true;const commit=()=>saveProfile(p).then(ok=>{if(active){Saved(ok?'saved':'failed');if(ok)SavedAt(p.updatedAt);if(!ownsEditor())Conflict(true)}});const timer=journal?setTimeout(commit,400):null;if(!journal)void commit();return()=>{active=false;if(timer)clearTimeout(timer)}},[p]);
 useEffect(()=>{const flush=()=>{if(ownsEditor())void saveProfile(current.current)};window.addEventListener('pagehide',flush);const hidden=()=>{if(document.visibilityState==='hidden')flush()};document.addEventListener('visibilitychange',hidden);return()=>{window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden)}},[]);
 useEffect(()=>{if(p.guide?.stage&&p.guide.stage>0)void requestPersistentStorage()},[p.guide?.stage]);
 useEffect(()=>{document.documentElement.lang=p.uiLang;document.documentElement.dir=p.uiLang==='he'?'rtl':'ltr'},[p.uiLang]);
 useEffect(()=>{if(!focusReq)return;const timer=setTimeout(()=>{const el=document.getElementById(focusReq.id);el?.scrollIntoView({block:'center',behavior:'smooth'});el?.focus()},60);return()=>clearTimeout(timer)},[focusReq]);
 const toast=useCallback((msg:string,undo?:()=>void)=>Notice({msg,undo,n:Date.now()}),[]);
 useEffect(()=>{if(notice){const timer=setTimeout(()=>Notice(null),7000);return()=>clearTimeout(timer)}},[notice]);
 const api:AppApi=useMemo(()=>({p,update,go,toast,pages,setPages,focusReq}),[p,update,go,toast,pages,focusReq]);
 return <UiLang.Provider value={p.uiLang}><AppCtx.Provider value={api}><style>{CV_CSS}</style>{conflict&&<aside className="tab-conflict" role="alert"><h2>{p.uiLang==='he'?'הטיוטה פתוחה לעריכה בלשונית אחרת':'This draft is being edited in another tab'}</h2><p>{p.uiLang==='he'?'העריכה כאן נעצרה כדי לא לדרוס שינויים. אפשר לטעון את הטיוטה העדכנית, או להוריד עותק מהלשונית הזו.':'Editing is paused here to avoid overwriting changes. Reload the latest draft or download a copy of this tab.'}</p><div className="row"><button className="btn primary" onClick={()=>location.reload()}>{p.uiLang==='he'?'טעינת הטיוטה העדכנית':'Load latest draft'}</button><button className="btn" onClick={()=>saveFile('cv-studio-tab-backup.json',backupJSON(p),'application/json')}>{p.uiLang==='he'?'הורדת עותק מהלשונית הזו':'Download this tab’s copy'}</button></div></aside>}<fieldset className="editor-content" disabled={conflict}><NavigationSync/><Studio saved={saved} savedAt={savedAt}/></fieldset>{notice&&<div className="toast" role="status"><div><span>{notice.msg}</span>{notice.undo&&<button className="btn small" onClick={()=>{notice.undo?.();Notice(null)}}>{p.uiLang==='he'?'ביטול':'Undo'}</button>}</div></div>}<div className="print-root"><CvDocument profile={p}/></div></AppCtx.Provider></UiLang.Provider>;
}

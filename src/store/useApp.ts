import {create} from 'zustand';
import {createSeed} from '../data/seed';
import {LocalStore} from '../data/localStore';
import {resetClock,addMinutes} from '../domain/time';
import {step,createRequest,respondToOutreach,markDonation,cancelRequest,retryRequest} from '../domain/engine';
import {planRotation} from '../domain/rotation';
import type {AppState,BloodRequest,Donor,Patient,Settings} from '../domain/types';
export const repository=new LocalStore();
const loaded=repository.read();
const initial=loaded.state??createSeed(187,resetClock(new Date().toISOString()));
if(!loaded.state)repository.write(initial);
 interface AppStore {data:AppState;notice:string|null;toast:string|null;leader:boolean;update:(fn:(s:AppState)=>void,message?:string)=>void;replace:(s:AppState,message?:string)=>void;tick:(now:string)=>void;reset:()=>void;scripted:()=>string;createRequest:(input:Pick<BloodRequest,'patientId'|'requesterName'|'hospitalId'|'bloodGroup'|'unitsNeeded'|'neededBy'|'rawText'|'parsedBy'>&{urgency?:BloodRequest['urgency']})=>string;respond:(id:string,answer:'accepted'|'declined')=>string;donation:(id:string,outcome:'donated'|'no_show')=>void;cancel:(id:string)=>void;retry:(id:string)=>void;addDonor:(donor:Donor)=>void;addPatient:(patient:Patient,plan:boolean)=>void;settings:(patch:Partial<Settings>)=>void;clearToast:()=>void;setLeader:(leader:boolean)=>void}
let saveTimer:ReturnType<typeof setTimeout>|null=null;
function scheduleSave(state:AppState){if(saveTimer)clearTimeout(saveTimer);saveTimer=setTimeout(()=>repository.write(state),300);}
function browserTokens(state:AppState,previous:AppState):AppState {const known=new Set(previous.outreach.map(o=>o.id));for(const outreach of state.outreach.filter(o=>!known.has(o.id))){try{const bytes=new Uint8Array(12);globalThis.crypto.getRandomValues(bytes);outreach.token=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}catch{/* The seeded engine token is the fallback. */}for(const message of state.messages.filter(m=>m.outreachId===outreach.id&&m.kind==='request')){const old=message.link;message.link=`${window.location.origin}/r/${outreach.token}`;if(old)message.body=message.body.replace(old,message.link);}}return state;}
export const useApp=create<AppStore>((set,get)=>({data:initial,notice:loaded.notice,toast:loaded.notice,leader:false,
 update:(fn,message)=>{const s=structuredClone(get().data);fn(s);set({data:s,toast:message??null});scheduleSave(s);},
 replace:(s,message)=>{set({data:s,toast:message??null});scheduleSave(s);},
 tick:(now)=>{const previous=get().data;const s=browserTokens(step(previous,now).state,previous);set({data:s});scheduleSave(s);},
 reset:()=>{const s=createSeed(get().data.settings.seed,resetClock(new Date().toISOString()));repository.clear();set({data:s,toast:'Demo data reset'});repository.write(s);},
 scripted:()=>{const s=createSeed(get().data.settings.seed,resetClock(new Date().toISOString()));s.settings.scenario='guaranteed_escalation';s.settings.autoSimulateReplies=true;s.clock.speed=60;s.settings.demoSpeed=60;const r=createRequest(s,{patientId:null,requesterName:'Demo family',hospitalId:'lrh',bloodGroup:'B-',unitsNeeded:2,neededBy:addMinutes(s.clock.nowISO,300),rawText:'B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles',parsedBy:'scripted'});const started=browserTokens(step(s,s.clock.nowISO).state,s);set({data:started,toast:'Scripted demo started'});repository.write(started);return r.id;},
 createRequest:(input)=>{const s=structuredClone(get().data);const r=createRequest(s,input);set({data:s,toast:'Request created'});scheduleSave(s);return r.id;},
 respond:(id,answer)=>{const out=respondToOutreach(get().data,id,answer);set({data:out.state,toast:out.result==='already filled'?'Blood already found':out.result==='already answered'?'Already answered':out.result==='unavailable'?'Response unavailable':`Response ${out.result}`});scheduleSave(out.state);return out.result;},
 donation:(id,outcome)=>{const previous=get().data;const s=browserTokens(markDonation(previous,id,outcome),previous);set({data:s,toast:'Donation outcome recorded'});scheduleSave(s);},
 cancel:(id)=>{const s=cancelRequest(get().data,id);set({data:s,toast:'Request cancelled'});scheduleSave(s);},
 retry:(id)=>{const previous=get().data;const s=browserTokens(retryRequest(previous,id),previous);set({data:s,toast:'Search retried'});scheduleSave(s);},
 addDonor:(donor)=>get().update(s=>{donor.id=`don_${++s.sequence}`;s.donors.push(donor);s.events.unshift({id:`evt_${++s.sequence}`,at:s.clock.nowISO,requestId:null,patientId:null,type:'donor_joined',title:`New donor joined: ${donor.bloodGroup} in ${donor.area}`,detail:donor.fullName,level:'success'});s.selectedDonorId=donor.id;s.role='donor';},'Donor registered'),
 addPatient:(patient,plan)=>get().update(s=>{patient.id=`pat_${++s.sequence}`;s.patients.push(patient);if(plan)s.slots.push(...planRotation(patient,s.donors,s.clock.nowISO));s.selectedPatientId=patient.id;s.role='family';},'Patient registered'),
 settings:(patch)=>get().update(s=>{Object.assign(s.settings,patch);if(patch.demoSpeed)s.clock.speed=patch.demoSpeed;},'Settings saved'),
 clearToast:()=>set({toast:null}),setLeader:(leader)=>set({leader})}));
repository.subscribe(state=>useApp.setState({data:state}));
window.addEventListener('beforeunload',()=>repository.write(useApp.getState().data));

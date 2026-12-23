import {HOSPITALS} from '../data/seed';
import {addMinutes,pktISO,pktParts} from './time';
import type {BloodGroup,Urgency} from './types';
export interface Intake {bloodGroup:BloodGroup|null;units:number;hospitalId:string|null;neededBy:string|null;urgency:Urgency;confidence:{bloodGroup:'parsed'|'missing';units:'parsed'|'guessed';hospitalId:'parsed'|'missing';neededBy:'parsed'|'guessed'|'missing'};warnings:string[]}
export function parseIntake(text:string,now:string):Intake {
 const out:Intake={bloodGroup:null,units:1,hospitalId:null,neededBy:null,urgency:'scheduled',confidence:{bloodGroup:'missing',units:'guessed',hospitalId:'missing',neededBy:'missing'},warnings:[]};
 try {
  const t=text.toLowerCase();const g=t.match(/\b(ab|a|b|o)\s*(\+|-|positive|pos|musbat|negative|neg|manfi)\b/i)??t.match(/\b(ab|a|b|o)\s*([+-])/i);if(g){out.bloodGroup=(g[1].toUpperCase()+( ['+','positive','pos','musbat'].includes(g[2].toLowerCase())?'+':'-')) as BloodGroup;out.confidence.bloodGroup='parsed';}else out.warnings.push(/\b(ab|a|b|o)\b/i.test(t)?'Blood group sign is missing':'Blood group is missing');
  const u=t.match(/\b(\d+|ek|do|teen|char|paanch)\s*(?:bottles?|units?|bags?|pints?)\b/);if(u){out.units=({ek:1,do:2,teen:3,char:4,paanch:5} as Record<string,number>)[u[1]]??Number(u[1]);out.confidence.units='parsed';}
  const h=HOSPITALS.find(x=>x.aliases.some(a=>t.includes(a)));if(h){out.hospitalId=h.id;out.confidence.hospitalId='parsed';}else out.warnings.push('Hospital is missing');
  const nowP=pktParts(now);let offset=0;let dayFound=false;if(/\b(parson)\b/.test(t)){offset=2;dayFound=true;}else if(/\b(kal|tomorrow)\b/.test(t)){offset=1;dayFound=true;}else if(/\b(aaj|today)\b/.test(t)){dayFound=true;}else {const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];const name=weekdays.find(x=>t.includes(x));if(name){const today=new Date(Date.UTC(nowP.year,nowP.month-1,nowP.day)).getUTCDay();offset=(weekdays.indexOf(name)-today+7)%7;dayFound=true;}}
  const tm=t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje)\b/)??t.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);let hour:number|null=null;let minute=0;if(tm){hour=Number(tm[1]);minute=Number(tm[2]??0);if(hour>23||minute>59)hour=null;else if(tm[3]==='pm'&&hour<12)hour+=12;else if(tm[3]==='am'&&hour===12)hour=0;else if((!tm[3]||tm[3]==='baje')&&hour<=12&&/\b(shaam|raat)\b/.test(t)&&hour<12)hour+=12;}
  if(hour===null){if(/\b(subah)\b/.test(t))hour=9;else if(/\b(dopahar)\b/.test(t))hour=12;else if(/\b(shaam)\b/.test(t))hour=17;else if(/\b(raat)\b/.test(t))hour=20;}
  if(hour!==null){out.neededBy=pktISO(nowP.year,nowP.month,nowP.day+offset,hour,minute);out.confidence.neededBy=tm?'parsed':'guessed';}else if(dayFound){out.neededBy=pktISO(nowP.year,nowP.month,nowP.day+offset,nowP.hour,nowP.minute);out.confidence.neededBy='guessed';out.warnings.push('Time was guessed; please confirm');}else {out.neededBy=addMinutes(now,360);out.confidence.neededBy='missing';out.warnings.push('Time is missing; please confirm');}
  if(out.neededBy&&Date.parse(out.neededBy)<=Date.parse(now))out.warnings.push('Needed-by time is in the past');const hours=(Date.parse(out.neededBy)-Date.parse(now))/3_600_000;out.urgency=hours<=6?'critical':hours<=24?'urgent':'scheduled';if(/\b(urgent|emergency|foran|abhi)\b/.test(t)&&out.urgency==='scheduled')out.urgency='urgent';
 }catch {out.warnings.push('Could not read part of the message; please fill it manually');}
 return out;
}


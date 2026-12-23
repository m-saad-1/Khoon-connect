import {addMilliseconds} from 'date-fns';
import {formatInTimeZone} from 'date-fns-tz';
export const DAY = 86_400_000;
export const daysBetween = (from:string,to:string):number => (Date.parse(to)-Date.parse(from))/DAY;
export const addMinutes = (iso:string,minutes:number):string => addMilliseconds(new Date(iso),minutes*60_000).toISOString();
export const addDays = (iso:string,days:number):string => addMilliseconds(new Date(iso),days*DAY).toISOString();
const pktFormatter=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Karachi',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'});
export function pktParts(iso:string):{year:number;month:number;day:number;hour:number;minute:number} {
  const parts = pktFormatter.formatToParts(new Date(iso));
  const get=(key:string)=>Number(parts.find(p=>p.type===key)?.value ?? 0);
  return {year:get('year'),month:get('month'),day:get('day'),hour:get('hour'),minute:get('minute')};
}
export const pktISO = (year:number,month:number,day:number,hour:number,minute=0):string => new Date(Date.UTC(year,month-1,day,hour-5,minute)).toISOString();
export function toPKTInput(iso:string):string {const p=pktParts(iso);const pad=(n:number)=>String(n).padStart(2,'0');return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;}
export function fromPKTInput(value:string):string {const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);if(!m)throw new Error('Choose a valid Pakistan date and time');return pktISO(Number(m[1]),Number(m[2]),Number(m[3]),Number(m[4]),Number(m[5]));}
export function resetClock(realISO:string):string { const p=pktParts(realISO); return pktISO(p.year,p.month,p.day,10,30); }
export const formatPKT=(iso:string):string=>formatInTimeZone(new Date(iso),'Asia/Karachi','d MMM yyyy, h:mm a');
export function relative(iso:string,now:string):string { const m=Math.round((Date.parse(iso)-Date.parse(now))/60_000); if(Math.abs(m)<1)return 'now'; const a=Math.abs(m); const s=a<60?`${a} min`:a<1440?`${Math.round(a/60)} hr`:`${Math.round(a/1440)} days`; return m>0?`in ${s}`:`${s} ago`; }

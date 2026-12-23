import {compatible} from './compatibility';
import {ageOn} from './eligibility';
import {addDays,daysBetween,formatPKT} from './time';
import type {Donor,Patient,RotationSlot} from './types';
export function planRotation(patient:Patient,donors:Donor[],now:string,horizonDays=120):RotationSlot[] {
 const slots:RotationSlot[]=[];const assigned=new Map<string,string[]>();const counts=new Map<string,number>();
 for(let day=0;day<=horizonDays;day+=patient.transfusionIntervalDays){const date=addDays(patient.nextTransfusionAt,day);if(daysBetween(now,date)>horizonDays)break;
  for(let unit=0;unit<patient.unitsPerTransfusion;unit++){
   const choices=donors.filter(d=>compatible(patient.bloodGroup,d.bloodGroup)&&d.isAvailable&&!d.paused&&d.weightKg>=50&&ageOn(d.dateOfBirth,date)>=18&&ageOn(d.dateOfBirth,date)<=60&&(!d.lastDonationAt||daysBetween(d.lastDonationAt,date)>=90)&&!(assigned.get(d.id)??[]).some(x=>Math.abs(daysBetween(x,date))<90)).sort((a,b)=>Number(b.bloodGroup===patient.bloodGroup)-Number(a.bloodGroup===patient.bloodGroup)||(counts.get(a.id)??0)-(counts.get(b.id)??0)||a.id.localeCompare(b.id));
   const picked=choices.slice(0,3);for(const d of picked){assigned.set(d.id,[...(assigned.get(d.id)??[]),date]);counts.set(d.id,(counts.get(d.id)??0)+1);}
   slots.push({id:`slot_${patient.id}_${day}_${unit}`,patientId:patient.id,scheduledFor:date,unitIndex:unit+1,primaryDonorId:picked[0]?.id??null,backupDonorIds:picked.slice(1).map(d=>d.id),requestId:null,status:picked.length<3?'at_risk':'planned',note:picked.length<3?`Only ${picked.length} eligible donors for ${patient.unitsPerTransfusion} units on ${formatPKT(date)}`:undefined});
  }
 }
 return slots;
}
export function rotationDiff(oldSlots:RotationSlot[],newSlots:RotationSlot[]):string {const changed=newSlots.filter(n=>{const o=oldSlots.find(x=>x.id===n.id);return !o||o.primaryDonorId!==n.primaryDonorId||o.backupDonorIds.join()!==n.backupDonorIds.join();}).length;return `${changed} of ${newSlots.length} assignments changed`;}

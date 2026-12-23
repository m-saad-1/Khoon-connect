import {compatible} from './compatibility';
import {daysBetween,pktParts} from './time';
import type {AppState,BloodRequest,Donor} from './types';
export function ageOn(dob:string,now:string):number {const n=pktParts(now);const d=pktParts(dob);return n.year-d.year-(n.month<d.month||(n.month===d.month&&n.day<d.day)?1:0);}
export function quietHours(now:string):boolean {const h=pktParts(now).hour;return h>=22||h<8;}
export function eligibility(donor:Donor,request:BloodRequest,state:AppState,now:string):string|null {
  const s=state.settings;
  if(!compatible(request.bloodGroup,donor.bloodGroup))return 'Incompatible blood group';
  const age=ageOn(donor.dateOfBirth,now);if(age<s.minAge||age>s.maxAge)return `Age ${age} outside ${s.minAge}–${s.maxAge}`;
  if(donor.weightKg<s.minWeightKg)return `Weight below ${s.minWeightKg} kg`;
  if(donor.lastDonationAt&&daysBetween(donor.lastDonationAt,now)<s.minDaysBetweenDonations)return `Donated ${Math.floor(daysBetween(donor.lastDonationAt,now))} days ago`;
  if(!donor.isAvailable||donor.paused)return 'Unavailable or paused';
  if(state.outreach.some(o=>o.donorId===donor.id&&o.requestId===request.id))return 'Already contacted for this request';
  if(request.urgency!=='critical'&&state.outreach.some(o=>o.donorId===donor.id&&o.requestId!==request.id&&daysBetween(o.sentAt,now)<s.contactCooldownDays&&daysBetween(o.sentAt,now)>=0))return `Contacted in the last ${s.contactCooldownDays} days`;
  return null;
}

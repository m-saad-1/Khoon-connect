import {haversine} from './geo';
import {daysBetween} from './time';
import type {AppState,BloodRequest,Donor} from './types';
export interface RankedDonor {donor:Donor;score:number;distanceKm:number;reason:string}
export function rank(donor:Donor,request:BloodRequest,state:AppState,now:string,radiusKm:number):RankedDonor {
  const hospital=state.hospitals.find(h=>h.id===request.hospitalId);
  const distanceKm=hospital?haversine(donor,hospital):0;
  const donationDays=donor.lastDonationAt?daysBetween(donor.lastDonationAt,now):null;
  const latest=state.outreach.filter(o=>o.donorId===donor.id).sort((a,b)=>b.sentAt.localeCompare(a.sentAt))[0];
  const contactDays=latest?daysBetween(latest.sentAt,now):null;
  const score=Math.round((donor.bloodGroup===request.bloodGroup?30:0)+30*Math.max(0,1-distanceKm/radiusKm)+20*donor.reliability+10*(donationDays===null?1:Math.min(1,Math.max(0,donationDays-90)/90))+10*(contactDays===null?1:Math.min(1,contactDays/30)));
  return {donor,score,distanceKm,reason:`${donor.bloodGroup===request.bloodGroup?'Exact':'Compatible'} ${donor.bloodGroup} match, ${distanceKm.toFixed(1)} km away, reliable donor (${Math.round(donor.reliability*100)}%), ${donationDays===null?'never donated':`last donated ${Math.floor(donationDays)} days ago`}`};
}
export const sortRanked=(a:RankedDonor,b:RankedDonor):number=>b.score-a.score||a.distanceKm-b.distanceKm||a.donor.fullName.localeCompare(b.donor.fullName);

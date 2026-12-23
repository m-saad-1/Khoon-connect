import {formatPKT} from './time';
import type {BloodRequest,Donor,Hospital,Message} from './types';
export function messageBody(kind:Message['kind'],donor:Donor,request:BloodRequest,hospital:Hospital):string {
 if(kind==='cancelled')return donor.preferredLanguage==='ur'?'Blood mil gaya, shukriya. Aap ki madad qabil-e-qadr hai.':'Blood is no longer needed. Thank you for being ready to help.';
 if(kind==='thanks')return donor.preferredLanguage==='ur'?'Shukriya! Aap ki razamandi mil gayi. Hospital se raabta karein.':'Thank you for accepting. Please coordinate with the hospital.';
 if(kind==='reminder')return donor.preferredLanguage==='ur'?`Yaad-dihani: ${hospital.name} mein donation ${formatPKT(request.neededBy)} tak.`:`Reminder: your donation at ${hospital.name} is due by ${formatPKT(request.neededBy)}.`;
 return donor.preferredLanguage==='ur'?`Assalam o Alaikum ${donor.fullName.split(' ')[0]}, ${request.bloodGroup} blood ki zaroorat hai ${hospital.name} mein ${formatPKT(request.neededBy)} tak (${request.unitsNeeded} bottles). Kya aap donate kar sakte hain?`:`Hello ${donor.fullName.split(' ')[0]}, ${request.bloodGroup} blood is needed at ${hospital.name} by ${formatPKT(request.neededBy)} (${request.unitsNeeded} units). Can you donate?`;
}

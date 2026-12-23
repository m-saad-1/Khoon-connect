import type {RequestStatus} from './types';
export const TRANSITIONS:Record<RequestStatus,readonly RequestStatus[]>={new:['matching','expired','cancelled'],matching:['outreach','needs_human','expired','cancelled'],outreach:['confirmed','needs_human','expired','cancelled'],confirmed:['fulfilled','outreach','cancelled'],needs_human:['outreach','expired','cancelled'],fulfilled:[],expired:[],cancelled:[]};
export function transition(from:RequestStatus,to:RequestStatus):RequestStatus {if(!TRANSITIONS[from].includes(to))throw new Error(`Invalid request transition ${from} → ${to}`);return to;}

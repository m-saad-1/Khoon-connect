import type {AppState} from '../domain/types';
export interface DataStore {read():{state:AppState|null;notice:string|null};write(state:AppState):boolean;clear():void;subscribe(listener:(state:AppState)=>void):()=>void;size():number}

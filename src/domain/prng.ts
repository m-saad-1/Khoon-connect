export function nextRandom(state:number):{value:number;state:number} { const s=(state+0x6D2B79F5)|0; let t=s; t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return {value:((t^(t>>>14))>>>0)/4294967296,state:s}; }
export function random(state:number):()=>number {let current=state;return ()=>{const n=nextRandom(current);current=n.state;return n.value;};}

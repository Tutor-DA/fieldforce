// People type normal amounts (12.50); the server stores whole smallest units (1250).
export function toMinor(text,digits){const s=String(text??'').trim();if(!/^\d{1,9}(\.\d+)?$/.test(s))throw Error('Enter an amount such as '+(digits?'12.'+'50'.padEnd(digits,'0').slice(0,digits):'12'));const [whole,part='']=s.split('.');if(part.replace(/0+$/,'').length>digits)throw Error(digits?'Use at most '+digits+' decimal places':'This currency has no decimals');return Number(whole+part.slice(0,digits).padEnd(digits,'0'));}
export const fromMinor=(n,digits)=>(n/10**digits).toFixed(digits);

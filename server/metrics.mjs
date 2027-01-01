export function distance(a,b){const rad=Math.PI/180, dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad;const h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)));}
// Was the phone near the shop at check-in? 'near', 'far' or 'unknown' (no usable GPS). A flag for the manager, never a block.
export const NEAR_SHOP_METERS=300;
export function checkInLocation(points,arrive,shop){
 const unknown={location:'unknown',shopMeters:null};if(!Number.isFinite(shop?.lat)||!Number.isFinite(shop?.lon))return unknown;
 const good=points.filter(p=>p.accuracy<=200),gap=p=>Math.abs(p.t-arrive);
 let around=good.filter(p=>gap(p)<=300000);
 // A phone that is not moving sends no new samples, so the last one before check-in still counts for 30 minutes.
 if(!around.length)around=good.filter(p=>p.t<=arrive&&arrive-p.t<=1800000).slice(-1);
 if(!around.length)return unknown;
 let best=null;for(const p of around){const d=distance(p,shop);if(!best||d<best.d)best={d,accuracy:p.accuracy};}
 return {location:best.d-best.accuracy>NEAR_SHOP_METERS?'far':'near',shopMeters:Math.round(best.d)};
}
export function summarize(points,shift,now=Date.now(),breaks=[]){
 let meters=0, gaps=0, stops=[],cluster=null,last=null;
 function finish(){if(cluster&&cluster.last.t-cluster.first.t>=180000)stops.push({lat:cluster.first.lat,lon:cluster.first.lon,start:cluster.first.t,end:cluster.last.t,minutes:Math.round((cluster.last.t-cluster.first.t)/60000),estimated:true});cluster=null;}
 for(const p of points){
  if(p.accuracy>100){finish();last=null;continue;}
  // Nothing is recorded during a break, so the route is not joined across it.
  if(last&&breaks.some(b=>b.start>=last.t&&b.start<=p.t)){finish();last=null;}
  if(last){const dt=p.t-last.t,dist=distance(last,p);if(dt>300000||dt<=0||dist/(dt/1000)>55){gaps++;finish();}else if(dist>Math.max(8,Math.max(last.accuracy,p.accuracy)*0.5)){meters+=dist;}}
  if(!cluster||p.t-cluster.last.t>300000||distance(cluster.first,p)>60){finish();cluster={first:p,last:p};}else cluster.last=p;
  last=p;
 }finish();
 const latest=points.at(-1)||null, closed=shift.finish!==null||now>=shift.deadline;
 const end=Math.min(shift.finish??now,shift.deadline),rest=breaks.reduce((n,b)=>n+Math.max(0,Math.min(b.finish??end,end)-b.start),0),paused=!closed&&breaks.some(b=>b.finish===null);
 return {distanceKm:Math.round(meters/10)/100,gaps,stops,latest,elapsedMinutes:Math.max(0,Math.round((end-shift.start-rest)/60000)),breakMinutes:Math.round(rest/60000),status:closed?'Off duty':paused?'On break':!latest?'Awaiting GPS':now-latest.t<=90000?'Recent':now-latest.t<=300000?'Stale':'Offline'};
}

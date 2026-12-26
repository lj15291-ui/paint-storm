/* the heavy files stay in this browser (sw.js): on the game's own addresses only, the preview has no room for that */
export function keepFiles(){try{if(!('serviceWorker' in navigator)||!/(^|\.)(github\.io|onrender\.com)$|^127\.0\.0\.1$/.test(location.hostname))return;
 const L=()=>performance.getEntriesByType('resource').map(r=>r.name).filter(u=>u.includes('/assets/'));performance.setResourceTimingBufferSize&&performance.setResourceTimingBufferSize(900);
 const had=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(r=>{if(had)return;const say=()=>r.active&&r.active.postMessage({have:L()});setTimeout(say,6000);setTimeout(say,40000);}).catch(()=>{});
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}}

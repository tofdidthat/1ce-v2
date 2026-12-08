// T121: "Save cut copy" — cut a decoded track to [start,end) and write a
// 16-bit PCM WAV. Pure functions so the cut is testable without a browser.
export const MAX_CUT_SECONDS_V2=600;
export type LoopRegionV2={start:number;end:number};

/** Clamps a selection to the track and drops selections shorter than 0.5 s. */
export function normalizeRegionV2(a:number,b:number,duration:number):LoopRegionV2|null{
 if(!Number.isFinite(a)||!Number.isFinite(b)||!Number.isFinite(duration)||duration<=0)return null;
 // Stop just before the end so the player never fires "ended" inside a loop.
 const end=Math.min(Math.max(a,b),Math.max(0,duration-0.05));
 const start=Math.max(0,Math.min(a,b));
 return end-start>=0.5?{start,end}:null;
}

/** T149: drag the whole loop ("move") or one edge; keeps at least 0.5 s and stays inside the track. */
export type RegionEditV2='move'|'start'|'end';
export function editRegionV2(region:LoopRegionV2,mode:RegionEditV2,delta:number,duration:number):LoopRegionV2{
 const max=Math.max(0,duration-0.05);
 if(mode==='move'){
  const length=Math.min(region.end-region.start,max);
  const start=Math.max(0,Math.min(max-length,region.start+delta));
  return {start,end:start+length};
 }
 if(mode==='start')return {start:Math.max(0,Math.min(region.end-0.5,region.start+delta)),end:region.end};
 return {start:region.start,end:Math.min(max,Math.max(region.start+0.5,region.end+delta))};
}

export function encodeWavV2(channels:Float32Array[],sampleRate:number,startSeconds:number,endSeconds:number):ArrayBuffer{
 if(!channels.length||!Number.isSafeInteger(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('Unsupported audio');
 const length=channels[0].length;
 const from=Math.max(0,Math.min(length,Math.floor(startSeconds*sampleRate)));
 const to=Math.max(from,Math.min(length,Math.ceil(endSeconds*sampleRate)));
 if(to-from<sampleRate/2)throw Error('Select at least half a second');
 if((to-from)/sampleRate>MAX_CUT_SECONDS_V2+1)throw Error('Cut up to '+MAX_CUT_SECONDS_V2/60+' minutes');
 const count=Math.min(channels.length,2),frames=to-from,bytes=frames*count*2;
 const buffer=new ArrayBuffer(44+bytes),view=new DataView(buffer);
 const ascii=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));};
 ascii(0,'RIFF');view.setUint32(4,36+bytes,true);ascii(8,'WAVE');
 ascii(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,count,true);
 view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*count*2,true);view.setUint16(32,count*2,true);view.setUint16(34,16,true);
 ascii(36,'data');view.setUint32(40,bytes,true);
 // Short fades (5 ms) avoid clicks at the cut points.
 const fade=Math.min(Math.floor(sampleRate*0.005),Math.floor(frames/2));
 let offset=44;
 for(let frame=0;frame<frames;frame++){
  const gain=frame<fade?frame/fade:frame>=frames-fade?(frames-1-frame)/fade:1;
  for(let channel=0;channel<count;channel++){
   const sample=Math.max(-1,Math.min(1,(channels[channel][from+frame]||0)*gain));
   view.setInt16(offset,sample<0?sample*0x8000:sample*0x7fff,true);offset+=2;
  }
 }
 return buffer;
}

export function cutTitleV2(title:string,start:number,end:number):string{
 const time=(value:number)=>{const total=Math.floor(Math.max(0,value));return Math.floor(total/60)+'.'+String(total%60).padStart(2,'0');};
 const suffix=' (cut '+time(start)+'-'+time(end)+')';
 return title.slice(0,180-suffix.length).trim()+suffix;
}

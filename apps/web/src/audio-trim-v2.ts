// T146: trim a beat's audio to [start,end) without re-encoding. WAV keeps its
// exact format (sample rate, bit depth, channels); MP3 keeps its frames, cut at
// frame boundaries (about 26 ms). Pure functions so they are testable in Node.
export type TrimmedAudioV2={bytes:Uint8Array;ext:'wav'|'mp3';type:'audio/wav'|'audio/mpeg';start:number;end:number};

const text=(bytes:Uint8Array,at:number,length:number)=>String.fromCharCode(...bytes.subarray(at,at+length));

export function trimAudioV2(input:ArrayBuffer|Uint8Array,start:number,end:number):TrimmedAudioV2{
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<0.5)throw Error('Select at least half a second');
 if(bytes.length>=12&&text(bytes,0,4)==='RIFF'&&text(bytes,8,4)==='WAVE')return trimWavV2(bytes,start,end);
 return trimMp3V2(bytes,start,end);
}

function trimWavV2(bytes:Uint8Array,start:number,end:number):TrimmedAudioV2{
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let offset=12,fmt:{at:number;size:number}|null=null,data:{at:number;size:number}|null=null;
 while(offset+8<=bytes.length){
  const id=text(bytes,offset,4),size=view.getUint32(offset+4,true),body=offset+8;
  if(id==='fmt ')fmt={at:body,size};
  else if(id==='data'){data={at:body,size:Math.min(size,bytes.length-body)};break;}
  offset=body+size+(size&1);
 }
 if(!fmt||fmt.size<16||fmt.at+fmt.size>bytes.length||!data)throw Error('This WAV file cannot be trimmed');
 const rate=view.getUint32(fmt.at+4,true),block=view.getUint16(fmt.at+12,true);
 if(!rate||!block)throw Error('This WAV file cannot be trimmed');
 const frames=Math.floor(data.size/block);
 const from=Math.min(frames,Math.floor(start*rate)),to=Math.min(frames,Math.ceil(end*rate));
 if(to-from<rate/2)throw Error('Select at least half a second');
 const fmtChunk=8+fmt.size+(fmt.size&1),length=(to-from)*block;
 const out=new Uint8Array(12+fmtChunk+8+length+(length&1)),outView=new DataView(out.buffer);
 const ascii=(at:number,value:string)=>{for(let i=0;i<value.length;i++)out[at+i]=value.charCodeAt(i);};
 ascii(0,'RIFF');outView.setUint32(4,out.length-8,true);ascii(8,'WAVE');
 out.set(bytes.subarray(fmt.at-8,fmt.at+fmt.size),12);
 const dataAt=12+fmtChunk;
 ascii(dataAt,'data');outView.setUint32(dataAt+4,length,true);
 out.set(bytes.subarray(data.at+from*block,data.at+to*block),dataAt+8);
 return {bytes:out,ext:'wav',type:'audio/wav',start:from/rate,end:to/rate};
}

type FrameV2={at:number;bytes:number;seconds:number;version:number;mono:boolean;sampleRate:number};
function mp3FrameV2(bytes:Uint8Array,at:number):FrameV2|null{
 if(at+4>bytes.length||bytes[at]!==0xff||(bytes[at+1]&0xe0)!==0xe0)return null;
 const version=(bytes[at+1]>>3)&3,layer=(bytes[at+1]>>1)&3;
 const bitrateIndex=(bytes[at+2]>>4)&15,sampleIndex=(bytes[at+2]>>2)&3;
 if(version===1||layer!==1||bitrateIndex===0||bitrateIndex===15||sampleIndex===3)return null;
 const rates=version===3?[32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[8,16,24,32,40,48,56,64,80,96,112,128,144,160];
 const sampleRate=(version===3?[44100,48000,32000]:version===2?[22050,24000,16000]:[11025,12000,8000])[sampleIndex];
 const size=Math.floor((version===3?144:72)*rates[bitrateIndex-1]*1000/sampleRate)+((bytes[at+2]>>1)&1);
 if(size<24||at+size>bytes.length)return null;
 return {at,bytes:size,seconds:(version===3?1152:576)/sampleRate,version,mono:((bytes[at+3]>>6)&3)===3,sampleRate};
}

function trimMp3V2(bytes:Uint8Array,start:number,end:number):TrimmedAudioV2{
 let offset=0;
 if(bytes.length>=10&&text(bytes,0,3)==='ID3'){
  const size=((bytes[6]&0x7f)<<21)|((bytes[7]&0x7f)<<14)|((bytes[8]&0x7f)<<7)|(bytes[9]&0x7f);
  offset=10+size+(bytes[3]===4&&(bytes[5]&0x10)?10:0);
 }
 const tag=bytes.subarray(0,offset);
 const frames:FrameV2[]=[];
 for(let frame=mp3FrameV2(bytes,offset);frame;frame=mp3FrameV2(bytes,frame.at+frame.bytes)){
  if(frames.length&&(frame.version!==frames[0].version||frame.sampleRate!==frames[0].sampleRate))break;
  frames.push(frame);
 }
 if(frames.length<2)throw Error('Only MP3 or WAV audio can be trimmed');
 // Replacing the original is final: refuse when the frames stop well before
 // the end of the file (only a short ID3v1/APE tag may follow the audio).
 const last=frames[frames.length-1];
 if(bytes.length-(last.at+last.bytes)>4096)throw Error('This MP3 cannot be trimmed safely');
 // A Xing/Info frame carries no audio; it is kept and rewritten for the cut.
 const first=frames[0],side=first.version===3?(first.mono?17:32):(first.mono?9:17);
 const infoAt=first.at+4+side,info=['Xing','Info'].includes(text(bytes,infoAt,4))?first:null;
 const audio=info?frames.slice(1):frames;
 let time=0;
 const kept:FrameV2[]=[];
 let keptStart=0;
 for(const frame of audio){
  const frameEnd=time+frame.seconds;
  if(frameEnd>start&&time<end){if(!kept.length)keptStart=time;kept.push(frame);}
  time=frameEnd;
 }
 const seconds=kept.reduce((sum,frame)=>sum+frame.seconds,0);
 if(seconds<0.5)throw Error('Select at least half a second');
 const streamBytes=(info?info.bytes:0)+kept.reduce((sum,frame)=>sum+frame.bytes,0);
 const out=new Uint8Array(tag.length+streamBytes);
 out.set(tag,0);
 let at=tag.length;
 if(info){
  out.set(bytes.subarray(info.at,info.at+info.bytes),at);
  rewriteXingV2(out,at+4+side,kept,info.bytes,streamBytes,seconds);
  at+=info.bytes;
 }
 for(const frame of kept){out.set(bytes.subarray(frame.at,frame.at+frame.bytes),at);at+=frame.bytes;}
 return {bytes:out,ext:'mp3',type:'audio/mpeg',start:keptStart,end:keptStart+seconds};
}

// Frame count, byte count and seek table must describe the trimmed stream,
// or players show the old duration and seek to the wrong place.
function rewriteXingV2(out:Uint8Array,at:number,kept:FrameV2[],infoBytes:number,streamBytes:number,seconds:number){
 const view=new DataView(out.buffer,out.byteOffset,out.byteLength);
 const flags=view.getUint32(at+4);
 let field=at+8;
 if(flags&1){view.setUint32(field,kept.length);field+=4;}
 if(flags&2){view.setUint32(field,streamBytes);field+=4;}
 if(flags&4){
  let index=0,time=0,position=infoBytes;
  for(let percent=0;percent<100;percent++){
   const target=seconds*percent/100;
   while(index<kept.length-1&&time+kept[index].seconds<=target){time+=kept[index].seconds;position+=kept[index].bytes;index++;}
   out[field+percent]=Math.min(255,Math.floor(position/streamBytes*256));
  }
 }
}

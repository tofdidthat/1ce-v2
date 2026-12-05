// T123: dependency-free ZIP reader for the upload portal. A sender's ZIP is
// opened in their browser and only its MP3/WAV tracks are uploaded, so the
// server never unpacks archives. STORE and DEFLATE entries; no ZIP64 or
// encryption. Each track is read on demand, with its declared size enforced.
export type ZipAudioEntryV2={name:string;size:number;extract:()=>Promise<File>};
export type ZipAudioListV2={tracks:ZipAudioEntryV2[];skipped:number};

const AUDIO=/\.(mp3|wav)$/i;
const EOCD=0x06054b50,CENTRAL=0x02014b50,LOCAL=0x04034b50;
const MAX_ENTRIES=5000;

async function bytes(blob:Blob,start:number,end:number):Promise<DataView>{
 return new DataView(await blob.slice(start,end).arrayBuffer());
}
const text=(view:DataView,offset:number,length:number,utf8:boolean)=>{
 const raw=new Uint8Array(view.buffer,view.byteOffset+offset,length);
 // Without the UTF-8 flag the name is CP437; ASCII names read the same either way.
 return utf8||raw.every(byte=>byte<0x80)?new TextDecoder('utf-8').decode(raw):Array.from(raw,byte=>byte<0x80?String.fromCharCode(byte):'_').join('');
};
/** Base name without folders, safe for an upload name. */
export function zipTrackNameV2(path:string):string{
 const base=path.split(/[\\/]/).pop()||'';
 return base.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(-200);
}

async function inflate(blob:Blob,expected:number):Promise<Blob>{
 if(typeof DecompressionStream!=='function')throw Error('This browser cannot open ZIP files. Send the MP3/WAV files instead.');
 const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 const parts:Uint8Array[]=[];let total=0;
 while(true){
  const {value,done}=await reader.read();
  if(done)break;
  total+=value.byteLength;
  // Never trust the archive: stop as soon as it grows past its declared size.
  if(total>expected){await reader.cancel().catch(()=>{});throw Error('A file in the ZIP is damaged');}
  parts.push(value);
 }
 if(total!==expected)throw Error('A file in the ZIP is damaged');
 return new Blob(parts as BlobPart[]);
}

/** Lists the MP3/WAV tracks of a ZIP (others are counted as skipped). */
export async function readZipAudioV2(zip:Blob):Promise<ZipAudioListV2>{
 const size=zip.size;
 if(size<22)throw Error('This ZIP is empty or damaged');
 const tailStart=Math.max(0,size-65557);
 const tail=await bytes(zip,tailStart,size);
 let eocd=-1;
 for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===EOCD){eocd=i;break;}
 if(eocd<0)throw Error('This file is not a ZIP');
 const count=tail.getUint16(eocd+10,true),cdSize=tail.getUint32(eocd+12,true),cdOffset=tail.getUint32(eocd+16,true);
 if(count===0xffff||cdSize===0xffffffff||cdOffset===0xffffffff)throw Error('ZIP files over 4 GB are not supported');
 if(count>MAX_ENTRIES)throw Error('This ZIP has too many files');
 if(cdOffset+cdSize>size)throw Error('This ZIP is damaged');
 const cd=await bytes(zip,cdOffset,cdOffset+cdSize);
 const tracks:ZipAudioEntryV2[]=[];let skipped=0,at=0;
 for(let n=0;n<count;n++){
  if(at+46>cd.byteLength||cd.getUint32(at,true)!==CENTRAL)throw Error('This ZIP is damaged');
  const flags=cd.getUint16(at+8,true),method=cd.getUint16(at+10,true);
  const packed=cd.getUint32(at+20,true),unpacked=cd.getUint32(at+24,true);
  const nameLength=cd.getUint16(at+28,true),extraLength=cd.getUint16(at+30,true),commentLength=cd.getUint16(at+32,true);
  const local=cd.getUint32(at+42,true);
  const path=text(cd,at+46,nameLength,(flags&0x800)!==0);
  at+=46+nameLength+extraLength+commentLength;
  const name=zipTrackNameV2(path);
  const hidden=!name||name.startsWith('.')||/(^|[\\/])__MACOSX[\\/]/.test(path);
  if(path.endsWith('/')||hidden)continue;
  if(!AUDIO.test(name)||(flags&1)!==0||(method!==0&&method!==8)||unpacked===0||packed===0xffffffff||unpacked===0xffffffff){skipped++;continue;}
  const type=/\.wav$/i.test(name)?'audio/wav':'audio/mpeg';
  tracks.push({name,size:unpacked,extract:async()=>{
   const header=await bytes(zip,local,local+30);
   if(header.byteLength<30||header.getUint32(0,true)!==LOCAL)throw Error('This ZIP is damaged');
   const start=local+30+header.getUint16(26,true)+header.getUint16(28,true);
   if(start+packed>size)throw Error('This ZIP is damaged');
   const data=zip.slice(start,start+packed);
   const body=method===0?data:await inflate(data,unpacked);
   if(body.size!==unpacked)throw Error('A file in the ZIP is damaged');
   return new File([body],name,{type});
  }});
 }
 return {tracks,skipped};
}

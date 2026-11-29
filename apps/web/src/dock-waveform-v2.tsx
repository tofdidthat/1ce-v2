import React,{useEffect,useLayoutEffect,useState} from 'react';

type Frame={trackKey:string;bars:number[];outgoing:number[]|null};
const outgoingHoldMs=1100;

function WaveformBars({bars,className,progress=0}:{bars:number[];className:string;progress?:number}){
 return <div className={'onece-wave-bars '+className}>{bars.map((height,index)=>
  <span key={index} className={index/bars.length*100<=progress&&progress>0?'is-played':''}
   style={{height:Math.max(2,height*34)+'px'}}/>)}</div>;
}

export default function DockWaveformV2({trackKey,bars,progress}:{trackKey:string;bars:number[];progress:number}){
 const [frame,setFrame]=useState<Frame|null>(null);
 const [expiredTrack,setExpiredTrack]=useState<string|null>(null);
 const ready=bars.length>0;
 useEffect(()=>{
  if(ready)return;
  setExpiredTrack(null);
  const timer=setTimeout(()=>setExpiredTrack(trackKey),outgoingHoldMs);
  return()=>clearTimeout(timer);
 },[ready,trackKey]);
 useLayoutEffect(()=>{
  if(!ready)return;
  setFrame(previous=>{
   if(previous?.trackKey===trackKey)return previous.bars===bars?previous:{...previous,bars};
   return {trackKey,bars,outgoing:expiredTrack===trackKey?null:previous?.bars??null};
  });
 },[bars,ready,trackKey,expiredTrack]);
 const incoming=ready&&frame?.trackKey===trackKey?frame:null;
 const outgoing=incoming?incoming.outgoing:frame?.trackKey!==trackKey&&expiredTrack!==trackKey?frame?.bars:null;
 return <div aria-hidden="true">
  {!incoming&&<div className="onece-wave-bars is-loading"/>}
  {outgoing&&<WaveformBars key={trackKey+':outgoing'} bars={outgoing} className={'is-outgoing'+(incoming?' is-wiping':'')}/>}
  {incoming&&<WaveformBars key={trackKey} bars={incoming.bars} className="is-incoming" progress={progress}/>}
 </div>;
}

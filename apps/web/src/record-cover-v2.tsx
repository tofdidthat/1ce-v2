import React from 'react';

export default function RecordCoverV2({src,alt='',active=false}:{src:string;alt?:string;active?:boolean}){
 return <div className={'v2-record-cover'+(!src?' is-brand-fallback':'')+(active?' is-active':'')}>
  <div className={"v2-record-art"+(!src?" is-brand-fallback":"")}>{src?<img src={src} alt={alt}/>:<img src="/1ce-logo.png" alt="1CE" className="v2-record-brand-logo"/>}</div>
 </div>;
}

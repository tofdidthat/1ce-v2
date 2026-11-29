import React from 'react';
import {Music2} from 'lucide-react';

export default function RecordCoverV2({src,alt='',active=false}:{src:string;alt?:string;active?:boolean}){
 return <div className={'v2-record-cover'+(active?' is-active':'')}>
  <div className="v2-record-art">{src?<img src={src} alt={alt}/>:<Music2 aria-hidden="true"/>}</div>
 </div>;
}

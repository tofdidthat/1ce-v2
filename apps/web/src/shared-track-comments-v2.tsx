import React,{useEffect,useState} from 'react';
import {MessageSquare,LoaderCircle} from 'lucide-react';
import {listSharedCommentsV2,postSharedCommentV2,formatCommentTimeV2,type SharedCommentV2} from './shared-link-v2';

const nameKey='onece:comment-name';
const savedName=()=>{try{return localStorage.getItem(nameKey)||'';}catch{return '';}};

// Comments pinned to a moment of the track. Visitors comment with a name, no
// account. The timeline shows every comment as a marker; clicking one seeks.
export default function SharedTrackCommentsV2({token,beatId,elapsed,duration,onSeek}:{
 token:string;beatId:string;elapsed:number;duration:number;onSeek:(seconds:number)=>void;
}){
 const [state,setState]=useState<{beatId:string;enabled:boolean;comments:SharedCommentV2[]}|null>(null);
 const [error,setError]=useState('');
 const [name,setName]=useState(savedName);
 const [body,setBody]=useState('');
 const [busy,setBusy]=useState(false);
 const [focused,setFocused]=useState<string|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  setState(null);setError('');setFocused(null);
  listSharedCommentsV2(token,beatId,controller.signal)
   .then(result=>{if(!controller.signal.aborted)setState({beatId,...result});})
   .catch(caught=>{if(!controller.signal.aborted)setError(caught instanceof Error?caught.message:'Unable to load comments');});
  return()=>controller.abort();
 },[token,beatId]);
 if(error&&!state)return <p className="onece-shared-comments-note" role="alert">{error}</p>;
 if(!state||state.beatId!==beatId)return <p className="onece-shared-comments-note" role="status"><LoaderCircle size={14} className="onece-shared-spin" aria-hidden="true"/> Loading comments…</p>;
 if(!state.enabled)return <p className="onece-shared-comments-note">Comments are off for this link.</p>;
 const at=Math.max(0,Math.min(elapsed,duration||elapsed));
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();
  const author=name.trim(),text=body.trim();
  if(!author||!text||busy)return;
  setBusy(true);setError('');
  try{
   const comment=await postSharedCommentV2(token,beatId,{name:author,body:text,at});
   try{localStorage.setItem(nameKey,author);}catch{/* keep working without remembering the name */}
   setBody('');setFocused(comment.id);
   setState(previous=>previous&&previous.beatId===beatId?{...previous,comments:[...previous.comments,comment].sort((a,b)=>a.at-b.at)}:previous);
  }catch(caught){setError(caught instanceof Error?caught.message:'Unable to post the comment');}
  finally{setBusy(false);}
 };
 const marker=(comment:SharedCommentV2)=>duration>0?Math.min(100,comment.at/duration*100):0;
 return <section className="onece-shared-comments" aria-label="Comments">
  <div className="onece-shared-timeline" style={{'--played':(duration?Math.min(100,elapsed/duration*100):0)+'%'} as React.CSSProperties}>
   <span className="onece-shared-timeline-track" aria-hidden="true"/>
   {state.comments.map(comment=><button key={comment.id} type="button" className={'onece-shared-marker'+(focused===comment.id?' is-on':'')}
    style={{left:marker(comment)+'%'}} aria-label={'Comment by '+comment.name+' at '+formatCommentTimeV2(comment.at)}
    title={comment.name+' · '+formatCommentTimeV2(comment.at)} onClick={()=>{setFocused(comment.id);onSeek(comment.at);}}/>)}
  </div>
  {state.comments.length>0&&<ol className="onece-shared-comment-list">
   {state.comments.map(comment=><li key={comment.id} className={focused===comment.id?'is-on':''}>
    <button type="button" className="onece-shared-comment-time" onClick={()=>{setFocused(comment.id);onSeek(comment.at);}}>{formatCommentTimeV2(comment.at)}</button>
    <span><b>{comment.name}</b> {comment.body}</span>
   </li>)}
  </ol>}
  <form className="onece-shared-comment-form" onSubmit={event=>void submit(event)}>
   <MessageSquare size={15} aria-hidden="true"/>
   <input className="onece-shared-comment-name" aria-label="Your name" placeholder="Your name" maxLength={40} value={name} disabled={busy} onChange={event=>setName(event.target.value)}/>
   <input className="onece-shared-comment-body" aria-label={'Comment at '+formatCommentTimeV2(at)} placeholder={'Comment at '+formatCommentTimeV2(at)} maxLength={500} value={body} disabled={busy} onChange={event=>setBody(event.target.value)}/>
   <button type="submit" disabled={busy||!name.trim()||!body.trim()}>{busy?'Posting…':'Post'}</button>
  </form>
  {error&&<p className="onece-shared-comments-note" role="alert">{error}</p>}
 </section>;
}

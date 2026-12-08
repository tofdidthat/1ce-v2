import React,{useEffect,useState} from 'react';
import {LoaderCircle} from 'lucide-react';
import {listSharedCommentsV2,postSharedCommentV2,formatCommentTimeV2,type SharedCommentV2} from './shared-link-v2';

const nameKey='onece:comment-name';
const savedName=()=>{try{return localStorage.getItem(nameKey)||'';}catch{return '';}};
type CommentsState={beatId:string;enabled:boolean;comments:SharedCommentV2[]};

// Comments pinned to a moment of the playing track (T144: shown in the bottom
// player). Visitors comment with a name, no account.
export function useSharedTrackCommentsV2(token:string,beatId:string|null){
 const [state,setState]=useState<CommentsState|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  setState(null);setError('');
  if(!beatId)return;
  const controller=new AbortController();
  listSharedCommentsV2(token,beatId,controller.signal)
   .then(result=>{if(!controller.signal.aborted)setState({beatId,...result});})
   .catch(caught=>{if(!controller.signal.aborted)setError(caught instanceof Error?caught.message:'Unable to load comments');});
  return()=>controller.abort();
 },[token,beatId]);
 const current=state&&state.beatId===beatId?state:null;
 const post=async(comment:{name:string;body:string;at:number})=>{
  if(!beatId)throw Error('Play a track to comment');
  const created=await postSharedCommentV2(token,beatId,comment);
  try{localStorage.setItem(nameKey,comment.name);}catch{/* keep working without remembering the name */}
  setState(previous=>previous&&previous.beatId===beatId?{...previous,comments:[...previous.comments,created].sort((a,b)=>a.at-b.at)}:previous);
  return created;
 };
 return {loading:!current&&!error,enabled:current?.enabled??false,comments:current?.comments??[],error,post};
}

// Body of the player's Comments popup: list (click seeks) and the form that
// pins a comment to the current playback time.
export default function SharedCommentsPanelV2({comments,loading,enabled,error,at,focused,onFocus,onSeek,onPost}:{
 comments:SharedCommentV2[];loading:boolean;enabled:boolean;error:string;at:number;focused:string|null;
 onFocus:(id:string)=>void;onSeek:(seconds:number)=>void;onPost:(comment:{name:string;body:string;at:number})=>Promise<SharedCommentV2>;
}){
 const [name,setName]=useState(savedName);
 const [body,setBody]=useState('');
 const [busy,setBusy]=useState(false);
 const [postError,setPostError]=useState('');
 if(loading)return <p className="onece-queue-empty" role="status"><LoaderCircle size={13} className="onece-shared-spin" aria-hidden="true"/> Loading comments…</p>;
 if(error)return <p className="onece-queue-empty" role="alert">{error}</p>;
 if(!enabled)return <p className="onece-queue-empty">Comments are off for this link.</p>;
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();
  const author=name.trim(),text=body.trim();
  if(!author||!text||busy)return;
  setBusy(true);setPostError('');
  try{const comment=await onPost({name:author,body:text,at});setBody('');onFocus(comment.id);}
  catch(caught){setPostError(caught instanceof Error?caught.message:'Unable to post the comment');}
  finally{setBusy(false);}
 };
 return <>
  {comments.length?<ol className="onece-comment-list">
   {comments.map(comment=><li key={comment.id} className={focused===comment.id?'is-on':''}>
    <button type="button" className="onece-queue-track" onClick={()=>{onFocus(comment.id);onSeek(comment.at);}}
     aria-label={'Play from '+formatCommentTimeV2(comment.at)+', comment by '+comment.name}>
     <span>{formatCommentTimeV2(comment.at)}</span><span><b>{comment.name}</b> {comment.body}</span>
    </button>
   </li>)}
  </ol>:<p className="onece-queue-empty">No comments yet. Add the first one at {formatCommentTimeV2(at)}.</p>}
  <form className="onece-comment-form" onSubmit={event=>void submit(event)}>
   <input aria-label="Your name" placeholder="Your name" maxLength={40} value={name} disabled={busy} onChange={event=>setName(event.target.value)}/>
   <input aria-label={'Comment at '+formatCommentTimeV2(at)} placeholder={'Comment at '+formatCommentTimeV2(at)} maxLength={500} value={body} disabled={busy} onChange={event=>setBody(event.target.value)}/>
   <button type="submit" disabled={busy||!name.trim()||!body.trim()}>{busy?'Posting…':'Post'}</button>
  </form>
  {postError&&<p className="onece-queue-empty" role="alert">{postError}</p>}
 </>;
}

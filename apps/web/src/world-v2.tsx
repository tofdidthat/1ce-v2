import React,{useEffect,useRef,useState} from 'react';
import {Compass,Users,ChevronRight,Heart,MessageCircle,Search,LoaderCircle} from 'lucide-react';
import {getProfileFollowsV2,type FollowedAccountV2} from './profile-follows-v2';
import {profilePictureV2} from './profile-picture-v2';
import {subscribeV2DataChanges,subscribeV2Resume} from './data-refresh-v2';
import ProjectCardV2 from './project-card-v2';
import './world-v2.css';

type WorldTab='for-you'|'following';
type FollowingState={viewerId:number|null;status:'idle'|'loading'|'ready'|'error';users:FollowedAccountV2[];error:string};
type WorldProjectV2={
 owner_id:number;kind:'beat'|'pack';id:string;title:string;cover_file_id:number|null;cover_style?:unknown;
 track_count:number|null;like_count:number;comment_count:number;liked:boolean;
 owner_username:string|null;owner_name:string|null;
};
type WorldSearchV2={profiles:{id:number;username:string|null;name:string|null;has_avatar:boolean;picture:string|null;avatar_updated_at:string|null;public_count:number}[];projects:WorldProjectV2[]};
const EMPTY:FollowingState={viewerId:null,status:'idle',users:[],error:''};
const api=import.meta.env?.VITE_API_URL;
const readJson=async(response:Response)=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Unable to load World');return data;};

// The World feed is the public community surface: newest published beats and
// packs, likes and inline comments. Following remains account-scoped.
export default function WorldV2({userId,onOpenProfile,onOpenProject,active=true,query:barQuery}:{query?:string;userId?:number;onOpenProfile:(identifier:string)=>void;onOpenProject:(project:{ownerId:number;kind:'beat'|'pack';id:string})=>void;active?:boolean}){
 const [tab,setTab]=useState<WorldTab>('for-you');
 const [refresh,setRefresh]=useState(0);
 const [following,setFollowing]=useState<FollowingState>(EMPTY);
 const [feed,setFeed]=useState<WorldProjectV2[]>([]);
 const [feedStatus,setFeedStatus]=useState<'idle'|'loading'|'ready'|'error'>('idle');
 const [feedError,setFeedError]=useState('');
 // T124 draft: options b and c search World from the top bar.
 const [ownQuery,setQuery]=useState('');
 const query=barQuery??ownQuery;
 const [search,setSearch]=useState<WorldSearchV2|null>(null);
 const [searchStatus,setSearchStatus]=useState<'idle'|'loading'|'error'>('idle');
 const [searchError,setSearchError]=useState('');
 const [openComments,setOpenComments]=useState<string|null>(null);
 const [comments,setComments]=useState<Record<string,{id:string;body:string;createdAt:string;author:{username:string|null;name:string|null};canDelete:boolean}[]>>({});
 const [commentText,setCommentText]=useState('');
 const [commentBusy,setCommentBusy]=useState(false);
 const searchTimer=useRef<number|null>(null);
 const viewerId=Number.isSafeInteger(userId)&&Number(userId)>0?Number(userId):null;
 const tabButtons=React.useRef<Array<HTMLButtonElement|null>>([]);
 useEffect(()=>{setFollowing(EMPTY)},[viewerId]);
 const visibleFollowing=following.viewerId===viewerId?following:EMPTY;
 useEffect(()=>{if(!active)return;return subscribeV2DataChanges(['follows'],()=>setRefresh(value=>value+1),viewerId)},[active,viewerId]);
 useEffect(()=>{if(!active)return;return subscribeV2Resume(()=>setRefresh(value=>value+1))},[active,viewerId]);
 useEffect(()=>{
  if(!active||tab!=='following'||!viewerId)return;
  const controller=new AbortController();
  setFollowing(previous=>previous.viewerId===viewerId?previous:{viewerId,status:'loading',users:[],error:''});
  getProfileFollowsV2(viewerId,controller.signal)
   .then(result=>{if(!controller.signal.aborted)setFollowing({viewerId,status:'ready',users:Array.isArray(result.followingUsers)?result.followingUsers:[],error:''});})
   .catch(error=>{
    if(controller.signal.aborted)return;
    const message=error instanceof Error?error.message:'Unable to load following';
    setFollowing(previous=>previous.viewerId===viewerId&&previous.users.length?{...previous,status:'error',error:message}:{viewerId,status:'error',users:[],error:message});
   });
  return()=>controller.abort();
 },[active,tab,viewerId,refresh]);
 useEffect(()=>{
  if(!active||tab!=='for-you'||!api)return;
  const controller=new AbortController();
  setFeedStatus(previous=>previous==='ready'?'ready':'loading');setFeedError('');
  fetch(api+'/api/world/feed',{credentials:'include',cache:'no-store',signal:controller.signal})
   .then(readJson)
   .then(data=>{if(!controller.signal.aborted){setFeed(Array.isArray(data.items)?data.items:[]);setFeedStatus('ready');}})
   .catch(error=>{if(!controller.signal.aborted){setFeedError(error instanceof Error?error.message:'Unable to load World');setFeedStatus('error');}});
  return()=>controller.abort();
 },[active,tab,refresh,viewerId]);
 useEffect(()=>{
  const text=query.trim();
  if(searchTimer.current)window.clearTimeout(searchTimer.current);
  if(!api||text.length<2){setSearch(null);setSearchStatus('idle');setSearchError('');return;}
  setSearchStatus('loading');setSearchError('');
  searchTimer.current=window.setTimeout(()=>{
   fetch(api+'/api/world/search?q='+encodeURIComponent(text),{credentials:'include',cache:'no-store'})
    .then(readJson)
    .then(data=>{setSearch({profiles:Array.isArray(data.profiles)?data.profiles:[],projects:Array.isArray(data.projects)?data.projects:[]});setSearchStatus('idle');})
    .catch(error=>{setSearchError(error instanceof Error?error.message:'Unable to search');setSearchStatus('error');});
  },280);
  return()=>{if(searchTimer.current)window.clearTimeout(searchTimer.current)};
 },[query]);
 const like=async(project:WorldProjectV2)=>{
  if(!api||!viewerId)return;
  const nextLiked=!project.liked;
  setFeed(items=>items.map(item=>item.id===project.id&&item.kind===project.kind&&item.owner_id===project.owner_id
   ?{...item,liked:nextLiked,like_count:Math.max(0,item.like_count+(nextLiked?1:-1))}:item));
  try{
   const data=await readJson(await fetch(api+'/api/world/likes/'+project.owner_id+'/'+project.kind+'/'+project.id,{method:nextLiked?'POST':'DELETE',credentials:'include'}));
   setFeed(items=>items.map(item=>item.id===project.id&&item.kind===project.kind&&item.owner_id===project.owner_id
    ?{...item,liked:Boolean(data.liked),like_count:Number(data.likeCount)||0}:item));
  }catch{
   setFeed(items=>items.map(item=>item.id===project.id&&item.kind===project.kind&&item.owner_id===project.owner_id
    ?{...item,liked:project.liked,like_count:project.like_count}:item));
  }
 };
 const loadComments=async(project:WorldProjectV2)=>{
  const key=project.kind+':'+project.owner_id+':'+project.id;
  if(openComments===key){setOpenComments(null);return;}
  setOpenComments(key);setCommentText('');
  if(comments[key]||!api)return;
  try{
   const data=await readJson(await fetch(api+'/api/world/comments/'+project.owner_id+'/'+project.kind+'/'+project.id,{credentials:'include',cache:'no-store'}));
   setComments(previous=>({...previous,[key]:Array.isArray(data.comments)?data.comments:[]}));
  }catch{}
 };
 const postComment=async(project:WorldProjectV2)=>{
  const key=project.kind+':'+project.owner_id+':'+project.id;
  const body=commentText.trim();
  if(!api||!body||commentBusy)return;
  setCommentBusy(true);
  try{
   const data=await readJson(await fetch(api+'/api/world/comments/'+project.owner_id+'/'+project.kind+'/'+project.id,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({body})}));
   if(data.comment){setComments(previous=>({...previous,[key]:[data.comment,...(previous[key]??[])]}));setCommentText('');setFeed(items=>items.map(item=>item.id===project.id&&item.kind===project.kind&&item.owner_id===project.owner_id?{...item,comment_count:item.comment_count+1}:item));}
  }catch{}
  finally{setCommentBusy(false);}
 };
 const projectCard=(project:WorldProjectV2)=> <div className="onece-world-project" key={project.kind+':'+project.owner_id+':'+project.id}>
  <ProjectCardV2 variant="profile" project={{...project,cover_file_id:project.cover_file_id??null,owner_id:project.owner_id}} ownerId={project.owner_id}
   secondary={(project.owner_username?'@'+project.owner_username:project.owner_name||'Artist')+(project.kind==='pack'?' · '+(project.track_count??0)+' tracks':'')}
   playing={false} onOpen={()=>onOpenProject({ownerId:project.owner_id,kind:project.kind,id:project.id})}/>
  <div className="onece-world-project-actions">
   <button type="button" className={'onece-world-action'+(project.liked?' is-liked':'')} aria-label={(project.liked?'Unlike ':'Like ')+project.title} aria-pressed={project.liked} disabled={!viewerId} onClick={()=>void like(project)}><Heart size={15} fill={project.liked?'currentColor':'none'}/><span>{project.like_count}</span></button>
   <button type="button" className="onece-world-action" aria-label={'Comments on '+project.title} aria-expanded={openComments===project.kind+':'+project.owner_id+':'+project.id} onClick={()=>void loadComments(project)}><MessageCircle size={15}/><span>{project.comment_count}</span></button>
   <button type="button" className="onece-world-action is-profile" onClick={()=>onOpenProfile(project.owner_username||String(project.owner_id))}>@{project.owner_username||project.owner_name||'artist'}</button>
  </div>
  {openComments===project.kind+':'+project.owner_id+':'+project.id&&<div className="onece-world-comments">
   {(comments[project.kind+':'+project.owner_id+':'+project.id]??[]).map(comment=><p key={comment.id}><b>@{comment.author.username||comment.author.name||'1CE'}</b> {comment.body}</p>)}
   {viewerId?<form onSubmit={event=>{event.preventDefault();void postComment(project)}}><input aria-label={'Comment on '+project.title} maxLength={300} value={commentText} onChange={event=>setCommentText(event.target.value)} placeholder="Leave a comment"/><button type="submit" disabled={commentBusy||!commentText.trim()}>Send</button></form>
    :<p className="onece-world-comment-note">Sign in to comment.</p>}
  </div>}
 </div>;
 const searchPanel=search&&<div className="onece-world-search">
  {!!search.profiles.length&&<section><h3>Artists</h3>{search.profiles.map(person=><button type="button" key={person.id} className="onece-world-person" onClick={()=>onOpenProfile(person.username||String(person.id))}>
   <span className="onece-world-avatar">{(person.username||person.name||'1').charAt(0).toUpperCase()}</span>
   <span className="onece-world-person-name"><strong>{person.username?'@'+person.username:person.name||'Artist'}</strong><small>{person.public_count} public</small></span><ChevronRight size={18}/></button>)}</section>}
  {!!search.projects.length&&<section><h3>Beats and packs</h3><div className="onece-world-grid">{search.projects.map(projectCard)}</div></section>}
  {!search.profiles.length&&!search.projects.length&&<p className="onece-world-status">No results.</p>}
 </div>;
 const tabs:{id:WorldTab;label:string}[]=[{id:'for-you',label:'For you'},{id:'following',label:'Following'}];
 return <section className={'onece-world'+(active?'':' onece-world-inactive')} aria-label="World" aria-hidden={active?undefined:true}>
  <div className="onece-world-heading"><h1>World</h1></div>
  <nav className="onece-world-tabs" role="tablist" aria-label="World sections">
   {tabs.map((item,index)=><button
    key={item.id} ref={element=>{tabButtons.current[index]=element;}}
    type="button" role="tab" id={'onece-world-tab-'+item.id}
    aria-controls="onece-world-panel" aria-selected={tab===item.id}
    tabIndex={tab===item.id?0:-1} className={tab===item.id?'is-active':''}
    onClick={()=>setTab(item.id)}
    onKeyDown={event=>{
     const next=event.key==='ArrowRight'?(index+1)%tabs.length:
      event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:
      event.key==='Home'?0:event.key==='End'?tabs.length-1:-1;
     if(next>=0){event.preventDefault();setTab(tabs[next].id);tabButtons.current[next]?.focus();}
    }}>{item.label}</button>)}
  </nav>
  <div className="onece-world-panel" id="onece-world-panel" role="tabpanel" aria-labelledby={'onece-world-tab-'+tab}>
   {tab==='for-you'?
    <section className="onece-world-content" aria-label="For you">
     {barQuery===undefined&&<label className="onece-world-searchbar"><Search size={16} aria-hidden="true"/><input type="search" aria-label="Search World" placeholder="Search artists, beats and packs" value={query} onChange={event=>setQuery(event.target.value)}/>{searchStatus==='loading'&&<LoaderCircle size={15} className="onece-world-spin"/>}</label>}
     {searchError&&<p className="onece-world-status" role="alert">{searchError}</p>}
     {query.trim().length>=2?searchPanel:
      feedStatus==='loading'&&!feed.length?<p className="onece-world-status" role="status">Loading the feed…</p>:
      feedStatus==='error'?<div className="onece-world-status" role="alert">{feedError}<button type="button" onClick={()=>setRefresh(value=>value+1)}>Retry</button></div>:
      feed.length?<div className="onece-world-grid">{feed.map(projectCard)}</div>:
      <div className="onece-world-empty"><Compass size={28} strokeWidth={1.45}/><h3>No public projects yet</h3><p>Published beats and packs from other artists show up here.</p></div>}
    </section>:
    <section className="onece-world-content" aria-label="Following">
     <h2>Following</h2>
     {!viewerId?<div className="onece-world-empty"><Users size={27} strokeWidth={1.45}/><h3>Sign in to see who you follow</h3></div>:
      visibleFollowing.status==='loading'||visibleFollowing.status==='idle'?
       <p className="onece-world-status" role="status">Loading following…</p>:
      visibleFollowing.users.length?
       <>
        {visibleFollowing.status==='error'&&<div className="onece-world-status" role="alert">{visibleFollowing.error}
         <button type="button" onClick={()=>setRefresh(value=>value+1)}>Retry</button>
        </div>}
        <div className="onece-world-people">{visibleFollowing.users.map(person=>{
         const name=person.username||person.name||'Artist';
         const picture=profilePictureV2(person);
         return <button key={person.id} type="button" className="onece-world-person"
          onClick={()=>onOpenProfile(person.username||String(person.id))}
          aria-label={'Open '+name+' profile'}>
          <span className="onece-world-avatar">{picture?<img src={picture} alt="" referrerPolicy="no-referrer"/>:name.charAt(0).toUpperCase()}</span>
          <span className="onece-world-person-name"><strong>{name}</strong><small>Artist</small></span>
          <ChevronRight size={18} aria-hidden="true"/>
         </button>;
        })}</div>
       </>:
      visibleFollowing.status==='error'?
       <div className="onece-world-status" role="alert">{visibleFollowing.error}
        <button type="button" onClick={()=>setRefresh(value=>value+1)}>Retry</button>
       </div>:
       <div className="onece-world-empty"><Users size={27} strokeWidth={1.45}/>
        <h3>No artists followed yet</h3>
        <p>When you follow someone, their profile will show up here.</p>
       </div>}
    </section>}
  </div>
 </section>;
}

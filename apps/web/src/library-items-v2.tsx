// 1CE v2 private library. Never requests v1 data.
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Play,Pause,SkipBack,SkipForward,Shuffle,Repeat,Repeat1,ListMusic,Volume2,VolumeX,X,Music2,ChevronLeft,Bookmark,Eye,EyeOff,ListPlus,FolderPlus,Pencil,Image as ImageIcon,Download,Layers,Trash2,ChevronRight,Link2,Search,Inbox,Folder} from 'lucide-react';
import './library-items-v2.css';
import {usePackDetailMetadataV2,useProjectAuthorV2} from './pack-detail-metadata-v2';
import PlayerDockV2 from './player-dock-v2';
import {PlayerPreviewV2} from './player-preview-v2';
import {loadWaveform,useWaveform} from './player-waveform-v2';
import {subscribeV2DataChanges,subscribeV2Resume} from './data-refresh-v2';
import useProjectFlagsV2 from './project-flags-v2';
import ProjectContextMenuV2 from './project-context-menu-v2';
import SingleBeatDetailV2 from './single-beat-detail-v2';
import ProjectCoverV2,{useProjectCoverUrlV2,useRecordDiscColorV2} from './project-cover-v2';
import ProjectCardV2 from './project-card-v2';
import CopyLinkIconV2 from './copy-link-icon-v2';
import type {PackImportV2} from './library-upload-v1';
import {normalizeLibraryProjectsV2,type LibraryBeatV2,type LibraryPackV2,type LibraryProjectsV2} from './project-read-v2';
import {fetchLibraryHomePayloadV2,fetchLibraryPackTracksV2} from './library-home-api-v2';
import {savedProjectKeyV2} from './project-identity-v2';
import {createProjectShareLinkV2} from './project-requests-v2';
import {fetchPlayableProjectV2,publicProjectLinkV2,downloadAuthorizedMp3V2} from './public-project-actions-v2';
import {downloadOwnedProjectV2,downloadOwnedSelectionV2} from './owner-download-v2';
import {useHomeMultiSelectionV2,type HomeSelectionProjectV2,type MultiActionV2} from './home-multi-selection-v2';
import {appendDistinctQueueV2,upcomingQueueV2,queueTrackKeyV2,nextQueueTrackV2,nextPreviewQueueTrackV2,tracksFromPlayableProjectV2,type PlaybackQueueTrackV2} from './playback-queue-v2';
import ProjectActionDialogV2,{type ContextProject,type ProjectAction,type ChangedProject} from './project-action-dialog-v2';
import ProjectEditDialogV2,{type EditProjectV2,type EditResultV2} from './project-edit-dialog-v2';
import SharePanelV2,{type ShareProjectV2} from './share-panel-v2';
import FolderPickerV2,{type FolderTargetV2} from './folder-picker-v2';
import FolderPortalDialogV2 from './folder-portal-dialog-v2';
import BeatVersionsV2,{isVersionAudioFileV2,type VersionBeatV2} from './beat-versions-v2';
import BeatWaveToolsV2,{useAudioLoopV2,type AudioLoopV2} from './beat-wave-tools-v2';
import {findOwnProjectV2,OwnedPackCacheV2} from './owned-pack-cache-v2';
import {addFilesToOwnedPack,isAudioFileDrag} from './pack-drop-upload-v2';
import PackTrackListV2 from './pack-track-list-v2';
import {movePackTrackV2,savePackTrackOrderV2,syncPackPlaybackOrderV2} from './pack-track-order-v2';
import {notifyV2DataChanged} from './data-refresh-v2';
const api=import.meta.env.VITE_API_URL;
const recordTurnSeconds=75;
type BeatItem = LibraryBeatV2;
type PackItem = LibraryPackV2;
type LibraryData = LibraryProjectsV2;
/** Case- and accent-insensitive key for the Home search. */
export const homeSearchKeyV2=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export default function LibraryItemsV2({onUpload,onPlayerVisibility,onPlaybackChange,userId,viewerName,active=true,packImport,playRequest,queueRequest,openRequest,profileRouteKey=null,onProfilePackVisibility,onHomePackVisibility,activeFolder:folderProp,onActiveFolder,onFolders,navDraft,homeQuery:barQuery,onHomeQuery}:{navDraft?:'a'|'b'|'c';homeQuery?:string;onHomeQuery?:(value:string)=>void;onUpload:()=>void;onPlayerVisibility?:(visible:boolean)=>void;onPlaybackChange?:(state:{ownerId:number;kind:'beat'|'pack';id:string;playing:boolean;trackOwnerId:number;trackId:string}|null)=>void;userId?:number;viewerName?:string;active?:boolean;packImport?:PackImportV2|null;playRequest?:{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null;queueRequest?:{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null;openRequest?:{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null;profileRouteKey?:string|null;onProfilePackVisibility?:(visible:boolean)=>void;onHomePackVisibility?:(visible:boolean)=>void;activeFolder?:string|null;onActiveFolder?:(id:string|null)=>void;onFolders?:(folders:{id:string;title:string;count:number}[])=>void}){
 const [data,setData]=useState<LibraryData>({beats:[],packs:[]});
 const [loadedViewerId,setLoadedViewerId]=useState<number|null>(null);
 const [libraryRevision,setLibraryRevision]=useState(0);
 const ownPackCache=useRef(new OwnedPackCacheV2<BeatItem[]>());
 ownPackCache.current.setViewer(userId);
 const lastLibraryFetch=useRef(0);
 const wasActive=useRef(active);
 useEffect(()=>subscribeV2DataChanges(['library'],()=>{ownPackCache.current.clear();setLibraryRevision(v=>v+1)},userId),[userId]);
 useEffect(()=>subscribeV2Resume(()=>{
  ownPackCache.current.clear();
  if(!active)return;
  if(Date.now()-lastLibraryFetch.current>3000)setLibraryRevision(v=>v+1);
 }),[active,userId]);
 // Opening Library after browsing other screens must revalidate, even when
 // the tab never lost focus. Suppress an extra fetch right after Upload.
 useEffect(()=>{
  if(active&&!wasActive.current){
   if(Date.now()-lastLibraryFetch.current>1500)setLibraryRevision(v=>v+1);
  }
  wasActive.current=active;
 },[active]);
 const [loading,setLoading]=useState(true);
 const [current,setCurrent]=useState<PlaybackQueueTrackV2|null>(null);
 const currentRef=useRef<PlaybackQueueTrackV2|null>(null);
 currentRef.current=current;
 const [openedPack,setOpenedPack]=useState<PackItem|null>(null);
 const [openedTracks,setOpenedTracks]=useState<BeatItem[]>([]);
 const appliedImport=useRef<PackImportV2|null>(null);
 const [packCopyStatus,setPackCopyStatus]=useState<{packId:string;message:string}|null>(null);
 const [packLoading,setPackLoading]=useState(false);
 const [packError,setPackError]=useState('');
 const packMetadata=usePackDetailMetadataV2(active||profileRouteKey!==null?openedPack:null,openedTracks,packLoading||Boolean(packError),userId,viewerName);
 const packRequest=useRef<AbortController|null>(null);
 const [packDragging,setPackDragging]=useState(false);
 const [packUploading,setPackUploading]=useState(false);
 const [packUploadProgress,setPackUploadProgress]=useState('');
 const [packUploadError,setPackUploadError]=useState('');
 const packUploadRef=useRef<AbortController|null>(null);
 const packFileInput=useRef<HTMLInputElement|null>(null);
 useEffect(()=>()=>packUploadRef.current?.abort(),[userId]);
 useEffect(()=>()=>packRequest.current?.abort(),[]);
 const [openedBeat,setOpenedBeat]=useState<BeatItem|null>(null);
 // Home owns one project-detail state, reused for Home, Catalog and Saves.
 const [detailOrigin,setDetailOrigin]=useState<'home'|'profile'|null>(null);
 const detailRequest=useRef<AbortController|null>(null);
 const [detailPending,setDetailPending]=useState(false);
 const [detailError,setDetailError]=useState('');
 const [contextBeat,setContextBeat]=useState<{beat:BeatItem;x:number;y:number;packId?:string}|null>(null);
 const [contextPack,setContextPack]=useState<{pack:PackItem;x:number;y:number}|null>(null);
 const [actionDialog,setActionDialog]=useState<{project:ContextProject;action:ProjectAction}|null>(null);
 const [editProject,setEditProject]=useState<EditProjectV2|null>(null);
 const [shareProject,setShareProject]=useState<ShareProjectV2|null>(null);
 const [folderPicker,setFolderPicker]=useState<FolderTargetV2|null>(null);
 const [portalFolder,setPortalFolder]=useState<{id:string;title:string}|null>(null);
 const [versionBeat,setVersionBeat]=useState<VersionBeatV2|null>(null);
 // The workspace sidebar can own the folder filter (T121); Home alone keeps its own.
 const [ownFolder,setOwnFolder]=useState<string|null>(null);
 const activeFolder=folderProp!==undefined?folderProp:ownFolder;
 const setActiveFolder=onActiveFolder??setOwnFolder;
 // T124 draft: options b and c own the Home search in the top bar.
 const [ownHomeQuery,setOwnHomeQuery]=useState('');
 const homeQuery=barQuery??ownHomeQuery;
 const setHomeQuery=onHomeQuery??setOwnHomeQuery;
 const barSearch=navDraft==='b'||navDraft==='c';
 const homeSearch=useRef<HTMLInputElement|null>(null);
 const [folderForm,setFolderForm]=useState(false);
 const [folderName,setFolderName]=useState('');
 const [folderBusy,setFolderBusy]=useState(false);
 // A hidden, persistent Library must not retain another viewer's open metadata panels.
 useEffect(()=>{
  packRequest.current?.abort();
  setOpenedPack(null);setOpenedTracks([]);setOpenedBeat(null);
  setContextBeat(null);setContextPack(null);setActionDialog(null);
  setEditProject(null);setShareProject(null);
  setFolderPicker(null);setPortalFolder(null);setActiveFolder(null);setHomeQuery('');
  setVersionBeat(null);
  detailRequest.current?.abort();setDetailOrigin(null);setDetailPending(false);setDetailError('');
  // Account switching must clear old private audio and queue state.
  audioRef.current?.pause();setCurrent(null);setQueue([]);setPlaying(false);
  setActivePackId(null);setPopup(null);setPlayerError('');
 },[userId]);
 const showProjectAction=(action:ProjectAction,project:ContextProject)=>{
  setContextBeat(null);setContextPack(null);
  if(action==='edit'){setEditProject({kind:project.kind,id:project.id,title:project.title,cover_file_id:project.cover_file_id??null,cover_style:project.cover_style,author:project.author??null});return;}
  if(action==='share'){setShareProject({kind:project.kind,id:project.id,title:project.title});return;}
  if(action==='folder'){setFolderPicker({kind:project.kind,id:project.id,title:project.title});return;}
  if(action==='versions'){setVersionBeat({id:project.id,title:project.title});return;}
  setActionDialog({action,project});
 };
 const onProjectChanged=(change:ChangedProject)=>{
  ownPackCache.current.clear();
  const {source,action}=change;
  if(action==='delete'){
   if(source.kind==='beat'){
    setOpenedBeat(previous=>previous?.id===source.id?null:previous);
    setOpenedTracks(previous=>previous.filter(item=>item.id!==source.id));
    setQueue(previous=>previous.filter(item=>!(item.id===source.id&&item.owner_id===userId)));
    if(current?.id===source.id&&current?.owner_id===userId){
     audioRef.current?.pause();setCurrent(null);setPlaying(false);setDuration(0);setElapsed(0);
    }
   }else{
    setOpenedPack(previous=>previous?.id===source.id?null:previous);
    if(activePackId===source.id)setActivePackId(null);
   }
  }else if(action==='rename'){
   if(source.kind==='beat'){
    setCurrent(previous=>previous?.id===source.id&&previous.owner_id===userId?{...previous,title:change.title!}:previous);
    setQueue(previous=>previous.map(item=>item.id===source.id&&item.owner_id===userId?{...item,title:change.title!}:item));
    setOpenedBeat(previous=>previous?.id===source.id?{...previous,title:change.title!}:previous);
    setOpenedTracks(previous=>previous.map(item=>item.id===source.id?{...item,title:change.title!}:item));
   }else{
    setOpenedPack(previous=>previous?.id===source.id?{...previous,title:change.title!}:previous);
   }
  }else if(action==='cover'){
   if(source.kind==='beat'){
    setCurrent(previous=>previous?.id===source.id&&previous.owner_id===userId?{...previous,cover_file_id:change.coverFileId!}:previous);
    setQueue(previous=>previous.map(item=>item.id===source.id&&item.owner_id===userId?{...item,cover_file_id:change.coverFileId!}:item));
    setOpenedBeat(previous=>previous?.id===source.id?{...previous,cover_file_id:change.coverFileId!}:previous);
    setOpenedTracks(previous=>previous.map(item=>item.id===source.id?{...item,cover_file_id:change.coverFileId!}:item));
   }else{
    setOpenedPack(previous=>previous?.id===source.id?{...previous,cover_file_id:change.coverFileId!}:previous);
    setCurrent(previous=>previous?.queue_pack_id===source.id&&previous.owner_id===userId?{...previous,queue_pack_cover_file_id:change.coverFileId!}:previous);
    setQueue(previous=>previous.map(item=>item.queue_pack_id===source.id&&item.owner_id===userId?{...item,queue_pack_cover_file_id:change.coverFileId!}:item));
   }
  }
  setActionDialog(null);
 };
 const onProjectEdited=(source:EditProjectV2,result:EditResultV2)=>{
  ownPackCache.current.clear();
  const {title,coverFileId,coverStyle}=result;
  if(source.kind==='beat'){
   setCurrent(previous=>previous?.id===source.id&&previous.owner_id===userId?{...previous,title,cover_file_id:coverFileId,cover_style:coverStyle}:previous);
   setQueue(previous=>previous.map(item=>item.id===source.id&&item.owner_id===userId?{...item,title,cover_file_id:coverFileId,cover_style:coverStyle}:item));
   setOpenedBeat(previous=>previous?.id===source.id?{...previous,title,cover_file_id:coverFileId,cover_style:coverStyle}:previous);
   setOpenedTracks(previous=>previous.map(item=>item.id===source.id?{...item,title,cover_file_id:coverFileId,cover_style:coverStyle}:item));
  }else{
   setOpenedPack(previous=>previous?.id===source.id?{...previous,title,cover_file_id:coverFileId,cover_style:coverStyle}:previous);
   setCurrent(previous=>previous?.queue_pack_id===source.id&&previous.owner_id===userId?{...previous,queue_pack_cover_file_id:coverFileId}:previous);
   setQueue(previous=>previous.map(item=>item.queue_pack_id===source.id&&item.owner_id===userId?{...item,queue_pack_cover_file_id:coverFileId}:item));
  }
  setEditProject(null);
 };
 const showBeatMenu=(event:React.MouseEvent,beat:BeatItem,packId?:string)=>{
  event.preventDefault();event.stopPropagation();
  setContextPack(null);
  setContextBeat({beat,x:event.clientX,y:event.clientY,packId});
 };
 const showPackMenu=(event:React.MouseEvent,pack:PackItem)=>{
  event.preventDefault();event.stopPropagation();
  setContextBeat(null);
  setContextPack({pack,x:event.clientX,y:event.clientY});
 };
 useEffect(()=>{
  if(!contextBeat&&!contextPack)return;
  const dismiss=()=>{setContextBeat(null);setContextPack(null)};
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape')dismiss()};
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('keydown',key);
  window.addEventListener('scroll',dismiss,true);
  window.addEventListener('resize',dismiss);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',key);window.removeEventListener('scroll',dismiss,true);window.removeEventListener('resize',dismiss)};
 },[contextBeat,contextPack]);

 const {published,saved,status:flagsStatus,error:flagsError,refresh:retryFlags,toggleSaved,togglePublished}=useProjectFlagsV2();
 const savedBeatIds=useMemo(()=>new Set([...saved].filter(key=>key.startsWith(userId+':beat:')).map(key=>key.slice((userId+':beat:').length))),[saved,userId]);
 const savedPackIds=useMemo(()=>new Set([...saved].filter(key=>key.startsWith(userId+':pack:')).map(key=>key.slice((userId+':pack:').length))),[saved,userId]);
 const [actionError,setActionError]=useState('');
 const [downloadBusy,setDownloadBusy]=useState(false);
 const downloadAbort=useRef<AbortController|null>(null);
 useEffect(()=>()=>downloadAbort.current?.abort(),[]);
 useEffect(()=>()=>downloadAbort.current?.abort(),[userId]);
 const downloadOwnerProject=async(project:{kind:'beat'|'pack';id:string;title:string})=>{
  if(downloadBusy)return;
  setContextBeat(null);setContextPack(null);setActionError('');setDownloadBusy(true);
  const controller=new AbortController();downloadAbort.current=controller;
  try{await downloadOwnedProjectV2(project,controller.signal)}
  catch(caught){if(!controller.signal.aborted)setActionError(caught instanceof Error?caught.message:'Unable to download project')}
  finally{if(downloadAbort.current===controller){downloadAbort.current=null;setDownloadBusy(false)}};
 };
 const downloadContextBeat=async(beat:BeatItem)=>{
  if(beat.owner_id===userId){await downloadOwnerProject({kind:'beat',id:beat.id,title:beat.title});return;}
  if(downloadBusy)return;
  setContextBeat(null);setActionError('');setDownloadBusy(true);
  const controller=new AbortController();downloadAbort.current=controller;
  try{
   const manifest=await fetchPlayableProjectV2(beat.owner_id,'beat',beat.id,controller.signal);
   if(controller.signal.aborted)return;
   if(!manifest.tracks.length)throw Error('This beat has no audio file');
   await downloadAuthorizedMp3V2(manifest.tracks[0],controller.signal);
  }catch(error){if(!controller.signal.aborted)setActionError(error instanceof Error?error.message:'Unable to download MP3');}
  finally{if(downloadAbort.current===controller){downloadAbort.current=null;setDownloadBusy(false);}}
 };
 const saveContextBeat=async(beat:BeatItem)=>{
  setContextBeat(null);
  if(!userId){window.location.assign('/login');return;}
  try{await toggleSaved(beat.owner_id,'beat',beat.id);}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to save');}
 };
 const shareContextBeat=async(beat:BeatItem)=>{
  if(beat.owner_id===userId){await copyProjectLink('beat',beat.id);return;}
  setContextBeat(null);
  try{await navigator.clipboard.writeText(publicProjectLinkV2(window.location.origin,beat.owner_id,'beat',beat.id));}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to copy link');}
 };
 const publicationKey=(kind:'beat'|'pack',id:string)=>kind+':'+id;
 const togglePublish=async(kind:'beat'|'pack',id:string)=>{
  setContextBeat(null);setContextPack(null);setActionError('');
  try{await togglePublished(kind,id)}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to update publication')}
 };
 const copyProjectLink=async(kind:'beat'|'pack',id:string,onError=setActionError)=>{
  setContextBeat(null);setContextPack(null);setActionError('');
  try{
   const url=await createProjectShareLinkV2(kind,id);
   await navigator.clipboard.writeText(url);
   return true;
  }catch(e){onError(e instanceof Error?e.message:'Unable to copy link')}
  return false;
 };
 const copyOpenedPackLink=async(pack:PackItem)=>{
  setPackCopyStatus(null);
  const showStatus=(message:string)=>setPackCopyStatus({packId:pack.id,message});
  const showCopyError=()=>showStatus('Could not copy the pack link');
  if(pack.owner_id===userId){
   if(await copyProjectLink('pack',pack.id,showCopyError))showStatus('Link copied');
   return;
  }
  setActionError('');
  try{
   await navigator.clipboard.writeText(publicProjectLinkV2(window.location.origin,pack.owner_id,'pack',pack.id));
   showStatus('Link copied');
  }catch{showCopyError()}
 };
 const toggleSavedProject=async(kind:'beat'|'pack',id:string)=>{
  if(!userId){setActionError('Sign in to save public projects');return;}
  setActionError('');
  try{await toggleSaved(userId,kind,id)}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to save')}
 };
 const openPack=async(pack:PackItem)=>{
  packUploadRef.current?.abort();setPackDragging(false);setPackUploadError('');
  setDetailOrigin('home');setOpenedBeat(null);setDetailPending(false);setDetailError('');
  packRequest.current?.abort();
  const controller=new AbortController();
  packRequest.current=controller;
  const cached=ownPackCache.current.get(userId,pack.owner_id,pack.id);
  const generation=ownPackCache.current.token();
  setOpenedPack(pack);setOpenedTracks(cached??[]);setPackError('');setPackLoading(cached===undefined);
  try{
   const tracks=await fetchLibraryPackTracksV2(pack,controller.signal,'Unable to load pack');
   if(!controller.signal.aborted&&generation===ownPackCache.current.token()){ownPackCache.current.put(userId,pack.owner_id,pack.id,tracks,generation);setOpenedTracks(tracks)}
  }catch(e){if(!controller.signal.aborted){setOpenedTracks([]);setPackError(e instanceof Error?e.message:'Unable to load pack')}}
  finally{if(!controller.signal.aborted)setPackLoading(false)}
 };
 useEffect(()=>{
  if(!openedBeat||actionDialog)return;
  const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpenedBeat(null)};
  document.addEventListener('keydown',close);
  return()=>document.removeEventListener('keydown',close);
 },[openedBeat,actionDialog]);

 const waveBars=useWaveform(current?.audio_file_id??null,current?.owner_id??userId??null,userId);
 const [queue,setQueue]=useState<PlaybackQueueTrackV2[]>([]);
 const [playing,setPlaying]=useState(false);
 const [activePackId,setActivePackId]=useState<string|null>(null);
 const [elapsed,setElapsed]=useState(0);
 const [duration,setDuration]=useState(0);
 const [playerError,setPlayerError]=useState('');
 const [popup,setPopup]=useState<'queue'|'volume'|null>(null);
 const playerDock=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(popup!=='volume')return;
  const closeOutside=(event:PointerEvent)=>{
   if(event.target instanceof Node&&!playerDock.current?.contains(event.target))setPopup(mode=>mode==='volume'?null:mode);
  };
  document.addEventListener('pointerdown',closeOutside,true);
  return()=>document.removeEventListener('pointerdown',closeOutside,true);
 },[popup]);
 const [volume,setVolume]=useState(1);
 const [muted,setMuted]=useState(false);
 const [shuffle,setShuffle]=useState(false);
 const [repeat,setRepeat]=useState<'off'|'all'|'one'>('off');
 const [preview,setPreview]=useState(false);
 const [previewClock]=useState(()=>new PlayerPreviewV2());
 const coverUrl=useProjectCoverUrlV2(current?.owner_id??userId??null,current?.cover_file_id??null);
 // A pack's disc must use its own cover, not the currently playing member's
 // independent artwork. Explicit null means a coverless pack (neutral hue).
 const dockPackCoverUrl=useProjectCoverUrlV2(activePackId?current?.owner_id:null,activePackId?current?.queue_pack_cover_file_id:null);
 const dockDiscColor=useRecordDiscColorV2(activePackId?dockPackCoverUrl:coverUrl);
 const currentTrackKey=current?queueTrackKeyV2(current):null;
 const lastTrackKey=useRef(currentTrackKey);
 useLayoutEffect(()=>{
  if(lastTrackKey.current===currentTrackKey)return;
  lastTrackKey.current=currentTrackKey;
  if(!openedBeat||!current||queueTrackKeyV2(openedBeat)===currentTrackKey)return;
  if(detailOrigin==='profile'&&openRequest?.kind==='beat'){
   detailRequest.current?.abort();setDetailPending(false);setDetailError('');
  }
  setOpenedBeat(current);setActionError('');
 },[current,currentTrackKey,openedBeat,detailOrigin,openRequest?.kind]);
 const openedIsCurrent=Boolean(openedBeat&&current&&queueTrackKeyV2(openedBeat)===queueTrackKeyV2(current));
 const openedCoverUrl=useProjectCoverUrlV2(openedIsCurrent?null:openedBeat?.owner_id,openedIsCurrent?null:openedBeat?.cover_file_id);
 useEffect(()=>{if(audioRef.current){audioRef.current.volume=volume;audioRef.current.muted=muted}},[volume,muted,current?.id]);
 useEffect(()=>{if(!popup)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setPopup(null)};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[popup]);
 const audioRef=useRef<HTMLAudioElement|null>(null);
 // T121: A-B loop of the playing track (set on the beat's waveform). A new track clears it.
 const [audioLoop,setAudioLoop]=useState<AudioLoopV2|null>(null);
 useEffect(()=>{setAudioLoop(previous=>previous&&previous.key!==currentTrackKey?null:previous)},[currentTrackKey]);
 useAudioLoopV2(audioRef,audioLoop,currentTrackKey);
 const playerSurfaces=useRef<HTMLDivElement|null>(null);
 useLayoutEffect(()=>{
  const audio=audioRef.current;
  const surfaces=playerSurfaces.current;
  if(!audio||!surfaces)return;
  let frame=0;
  // Single source of rotation for the dock, beat detail, Home and Profile cards.
  // All views read the same angle from the actual HTMLAudioElement.currentTime.
  const paint=()=>{
   const angle=((audio.currentTime%recordTurnSeconds)*360/recordTurnSeconds)+'deg';
   surfaces.style.setProperty('--v2-record-rotation',angle);
   document.documentElement.style.setProperty('--v2-record-rotation',angle);
  };
  const tick=()=>{paint();frame=requestAnimationFrame(tick);};
  paint();
  if(playing)frame=requestAnimationFrame(tick);
  audio.addEventListener('timeupdate',paint);
  return()=>{cancelAnimationFrame(frame);audio.removeEventListener('timeupdate',paint);document.documentElement.style.removeProperty('--v2-record-rotation');};
 },[current?.owner_id,current?.id,current?.audio_file_id,playing]);
 const preparedTrack=useRef<string|null>(null);
 useEffect(()=>{onPlayerVisibility?.(Boolean(current));return ()=>onPlayerVisibility?.(false)},[Boolean(current),onPlayerVisibility]);
 useEffect(()=>{
  if(!openedBeat||current)return;
  const track={...openedBeat,queue_pack_id:null};
  preparedTrack.current=queueTrackKeyV2(track);
  setPlayerError('');setQueue([track]);setCurrent(track);
 },[openedBeat,current]);
 useEffect(()=>{
  previewClock.resetTrack();
  const audio=audioRef.current;
  if(!audio||!current){preparedTrack.current=null;return;}
  audio.load();
  if(preparedTrack.current===queueTrackKeyV2(current))return;
  preparedTrack.current=null;
  audio.play().then(()=>setPlaying(true)).catch(()=>{setPlaying(false);setPlayerError('Unable to play audio')});
 },[current?.owner_id,current?.id,current?.audio_file_id,previewClock]);
 const toggle=()=>{const a=audioRef.current;if(!a)return;if(a.paused)a.play().then(()=>setPlaying(true)).catch(()=>setPlayerError('Unable to play audio'));else{a.pause();setPlaying(false)}};
 const choose=(beat:BeatItem,list:BeatItem[],packId:string|null=null,packCoverId:number|null=null)=>{
  const tracks:PlaybackQueueTrackV2[]=list.map(item=>({...item,queue_pack_id:packId,queue_pack_cover_file_id:packId?packCoverId:null}));
  const selected=tracks.find(item=>item.id===beat.id&&item.owner_id===beat.owner_id)||{...beat,queue_pack_id:packId,queue_pack_cover_file_id:packId?packCoverId:null};
  setPlayerError('');
  if(current?.id===selected.id&&current?.owner_id===selected.owner_id&&activePackId===packId){toggle();return;}
  setActivePackId(packId);setQueue(appendDistinctQueueV2([],tracks));setCurrent(selected);
  if(preparedTrack.current===queueTrackKeyV2(selected)&&current?.audio_file_id===selected.audio_file_id){
   if(audioRef.current?.paused)toggle();
   return;
  }
  setElapsed(0);setDuration(0);
 };
 const addToQueue=(beat:BeatItem)=>{
  if(!current){choose(beat,[beat])}
  else setQueue(previous=>appendDistinctQueueV2(previous,[{...beat,queue_pack_id:null}]));
  setContextBeat(null);
 };
 const advance=(selectNext:typeof nextQueueTrackV2)=>{
  if(!current)return;
  const target=selectNext(queue,current,repeat,shuffle);
  if(!target){
   previewClock.resetTrack();
   if(audioRef.current?.ended)setPlaying(false);
   return;
  }
  if(!previewClock.claimTransition())return;
  if(queueTrackKeyV2(target)===queueTrackKeyV2(current)){
   const audio=audioRef.current;
   if(audio){audio.currentTime=0;setElapsed(0);audio.play().catch(()=>{});}
   previewClock.resetTrack();
   return;
  }
  setCurrent(target);setActivePackId(target.queue_pack_id??null);setElapsed(0);
 };
 const next=()=>advance(nextQueueTrackV2);
 const advanceAutomatically=()=>advance(preview?nextPreviewQueueTrackV2:nextQueueTrackV2);
 const previous=()=>{if(!current)return;const index=queue.findIndex(b=>b.id===current.id&&b.owner_id===current.owner_id);if(index>0){setCurrent(queue[index-1]);setActivePackId(queue[index-1].queue_pack_id??null);setElapsed(0)}else if(audioRef.current){previewClock.resetTrack();audioRef.current.currentTime=0}};
 const canCountPreview=(audio:HTMLAudioElement)=>!audio.paused&&!audio.ended&&!audio.seeking&&audio.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA;
 const togglePreview=()=>{
  const audio=audioRef.current;
  previewClock.setEnabled(!preview,audio&&canCountPreview(audio)?audio.currentTime:null);
  setPreview(!preview);
 };
 const countPreview=(audio:HTMLAudioElement)=>{
  setElapsed(audio.currentTime);
  if(canCountPreview(audio)&&previewClock.sample(audio.currentTime))advanceAutomatically();
 };
 const playPack=async(p:PackItem)=>{if(activePackId===p.id&&current?.owner_id===p.owner_id){toggle();return;}try{setPlayerError('');const project=await fetchPlayableProjectV2(p.owner_id,'pack',p.id);const beats=tracksFromPlayableProjectV2(project);if(!beats.length)throw Error('Pack has no playable beats');choose(beats[0],beats,p.id,project.cover_file_id)}catch(e){setPlayerError(e instanceof Error?e.message:'Unable to load pack')}};

 // A Profile/Catalog/Saves play request resolves the original owner's project.
 // The owner-only Library list must never be used for cross-user playback.
 useEffect(()=>{
  if(!playRequest||!api)return;
  const {ownerId,kind,id}=playRequest;
  const sameProject=!!current&&current.owner_id===ownerId&&
   (kind==='pack'?activePackId===id:activePackId===null&&current.id===id);
  if(sameProject){toggle();return;}
  const controller=new AbortController();
  setPlayerError('');
  void (async()=>{
   try{
    // Home and Profile share the validated, server-authorized playback manifest.
    const project=await fetchPlayableProjectV2(ownerId,kind,id,controller.signal);
    const tracks=tracksFromPlayableProjectV2(project);
    if(!tracks.length)throw Error('Project has no playable audio');
    if(!controller.signal.aborted)choose(tracks[0],tracks,kind==='pack'?id:null,project.cover_file_id);
   }catch(error){if(!controller.signal.aborted)setPlayerError(error instanceof Error?error.message:'Unable to play this project');}
  })();
  return()=>controller.abort();
 },[playRequest?.nonce]);
 // Queue-only requests never replace the playing track. Playback manifests
 // remain server-authorized; packs append their member beats in original order.
 useEffect(()=>{
  if(!queueRequest)return;
  const controller=new AbortController();
  const {ownerId,kind,id}=queueRequest;
  setPlayerError('');
  void (async()=>{
   try{
    const project=await fetchPlayableProjectV2(ownerId,kind,id,controller.signal);
    const tracks=tracksFromPlayableProjectV2(project).map(beat=>({...beat,queue_pack_id:kind==='pack'?id:null,queue_pack_cover_file_id:kind==='pack'?project.cover_file_id:null}));
    if(!tracks.length)throw Error('No playable tracks to queue');
    if(controller.signal.aborted)return;
    if(!currentRef.current){choose(tracks[0],tracks,kind==='pack'?id:null,project.cover_file_id);}
    else setQueue(previous=>appendDistinctQueueV2(previous,tracks));
   }catch(error){
    if(!controller.signal.aborted)setPlayerError(error instanceof Error?error.message:'Unable to add to queue');
   }
  })();
  return()=>controller.abort();
 },[queueRequest?.nonce]);
 // Opening a profile card resolves the original project under API authorization.
 useEffect(()=>{
  if(!openRequest||profileRouteKey===null)return;
  const {ownerId,kind,id}=openRequest,controller=new AbortController();
  detailRequest.current?.abort();detailRequest.current=controller;
  packRequest.current?.abort();setContextBeat(null);setContextPack(null);
  const own=Boolean(userId&&ownerId===userId&&loadedViewerId===userId);
  const ownBeat=kind==='beat'?findOwnProjectV2(userId,loadedViewerId,ownerId,id,data.beats):undefined;
  const ownPack=kind==='pack'?findOwnProjectV2(userId,loadedViewerId,ownerId,id,data.packs):undefined;
  const cachedTracks=ownPack?ownPackCache.current.get(userId,ownerId,id):undefined;
  const generation=ownPackCache.current.token();
  setOpenedBeat(ownBeat??null);setOpenedPack(cachedTracks!==undefined?ownPack??null:null);setOpenedTracks(cachedTracks??[]);
  setDetailOrigin('profile');setDetailPending(!ownBeat&&cachedTracks===undefined);setDetailError('');
  void (async()=>{
   try{
    const project=await fetchPlayableProjectV2(ownerId,kind,id,controller.signal);
    const tracks=tracksFromPlayableProjectV2(project);
    if(controller.signal.aborted)return;
    if(own&&generation!==ownPackCache.current.token()){
     setOpenedBeat(null);setOpenedPack(null);setOpenedTracks([]);
     setDetailError('Project changed. Please open it again.');return;
    }
    if(kind==='beat'){
     if(tracks.length!==1)throw Error('Invalid beat detail');
     setOpenedBeat(tracks[0]);
    }else{
     setOpenedPack({ownerId,projectId:id,kind:'pack',id,owner_id:ownerId,title:project.title,
      cover_file_id:project.cover_file_id,track_count:tracks.length,created_at:''});
     setOpenedTracks(tracks);
     if(own)ownPackCache.current.put(userId,ownerId,id,tracks,generation);
    }
   }catch(error){
    if(!controller.signal.aborted){setOpenedBeat(null);setOpenedPack(null);setOpenedTracks([]);setDetailError(error instanceof Error?error.message:'Unable to open project')}
   }finally{if(!controller.signal.aborted)setDetailPending(false);}
  })();
  return()=>controller.abort();
 },[openRequest?.nonce]);
 useEffect(()=>{
  // Route/profile changes close stale details; they never reset the global player.
  detailRequest.current?.abort();packRequest.current?.abort();packUploadRef.current?.abort();setPackDragging(false);
  setOpenedBeat(null);setOpenedPack(null);setOpenedTracks([]);
  setDetailOrigin(null);setDetailPending(false);setDetailError('');
 },[profileRouteKey]);
 useEffect(()=>{
  if(!active||!packImport||packImport.pack.owner_id!==userId||appliedImport.current===packImport)return;
  const firstUpdate=appliedImport.current?.pack.id!==packImport.pack.id;
  appliedImport.current=packImport;
  if(!firstUpdate&&openedPack?.id!==packImport.pack.id)return;
  packRequest.current?.abort();detailRequest.current?.abort();
  setDetailOrigin('home');setDetailPending(false);setDetailError('');setOpenedBeat(null);
  setOpenedPack(packImport.pack);setOpenedTracks(packImport.tracks);setPackLoading(false);setPackError('');
  if(firstUpdate){setPackUploadError('');setPackDragging(false)}
 },[active,packImport,openedPack?.id,userId]);
 useEffect(()=>setPackCopyStatus(null),[openedPack?.id,userId]);
 useEffect(()=>{
  if(!current){onPlaybackChange?.(null);return;}
  onPlaybackChange?.({ownerId:current.owner_id??userId!,kind:activePackId?'pack':'beat',
   id:activePackId||current.id,playing,trackOwnerId:current.owner_id??userId!,trackId:current.id});
 },[current?.owner_id,current?.id,activePackId,playing,onPlaybackChange,userId]);
 const [error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  if(!userId){setData({beats:[],packs:[]});setLoadedViewerId(null);setLoading(false);return;}
  if(!api){setError('Home is unavailable');setLoading(false);return;}
  setError('');setLoading(true);
  lastLibraryFetch.current=Date.now();
  fetchLibraryHomePayloadV2(controller.signal)
   .then(({ok,status,body})=>{
    if(!ok){
     // Expired/revoked session cannot keep displaying old private Home metadata.
     if(!controller.signal.aborted&&(status===401||status===403)){
      setData({beats:[],packs:[]});setLoadedViewerId(null);
     }
     throw Error(body.error||'Unable to load Home');
    }
    return body;
   })
   .then(body=>{if(!controller.signal.aborted){setData(normalizeLibraryProjectsV2(body,Number(userId)));setLoadedViewerId(Number(userId));}})
   .catch(e=>{if(e.name!=='AbortError')setError(e.message||'Unable to load Library')})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[userId,libraryRevision]);
 const visibleData=loadedViewerId===Number(userId)?data:{beats:[],packs:[]};
 const standaloneBeats=visibleData.beats.filter(b=>b.library_visible!==false);
 const folders=visibleData.folders??[];
 const inFolder=(item:{folder_ids?:string[]})=>!activeFolder||Boolean(item.folder_ids?.includes(activeFolder));
 // Home search (T121): this library only — beats, packs and folders by name.
 const query=homeSearchKeyV2(homeQuery);
 const matches=(title:string)=>!query||homeSearchKeyV2(title).includes(query);
 const shownPacks=visibleData.packs.filter(item=>inFolder(item)&&matches(item.title));
 const shownBeats=standaloneBeats.filter(item=>inFolder(item)&&matches(item.title));
 const shownFolders=folders.filter(folder=>matches(folder.title)||folder.id===activeFolder);
 const activeFolderItem=activeFolder?folders.find(folder=>folder.id===activeFolder)??null:null;
 const folderSize=(folderId:string)=>[...visibleData.packs,...standaloneBeats].filter(item=>item.folder_ids?.includes(folderId)).length;
 const folderSummary=JSON.stringify(folders.map(folder=>[folder.id,folder.title,folderSize(folder.id)]));
 useEffect(()=>{if(loadedViewerId===Number(userId))onFolders?.(JSON.parse(folderSummary).map(([id,title,count]:[string,string,number])=>({id,title,count})));},[folderSummary,loadedViewerId,userId,onFolders]);
 useEffect(()=>{
  if(!active)return;
  const focus=(event:KeyboardEvent)=>{
   const target=event.target as HTMLElement|null;
   if(event.key!=='/'||event.metaKey||event.ctrlKey||event.altKey||target?.closest('input,textarea,select,[contenteditable=true]'))return;
   event.preventDefault();homeSearch.current?.focus();
  };
  document.addEventListener('keydown',focus);
  return()=>document.removeEventListener('keydown',focus);
 },[active]);
 // Warm the first standalone waveform while the user browses the Library.
 useEffect(()=>{const first=visibleData.beats.find(b=>b.library_visible!==false);if(first&&userId)void loadWaveform(first.audio_file_id,userId).catch(()=>{})},[data.beats,loadedViewerId,userId]);
 const empty=!standaloneBeats.length&&!visibleData.packs.length;
 const folderRequest=async(path:string,method:string,body?:unknown)=>{
  if(!api)throw Error('API is not configured');
  const response=await fetch(api+path,{method,credentials:'include',cache:'no-store',
   ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(payload.error||'Unable to update folder');
 };
 const createFolder=async(event:React.FormEvent)=>{
  event.preventDefault();
  const title=folderName.trim();
  if(!title||folderBusy)return;
  setFolderBusy(true);setActionError('');
  try{await folderRequest('/api/library/folders','POST',{title});setFolderName('');setFolderForm(false);notifyV2DataChanged(['library'],userId);}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to create folder');}
  finally{setFolderBusy(false);}
 };
 const deleteFolder=async(folder:{id:string;title:string})=>{
  if(folderBusy)return;
  setFolderBusy(true);setActionError('');
  try{await folderRequest('/api/library/folders/'+folder.id,'DELETE');if(activeFolder===folder.id)setActiveFolder(null);notifyV2DataChanged(['library'],userId);}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to delete folder');}
  finally{setFolderBusy(false);}
 };
 const removeFromFolder=async(kind:'beat'|'pack',id:string)=>{
  if(!activeFolder||folderBusy)return;
  setFolderBusy(true);setActionError('');
  try{await folderRequest('/api/library/folders/'+activeFolder+'/items/'+kind+'/'+id,'DELETE');notifyV2DataChanged(['library'],userId);}
  catch(error){setActionError(error instanceof Error?error.message:'Unable to remove from folder');}
  finally{setFolderBusy(false);}
 };
 const closeProjectDetails=()=>{
  packUploadRef.current?.abort();setPackDragging(false);
  detailRequest.current?.abort();packRequest.current?.abort();
  setOpenedBeat(null);setOpenedPack(null);setOpenedTracks([]);
  setDetailOrigin(null);setDetailPending(false);setDetailError('');
 };
 const canEditOpenedPack=Boolean(openedPack&&userId&&openedPack.owner_id===userId);
 const visibleImport=openedPack&&packImport?.pack.id===openedPack.id?packImport:null;
 const packOrderRequest=useRef<AbortController|null>(null);
 const [packOrderPending,setPackOrderPending]=useState(false);
 const [packOrderError,setPackOrderError]=useState<{packId:string;message:string}|null>(null);
 useEffect(()=>{
  setPackOrderError(null);
  return ()=>{
   if(!packOrderRequest.current)return;
   ownPackCache.current.clear();
   packOrderRequest.current.abort();
  };
 },[openedPack?.id,openedPack?.owner_id,userId]);
 const packRemoveRequest=useRef<AbortController|null>(null);
 const [packRemovingBeatId,setPackRemovingBeatId]=useState<string|null>(null);
 const [packRemoveError,setPackRemoveError]=useState<{packId:string;message:string}|null>(null);
 useEffect(()=>{
  setPackRemoveError(null);
  return()=>packRemoveRequest.current?.abort();
 },[openedPack?.id,openedPack?.owner_id,userId]);
 const packBusy=packUploading||visibleImport?.pending||packOrderPending||Boolean(packRemovingBeatId);
 const removeBeatFromOpenedPack=async(beat:BeatItem)=>{
  const pack=openedPack;
  if(!pack||!canEditOpenedPack||packBusy||packRemoveRequest.current||
   beat.owner_id!==pack.owner_id||!openedTracks.some(item=>item.id===beat.id))return;
  const apiUrl=import.meta.env.VITE_API_URL;
  if(!apiUrl){setPackRemoveError({packId:pack.id,message:'API is not configured'});return;}
  const controller=new AbortController();
  packRemoveRequest.current=controller;
  setPackRemovingBeatId(beat.id);setPackRemoveError(null);setContextBeat(null);
  try{
   const response=await fetch(apiUrl+'/api/library/projects/pack/'+pack.id+'/beat/'+beat.id,{
    method:'DELETE',credentials:'include',cache:'no-store',signal:controller.signal
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(result.error||'Unable to remove beat from pack');
   if(controller.signal.aborted)return;
   // Only unlink the membership. Preserve the active audio and its playback queue.
   ownPackCache.current.clear();
   setOpenedTracks(previous=>previous.filter(item=>item.id!==beat.id));
   setOpenedBeat(previous=>previous?.id===beat.id?null:previous);
   notifyV2DataChanged(['library','publications','saves'],userId);
  }catch(error){
   if(!controller.signal.aborted)setPackRemoveError({packId:pack.id,message:error instanceof Error?error.message:'Unable to remove beat from pack'});
  }finally{
   if(packRemoveRequest.current===controller){packRemoveRequest.current=null;setPackRemovingBeatId(null);}
  }
 };
 const reorderOpenedPack=async(fromId:string,toId:string)=>{
  const pack=openedPack;
  if(!pack||!canEditOpenedPack||packBusy||packOrderRequest.current||packUploadRef.current)return;
  const next=movePackTrackV2(openedTracks,fromId,toId);
  if(next===openedTracks)return;
  const ids=next.map(track=>track.id);
  const controller=new AbortController();
  packOrderRequest.current=controller;
  setPackOrderPending(true);setPackOrderError(null);
  const applyOrder=(tracks:BeatItem[])=>{
   if(controller.signal.aborted)return;
   // A cached pack can already be open while its original read is in flight.
   packRequest.current?.abort();
   if(detailOrigin==='profile')detailRequest.current?.abort();
   ownPackCache.current.clear();
   ownPackCache.current.put(userId,pack.owner_id,pack.id,tracks,ownPackCache.current.token());
   setOpenedTracks(tracks);
   setQueue(queue=>syncPackPlaybackOrderV2(queue,pack.owner_id,pack.id,tracks.map(track=>track.id)));
  };
  try{
   await savePackTrackOrderV2(pack.id,openedTracks.map(track=>track.id),ids,controller.signal);
   applyOrder(next);
  }catch(error){
   if(controller.signal.aborted)return;
   ownPackCache.current.clear();
   const refreshed=await fetchLibraryPackTracksV2(pack,controller.signal).catch(()=>null);
   if(controller.signal.aborted)return;
   if(refreshed){
    applyOrder(refreshed);
    if(refreshed.length===ids.length&&refreshed.every((beat,index)=>beat.id===ids[index]))return;
   }
   setPackOrderError({packId:pack.id,message:error instanceof Error?error.message:'Unable to save the track order'});
  }finally{
   if(packOrderRequest.current===controller){packOrderRequest.current=null;setPackOrderPending(false);}
  }
 };
 const addPackFiles=async(files:File[])=>{
  const pack=openedPack;
  if(!pack||!canEditOpenedPack||packBusy||packUploadRef.current||!files.length)return;
  const controller=new AbortController();packUploadRef.current=controller;
  setPackUploading(true);setPackUploadError('');setPackUploadProgress('');
  try{
   const result=await addFilesToOwnedPack(pack.id,files,controller.signal,setPackUploadProgress);
   if(controller.signal.aborted)return;
   if(result.added){
    ownPackCache.current.clear();
    const tracks=await fetchLibraryPackTracksV2(pack,controller.signal,'Unable to refresh pack');
    if(!controller.signal.aborted){setOpenedTracks(tracks);notifyV2DataChanged(['library'],userId);}
   }
   if(result.errors.length)setPackUploadError(result.errors.join(' | '));
  }catch(error){if(!controller.signal.aborted)setPackUploadError(error instanceof Error?error.message:'Unable to add tracks')}
  finally{if(packUploadRef.current===controller){packUploadRef.current=null;setPackUploading(false);setPackUploadProgress('')}}
 };
 const homeVisibilityRequest=useRef<AbortController|null>(null);
 useEffect(()=>()=>homeVisibilityRequest.current?.abort(),[userId]);
 const setHomeVisibility=async(beat:BeatItem,visible:boolean)=>{
  if(!userId||beat.owner_id!==userId||homeVisibilityRequest.current)return;
  const controller=new AbortController();homeVisibilityRequest.current=controller;
  setContextBeat(null);setActionError('');
  try{
   if(!api)throw Error('API is not configured');
   const response=await fetch(api+'/api/library/projects/batch',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:visible?'show-home':'hide-home',projects:[{kind:'beat',id:beat.id}]}),signal:controller.signal});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(payload.error||'Unable to update Home visibility');
   notifyV2DataChanged(['library'],userId);
   if(controller.signal.aborted)return;
   setData(previous=>({...previous,beats:previous.beats.map(b=>b.id===beat.id?{...b,library_visible:visible}:b)}));
   setOpenedTracks(previous=>previous.map(b=>b.owner_id===userId&&b.id===beat.id?{...b,library_visible:visible}:b));
   setOpenedBeat(previous=>previous?.id===beat.id&&previous.owner_id===userId?{...previous,library_visible:visible}:previous);
  }catch(err){if(!controller.signal.aborted)setActionError(err instanceof Error?err.message:'Unable to update Home visibility');}
  finally{if(homeVisibilityRequest.current===controller)homeVisibilityRequest.current=null;}
 };
 const homeVisibility=(beat:BeatItem)=>visibleData.beats.find(b=>b.id===beat.id&&b.owner_id===beat.owner_id)?.library_visible??beat.library_visible;
 const renderBeatActions=(beat:BeatItem,position:{x:number;y:number;packId?:string})=><ProjectContextMenuV2
  project={{...beat,kind:'beat'}} x={position.x} y={position.y} owner={beat.owner_id===userId}
  published={published.has(publicationKey('beat',beat.id))} saved={saved.has(savedProjectKeyV2(beat.owner_id,'beat',beat.id))}
  onPublish={beat.owner_id===userId&&flagsStatus==='ready'?()=>void togglePublish('beat',beat.id):undefined}
  onSave={flagsStatus==='ready'||!userId?()=>void saveContextBeat(beat):undefined}
  onShare={()=>void shareContextBeat(beat)} onQueue={()=>addToQueue(beat)}
  onDownload={downloadBusy?undefined:()=>void downloadContextBeat(beat)}
  onHomeVisibility={beat.owner_id===userId&&(position.packId?homeVisibility(beat)===false:beat.pack_count>0)?()=>void setHomeVisibility(beat,Boolean(position.packId)):undefined}
  homeVisible={homeVisibility(beat)}
  onRemoveFromPack={position.packId===openedPack?.id&&canEditOpenedPack&&!packBusy&&openedTracks.some(item=>item.id===beat.id)?()=>void removeBeatFromOpenedPack(beat):undefined}
  onRemoveFromFolder={beat.owner_id===userId&&activeFolder&&!folderBusy?()=>void removeFromFolder('beat',beat.id):undefined}
  onAction={action=>{
   if(beat.owner_id!==userId)return;
   showProjectAction(action,{...beat,kind:'beat'});
  }}/>;
 const beatAuthor=useProjectAuthorV2(openedBeat?.owner_id,userId,viewerName);
 const renderSingleBeat=(beat:BeatItem)=><SingleBeatDetailV2 beat={beat} author={beatAuthor}
  coverUrl={openedIsCurrent?coverUrl:openedCoverUrl} activeRecord={openedIsCurrent} onClose={()=>setOpenedBeat(null)}
  tools={openedIsCurrent&&current&&currentTrackKey?<BeatWaveToolsV2 key={currentTrackKey} beat={{id:current.id,title:current.title,owner_id:current.owner_id??userId??0,audio_file_id:current.audio_file_id}}
   trackKey={currentTrackKey} owner={Boolean(userId)&&(current.owner_id??userId)===userId} viewerId={userId} bars={waveBars} elapsed={elapsed} duration={duration}
   audioRef={audioRef} loop={audioLoop} onLoop={setAudioLoop}/>:null}/>;
 const packDetail=openedPack?<div className={"library-pack-detail v2-pack-detail"+(packDragging?" v2-pack-dragging":"")}
  onDragEnter={event=>{if(canEditOpenedPack&&!packBusy&&isAudioFileDrag(event)){event.preventDefault();setPackDragging(true)}}}
  onDragOver={event=>{if(isAudioFileDrag(event)){event.preventDefault();event.dataTransfer.dropEffect=canEditOpenedPack&&!packBusy?'copy':'none'}}}
  onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setPackDragging(false)}}
  onDrop={event=>{if(!isAudioFileDrag(event))return;event.preventDefault();setPackDragging(false);if(canEditOpenedPack&&!packBusy)void addPackFiles(Array.from(event.dataTransfer.files))}}>
      <button type="button" className="library-pack-back" aria-label={detailOrigin==='profile'?'Back to Profile':'Back to Home'} onClick={closeProjectDetails}><ChevronLeft size={20}/></button>
       <div className="v2-pack-copy-link">
        {userId&&openedPack.owner_id!==userId&&<button type="button" className="library-settings onece-profile-nav-copy" aria-label={saved.has(savedProjectKeyV2(openedPack.owner_id,'pack',openedPack.id))?'Unsave pack':'Save pack'} title={saved.has(savedProjectKeyV2(openedPack.owner_id,'pack',openedPack.id))?'Unsave pack':'Save pack'} disabled={flagsStatus!=='ready'} onClick={()=>{setActionError('');void toggleSaved(openedPack.owner_id,'pack',openedPack.id).catch(error=>setActionError(error instanceof Error?error.message:'Unable to save pack'));}}><Bookmark size={22} fill={saved.has(savedProjectKeyV2(openedPack.owner_id,'pack',openedPack.id))?'currentColor':'none'}/></button>}
        <button type="button" className="library-settings onece-profile-nav-copy" aria-label="Copy pack link" title="Copy pack link" onClick={()=>{if(openedPack.owner_id===userId)setShareProject({kind:'pack',id:openedPack.id,title:openedPack.title});else void copyOpenedPackLink(openedPack);}}><CopyLinkIconV2 size={22}/></button>
        {packCopyStatus?.packId===openedPack.id&&<span className="onece-profile-copy-status" role="status">{packCopyStatus.message}</span>}
       </div>
       <div className={'library-pack-cover beat-art-0 v2-pack-sleeve'+(activePackId===openedPack.id&&current?.owner_id===openedPack.owner_id?' is-current':'')+(activePackId===openedPack.id&&current?.owner_id===openedPack.owner_id&&playing?' is-playing':'')+(canEditOpenedPack?' is-editable':'')}>
        <span className="v2-pack-sleeve-record" aria-hidden="true"><span className="v2-pack-sleeve-vinyl"/></span>
        <ProjectCoverV2 ownerId={openedPack.owner_id} fileId={openedPack.cover_file_id} title={openedPack.title} className="v2-item-cover" fallbackPackLogo coverStyle={openedPack.cover_style} kind="pack" projectId={openedPack.id}/>
        {canEditOpenedPack&&<button type="button" className="v2-pack-cover-edit" aria-label={'Edit pack: '+openedPack.title} title="Edit pack" onClick={()=>showProjectAction('edit',{...openedPack,kind:'pack'})}/>}
       </div>
       <div className="v2-pack-right" role="region" aria-label="Pack tracks" tabIndex={0}>
       <header className="library-pack-info"><div className="library-pack-title-row"><div className="library-pack-title-block"><h2>{canEditOpenedPack?<button type="button" className="v2-pack-title-edit" aria-label={'Edit pack: '+openedPack.title} title="Edit pack" onClick={()=>showProjectAction('edit',{...openedPack,kind:'pack'})}>{openedPack.title}</button>:openedPack.title}</h2><p className="v2-pack-metadata">{packMetadata.author&&<><span>{packMetadata.author}</span><span aria-hidden="true"> · </span></>}<span>{packLoading?openedPack.track_count:openedTracks.length} {(packLoading?openedPack.track_count:openedTracks.length)===1?'track':'tracks'}</span><span aria-hidden="true"> · </span><span title={packMetadata.duration===null?'Total duration unavailable':'Total duration'}>{packMetadata.duration??'—:—'}</span></p></div><div className="library-pack-play-controls"><button type="button" className="library-pack-shuffle" aria-label="Shuffle pack" onClick={()=>{if(openedTracks.length){const mixed=[...openedTracks].sort(()=>Math.random()-.5);choose(mixed[0],mixed,openedPack.id,openedPack.cover_file_id)}}}><Shuffle size={19}/></button><button type="button" className="library-pack-play" aria-label={(activePackId===openedPack.id&&playing?'Pause ':'Play ')+openedPack.title} onClick={()=>playPack(openedPack)}>{activePackId===openedPack.id&&playing?<Pause/>:<Play/>}</button></div></div><button type="button" className="library-pack-add" aria-label="Add tracks to pack" disabled={!canEditOpenedPack||Boolean(packBusy)} onClick={()=>packFileInput.current?.click()}><span>+</span><span>Add tracks</span></button>
        {packOrderPending&&<p className="v2-library-status" role="status">Saving track order…</p>}
        {packOrderError?.packId===openedPack.id&&<p className="v2-library-status" role="alert">{packOrderError.message}</p>}
        {packRemoveError?.packId===openedPack.id&&<p className="v2-library-status" role="alert">{packRemoveError.message}</p>}
        {visibleImport?.pending&&<p className="v2-library-status" role="status">{visibleImport.progress}</p>}
        {!!visibleImport?.errors.length&&<p className="v2-library-status" role="alert">{visibleImport.errors.join(' | ')}</p>}
        {!!visibleImport?.notices.length&&<p className="v2-library-status" role="status">{visibleImport.notices.join(' | ')}</p>}
        {visibleImport?.retry&&<button type="button" className="library-pack-add" disabled={Boolean(packBusy)} onClick={visibleImport.retry}>Retry failed beats</button>}
       </header>
       {canEditOpenedPack&&<input ref={packFileInput} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" multiple hidden onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';void addPackFiles(files)}}/>}
       {packDragging&&canEditOpenedPack&&<div className="v2-pack-drop-hint" role="status">Drop MP3 or WAV files to add tracks</div>}
       {packUploading&&<p className="v2-library-status" role="status">{packUploadProgress||'Adding tracks…'}</p>}
       {packUploadError&&<p className="v2-library-status" role="alert">{packUploadError}</p>}
       {packLoading?<p className="v2-library-status">Loading beats…</p>:packError?<p role="alert">{packError}</p>:
        <PackTrackListV2 key={openedPack.id} tracks={openedTracks} current={current} playing={playing}
         reorderDisabled={Boolean(packBusy)} onReorder={canEditOpenedPack?reorderOpenedPack:undefined}
         onPlay={beat=>choose(beat,openedTracks,openedPack.id,openedPack.cover_file_id)} onOpen={setOpenedBeat} onMenu={(event,beat)=>showBeatMenu(event,beat,openedPack.id)}/>}
       </div>
      </div>:null;
 const profilePackPage=Boolean(profileRouteKey!==null&&detailOrigin==='profile'&&((openRequest?.kind==='pack'&&(detailPending||detailError))||openedPack));
 useEffect(()=>{onProfilePackVisibility?.(profilePackPage);return()=>onProfilePackVisibility?.(false)},[profilePackPage,onProfilePackVisibility]);
 const homePackPage=Boolean(active&&detailOrigin==='home'&&openedPack);
 useEffect(()=>{onHomePackVisibility?.(homePackPage);return()=>onHomePackVisibility?.(false)},[homePackPage,onHomePackVisibility]);
 const multiViewer=useRef(userId);multiViewer.current=userId;
 const multiProjects:HomeSelectionProjectV2[]=[...shownPacks.map(p=>({...p,kind:'pack' as const})),...shownBeats.map(b=>({...b,kind:'beat' as const}))];
 const loadMultiTracks=async(projects:HomeSelectionProjectV2[],signal:AbortSignal)=>{
  const beats:BeatItem[]=[];
  for(const project of projects){
   if(signal.aborted)throw new DOMException('Cancelled','AbortError');
   if(project.kind==='beat')beats.push(project);else beats.push(...await fetchLibraryPackTracksV2(project,signal,'Unable to load selected pack'));
  }
  return appendDistinctQueueV2([],beats);
 };
 const runMulti=async(action:MultiActionV2,projects:HomeSelectionProjectV2[],options:{title:string;target?:string;signal:AbortSignal;progress:(value:string)=>void})=>{
  const owner=userId;
  if(!owner||projects.some(p=>p.owner_id!==owner))throw Error('Selected projects are unavailable');
  const ensureViewer=()=>{if(options.signal.aborted||multiViewer.current!==owner)throw new DOMException('Cancelled','AbortError')};
  if(action==='queue'){
   const beats=await loadMultiTracks(projects,options.signal);ensureViewer();
   if(!beats.length)throw Error('No tracks available');
   const tracks=beats.map(b=>({...b,queue_pack_id:null}));
   if(!currentRef.current)choose(tracks[0],tracks);
   else setQueue(previous=>appendDistinctQueueV2(previous,tracks));
   return;
  }
  if(action==='download'){await downloadOwnedSelectionV2(projects,options.signal,options.progress);return;}
  if(!api)throw Error('API is not configured');
  const response=await fetch(api+'/api/library/projects/batch',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,projects:projects.map(p=>({kind:p.kind,id:p.id})),title:options.title,targetPackId:options.target}),signal:options.signal});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(payload.error||'Unable to update projects');
  notifyV2DataChanged(['library','publications','saves','shares'],owner);
  ensureViewer();
  if(action==='hide-home'){
   const ids=new Set(projects.map(p=>p.id));
   setData(previous=>({...previous,beats:previous.beats.map(b=>ids.has(b.id)?{...b,library_visible:false}:b)}));
  }
  if(action==='delete'){
   const removed=new Set<string>(Array.isArray(payload.trashedBeatIds)?payload.trashedBeatIds.filter((id:unknown)=>typeof id==='string'):[]);
   const packs=new Set(projects.filter(p=>p.kind==='pack').map(p=>p.id));
   setQueue(previous=>previous.filter(track=>track.owner_id!==owner||!removed.has(track.id)));
   setOpenedTracks(previous=>previous.filter(track=>!removed.has(track.id)));
   setOpenedBeat(previous=>previous&&removed.has(previous.id)?null:previous);
   setOpenedPack(previous=>previous&&packs.has(previous.id)?null:previous);
   setActivePackId(previous=>previous&&packs.has(previous)?null:previous);
   if(currentRef.current?.owner_id===owner&&removed.has(currentRef.current.id)){
    audioRef.current?.pause();setCurrent(null);setPlaying(false);setDuration(0);setElapsed(0);
   }
  }
 };
 const multi=useHomeMultiSelectionV2({enabled:Boolean(active&&userId&&!openedPack&&!openedBeat&&loadedViewerId===Number(userId)),viewerId:userId,projects:multiProjects,packs:visibleData.packs,loadTracks:loadMultiTracks,run:runMulti,canPublish:flagsStatus==='ready'});
 const profilePackMessage=profilePackPage&&!openedPack?<div className="library-pack-detail v2-pack-detail"><button type="button" className="library-pack-back" aria-label="Back to Profile" onClick={closeProjectDetails}><ChevronLeft size={20}/></button>{detailPending?<p role="status">Loading project?</p>:<p role="alert">{detailError}</p>}</div>:null;
 return <section className={"beat-profile library-page onece-v2-library"+(!active&&!profilePackPage?" onece-library-inactive":"")}><div className="beat-profile-content"><div className="library-items">
  {actionError&&!openedBeat&&<p role="alert" className="v2-library-status">{actionError}</p>}
  {flagsStatus==='loading'&&active&&<p className="v2-library-status">Loading Save and Publish actions…</p>}
  {flagsStatus==='error'&&active&&<div className="v2-library-status" role="alert">{flagsError}<button type="button" onClick={retryFlags}>Retry</button></div>}
  {error&&<div className="v2-library-status" role="alert">{error}<button type="button" onClick={()=>setLibraryRevision(v=>v+1)}>Retry</button></div>}
  {profilePackPage?(packDetail||profilePackMessage):openedPack&&detailOrigin==='home'?packDetail:loadedViewerId!==Number(userId)?(loading||!error?<p className="v2-library-status">Loading your Home…</p>:null):
   empty?<div className="library-empty"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 4v16M9 4v16M14 4l4 16"/></svg><h2>Your Home is empty</h2><button type="button" className="library-add-audio" onClick={onUpload}>Add Audio</button></div>:
   <div className="v2-library-contents" ref={multi.grid} {...multi.handlers}>
     {!barSearch&&<div className="v2-home-search" role="search">
      <Search size={16} aria-hidden="true"/>
      <input ref={homeSearch} type="search" aria-label="Search your beats, packs and folders" placeholder="Search your beats, packs and folders" maxLength={120}
       value={homeQuery} onChange={event=>setHomeQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'&&homeQuery){event.stopPropagation();setHomeQuery('');}}}/>
      {homeQuery?<button type="button" aria-label="Clear search" onClick={()=>{setHomeQuery('');homeSearch.current?.focus();}}><X size={15}/></button>:<kbd aria-hidden="true">/</kbd>}
     </div>}
     {navDraft==='b'?<>
     {activeFolderItem&&<div className="v2-folder-current" role="status">
      <Folder size={16} aria-hidden="true"/><b>{activeFolderItem.title}</b><small>{folderSize(activeFolderItem.id)} items</small>
      <button type="button" className="v2-folder-current-clear" aria-label="Show all items" onClick={()=>setActiveFolder(null)}><X size={14}/>Show all</button>
      <button type="button" className="v2-folder-receive" onClick={()=>setPortalFolder({id:activeFolderItem.id,title:activeFolderItem.title})}><Inbox size={13} aria-hidden="true"/>Receive files</button>
     </div>}
     </>:navDraft==='c'?<>
     <div className="v2-folder-tiles" role="navigation" aria-label="Folders">
      {shownFolders.map(folder=><button type="button" key={folder.id} className={'v2-folder-tile'+(activeFolder===folder.id?' is-on':'')} aria-pressed={activeFolder===folder.id} onClick={()=>setActiveFolder(activeFolder===folder.id?null:folder.id)}>
       <Folder size={20} aria-hidden="true"/><span><b>{folder.title}</b><small>{folderSize(folder.id)} {folderSize(folder.id)===1?'item':'items'}</small></span></button>)}
      {folderForm?<form className="v2-folder-form v2-folder-tile is-form" onSubmit={event=>void createFolder(event)}>
       <input autoFocus aria-label="Folder name" maxLength={80} value={folderName} disabled={folderBusy} placeholder="Folder name" onChange={event=>setFolderName(event.target.value)}/>
       <button type="submit" disabled={folderBusy||!folderName.trim()}>Create</button>
      </form>:<button type="button" className="v2-folder-tile is-new" onClick={()=>setFolderForm(true)}><FolderPlus size={20} aria-hidden="true"/><span><b>New folder</b></span></button>}
     </div>
     {activeFolderItem&&<div className="v2-folder-current" role="status">
      <Folder size={16} aria-hidden="true"/><b>{activeFolderItem.title}</b><small>{folderSize(activeFolderItem.id)} items</small>
      <button type="button" className="v2-folder-current-clear" aria-label="Show all items" onClick={()=>setActiveFolder(null)}><X size={14}/>Show all</button>
      <button type="button" className="v2-folder-receive" onClick={()=>setPortalFolder({id:activeFolderItem.id,title:activeFolderItem.title})}><Inbox size={13} aria-hidden="true"/>Receive files</button>
     </div>}
     </>:<>
     <div className="v2-folder-strip" role="navigation" aria-label="Folders">
      <button type="button" className={'v2-folder-chip'+(!activeFolder?' is-on':'')} aria-pressed={!activeFolder} onClick={()=>setActiveFolder(null)}>All</button>
      {shownFolders.map(folder=><span className={'v2-folder-chip-wrap'+(activeFolder===folder.id?' is-on':'')} key={folder.id}>
       <button type="button" className="v2-folder-chip" aria-pressed={activeFolder===folder.id} onClick={()=>setActiveFolder(folder.id)}>{folder.title}<small>{folderSize(folder.id)}</small></button>
       <button type="button" className="v2-folder-chip-remove" aria-label={'Delete folder '+folder.title} title="Delete folder" disabled={folderBusy} onClick={()=>void deleteFolder(folder)}>×</button>
      </span>)}
      {folderForm?<form className="v2-folder-form" onSubmit={event=>void createFolder(event)}>
       <input autoFocus aria-label="Folder name" maxLength={80} value={folderName} disabled={folderBusy} placeholder="Folder name" onChange={event=>setFolderName(event.target.value)}/>
       <button type="submit" disabled={folderBusy||!folderName.trim()}>Create</button>
       <button type="button" aria-label="Cancel new folder" onClick={()=>{setFolderForm(false);setFolderName('')}}>×</button>
      </form>:<button type="button" className="v2-folder-new" onClick={()=>setFolderForm(true)}>+ New folder</button>}
      {activeFolderItem&&<button type="button" className="v2-folder-receive" onClick={()=>setPortalFolder({id:activeFolderItem.id,title:activeFolderItem.title})}><Inbox size={13} aria-hidden="true"/>Receive files</button>}
     </div>
     </>}
    {multi.count>0&&<p className="v2-multi-count" role="status"><strong>{multi.count}</strong>{' '}<span>selected</span></p>}
    {!shownPacks.length&&!shownBeats.length&&<p className="v2-library-status v2-home-search-empty" role="status">{query?'Nothing in your library matches “'+homeQuery.trim()+'”.':'This folder is empty. Use “Add to folder” on a beat or pack, or “Receive files” to get files from other people.'}</p>}
    <div className="beat-pack-grid">
     {shownPacks.map((p,index)=><ProjectCardV2 key={'pack-'+p.id} variant="library" selected={multi.selected.has('pack:'+p.id)} className={multi.dropTarget==='pack:'+p.id?'v2-multi-drop-target':''} project={{...p,kind:'pack'}} ownerId={userId} tone={index%3} secondary={p.track_count+' beats'} mergeEnabled={Boolean(active&&userId)} playing={activePackId===p.id&&current?.owner_id===p.owner_id&&playing} packCurrent={activePackId===p.id&&current?.owner_id===p.owner_id}
       onContextMenu={e=>showPackMenu(e,p)} onOpen={()=>openPack(p)} onPlay={()=>playPack(p)}/>)}
     {shownBeats.map((b,index)=><ProjectCardV2 key={'beat-'+b.id} variant="library" className={"beat-single-card"+(multi.dropTarget==='beat:'+b.id?" v2-multi-drop-target":"")} selected={multi.selected.has('beat:'+b.id)} project={{...b,kind:'beat'}} ownerId={userId} tone={(visibleData.packs.length+index)%3} secondary={b.created_at?new Date(b.created_at).toLocaleDateString('en-US',{month:'short',day:'2-digit'}):'Beat'} mergeEnabled={Boolean(active&&userId)} playing={current?.id===b.id&&playing} spinning={!!current&&current.id===b.id&&(current.owner_id??userId)===(b.owner_id??userId)}
       onContextMenu={e=>showBeatMenu(e,b)} onOpen={()=>{setDetailOrigin('home');setOpenedPack(null);setOpenedBeat(b)}} onPlay={()=>choose(b,[b])}
       onFileDrop={b.owner_id===userId?file=>{if(isVersionAudioFileV2(file))setVersionBeat({id:b.id,title:b.title,version:b.version,file});else setActionError('Drop an MP3 or WAV file to add a version');}:undefined}
       onPointerEnter={()=>{if(userId)void loadWaveform(b.audio_file_id,userId).catch(()=>{})}}
       onFocusCapture={()=>{if(userId)void loadWaveform(b.audio_file_id,userId).catch(()=>{})}}/>)}
    </div>
   </div>}
 </div></div>
 {multi.ui}
 {detailOrigin==='profile'&&openRequest?.kind==='beat'&&(detailPending||detailError)&&!openedBeat&&createPortal(
  <div className="v2-profile-project-detail-overlay" role="dialog" aria-modal="true" aria-label="Open project">
   <div className="v2-profile-project-detail-sheet">
    <button type="button" className="library-pack-back" aria-label="Back to Profile" onClick={closeProjectDetails}><ChevronLeft size={20}/></button>
    {detailPending?<p role="status">Loading project…</p>:<p role="alert">{detailError}</p>}
   </div>
  </div>,document.body)}
 {contextPack&&<ProjectContextMenuV2 project={{...contextPack.pack,kind:'pack'}} x={contextPack.x} y={contextPack.y} owner published={published.has(publicationKey('pack',contextPack.pack.id))} saved={savedPackIds.has(contextPack.pack.id)} onPublish={flagsStatus==='ready'?()=>void togglePublish('pack',contextPack.pack.id):undefined} onSave={flagsStatus==='ready'?()=>{const id=contextPack.pack.id;setContextPack(null);void toggleSavedProject('pack',id)}:undefined} onShare={()=>void copyProjectLink('pack',contextPack.pack.id)} onQueue={()=>{const pack=contextPack.pack;setContextPack(null);void (async()=>{try{const tracks=await fetchLibraryPackTracksV2(pack,undefined,'Unable to load pack tracks');if(!tracks.length)return;if(!current)choose(tracks[0],tracks,pack.id,pack.cover_file_id);else setQueue(previous=>appendDistinctQueueV2(previous,tracks.map(beat=>({...beat,queue_pack_id:pack.id,queue_pack_cover_file_id:pack.cover_file_id}))))}catch(error){setPlayerError(error instanceof Error?error.message:'Unable to add pack to queue')}})()}} onDownload={downloadBusy?undefined:()=>void downloadOwnerProject({kind:'pack',id:contextPack.pack.id,title:contextPack.pack.title})} onRemoveFromFolder={activeFolder&&!folderBusy?()=>void removeFromFolder('pack',contextPack.pack.id):undefined} onAction={action=>showProjectAction(action,{...contextPack.pack,kind:'pack'})}/>}
 {contextBeat&&renderBeatActions(contextBeat.beat,contextBeat)}
 {actionDialog&&<ProjectActionDialogV2
  key={actionDialog.action+':'+actionDialog.project.kind+':'+actionDialog.project.id}
  project={actionDialog.project} action={actionDialog.action} packs={visibleData.packs} userId={userId}
  onClose={()=>setActionDialog(null)} onChanged={onProjectChanged}/>}
 {editProject&&<ProjectEditDialogV2 project={editProject} userId={userId}
  onClose={()=>setEditProject(null)} onSaved={result=>onProjectEdited(editProject,result)}/>}
 {shareProject&&<SharePanelV2 project={shareProject} onClose={()=>setShareProject(null)} onChanged={()=>notifyV2DataChanged(['library','shares'],userId)}/>}
 {folderPicker&&<FolderPickerV2 target={folderPicker} folders={folders} onClose={()=>setFolderPicker(null)} onChanged={()=>notifyV2DataChanged(['library'],userId)}/>}
 {portalFolder&&<FolderPortalDialogV2 folder={portalFolder} onClose={()=>{setPortalFolder(null);notifyV2DataChanged(['library'],userId);}}/>}
 {versionBeat&&<BeatVersionsV2 beat={versionBeat} onClose={()=>setVersionBeat(null)} onChanged={()=>{setOpenedBeat(null);notifyV2DataChanged(['library'],userId);setLibraryRevision(value=>value+1);}}/>}
 {(openedBeat||current)&&createPortal(<div ref={playerSurfaces}>
 {openedBeat&&renderSingleBeat(openedBeat)}
 {current&&<div className="onece-player-dock v2-active-player" ref={playerDock} aria-label="Audio player">
  <PlayerDockV2 current={current} coverUrl={coverUrl} discColor={dockDiscColor} waveBars={waveBars} viewerId={userId} elapsed={elapsed} duration={duration} playing={playing} queue={queue} repeat={repeat} shuffle={shuffle} preview={preview} togglePreview={togglePreview} popup={popup} muted={muted} volume={volume} playerError={playerError} audioRef={audioRef} previous={previous} toggle={toggle} next={next} setShuffle={setShuffle} setRepeat={setRepeat} setPopup={setPopup} setMuted={setMuted} setVolume={setVolume} setCurrent={setCurrent} setActivePackId={setActivePackId} setElapsed={setElapsed} formatTime={formatTime} SkipBackIcon={V1SkipBack} SkipForwardIcon={V1SkipForward}/>
 </div>}
 </div>,document.body)}
 {playerError&&!current&&createPortal(<p className="v2-player-error v2-player-notice" role="alert">{playerError}</p>,document.body)}
 {current&&createPortal(<audio ref={audioRef} crossOrigin="use-credentials" preload="metadata" src={api+'/api/public/audio/'+(current.owner_id??userId)+'/'+current.audio_file_id}
  onTimeUpdate={event=>countPreview(event.currentTarget)}
  onLoadedMetadata={event=>setDuration(Number.isFinite(event.currentTarget.duration)?event.currentTarget.duration:0)}
  onEnded={event=>{if(event.currentTarget.ended)advanceAutomatically()}}
  onPlaying={event=>previewClock.resume(event.currentTarget.currentTime)}
  onWaiting={event=>previewClock.suspend(event.currentTarget.seeking?undefined:event.currentTarget.currentTime)}
  onSeeking={()=>previewClock.suspend()}
  onSeeked={event=>{if(canCountPreview(event.currentTarget))previewClock.resume(event.currentTarget.currentTime)}}
  onPause={event=>{previewClock.suspend(event.currentTarget.seeking?undefined:event.currentTarget.currentTime);setPlaying(false)}}
  onPlay={()=>setPlaying(true)}
  onError={()=>{previewClock.suspend();setPlaying(false);setPlayerError('Audio could not be loaded')}}/>,document.body)}
 </section>;
}

function formatTime(n:number){if(!Number.isFinite(n))return '00:00';const t=Math.floor(n);return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}


/* Lucide 1.x skip icon paths used by v1, kept local so v2's older Lucide
   dependency does not change unrelated icons. */
function V1SkipBack(){return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z"/><path d="M3 20V4"/></svg>}
function V1SkipForward(){return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 4v16"/><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"/></svg>}

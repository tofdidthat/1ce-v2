// A shared link grants access only via the server. The resulting profile URL
// is navigation metadata and carries neither the share token nor a media grant.
const shareToken=/^[A-Za-z0-9_-]{43}$/;
const projectId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const returnKey='onece_v2_shared_return';
type Kind='beat'|'pack';
type ReturnStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export const validShareTokenV2=(token:unknown):token is string=>typeof token==='string'&&shareToken.test(token);
export function sharedProjectDestinationV2(value:unknown):string|null{
 if(!value||typeof value!=='object')return null;
 const p=value as Record<string,unknown>;
 if(p.ok!==true||typeof p.owner_id!=='number'||!Number.isSafeInteger(p.owner_id)||p.owner_id<1||
  (p.kind!=='pack'&&p.kind!=='beat')||typeof p.id!=='string'||!projectId.test(p.id))return null;
 return '/u/'+p.owner_id+'?project='+encodeURIComponent(p.kind+':'+p.id);
}
export function parseProjectDeepLinkV2(profileId:string|undefined,search:string):{ownerId:number;kind:Kind;id:string}|null{
 if(!profileId||!/^[1-9][0-9]*$/.test(profileId))return null;
 const ownerId=Number(profileId);
 if(!Number.isSafeInteger(ownerId))return null;
 const values=new URLSearchParams(search).getAll('project');
 if(values.length!==1)return null;
 const [kind,id,...extra]=values[0].split(':');
 if(extra.length||(kind!=='beat'&&kind!=='pack')||!projectId.test(id||''))return null;
 return {ownerId,kind,id};
}
export function rememberSharedReturnV2(token:string,storage?:ReturnStorage,now=Date.now()):boolean{
 if(!validShareTokenV2(token))return false;
 try{(storage??window.sessionStorage).setItem(returnKey,JSON.stringify({token,expires:now+30*60_000}));return true;}catch{return false;}
}
export function consumeSharedReturnV2(storage?:ReturnStorage,now=Date.now()):string{
 try{
  const store=storage??window.sessionStorage,raw=store.getItem(returnKey);
  store.removeItem(returnKey);
  if(raw){const v=JSON.parse(raw);if(validShareTokenV2(v?.token)&&Number.isFinite(v?.expires)&&v.expires>now)return '/shared/'+v.token;}
 }catch{}
 return '/app/library';
}

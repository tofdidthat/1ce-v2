// Public relationship metadata + session-authorized Follow actions.
// Does not grant playback, expose sessions, or alter project saves/publication.
import {apiBase,apiFetch} from './api-client-v2';

export type FollowedAccountV2={
 id:number;username:string|null;name:string|null;picture:string|null;
 has_avatar:boolean;avatar_updated_at:string|null;
};
export type ProfileFollowsV2={
 followersCount:number;followingCount:number;viewerFollows:boolean;
 followingUsers:FollowedAccountV2[];
};
export type FollowMutationV2={ok:boolean;viewerFollows:boolean;followersCount:number};

function profileId(id:number){
 if(!Number.isSafeInteger(id)||id<1)throw Error('Invalid profile');
 return String(id);
}
export async function getProfileFollowsV2(id:number,signal?:AbortSignal){
 if(!apiBase)throw Error('API is not configured');
 return apiFetch<ProfileFollowsV2>('/api/public/follows/'+profileId(id),{cache:'no-store',signal,error:'Unable to load following'});
}
export async function setProfileFollowV2(id:number,alreadyFollowing:boolean){
 if(!apiBase)throw Error('API is not configured');
 return apiFetch<FollowMutationV2>('/api/public/follows/'+profileId(id),{
  method:alreadyFollowing?'DELETE':'POST',cache:'no-store',error:'Unable to update follow'
 });
}

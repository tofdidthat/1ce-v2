// The one HTTP client for the 1CE API: base URL, session cookie, JSON bodies
// and the standard error. Signed storage uploads (R2 PUT) and static files keep
// plain fetch; they never talk to the API.
export const apiBase:string=import.meta.env?.VITE_API_URL||'';

export const apiUrl=(path:string):string=>apiBase+path;

export type ApiInit=Omit<RequestInit,'headers'>&{
 headers?:Record<string,string>;
 /** Sent as the JSON body, with its Content-Type header. */
 json?:unknown;
};

/** Raw request, for callers that read the status, headers or a blob themselves. */
export function apiRequest(path:string,{json,...init}:ApiInit={}):Promise<Response>{
 if(json!==undefined)init={...init,headers:{'Content-Type':'application/json',...init.headers},body:JSON.stringify(json)};
 return fetch(apiUrl(path),{credentials:'include',...init});
}

export class ApiError extends Error{
 status:number;
 data:Record<string,any>;
 constructor(message:string,status:number,data:Record<string,any>){
  super(message);
  this.status=status;
  this.data=data;
 }
}

/**
 * JSON request. Resolves the parsed body ({} when the body is empty), or throws
 * an ApiError with the API's own message, else `error`.
 */
export async function apiFetch<T=any>(path:string,{error,...init}:ApiInit&{error?:string}={}):Promise<T>{
 const response=await apiRequest(path,init);
 const data=await response.json().catch(()=>({}))??{};
 if(!response.ok)throw new ApiError(typeof data.error==='string'&&data.error?data.error:error||'Request failed',response.status,data);
 return data;
}

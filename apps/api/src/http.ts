// Shared HTTP helpers for the route modules: one JSON reply and one body reader.
import type {IncomingHttpHeaders} from 'node:http';

type JsonResponse={writeHead(status:number,headers:Record<string,string>):unknown;end(body?:string):unknown};
type BodyRequest=AsyncIterable<unknown>&{headers?:IncomingHttpHeaders};

/** A JSON reply that is never cached; `headers` adds to or overrides the defaults. */
export function sendJson(res:JsonResponse,status:number,data:unknown,headers:Record<string,string>={}):void{
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});
 res.end(JSON.stringify(data));
}

/** The raw request body, or null when it is larger than `limit` bytes. */
export async function readBodyBytes(req:BodyRequest,limit:number):Promise<Buffer|null>{
 const declared=Number(req.headers?.['content-length']);
 if(Number.isFinite(declared)&&declared>limit)return null;
 const chunks:Buffer[]=[];let size=0;
 for await(const part of req){
  const chunk=Buffer.isBuffer(part)?part:Buffer.from(part as string|Uint8Array);
  size+=chunk.length;if(size>limit)return null;chunks.push(chunk);
 }
 return Buffer.concat(chunks);
}

/** A JSON object body (an empty body is {}). Null when too large, not JSON, or not an object. */
export async function readJsonObject(req:BodyRequest,limit:number):Promise<Record<string,unknown>|null>{
 const raw=await readBodyBytes(req,limit);
 if(raw===null)return null;
 if(!raw.length)return {};
 try{
  const value:unknown=JSON.parse(raw.toString('utf8'));
  return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
 }catch{return null;}
}

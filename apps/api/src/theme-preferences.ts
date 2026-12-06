// T134 site themes. The account stores one of the nine approved ids; anything
// else (old value, crafted request) falls back to Original. Public pages never
// call this module and keep the default look.
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {QueryableV2} from '../../../packages/shared/contracts.js';
type AccountV2={id:number};
type SessionLookupV2=(req:IncomingMessage)=>Promise<AccountV2|null>;

export const THEME_IDS_V2=['original','prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa'] as const;
export type ThemeIdV2=typeof THEME_IDS_V2[number];
export function normalizeThemeV2(value:unknown):ThemeIdV2|null{
 return typeof value==='string'&&(THEME_IDS_V2 as readonly string[]).includes(value)?value as ThemeIdV2:null;
}

// Same statement as history/database/030_theme_preferences.sql (the CHECK lives
// in the migration); applied once per process so a deploy without the migration
// cannot break sign-in.
export const themeSchemaStatements:readonly string[]=[
 "ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT"
];
let ready:Promise<void>|null=null;
export function ensureThemeSchema(pool:QueryableV2):Promise<void>{
 if(!ready)ready=(async()=>{for(const statement of themeSchemaStatements)await pool.query(statement);})().catch(error=>{ready=null;throw error;});
 return ready;
}
export function resetThemeSchemaForTests(){ready=null;}

const send=(res:ServerResponse,status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function readBody(req:IncomingMessage):Promise<Record<string,unknown>|null>{
 const declared=Number(req.headers['content-length']);
 if(Number.isFinite(declared)&&declared>2048)return null;
 let size=0;const chunks:Buffer[]=[];
 for await(const chunk of req){size+=chunk.length;if(size>2048)return null;chunks.push(Buffer.from(chunk));}
 try{const parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'));return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed as Record<string,unknown>:null;}catch{return null;}
}

/** GET returns the saved theme; PATCH saves one of the nine ids. */
export async function handleThemePreferences(req:IncomingMessage,res:ServerResponse,pathname:string,pool:QueryableV2,currentUser:SessionLookupV2):Promise<boolean>{
 if(pathname!=='/api/theme')return false;
 const user=await currentUser(req);
 if(!user){send(res,401,{error:'Not authenticated'});return true;}
 await ensureThemeSchema(pool);
 if(req.method==='GET'){
  const result=await pool.query('SELECT theme FROM account_users WHERE id=$1',[user.id]);
  send(res,200,{theme:normalizeThemeV2(result.rows[0]?.theme)||'original'});return true;
 }
 if(req.method==='PATCH'){
  const data=await readBody(req);
  if(!data||!Object.hasOwn(data,'theme')){send(res,400,{error:'No theme was provided.'});return true;}
  const theme=normalizeThemeV2(data.theme);
  if(!theme){send(res,400,{error:'Choose one of the available themes.'});return true;}
  const result=await pool.query('UPDATE account_users SET theme=$1,updated_at=now() WHERE id=$2',[theme,user.id]);
  if(!result.rowCount){send(res,404,{error:'Account not found'});return true;}
  send(res,200,{theme});return true;
 }
 send(res,405,{error:'Method not allowed'});return true;
}

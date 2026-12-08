// T134 site themes. The account stores one of the approved ids (nine themes,
// each with a `<base>-light` version since T150); anything
// else (old value, crafted request) falls back to Original. Public pages never
// call this module and keep the default look.
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {QueryableV2} from '../../../packages/shared/contracts.js';
type AccountV2={id:number};
type SessionLookupV2=(req:IncomingMessage)=>Promise<AccountV2|null>;

const THEME_BASE_IDS_V2=['original','silver','black','ice-blue','lime','green','gold','red','pink'] as const;
// Dark ids first, then the light versions (T150), in the same order as the web app.
export const THEME_IDS_V2=[...THEME_BASE_IDS_V2,...THEME_BASE_IDS_V2.map(id=>`${id}-light` as const)] as const;
export type ThemeIdV2=typeof THEME_IDS_V2[number];
// T143: the themes first shipped with Portuguese ids. Saved rows are renamed by
// the schema below; requests from a web build that still sends an old id map too.
export const LEGACY_THEME_IDS_V2:Readonly<Record<string,ThemeIdV2>>={prata:'silver',preto:'black','azul-gelo':'ice-blue','verde-limao':'lime',verde:'green',dourado:'gold',vermelho:'red',rosa:'pink'};
export function normalizeThemeV2(value:unknown):ThemeIdV2|null{
 if(typeof value!=='string')return null;
 if((THEME_IDS_V2 as readonly string[]).includes(value))return value as ThemeIdV2;
 return Object.hasOwn(LEGACY_THEME_IDS_V2,value)?LEGACY_THEME_IDS_V2[value]:null;
}

// Same schema as history/database/033_theme_light_variants.sql (column, default
// 'original', legacy ids renamed to English, normalization and CHECK), applied once per process: a deploy that
// skips the migration still gets the CHECK, including when the column already
// exists without it. The DDL only runs when the catalog is missing the default
// or a CHECK that lists every current id, so a normal start takes no table lock.
// One DO block, which runs as a single implicit transaction: on any error
// (e.g. lock_timeout) Postgres rolls it back by itself, so the pooled
// connection never stays in an aborted transaction. No explicit BEGIN/COMMIT
// on purpose. Concurrent instances serialize on the table lock. The ids come
// from THEME_IDS_V2 so runtime and request validation cannot drift.
const THEME_IDS_SQL_V2=THEME_IDS_V2.map(id=>`'${id}'`).join(',');
const THEME_CHECK_HAS_ALL_IDS_V2=THEME_IDS_V2.map(id=>`'%''${id}''%'`).join(',');
const THEME_LEGACY_SQL_V2=Object.keys(LEGACY_THEME_IDS_V2).map(id=>`'${id}'`).join(',');
const THEME_LEGACY_CASE_V2=Object.entries(LEGACY_THEME_IDS_V2).map(([from,to])=>`WHEN '${from}' THEN '${to}'`).join(' ');
export const themeSchemaStatements:readonly string[]=[`DO $theme$
BEGIN
 PERFORM set_config('lock_timeout','5s',true);
 IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conname='account_users_theme_check' AND conrelid='account_users'::regclass
                   AND pg_get_constraintdef(oid) LIKE ALL (ARRAY[${THEME_CHECK_HAS_ALL_IDS_V2}]))
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema=current_schema() AND table_name='account_users'
                      AND column_name='theme' AND column_default LIKE '''original''%')
 THEN
  ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT;
  ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original';
  ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check;
  UPDATE account_users SET theme=CASE theme ${THEME_LEGACY_CASE_V2} END
   WHERE theme IN (${THEME_LEGACY_SQL_V2});
  UPDATE account_users SET theme='original'
   WHERE theme IS NOT NULL AND theme NOT IN (${THEME_IDS_SQL_V2});
  ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check
   CHECK (theme IS NULL OR theme IN (${THEME_IDS_SQL_V2}));
 END IF;
END
$theme$;`];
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

/** GET returns the saved theme; PATCH saves one of the approved ids. */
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

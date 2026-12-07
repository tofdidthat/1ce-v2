// Personal invite codes.
//  GET /api/invites/me  -> the signed-in account's code, uses left and who joined with it.
// The public /register form redeems a code through redeemInviteCodeV2 (beta-invites.ts):
// a usable code approves the request at once, so that e-mail can sign in with Google.
import {randomInt} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {QueryableV2} from '../../../packages/shared/contracts.js';
import {ensureInviteCodesSchema} from './invite-codes-schema.js';

type CurrentUserV2=(req:IncomingMessage)=>Promise<{id:number|string}|null>;

export const INVITE_CODE_DEFAULT_USES_V2=3;
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, O, 0 or 1: easy to read aloud and type.
export function newInviteCodeV2(){let code='';for(let i=0;i<8;i++)code+=ALPHABET[randomInt(ALPHABET.length)];return code;}
/** Accepts what people type ("abcd-efgh", spaces); null when it cannot be a code. */
export function normalizeInviteCodeV2(value:unknown):string|null{
 if(typeof value!=='string')return null;
 const code=value.toUpperCase().replace(/[\s-]/g,'');
 return /^[A-HJ-NP-Z2-9]{8}$/.test(code)?code:null;
}

/** The account's code, created on first use. */
export async function ensureInviteCodeV2(pool:QueryableV2,userId:number){
 await ensureInviteCodesSchema(pool);
 for(let attempt=0;attempt<5;attempt++){
  const existing=await pool.query('SELECT code,max_uses,used FROM v2_invite_codes WHERE user_id=$1',[userId]);
  if(existing.rows[0])return existing.rows[0] as {code:string;max_uses:number;used:number};
  try{await pool.query('INSERT INTO v2_invite_codes(user_id,code) VALUES($1,$2) ON CONFLICT (user_id) DO NOTHING',[userId,newInviteCodeV2()]);}
  catch(error){if((error as {code?:string}).code!=='23505')throw error;} // Another account drew the same code: draw again.
 }
 throw Error('Unable to create an invite code');
}

export type InviteRedeemV2={email:string;name:string;instagram:string|null;about:string};
/**
 * Redeems a code for one /register request. 'approved' when the request is now
 * approved, or when the code is usable but the e-mail cannot take a use (it already
 * has an account or a decided request): the answer is the same, so it reveals
 * nothing about that e-mail, and no use is spent. 'invalid' when the code does not
 * exist, has no uses left, or belongs to a revoked account.
 */
export async function redeemInviteCodeV2(pool:QueryableV2,code:string,input:InviteRedeemV2):Promise<'approved'|'invalid'>{
 await ensureInviteCodesSchema(pool);
 // One statement: the UPDATE re-checks used<max_uses on the locked row, so
 // concurrent requests can never spend more uses than the code has.
 const done=await pool.query(`WITH inviter AS (
   UPDATE v2_invite_codes c SET used=c.used+1
   WHERE c.code=$5 AND c.used<c.max_uses
    AND NOT EXISTS(SELECT 1 FROM v2_beta_revocations r WHERE r.user_id=c.user_id)
    AND NOT EXISTS(SELECT 1 FROM account_users u WHERE lower(u.email)=$1)
    AND NOT EXISTS(SELECT 1 FROM v2_beta_invites i WHERE i.email=$1 AND i.status<>'pending')
   RETURNING c.user_id)
  INSERT INTO v2_beta_invites(email,name,instagram,about,status,decided_at,invited_by)
  SELECT $1,$2,$3,$4,'approved',now(),user_id FROM inviter
  ON CONFLICT (email) DO UPDATE SET status='approved',decided_at=now(),invited_by=EXCLUDED.invited_by
   WHERE v2_beta_invites.status='pending'
  RETURNING id`,[input.email,input.name,input.instagram,input.about,code]);
 if(done.rowCount)return 'approved';
 const usable=await pool.query(`SELECT 1 FROM v2_invite_codes c WHERE c.code=$1 AND c.used<c.max_uses
  AND NOT EXISTS(SELECT 1 FROM v2_beta_revocations r WHERE r.user_id=c.user_id)`,[code]);
 return usable.rowCount?'approved':'invalid';
}

const send=(res:ServerResponse,status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};

export async function handleInviteCodes(req:IncomingMessage,res:ServerResponse,pathname:string,pool:QueryableV2,currentUser:CurrentUserV2):Promise<boolean>{
 if(pathname!=='/api/invites/me')return false;
 if(req.method!=='GET'){send(res,405,{error:'Method not allowed'});return true;}
 const user=await currentUser(req);
 if(!user){send(res,401,{error:'Not authenticated'});return true;}
 const userId=Number(user.id);
 const row=await ensureInviteCodeV2(pool,userId);
 // Only the people who joined with this account's code; names only, no e-mails.
 const invited=await pool.query(`SELECT i.name,i.decided_at,EXISTS(SELECT 1 FROM account_users u WHERE lower(u.email)=i.email) AS joined
  FROM v2_beta_invites i WHERE i.invited_by=$1 AND i.status='approved' ORDER BY i.decided_at DESC NULLS LAST,i.id DESC LIMIT 100`,[userId]);
 const maxUses=Number(row.max_uses),used=Number(row.used);
 send(res,200,{code:row.code,maxUses,used,remaining:Math.max(0,maxUses-used),
  invited:invited.rows.map(item=>({name:String(item.name),joined:item.joined===true,invitedAt:item.decided_at??null}))});
 return true;
}

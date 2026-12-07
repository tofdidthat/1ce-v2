// Invite codes schema, applied once per process on first use (after T133's).
// Same statements as history/database/031_invite_codes.sql; a test keeps them equal.
import type {QueryableV2} from '../../../packages/shared/contracts.js';
import {ensureT133Schema} from './t133-schema.js';

export const inviteCodesSchemaStatements:readonly string[]=[
 "CREATE TABLE IF NOT EXISTS v2_invite_codes ( user_id INTEGER PRIMARY KEY REFERENCES account_users(id) ON DELETE CASCADE, code TEXT NOT NULL UNIQUE CHECK(code ~ '^[A-HJ-NP-Z2-9]{8}$'), max_uses INTEGER NOT NULL DEFAULT 3 CHECK(max_uses BETWEEN 0 AND 1000), used INTEGER NOT NULL DEFAULT 0 CHECK(used >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT now() )",
 "ALTER TABLE v2_beta_invites ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL",
 "CREATE INDEX IF NOT EXISTS v2_beta_invites_invited_by_idx ON v2_beta_invites(invited_by,created_at DESC) WHERE invited_by IS NOT NULL"
];

let ready:Promise<void>|null=null;
/** Idempotent (IF NOT EXISTS only); retried on the next call if a statement fails. */
export function ensureInviteCodesSchema(pool:QueryableV2):Promise<void>{
 if(!ready)ready=(async()=>{await ensureT133Schema(pool);for(const statement of inviteCodesSchemaStatements)await pool.query(statement);})().catch(error=>{ready=null;throw error;});
 return ready;
}
/** Tests only: forget the cached result. */
export function resetInviteCodesSchemaForTests(){ready=null;}

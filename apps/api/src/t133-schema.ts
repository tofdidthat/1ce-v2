// T133 schema (beta invites and revocations), applied once per process on first use.
// Same statements as history/database/029_t133_beta_invites.sql; a test keeps them equal.
import type {QueryableV2} from '../../../packages/shared/contracts.js';

export const t133SchemaStatements:readonly string[]=[
 "CREATE TABLE IF NOT EXISTS v2_beta_invites ( id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE CHECK(email=lower(email) AND char_length(email) BETWEEN 3 AND 254), name TEXT NOT NULL CHECK(char_length(name) BETWEEN 1 AND 80), instagram TEXT CHECK(instagram IS NULL OR instagram ~ '^[a-z0-9._]{1,30}$'), about TEXT NOT NULL CHECK(char_length(about) BETWEEN 1 AND 300), status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','revoked')), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ, decided_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL )",
 "CREATE INDEX IF NOT EXISTS v2_beta_invites_status_idx ON v2_beta_invites(status,created_at DESC)",
 "CREATE TABLE IF NOT EXISTS v2_beta_revocations ( user_id INTEGER PRIMARY KEY REFERENCES account_users(id) ON DELETE CASCADE, revoked_at TIMESTAMPTZ NOT NULL DEFAULT now(), revoked_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL )"
];

let ready:Promise<void>|null=null;
/** Idempotent (CREATE ... IF NOT EXISTS only); retried on the next call if a statement fails. */
export function ensureT133Schema(pool:QueryableV2):Promise<void>{
 if(!ready)ready=(async()=>{for(const statement of t133SchemaStatements)await pool.query(statement);})().catch(error=>{ready=null;throw error;});
 return ready;
}
/** Tests only: forget the cached result. */
export function resetT133SchemaForTests(){ready=null;}

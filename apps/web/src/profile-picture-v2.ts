// Build the public avatar route from the current v2 API base; never expose R2 object keys.
import type {AccountUserV2} from './account-identity-v2';
import {apiBase} from './api-client-v2';
export function profilePictureV2(user: AccountUserV2|null|undefined): string {
 if (!user) return '';
 if (user.has_avatar && user.id) {
  if (apiBase) return apiBase + '/api/public/avatar/' + encodeURIComponent(String(user.id))
   + '?v=' + encodeURIComponent(String(user.avatar_updated_at || '1'));
 }
 return typeof user.picture === 'string' ? user.picture : '';
}

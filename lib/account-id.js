export const gmailAccountIdPattern=/^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/;
export const GMAIL_ACCOUNT_ID_ERROR='Clipping account ID must be a valid email address ending with @gmail.com.';

export function isGmailAccountId(value){
  return typeof value==='string' && gmailAccountIdPattern.test(value) && !value.includes('..');
}

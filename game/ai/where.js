// The address of the family's own server for the AI friends, Daddy's letters and what a child sends back (see server/README.md). This is the only outside address in the game,
// and it is only used when a parent has typed the family code.
export const SERVER = 'https://cuddle-club-friends.vercel.app/api/friend';
// Daddy's letters come from the same server, and hearts and pictures go to it (server/lib/mail.js). It is asked only when the family code has been typed.
export const MAIL = SERVER.replace(/friend$/, 'mail');

// A start-screen gate for one player, not real security: everything here runs in the visitor's browser.
const USER = 'ahmed', PASS_SHA256 = '5bcdf4e91bc064c5cd516237201d3cd1afc0a42885ed6af4a81a90081de145a8';

export async function check(user, pass) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass.replace(/\s/g, '')));
  return user.trim().toLowerCase() === USER && [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('') === PASS_SHA256;
}

// Prints a storable admin password hash. Reads the password from stdin so it never appears in
// shell history or process lists:  node scripts/hash-password.js < password.txt
const SEC = require('../lib/security');
let buf = '';
process.stdin.on('data', d => buf += d).on('end', () => {
  const pw = buf.replace(/\r?\n$/, '');
  if (pw.length < 10) { console.error('Password must be at least 10 characters.'); process.exit(1); }
  console.log(SEC.hashPassword(pw));
});

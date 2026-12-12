import { hashPassword } from '../server/auth.mjs';
const password = process.argv[2];
if (!password) {
  console.error('Uso: node scripts/create-admin-password.mjs "sua-senha"');
  process.exit(1);
}
console.log(hashPassword(password));

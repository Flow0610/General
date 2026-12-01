// 비밀번호 재설정 링크 만들기 (서버를 실행하는 PC에서): node reset-password.js 이메일
// 팀 소유자가 자기 비밀번호를 잊었을 때 쓰는 방법입니다. 멤버·관리자는 팀 소유자/관리자가
// '멤버 설정'에서 링크를 만들어 줄 수 있습니다.
'use strict';
const { db, createResetToken } = require('./server');

const email = String(process.argv[2] || '').trim().toLowerCase();
const port = Number(process.env.PORT) || 3000;
if (!email) {
  console.log('사용법: node reset-password.js 이메일\n');
  const users = db.prepare('SELECT email, name FROM users ORDER BY id').all();
  console.log(users.length ? '가입된 계정:\n' + users.map((u) => `  ${u.email}  (${u.name})`).join('\n') : '가입된 계정이 없습니다.');
  process.exit(1);
}
const u = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email);
if (!u) {
  console.log(`'${email}'로 가입된 계정이 없습니다. 이메일 없이 실행하면 가입된 계정 목록을 볼 수 있습니다.`);
  process.exit(1);
}
const { token, expires_at } = createResetToken(u.id, null);
console.log(`${u.name} (${email}) 계정의 비밀번호 재설정 링크입니다. 24시간 동안 한 번만 쓸 수 있습니다.\n`);
console.log(`  http://localhost:${port}/#/reset/${token}\n`);
console.log('서버가 켜진 상태에서 이 PC의 브라우저로 위 주소를 여세요.');
console.log(`다른 기기에서 열려면 localhost 대신 이 PC의 주소를 넣으세요. (만료: ${new Date(expires_at).toLocaleString('ko-KR')})`);
process.exit(0);

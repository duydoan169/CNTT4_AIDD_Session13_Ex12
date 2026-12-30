// Gửi cùng một chuỗi yêu cầu vào hai bản của app, mỗi bản một CSDL tạm.
// Cách chạy: node evidence/so-sanh.mjs <thư mục bản trước> <thư mục bản sau>
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const booking = {roomId: 1, owner: 'Nam', title: 'Họp', date: '2030-06-01', startTime: '09:00', endTime: '10:00'};

const cases = {
  '1. Lọc theo owner: thứ tự giờ trong ngày': async ({call}) => {
    await call('POST', '/api/bookings', {...booking, startTime: '14:00', endTime: '15:00'});
    await call('POST', '/api/bookings', {...booking, startTime: '08:00', endTime: '09:00'});
    const {status, body} = await call('GET', '/api/bookings?owner=Nam');
    return {status, gio: body.filter((b) => b.date === booking.date).map((b) => b.startTime)};
  },
  '2. Tạo lịch đơn có khoảng trắng đầu/cuối': async ({call}) => {
    const {status} = await call('POST', '/api/bookings', {...booking, owner: ' Nam ', title: '  Họp  '});
    const row = (await call('GET', '/api/bookings')).body.find((b) => b.date === booking.date);
    return {status, owner: row.owner, title: row.title};
  },
  '3. Hủy bằng POST': async ({call}) => {
    const result = await call('POST', '/api/bookings/1/cancel', {scope: 'single'});
    return {...result, trongCSDL: (await call('GET', '/api/bookings')).body.find((b) => b.id === 1).status};
  },
  '4a. Hủy lần hai một lịch đã hủy': async ({call}) => {
    await call('PATCH', '/api/bookings/1/cancel', {scope: 'single'});
    return call('PATCH', '/api/bookings/1/cancel', {scope: 'single'});
  },
  '4b. Hủy "following" từ buổi đã hủy': async ({call}) => {
    await call('POST', '/api/bookings', {...booking, repeatWeekly: true, weeks: 3});
    const series = async () => (await call('GET', '/api/bookings')).body.filter((b) => b.seriesId);
    const [first] = await series();
    await call('PATCH', `/api/bookings/${first.id}/cancel`, {scope: 'single'});
    const result = await call('PATCH', `/api/bookings/${first.id}/cancel`, {scope: 'following'});
    return {...result, trongCSDL: (await series()).map((b) => b.status)};
  },
  '4c. Hủy lịch đã hủy và đã qua giờ (sửa thẳng CSDL tạm)': async ({call, dbPath}) => {
    const db = new DatabaseSync(dbPath);
    db.exec("UPDATE bookings SET status = 'cancelled', date = '2020-01-01' WHERE id = 1");
    db.close();
    return call('PATCH', '/api/bookings/1/cancel', {scope: 'single'});
  },
};

async function run(dir, port, scenario) {
  const temp = mkdtempSync(join(tmpdir(), 'so-sanh-'));
  const dbPath = join(temp, 'test.db');
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: resolve(dir),
    env: {...process.env, PORT: String(port), DB_PATH: dbPath},
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exited = new Promise((done) => child.once('exit', done));
  const call = async (method, path, payload) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {method, body: payload && JSON.stringify(payload)});
    return {status: response.status, body: await response.json()};
  };
  try {
    await Promise.race([
      new Promise((ready) => child.stdout.once('data', ready)),
      exited.then(() => { throw new Error(`Server ở ${dir} không khởi động được`); }),
    ]);
    return JSON.stringify(await scenario({call, dbPath}));
  } finally {
    child.kill();
    await exited;
    rmSync(temp, {recursive: true, force: true});
  }
}

const [before, after] = process.argv.slice(2);
let port = 5300;
let different = 0;
for (const [name, scenario] of Object.entries(cases)) {
  const old = await run(before, port++, scenario);
  const now = await run(after, port++, scenario);
  if (old !== now) different += 1;
  console.log(`${name}\n  Trước: ${old}\n  Sau:   ${now}\n  => ${old === now ? 'GIỐNG' : 'KHÁC'}\n`);
}
console.log(`Số trường hợp khác nhau: ${different}/${Object.keys(cases).length}`);

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const WAIT_MS = 10_000;
const sleep = new Int32Array(new SharedArrayBuffer(4));
// Windows đôi khi trả về EPERM khi tiến trình khác đang xóa thư mục.
const disappearing = (err) => err.code === 'ENOENT' || (process.platform === 'win32' && err.code === 'EPERM');

// Một tiến trình khác có thể đã thu hồi khóa cũ và cấp khóa mới.
// Chỉ xóa đúng dấu chủ đã thấy. rmdir chỉ xóa được thư mục trống.
function release(dir, owner) {
  if (owner) {
    try {
      fs.unlinkSync(path.join(dir, owner));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  try {
    fs.rmdirSync(dir);
  } catch (err) {
    if (!disappearing(err) && !['ENOTEMPTY', 'EEXIST'].includes(err.code)) throw err;
  }
}

function recover(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch (err) {
    if (disappearing(err)) return;
    throw err;
  }
  if (!entries.length) return release(dir);
  const [owner] = entries;
  const match = /^(\d+)-[0-9a-f-]{36}$/.exec(owner);
  if (!match || entries.length !== 1) return;
  try {
    process.kill(Number(match[1]), 0);
  } catch (err) {
    // Chỉ thu hồi khi chắc chắn PID đã chết, kể cả khi phải chờ hết hạn.
    if (err.code === 'ESRCH') release(dir, owner);
  }
}

// Khóa cục bộ giữa các tiến trình trên cùng máy. fn phải chạy đồng bộ.
export function withLock(dir, fn) {
  const owner = `${process.pid}-${randomUUID()}`;
  let held = `${dir}.${owner}`;
  const cleanup = () => release(held, owner);
  fs.mkdirSync(held);
  process.once('exit', cleanup); // die() và process.exit(2) bỏ qua finally.
  try {
    // Công bố cả thư mục đã có chủ trong một lần rename. Không tiến trình
    // nào thay thế được thư mục đang chứa dấu chủ, kể cả khi dọn khóa cũ.
    fs.writeFileSync(path.join(held, owner), '');
    const deadline = performance.now() + WAIT_MS;
    for (;;) {
      try {
        fs.renameSync(held, dir);
        held = dir;
        break;
      } catch (err) {
        // Windows báo EPERM khi thư mục đích đã có.
        if (!['EEXIST', 'ENOTEMPTY', 'EPERM', 'EACCES', 'EBUSY'].includes(err.code)) throw err;
        if (performance.now() >= deadline) throw new Error(`Hết thời gian chờ khóa ${dir}`, { cause: err });
        recover(dir);
        Atomics.wait(sleep, 0, 0, 10);
      }
    }
    return fn();
  } finally {
    process.off('exit', cleanup);
    cleanup();
  }
}

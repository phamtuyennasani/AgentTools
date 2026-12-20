import { face, say, wait } from '/office-actors.js';

const TURN = 2.55; // chừa 0,2 giây trống giữa hai bong bóng
const dialogues = [
  ['Sen Tây Hồ thơm quá!', 'Ướp trà chắc ngon lắm.'],
  ['Qua cầu dạo một vòng nhé?', 'Ừ, men theo hàng liễu đi.'],
  ['Ta vừa pha trà sen.', 'Có phần ta chứ?', 'Có cả bánh nữa đấy!'],
  ['Gió hồ mát thật.', 'Đứng đây thêm chút nhé.'],
  ['Đố biết ta mang gì?', 'Hạt sen à?', 'Suýt đúng. Mứt sen!'],
  ['Tối nay đi ngắm trăng nhé?', 'Hẹn nhau bên cầu cũ!'],
];

// Mỗi người chỉ tham gia lúc đang dừng chân trong một chặng đi dạo.
export function createConversations(urgent, now) {
  const resting = new Set();
  let active = null;
  let nextAt = 0;
  let topic = 0;

  function meet(visit) {
    if (active || now() < nextAt) return;
    for (const other of resting) {
      if (other === visit || urgent(other.actor)) continue;
      if (visit.actor.pos.distanceTo(other.actor.pos) > 4.6) continue;
      const pair = [other, visit];
      active = { pair, lines: dialogues[topic], facing: 0, start: Infinity };
      topic = (topic + 1) % dialogues.length;
      for (const v of pair) {
        v.chat = active;
        v.actor.activity = 'trò chuyện';
      }
      return;
    }
  }

  function finish() {
    for (const { actor, activity, spokenUntil } of active.pair) {
      actor.activity = activity;
      actor.pose = null;
      if (actor.bubbleUntil === spokenUntil) actor.bubble.visible = false;
    }
    active = null;
    nextAt = now() + 5 + Math.random() * 4;
  }

  function* pause(a) {
    if (urgent(a)) return;
    const visit = { actor: a, activity: a.activity, chat: null };
    resting.add(visit);
    try {
      meet(visit);
      if (!visit.chat) {
        yield wait(2 + Math.random() * 6.7, null, () => urgent(a) || !!visit.chat || !resting.has(visit));
      }
      const chat = visit.chat;
      if (!chat || chat !== active) return;
      const [first, second] = chat.pair;
      const other = visit === first ? second.actor : first.actor;
      const stop = () => active !== chat || urgent(a) || urgent(other);
      if (stop()) return;
      yield { ...face(other.pos), abort: stop };
      if (stop()) return;

      // Cả hai dùng giờ của cùng khung hình, kể cả khi một người xoay lâu hơn.
      if (++chat.facing === 2) chat.start = now() + 0.65;
      yield wait(Infinity, 'listen', () => stop() || now() >= chat.start);
      for (const [i, line] of chat.lines.entries()) {
        if (stop()) return;
        const speaking = visit === chat.pair[i % 2];
        const end = now() + TURN;
        if (speaking) {
          say(a, now(), line, TURN - 0.2);
          visit.spokenUntil = a.bubbleUntil;
        }
        yield wait(Infinity, speaking ? 'talk' : 'listen', () => stop() || now() >= end);
      }
    } finally {
      resting.delete(visit);
      if (active && visit.chat === active) finish();
    }
  }

  function reset() {
    if (active) finish();
    resting.clear();
    nextAt = 0;
  }

  return { pause, reset };
}

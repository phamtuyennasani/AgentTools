// Hướng +Z trong hệ cục bộ là cửa cung. Cả kiến trúc, người và đường đều xoay cùng đảo.
export const SCALE = 1.42;
let order = 0;
const palace = (x,z,rot,name,title,tint,screen='code',wide=false) => ({
  pos:[x,z], name, title, tint, screen, wide, flip:x>0, rot,
  base:wide?1.76:0.88, index:order++,
});

export const ROOMS = {
  orchestrator: palace(0,-35,0,'Điều phối','Kim Loan Điện',0xb53326,'code',true),
  'basecode-surveyor': palace(-24.9,-30.4,.53,'Khảo sát','Quan Tinh Các',0x3e7376),
  'design-analyst': palace(24.9,-30.4,-.53,'Phân tích','Đan Thanh Các',0xb04455,'design'),
  'html-builder': palace(-43.4,-14.1,.72,'Dựng HTML','Cẩm Tú Cung',0xe07468,'design'),
  'html-reviewer': palace(-43.4,11.99,.41,'Duyệt HTML','Minh Nguyệt Cung',0x885490,'compare'),
  'backend-config': palace(43.4,-14.1,-.72,'Backend','Huyền Cơ Điện',0x545e9d),
  'asset-data': palace(43.4,11.99,-.41,'Dữ liệu','Văn Uyên Các',0x398465,'design'),
  'block-coder': palace(24.8,29.6,-.22,'Lập trình','Văn Hoa Điện',0x24588d),
  'block-fixer': palace(-24.8,29.6,.22,'Sửa lỗi','Trường Xuân Cung',0x307b74),
  'block-tester': palace(-1.7,35.6,.095,'Kiểm thử','Thần Vũ Lâu',0x996430,'compare'),
};
export function fromHall({pos:[x,z],rot},u,v) {
  const c=Math.cos(rot),s=Math.sin(rot);
  return [x+c*u+s*v,z-s*u+c*v];
}
export function toHall({pos:[x,z],rot},X,Z) {
  const c=Math.cos(rot),s=Math.sin(rot);
  return [c*(X-x)-s*(Z-z),s*(X-x)+c*(Z-z)];
}
export const TRAY_POS = { inbox: [-6.6,-11.1], queue: [6.6,-11.1], user: [-4.27,-7.18], done: [-6.5,11.59] };
export const STAIR_TOP = 3.45, STAIR_END = 5.42;
export const BANK = 15;
export const bridgeHeight = x => 0.96*Math.sin(Math.PI*Math.max(0,Math.min(1,(Math.abs(x)-2)/12)));

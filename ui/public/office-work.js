// Chuyển động trên án thư. Vật dụng và hai điểm nắm dùng chung hệ trục của bàn.
import * as THREE from 'three';
import { M, group, put, rbox, box, cyl, ball } from '/office-parts.js';

const { smoothstep, lerp } = THREE.MathUtils;

// Từng nét mực kéo dài đến đầu bút, ngừng khi nhấc bút chuyển nét.
function calligraphy(page) {
  const brush = group(
    put(cyl(.023,.001,.089,M.inkWet,12),0,.0445,0),
    put(cyl(.022,.023,.048,M.paper,12),0,.113,0),
    put(cyl(.017,.018,.45,M.roseDark,12),0,.36,0),
    put(cyl(.023,.023,.04,M.gold,12),0,.151,0),
    put(cyl(.022,.022,.066,M.lacquer,12),0,.553,0),
    put(cyl(.023,.023,.016,M.gold,12),0,.591,0),
    put(ball(.023,M.jade,10),0,.613,0)
  );
  page.add(brush);
  // Chữ trên giấy quay về người viết.
  const path = [
    [-.025,.109,-.025,-.071], [.045,.056,.045,-.066],
    [.045,-.066,-.096,-.066], [-.096,.05,-.096,-.083],
    [.218,.085,.197,-.09], [.143,.061,.143,-.069], [.086,.097,.086,-.1],
  ];
  const marks = path.map(([x,z,u,v]) => {
    const line = put(box(.015,.0016,Math.hypot(u-x,v-z),M.ink,false),x,.015,z,0,Math.atan2(u-x,v-z));
    page.add(line);
    return line;
  });
  function write(pose,t) {
    const beat = t * 1.51 % path.length;
    const i = Math.floor(beat), f = beat-i;
    const [x,z,u,v] = path[i], [nx,nz] = path[(i+1)%path.length];
    const stroke = smoothstep(f,0,.63);
    const shift = smoothstep(f,.63,1);
    const lift = Math.sin(shift * Math.PI);
    for (let j=0;j<marks.length;j++) {
      const [x,z,u,v] = path[j];
      const k = j<i ? 1 : j===i ? stroke : 0;
      marks[j].visible = k>0;
      marks[j].scale.z = k;
      marks[j].position.set(lerp(x,u,k*.5),.015,z + (v-z)*k*.5);
    }
    brush.position.set(lerp(lerp(x,u,stroke),nx,shift),.016+.114*lift,lerp(lerp(z,v,stroke),nz,shift));
    brush.rotation.set(-.14 + .15*Math.sin(t*5),0,-.36-.15*Math.sin(t*3.2));
    pose.right.set(0,.208,0).applyQuaternion(brush.quaternion).add(brush.position);
    pose.left.set(-.258,.106+.027*lift,-.01 + .036*Math.sin(t*2));
    pose.look = brush.position.x * .96;
    pose.nod = .30 - lift*.102 + .04*Math.sin(t*3.2);
    pose.tilt = .166 - .065*lift;
  }
  return { tool:brush, animate:write };
}

function stamping(page) {
  const seal = group(
    put(rbox(.153,.024,.153,.008,M.lacquer),0,.012,0),
    put(rbox(.15,.065,.15,.01,M.jade),0,.055,0),
    put(rbox(.154,.014,.154,.004,M.gold),0,.073,0),
    put(cyl(.035,.051,.103,M.jade,12),0,.136,0),
    put(ball(.049,M.gold,14),0,.197,0)
  );
  const print = group(
    put(box(.143,.002,.143,M.lacquer,false),0,.016,0),
    put(box(.117,.002,.117,M.paper,false),0,.018,0)
  );
  for (let i=-1;i<=1;i++) print.add(put(box(.021,.002,.097,M.lacquer,false),i*.033,.02,0));
  print.position.x = .108;
  page.add(seal, print);
  function stamp(pose,t) {
    const f = t % 3.18;
    const down = smoothstep(f,.95,1.18)-smoothstep(f,1.5,1.95);
    const aside = smoothstep(f,1.78,2.21) - smoothstep(f,2.66,3.18);
    seal.position.set(.108+.21*aside,.016+(.212+.025*Math.sin(t*4))*(1-down),.016*aside);
    seal.rotation.z = -.2*(1-down);
    print.visible = f>=1.17 && f<2.85;
    pose.right.set(0,.13,0).applyQuaternion(seal.quaternion).add(seal.position);
    pose.left.set(-.185-.083*aside,.108+.084*aside,.02-.129*aside);
    pose.look = -.15*Math.cos(f*2);
    pose.nod = .215+.152*down-.11*aside;
    pose.tilt = .104+.114*down;
  }
  return { tool:seal, animate:stamp };
}

function counting(board) {
  // Tay luân phiên chạm từng cột, đẩy hạt về xà rồi nhấc sang cột mới.
  const columns = [1,7,3,5,2,6,0,8];
  function count(pose,t) {
    const beat = t*2.22;
    const i = Math.floor(beat), column = columns[i%8];
    const f = beat-i, press = smoothstep(f,.10,.32)-smoothstep(f,.59,.92);
    const amount = smoothstep(f,.31,.58);
    const reverse = Math.floor(i/8)%2;
    const progress = reverse ? 1-amount : amount;
    board.slide(column,progress);
    const dx = (column-4)*.066;
    for (let side=-1;side<=1;side+=2) {
      const hand = side<0 ? pose.left : pose.right;
      const k = Math.sign(dx)===side ? press : 0;
      const hover = .191 + .042*Math.sin(t*5+side);
      hand.set(lerp(side*.226,dx,k),lerp(hover,.115,k),lerp(-.041,-.078+progress*.06,k));
    }
    pose.look = .158*Math.sin(beat*Math.PI - 2.36);
    pose.tilt = .148+.031*press;
    pose.nod = .23 + .073*press + .046*Math.sin(t*3);
  }
  return { animate:count };
}

export function createDeskWork({ board, ink, stamps, writes }) {
  const { tool, animate } = stamps ? stamping(board.group) : writes ? calligraphy(board.group) : counting(board);
  const pose = { left:new THREE.Vector3(), right:new THREE.Vector3() };
  if (tool) tool.visible = false;
  return (active, t, wave) => {
    if (tool) tool.visible = active;
    if (writes) ink.restingBrush.visible = !active;
    if (!active) return null;
    animate(pose,wave ? t : 1.72);
    pose.left.add(board.group.position);
    pose.right.add(board.group.position);
    return pose;
  };
}

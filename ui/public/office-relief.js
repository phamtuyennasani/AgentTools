// Kim long hí châu. Các đường chạm nằm trên mặt XY của đĩa, nhô ra theo +Z.
import * as THREE from 'three';
import { canvasTexture, mesh, put, rng, std } from '/office-parts.js';

const { PI, sin, cos } = Math;
const TAU = 2 * PI;
const gold = 0xf2ad3e, light = 0xffdf88, amber = 0xc16b20, bronze = 0x82421c;
const ivory = 0xffefbb, red = 0xb5261b, ink = 0x321715;
const stone = 0xc2beaa, white = 0xf4ebd2, jade = 0x167664, deep = 0x094539;
const pearlX = .53, pearlY = .005;

// Gom các mặt tròn xoay, nét chạm và hạt khảm cùng chất liệu vào một lưới.
function carving(parent, material, shadow = false, relief = false) {
  const positions = [], colors = [], indices = [], palette = new Map();
  function vertex(x, y, z, hex) {
    if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex));
    const color = palette.get(hex);
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
  }
  function surface(rows, sides, drawRow) {
    const start = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      const point = drawRow(i / rows, i);
      for (let j = 0; j < sides; j++) {
        point(TAU * j / sides, j);
        if (!i) continue;
        const a = start + (i - 1) * sides + j;
        const b = j === sides - 1 ? a - j : a + 1;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  function bead(color, x, y, z, w, h = w, d = w, tilt = 0, n = 9) {
    surface(Math.ceil(n * .55), n, t => {
      const r = sin(PI * t), v = -h * cos(PI * t);
      return a => {
        const u = w * r * sin(a);
        vertex(x + u * cos(tilt) - v * sin(tilt), y + v * cos(tilt) + u * sin(tilt), z + d * r * cos(a), color);
      };
    });
  }
  function lathe(profile, oval = 1, disc = false) {
    surface(profile.length - 1, disc ? 72 : 44, (_, i) => {
      const [r, y, color] = profile[i];
      return a => {
        const x = r * sin(a), z = oval * r * cos(a);
        if (disc) vertex(x, -z, y, color);
        else vertex(x, y, z, color);
      };
    });
  }
  function rim(color, radius, depth, width) {
    surface(72, 6, t => a => {
      const r = radius - width * cos(a);
      vertex(r * cos(t * TAU), r * sin(t * TAU), depth + width * sin(a), color);
    });
  }
  // Điểm điều khiển của mỗi nét lưu [x, y, bán kính]. Có thể vuốt nét về 0 ở đầu mây, sừng, vuốt.
  function stroke(color, z, path, height = .74, sides = 6) {
    const line = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    const steps = (path.length - 1) * 3;
    surface(steps + 2, sides, (_, i) => {
      const t = THREE.MathUtils.clamp((i - 1) / steps, 0, 1);
      const p = line.getPoint(t), dir = line.getTangent(t);
      const width = i && i <= steps + 1 ? Math.max(0, p.z) : 0;
      const normal = width / Math.hypot(dir.x, dir.y);
      return a => {
        // Vát phần dưới xuống sát mặt ngọc, giữ râu và mí mắt tách khỏi nền.
        const bevel = relief && sin(a) < -.2 && z < .31;
        const depth = bevel ? Math.min(1.17 * z, width * 3.4) : height * width;
        vertex(p.x - dir.y * normal * cos(a), p.y + dir.x * normal * cos(a),
          z + depth * sin(a), bevel ? bronze : color);
      };
    });
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    parent.add(mesh(g, material, shadow));
  }
  return { vertex, surface, bead, rim, lathe, stroke, finish };
}

// Vân ngọc loang nhiều lớp, hồi văn và những nét mây khắc chìm quanh lòng đĩa.
function jadeMap() {
  return canvasTexture(512, 512, (g, w) => {
    const random = rng(73);
    const tile = document.createElement('canvas');
    const brush = tile.getContext('2d');
    g.fillStyle = '#065347';
    g.fillRect(0, 0, w, w);
    for (const size of [6, 14, 32, 84, 230]) {
      tile.width = tile.height = size;
      for (let i = 0; i < size * size; i++) {
        brush.fillStyle = random() < .5 ? '#69e0b2' : '#001b22';
        brush.globalAlpha = random() * .8 / Math.sqrt(size);
        brush.fillRect(i % size, Math.floor(i / size), 1, 1);
      }
      g.drawImage(tile, 0, 0, w, w);
    }
    g.translate(w / 2, w / 2);
    g.scale(w / 3, -w / 3);
    const glow = g.createRadialGradient(pearlX, pearlY, 0, 0, 0, 1.4);
    glow.addColorStop(0, '#b6ffce');
    glow.addColorStop(.28, '#45dda366');
    glow.addColorStop(.78, '#001a261a');
    glow.addColorStop(1, '#001628db');
    g.fillStyle = glow;
    g.fillRect(-1.5, -1.5, 3, 3);
    for (let i = 0; i < 16; i++) {
      g.rotate(TAU / 16);
      g.strokeStyle = '#92e5b96a';
      g.lineWidth = .009;
      g.stroke(new Path2D('M-.28 1.24Q-.18 1.16 -.04 1.19C.18 1.25 .14 1.03 .01 1.07C-.08 1.09 -.02 1.2 .03 1.13'));
    }
    g.strokeStyle = '#773711';
    g.lineWidth = .142;
    g.beginPath();
    g.arc(0, 0, 1.417, 0, TAU);
    g.stroke();
    g.strokeStyle = '#ffdb7a';
    g.lineWidth = .019;
    for (let i = 0; i < 48; i++) {
      g.rotate(TAU / 48);
      g.stroke(new Path2D('M-.097 1.37H-.07V1.47H.07V1.37H.004V1.423H.03'));
    }
  });
}

function medallion(metal, enamel) {
  enamel.lathe([
    [0, -.28, deep], [1.39, -.28, deep], [1.52, -.23, jade], [1.58, -.16, deep],
    [1.58, -.068, jade], [1.52, .014, 0x55b391], [1.48, -.008, jade], [0, -.008, deep],
  ], 1, true);
  for (const [r, z, w, color] of [[1.56, -.192, .024, gold], [1.575, -.083, .023, amber],
    [1.505, .024, .036, gold], [1.338, .028, .032, light], [1.29, .018, .012, gold]]) {
    metal.rim(color, r, z, w);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, x = 1.419 * cos(a), y = 1.419 * sin(a);
    metal.bead(light, x, y, .06, .118, .146, .056, a, 8);
    metal.bead(bronze, x, y, .096, .09, .113, .039, a, 8);
    enamel.bead(i % 2 ? jade : red, x, y, .113, .069, .091, .057, a);
  }
}

function dragon(metal, enamel) {
  const { stroke, bead } = metal;
  const spine = new THREE.CatmullRomCurve3([
    [-.36, .55, .212], [-.76, .394, .211], [-.92, .065, .193], [-.8, -.25, .185],
    [-.53, -.395, .17], [-.244, -.414, .158], [.04, -.575, .14], [.14, -.819, .116],
    [-.022, -.974, .102], [-.225, -.909, .081], [-.145, -.757, .076], [.28, -.82, .09],
    [.714, -.657, .091], [.981, -.24, .077], [1, .24, .06], [.875, .536, .045], [.73, .686, .02],
  ].map(p => new THREE.Vector3(...p)));
  // Từng hàng vảy có một mép cong nhô cao, phần bụng nhạt hơn phần sống lưng.
  const rings = 42;
  metal.surface(rings * 3, 20, (t, i) => {
    const step = i % 3;
    const z = .12 + .055 * Math.cos(t * 3 * PI);
    return (a, j) => {
      const k = THREE.MathUtils.clamp(t + .18 * cos(a * 5 + PI * i / 3) / rings, 0, 1);
      const p = spine.getPointAt(k), dir = spine.getTangentAt(k);
      const r = p.z * [1.01, .99, 1.04][step];
      const u = r * cos(a) / Math.hypot(dir.x, dir.y);
      const color = j < 4 ? [amber, ivory, light] : [bronze, gold, light];
      const depth = sin(a) < 0 ? z * (1 + sin(a)) : z + .91 * r * sin(a);
      metal.vertex(p.x - dir.y * u, p.y + dir.x * u, depth, color[step]);
    };
  });
  for (let i = 0; i < 23; i++) {
    const t = .052 + i * .039;
    if (t > .47 && t < .72) continue;
    const p = spine.getPointAt(t), d = spine.getTangentAt(t);
    const at = (u, v, r) => [p.x + (d.x * u + d.y * v) * p.z, p.y + (d.y * u - d.x * v) * p.z, p.z * r];
    stroke(gold, .117, [at(0, .77, .39), at(.23, 1.19, .234), at(.85, 1.53, .001)], .77, 5);
  }
  // Chùm lửa ở đuôi.
  stroke(gold, .08, [[.969,.39,.003],[.786,.63,.069],[.647,.842,.068],[.41,1.015,0]]);
  stroke(amber, .07, [[.88,.51,.01],[.693,.641,.067],[.515,.71,.047],[.49,.893,0]]);
  stroke(light, .103, [[.797,.616,.005],[.655,.592,.047],[.518,.596,.035],[.429,.666,0]]);
  // Chân trước và các móng ôm lấy minh châu.
  stroke(amber, .217, [[-.734,-.242,.034],[-.465,-.144,.083],[-.284,-.244,.095],[.014,-.29,.064],[.254,-.25,.078]]);
  stroke(gold, .26, [[-.695,-.25,.01],[-.461,-.163,.068],[-.239,-.237,.074],[.043,-.266,.058],[.26,-.222,.064]]);
  stroke(light, .26, [[-.268,-.235,.05],[-.361,-.108,.049],[-.567,-.06,0]]);
  bead(gold, .29, -.225, .247, .12, .08, .088, .48);
  for (let i = 0; i < 3; i++) {
    const x = .27 + i * .094, y = -.185 - i * .054;
    stroke(light, .27, [[.295,-.245,.04],[x,y,.035],[x+.038,y+.065,.021],[x+.088,y+.091,0]]);
  }
  stroke(light, .277, [[.26,-.24,.037],[.304,-.345,.037],[.433,-.4,0]]);
  // Sừng hươu phân nhánh, bờm rồng và tai.
  stroke(gold, .116, [[-.239,.554,.077],[-.228,.798,.046],[-.409,.948,.042],[-.566,1.094,0]]);
  stroke(light, .119, [[-.286,.88,.043],[-.287,1.021,.028],[-.342,1.159,0]]);
  stroke(light, .109, [[-.124,.553,.073],[.052,.893,.041],[.041,1.021,.027],[-.078,1.175,0]]);
  stroke(gold, .101, [[.047,.874,.04],[.16,.962,.031],[.234,1.123,0]]);
  for (let i = 0; i < 5; i++) {
    const x = -.23 - .055 * i, y = .641 - .104 * i;
    stroke(i % 2 ? amber : gold, .237 + i * .008, [[x,y,.03],[x-.21,y+.03,.102],[x-.36,y+.153,.062],[x-.55,y+.19,0]]);
  }
  stroke(light, .305, [[-.233,.491,.061],[-.466,.623,.098],[-.685,.773,0]]);
  stroke(amber, .368, [[-.255,.514,.032],[-.452,.632,.048],[-.589,.709,0]]);
  // Tạo mặt nghiêng, mắt xếch và hàm há hướng về viên ngọc.
  bead(gold, -.201, .446, .273, .275, .233, .135, -.34, 14);
  enamel.bead(ink, .034, .269, .272, .232, .109, .069, -.282);
  enamel.bead(red, .025, .218, .293, .176, .065, .059, -.12);
  stroke(gold, .308, [[-.234,.444,.146],[-.026,.439,.122],[.144,.357,.086],[.252,.369,.083]]);
  stroke(light, .344, [[-.154,.312,.068],[-.038,.179,.06],[.09,.139,.046],[.195,.148,.051],[.24,.203,.002]]);
  stroke(ivory, .36, [[.172,.302,.032],[.156,.232,.019],[.135,.214,0]]);
  stroke(ivory, .359, [[.041,.329,.023],[.02,.266,0]]);
  bead(light, .232, .381, .338, .102, .087, .078, -.1, 12);
  enamel.bead(ink, .259, .394, .407, .034, .024, .009, .44);
  enamel.bead(ink, -.14, .489, .401, .115, .066, .028, -.27, 14);
  enamel.bead(red, -.128, .485, .418, .076, .049, .027);
  enamel.bead(ink, -.104, .48, .44, .021, .04, .011);
  enamel.bead(white, -.117, .501, .449, .015);
  stroke(light, .419, [[-.46,.673,0],[-.311,.631,.058],[-.136,.562,.063],[-.015,.48,0]]);
  stroke(light, .392, [[-.352,.469,0],[-.273,.415,.048],[-.128,.402,.027],[.007,.433,0]]);
  // Râu cằm và hai dải râu mảnh vắt qua hàm.
  stroke(gold, .302, [[-.19,.289,.067],[-.106,.124,.062],[-.192,-.06,0]]);
  stroke(light, .31, [[-.056,.163,.033],[.043,.026,.033],[.041,-.103,0]]);
  stroke(light, .396, [[.218,.354,.019],[.357,.432,.02],[.511,.417,.014],[.684,.341,.012],[.787,.392,.01],[.763,.478,0]]);
  stroke(light, .398, [[.187,.336,.019],[.075,.31,.019],[-.163,.236,.016],[-.37,.126,.013],[-.54,.163,.011],[-.557,.248,.006],[-.487,.253,0]]);
}

function lotusBase(group) {
  const base = carving(group, std(0xffffff, .63, { vertexColors: true }), true);
  base.lathe([
    [0,0,deep], [1.79,0,deep], [1.858,.044,stone], [1.86,.134,white], [1.792,.184,white],
    [1.71,.195,stone], [1.68,.236,stone], [1.689,.264,light], [1.676,.286,amber],
    [1.483,.29,deep], [1.435,.342,jade], [1.44,.452,jade], [1.588,.516,light],
    [1.572,.573,gold], [1.485,.607,stone], [1.24,.673,white], [0,.686,stone],
  ], .534);
  // Cánh sen hai lớp, mỗi cánh khum vào trong và có một đường gân ở giữa.
  for (let row = 0; row < 2; row++) {
    const count = row ? 18 : 14;
    for (let i = 0; i < count; i++) {
      if (i === 0 || (row && i === count - 1)) continue;
      const a = (i + row * .5) * TAU / count;
      const x = sin(a), z = cos(a);
      base.surface(5, 8, t => {
        const w = sin(PI * Math.pow(t, .84)) * (row ? .302 : .37);
        const h = row ? .288 + .48 * t : .405 + .586 * t;
        const r = (row ? 1.49 : 1.21) + .158 * sin(t * PI) + .32 * t;
        return (angle, j) => {
          const b = w * sin(angle), l = r + w * cos(angle) * .53;
          const color = t === 1 ? light : j === 0 ? white : j === 1 || j === 7 ? (row ? 0xc6d7be : 0x78bca7) : 0x467469;
          base.vertex(l * x + b * z, h, (l * z - b * x) * .492, color);
        };
      });
    }
  }
  // Hai cụm vân như ý đối xứng đỡ chân đĩa.
  const side = [[1.04,.835,.124],[1.266,1.176,.137],[1.483,1.333,.114],
    [1.678,1.235,.1],[1.683,1.071,.093],[1.545,.995,.086],[1.464,1.086,.056],[1.541,1.162,0]];
  const clouds = [...side.map(([x,y,r]) => [-x,y,r]).reverse(), [0,.649,.16], ...side];
  for (const [z, color, width] of [[.29, deep, 1.13], [.372, jade, .94], [.446, light, .39]]) {
    base.stroke(color, z, clouds.map(([x,y,r]) => [x,y,r*width]));
  }
  for (const s of [-1,1]) {
    base.stroke(gold, .32, [[1.16*s,.818,.061],[1.524*s,.882,.068],[1.786*s,.829,.04],[1.959*s,1.019,0]]);
    base.bead(light, s * 1.556, 1.133, .458, .069);
    base.stroke(0x78bca7, .816, [[.083*s,.403,.063],[.315*s,.464,.092],[.519*s,.456,.057],[.739*s,.586,0]]);
    base.stroke(light, .886, [[.127*s,.426,.023],[.336*s,.433,.018],[.601*s,.495,0]]);
  }
  // Bông sen thếp vàng giữ viên ngọc son ở chính giữa chân đĩa.
  for (let i = -4; i <= 4; i++) {
    const a = i * .353;
    const x = sin(a), y = cos(a), z = .847 - .029 * Math.abs(i);
    base.stroke(i % 2 ? gold : light, z, [[.08*x,.464,.062],[.32*x,.496+.263*y,.101],
      [.55*x,.491+.474*y,.064],[.664*x,.478+.548*y,0]]);
    base.stroke(amber, z + .061, [[.18*x,.461+.161*y,.024],[.373*x,.497+.32*y,.025],[.52*x,.488+.49*y,0]]);
  }
  base.bead(bronze, 0, .54, .914, .211, .18, .052, 0, 12);
  base.bead(light, 0, .54, .942, .19, .16, .041, 0, 12);
  base.bead(red, 0, .54, .966, .141, .127, .049, 0, 12);
  base.finish();
}

export function createRelief() {
  const group = new THREE.Group();
  lotusBase(group);
  const disc = put(new THREE.Group(), 0, 2.095, -.177, -.23);
  group.add(disc);
  const gilding = std(0xffffff, .3, { vertexColors: true, metalness: .48, emissive: 0x96460a });
  const metal = carving(disc, gilding, false, true);
  const enamel = carving(disc, std(0xffffff, .31, { vertexColors: true }), true);
  medallion(metal, enamel);
  dragon(metal, enamel);
  metal.finish();
  enamel.finish();

  const map = jadeMap();
  const green = std(0xffffff, .38, { map, emissiveMap: map, emissive: 0x99ffdc });
  disc.add(mesh(new THREE.CircleGeometry(1.5, 84), green, false));

  const pearl = std(0xffecc4, .16, { emissive: 0xffedab });
  disc.add(put(mesh(new THREE.SphereGeometry(.171, 22, 14), pearl, false), pearlX, pearlY, .178));
  const bloom = canvasTexture(96, 96, g => {
    const color = g.createRadialGradient(48,48,0,48,48,48);
    color.addColorStop(0, '#fff7a9');
    color.addColorStop(.27, '#ffca6aba');
    color.addColorStop(.52, '#6effba4f');
    color.addColorStop(1, '#66ffca00');
    g.fillStyle = color;
    g.fillRect(0,0,96,96);
  });
  const glow = new THREE.SpriteMaterial({ map: bloom, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = put(new THREE.Sprite(glow), pearlX, pearlY, .178);
  disc.add(halo);

  function update(t, wave, darkness, hovered) {
    const focus = hovered ? 1 : 0;
    const pulse = wave * sin(2.25 * t);
    gilding.emissiveIntensity = .1 + darkness * .54 + focus * .32;
    green.emissiveIntensity = .11 + darkness * .64 + focus * .55 + pulse * .047;
    pearl.emissiveIntensity = .39 + darkness * .24 + focus * .27 + pulse * .11;
    glow.opacity = .49 + darkness * .23 + focus * .22 + pulse * .054;
    halo.scale.setScalar(.97 + .24 * focus + .068 * pulse);
  }
  update(0, 0, 0, false);
  return { group, update };
}

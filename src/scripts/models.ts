import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { defaultStudyConfig, type StudyConfig } from '../config/study';

type Surface = string | T.MeshStandardMaterial;
const tau = Math.PI * 2;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

function mesh(
  group: T.Group,
  geometry: T.BufferGeometry,
  finish: Surface,
  x = 0,
  y = 0,
  z = 0,
) {
  const material =
    typeof finish === 'string'
      ? new T.MeshStandardMaterial({ color: finish })
      : finish;
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.receiveShadow = object.castShadow = true;
  group.add(object);
  return object;
}
function box(
  g: T.Group,
  w: number,
  h: number,
  d: number,
  r: number,
  c: Surface,
  x: number,
  y: number,
  z: number,
) {
  return mesh(g, new RoundedBoxGeometry(w, h, d, 3, r), c, x, y, z);
}
function lathe(g: T.Group, profile: number[][], c: Surface) {
  return mesh(
    g,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      96,
    ),
    c,
  );
}
function tube(g: T.Group, points: T.Vector3[], r: number, c: Surface) {
  return mesh(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(points), 32, r, 12),
    c,
  );
}
function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function label(
  g: T.Group,
  w: number,
  d: number,
  y: number,
  map: T.Texture,
  x = 0,
  z = 0,
) {
  const face = mesh(
    g,
    new T.PlaneGeometry(w, d),
    new T.MeshStandardMaterial({ map, transparent: true }),
    x,
    y,
    z,
  );
  face.rotation.x = -Math.PI / 2;
  face.castShadow = false;
  return face;
}
function grain(c: CanvasRenderingContext2D, n: number) {
  const { width: w, height: h } = c.canvas;
  const image = c.getImageData(0, 0, w, h);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * n;
    for (let j = 0; j < 3; j++) image.data[i + j] += noise;
  }
  c.putImageData(image, 0, 0);
}
// Bake only rigid, solid-colour parts. Each finish gets a single draw call.
// Moving hinges, paper, printed labels and flower petals stay independent.
function batchRigid(group: T.Group) {
  const batches = new Map<
    string,
    T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]
  >();
  for (const child of group.children) {
    if (
      !(child instanceof T.Mesh) ||
      !(child.material instanceof T.MeshStandardMaterial)
    )
      continue;
    const m = child.material;
    if (m.map || m.transparent) continue;
    const key = [m.side, m.roughness, m.metalness, !!child.geometry.index].join(
      '/',
    );
    const batch = batches.get(key) ?? [];
    batch.push(child);
    batches.set(key, batch);
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const merged = mergeGeometries(
      parts.map((part) => {
        part.updateMatrix();
        const geo = part.geometry.applyMatrix4(part.matrix);
        const colors = new Float32Array(geo.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3)
          part.material.color.toArray(colors, i);
        return geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      }),
    );
    const finish = parts[0].material.clone();
    finish.color.set(0xffffff);
    finish.vertexColors = true;
    for (const part of parts) {
      group.remove(part);
      part.geometry.dispose();
      part.material.dispose();
    }
    mesh(group, merged, finish);
  }
}
function journal(g: T.Group, cover: T.Group, copy: StudyConfig['journal']) {
  const linen = '#253d34';
  box(g, 2.98, 0.11, 4.29, 0.05, linen, 0, 0.06, 0);
  box(g, 2.84, 0.4, 4.12, 0.045, '#af9168', 0, 0.3, 0);
  for (let i = 0; i < 14; i++)
    box(
      g,
      2.85 + (i % 3) * 0.005,
      0.027,
      4.13 + (i % 4) * 0.006,
      0.008,
      i % 2 ? '#fff2d5' : '#ecddbe',
      0,
      0.12 + i * 0.028,
      0,
    );
  box(g, 0.21, 0.55, 4.26, 0.1, linen, -1.414, 0.29, 0);
  cover.position.set(-1.48, 0.554, 0);
  g.add(cover);
  box(cover, 2.98, 0.12, 4.29, 0.055, linen, 1.48, 0, 0);
  box(cover, 2.82, 0.018, 4.12, 0.008, '#fff7df', 1.48, -0.065, 0);
  box(g, 2.85, 0.012, 4.12, 0.004, '#fff7df', 0, 0.504, 0);
  // Darken the paper where it curves into the binding.
  for (const side of [-1, 1]) {
    const gutter = label(
      side < 0 ? cover : g,
      0.39,
      4.1,
      side < 0 ? -0.076 : 0.512,
      paint(128, 64, (c) => {
        const shade = c.createLinearGradient(0, 0, 128, 0);
        shade.addColorStop(0, '#50210059');
        shade.addColorStop(1, '#50210000');
        c.fillStyle = shade;
        c.fillRect(0, 0, 128, 64);
      }),
      side < 0 ? 0.27 : -1.23,
    );
    if (side < 0) gutter.rotation.x = Math.PI / 2;
  }
  box(g, 0.2, 0.025, 0.69, 0.01, '#b63b23', 0.98, 0.22, 2.12).rotation.x = 0.28;
  label(
    cover,
    2.9,
    4.2,
    0.061,
    paint(696, 1008, (c) => {
      c.fillStyle = '#284339';
      c.fillRect(0, 0, 696, 1008);
      for (let i = 0; i < 1008; i += 3) {
        c.fillStyle = '#e0ce9814';
        c.fillRect(i, 0, 1, 1008);
        c.fillRect(0, i, 696, 1);
      }
      grain(c, 18);
      const seam = c.createLinearGradient(0, 0, 65, 0);
      ['#0005', '#fff2', '#0000', '#0008', '#fff2', '#0000'].forEach((s, i) =>
        seam.addColorStop(i / 5, s),
      );
      c.fillStyle = seam;
      c.fillRect(0, 0, 65, 1008);
      c.fillStyle = '#edce89';
      c.font = '24px Georgia';
      c.fillText(copy.coverEyebrow, 100, 134, 520);
      c.font = 'bold 92px SimSun,serif';
      c.fillStyle = '#fff1cb';
      c.fillText(copy.coverTitle, 92, 265, 520);
      c.fillStyle = '#e7bf73';
      c.fillRect(102, 324, 86, 5);
      c.strokeStyle = '#d7b97e';
      c.lineWidth = 2;
      for (let i = 0; i < 19; i++) {
        c.beginPath();
        for (let x = 0; x < 535; x += 3)
          c.lineTo(
            100 + x,
            648 +
              i * 7 -
              104 * Math.sin(x / 171) ** 2 -
              56 * Math.sin(x / 56 + i * 0.058) * Math.sin(x / 171),
          );
        c.stroke();
      }
      c.beginPath();
      c.arc(486, 468, 36, 0, tau);
      c.fill();
      c.font = '24px Georgia';
      c.fillText(copy.coverFooterLeft, 100, 914, 380);
      c.textAlign = 'right';
      c.fillText(copy.coverFooterRight, 635, 914, 180);
      c.textAlign = 'left';
    }),
    1.48,
  );
}
function photo(g: T.Group, copy: StudyConfig['photo']) {
  box(g, 2.4, 0.04, 3, 0.018, '#fffdf5', 0, 0.03, 0);
  label(
    g,
    2.36,
    2.96,
    0.052,
    paint(590, 740, (c) => {
      c.fillStyle = '#fffdf5';
      c.fillRect(0, 0, 590, 740);
      const sky = c.createLinearGradient(0, 0, 0, 510);
      sky.addColorStop(0, '#8fa8a6');
      sky.addColorStop(0.58, '#ffcf94');
      sky.addColorStop(1, '#f8daaf');
      c.fillStyle = sky;
      c.fillRect(30, 30, 530, 530);
      c.fillStyle = '#fff4c4';
      c.beginPath();
      c.arc(375, 225, 61, 0, tau);
      c.fill();
      ['#ae9782', '#898779', '#62736b', '#364e49', '#1c312e'].forEach(
        (color, i) => {
          c.fillStyle = color;
          for (let x = 30; x < 560; x++) {
            const y =
              300 +
              i * 51 +
              42 * Math.sin(x / 91 + i * 2) +
              17 * Math.cos(x / 54 + i) +
              5 * Math.sin(x / 9) +
              Math.random() * 5;
            c.fillRect(x, y, 1, 560 - y);
            if (i >= 3 && x % 7 === 0) {
              const h = Math.random() * i * 17;
              for (let j = 0; j < h; j += 2)
                c.fillRect(x - j * 0.1, y - h + j, j * 0.2 + 1, 3);
            }
          }
        },
      );
      grain(c, 25);
      c.fillStyle = '#302e28';
      c.font = 'italic bold 57px Georgia';
      c.fillText(copy.frontSignature, 44, 671, 390);
      if (copy.frontYear) {
        c.font = '26px Georgia';
        c.textAlign = 'right';
        c.fillText(copy.frontYear, 548, 666, 130);
        c.textAlign = 'left';
      }
    }),
  );
  box(
    g,
    0.91,
    0.01,
    0.31,
    0.005,
    new T.MeshStandardMaterial({
      color: '#dec293',
      transparent: true,
      opacity: 0.66,
    }),
    0,
    0.065,
    -1.44,
  ).rotation.y = -0.06;
}
function disk(base: T.Group, g: T.Group, copy: StudyConfig['archive']) {
  box(base, 2.43, 0.09, 2.35, 0.044, '#35383b', 0, 0.05, 0);
  box(base, 2.27, 0.021, 2.18, 0.009, '#e3ceb1', 0, 0.099, 0.01);
  box(base, 2.21, 0.02, 2.13, 0.009, '#fff4d7', 0, 0.115, 0.02);
  g.position.set(0, 0.12, -1.18);
  base.add(g);
  box(g, 2.45, 0.15, 2.37, 0.07, '#2c3036', 0, 0.09, 0);
  box(g, 1.54, 0.035, 0.78, 0.014, '#15191c', -0.04, 0.168, -0.77);
  const metal = new T.MeshStandardMaterial({
    map: paint(350, 230, (c) => {
      const highlight = c.createLinearGradient(0, 0, 355, 70);
      [
        '#999ea5',
        '#dadfe6',
        '#ffffff',
        '#c6ccd6',
        '#f1f2f4',
        '#a5aeb7',
      ].forEach((s, i) => highlight.addColorStop(i / 5, s));
      c.fillStyle = highlight;
      c.fillRect(0, 0, 350, 230);
      grain(c, 13);
    }),
    metalness: 0.32,
    roughness: 0.42,
  });
  box(g, 1.16, 0.045, 0.78, 0.015, metal, 0.12, 0.192, -0.78);
  box(g, 0.22, 0.01, 0.56, 0.005, '#23262a', 0.4, 0.218, -0.78);
  for (const x of [-1.09, 1.09])
    box(g, 0.12, 0.012, 0.12, 0.004, '#101214', x, 0.167, 1);
  label(
    g,
    1.91,
    1.31,
    0.17,
    paint(573, 393, (c) => {
      c.fillStyle = '#f5eedb';
      c.fillRect(0, 0, 573, 393);
      c.fillStyle = '#c1492a';
      c.fillRect(0, 0, 573, 49);
      c.fillStyle = '#252527';
      c.font = 'bold 43px monospace';
      c.fillText(copy.diskBadge, 34, 125, 505);
      c.font = 'bold 41px SimSun,serif';
      c.fillText(copy.diskTitle, 34, 191, 505);
      c.font = '26px monospace';
      c.fillText(copy.diskSpec, 34, 355, 505);
      for (let i = 0; i < 3; i++) c.fillRect(30, 222 + 40 * i, 513, 1);
      grain(c, 13);
    }),
    0,
    0.41,
  );
  box(g, 2.26, 0.01, 2.14, 0.004, '#44474a', 0, 0.009, 0);
  const stamp = label(
    g,
    1.92,
    0.46,
    0.002,
    paint(480, 115, (c) => {
      c.fillStyle = '#e9ddbf';
      c.font = '28px monospace';
      c.textAlign = 'center';
      c.fillText(copy.diskStamp, 240, 70, 440);
      c.textAlign = 'left';
    }),
    0,
    0.44,
  );
  stamp.rotation.x = Math.PI / 2;
  for (const part of g.children) part.position.z += 1.18;
}
function noteTexture(title: string, index: number, total: number, headerPrefix: string) {
  return paint(600, 600, (c) => {
    c.fillStyle = '#ffea8c';
    c.fillRect(0, 0, 600, 600);
    c.fillStyle = '#87551c';
    c.font = 'bold 31px monospace';
    c.fillText(`${headerPrefix}   /   ${index + 1} OF ${total}`, 44, 95, 512);
    c.fillStyle = '#483720';
    c.font = 'bold 51px KaiTi,serif';
    let line = '',
      y = 233;
    for (const ch of title) {
      if (c.measureText(line + ch).width > 500) {
        c.fillText(line, 44, y);
        line = '';
        y += 76;
      }
      if (y > 403) {
        line = '…';
        break;
      }
      line += ch;
    }
    c.fillText(line, 44, y);
    c.fillRect(44, 469, 510, 1);
    c.font = '32px KaiTi,serif';
    grain(c, 14);
  });
}
function coffee(base: T.Group, g: T.Group) {
  base.add(g);
  lathe(
    base,
    [
      [0, 0],
      [1, 0],
      [1.04, 0.04],
      [1.04, 0.099],
      [1, 0.13],
      [0, 0.13],
    ],
    '#ad7647',
  );
  label(
    base,
    2,
    2,
    0.132,
    paint(512, 512, (c) => {
      c.fillStyle = '#bc8755';
      c.beginPath();
      c.arc(256, 256, 256, 0, tau);
      c.fill();
      c.strokeStyle = '#815331';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(256, 256, 242, 0, tau);
      c.stroke();
      grain(c, 91);
    }),
  );
  lathe(
    base,
    [
      [0, 0.132],
      [0.875, 0.132],
      [0.87, 0.137],
      [0, 0.137],
    ],
    '#f9e5bc',
  );
  const china = new T.MeshStandardMaterial({
    color: '#fff6dd',
    roughness: 0.24,
  });
  lathe(
    g,
    [
      [0, 0.13],
      [0.51, 0.13],
      [0.54, 0.16],
      [0.54, 0.21],
      [0.64, 0.27],
      [0.735, 0.47],
      [0.79, 0.82],
      [0.81, 1.07],
      [0.795, 1.1],
      [0.756, 1.1],
      [0.736, 1.07],
      [0.7, 0.51],
      [0, 0.48],
    ],
    china,
  );
  tube(
    g,
    [
      v(0.75, 0.94, 0),
      v(1.12, 0.93, 0),
      v(1.19, 0.66, 0),
      v(1, 0.42, 0),
      v(0.667, 0.4, 0),
    ],
    0.088,
    china,
  );
  label(
    g,
    1.48,
    1.48,
    0.976,
    paint(512, 512, (c) => {
      const crema = c.createRadialGradient(256, 256, 0, 256, 256, 256);
      ['#b16c36', '#a45122', '#713111', '#e8a353', '#ffdc8a'].forEach((s, i) =>
        crema.addColorStop([0, 0.76, 0.91, 0.98, 1][i], s),
      );
      c.fillStyle = crema;
      c.beginPath();
      c.arc(256, 256, 256, 0, tau);
      c.fill();
      c.fillStyle = '#fff0ce';
      c.translate(256, 256);
      c.rotate(0.48);
      for (let i = 0; i < 8; i++) {
        const w = 165 - i * 15,
          y = 138 - i * 36;
        c.beginPath();
        c.moveTo(0, y);
        for (const s of [-1, 1]) {
          c.bezierCurveTo(
            s * w,
            y - 23,
            s * w * 1.14,
            y - 160,
            s * w * 0.73,
            y - 108,
          );
          c.quadraticCurveTo(s * w * 0.64, y - 45, 0, y - 20);
        }
        c.fill();
      }
      c.beginPath();
      c.moveTo(-9, -166);
      c.lineTo(0, 179);
      c.lineTo(9, -166);
      c.fill();
      grain(c, 17);
    }),
  );
}
function plant(g: T.Group) {
  lathe(
    g,
    [
      [0, 0],
      [0.51, 0],
      [0.55, 0.04],
      [0.69, 0.85],
      [0.73, 0.86],
      [0.73, 1],
      [0.62, 1],
      [0.59, 0.8],
      [0, 0.8],
    ],
    '#b75f39',
  );
  mesh(g, new T.CylinderGeometry(0.616, 0.6, 0.06, 48), '#392819', 0, 0.89, 0);
  for (let i = 0; i < 27; i++) {
    const a = i * 2.4,
      length = 1.24 - i * 0.023,
      lift = 0.3 + i * 0.041;
    const geo = new T.PlaneGeometry(1, 1, 12, 24);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) + 0.5,
        u = p.getX(k) * 2;
      const width = Math.sin(Math.PI * t) ** 0.76;
      p.setXYZ(
        k,
        length * t,
        0.9 +
          lift * Math.sin(t * 1.99) -
          0.14 * u * u * width +
          0.05 * Math.sin(6 * t + i) * u,
        u * width * 0.31,
      );
    }
    geo.computeVertexNormals();
    const leaf = mesh(
      g,
      geo,
      new T.MeshStandardMaterial({
        color: ['#497338', '#35633c', '#76983e', '#305934', '#608635'][i % 5],
        side: T.DoubleSide,
        roughness: 0.52,
      }),
    );
    leaf.rotation.y = a;
    tube(
      g,
      [0, 0.25, 0.5, 0.75, 0.94].map((t) =>
        v(length * t, 0.905 + lift * Math.sin(t * 1.99), 0),
      ),
      0.007,
      '#94a952',
    ).rotation.y = a;
  }
}

function blossom(g: T.Group) {
  const flower = new T.Group();
  g.add(flower);
  flower.position.set(-0.12, 1.45, 0);
  tube(
    flower,
    [v(0, 0, 0), v(-0.15, 0.58, 0), v(0.05, 1.05, 0.08)],
    0.033,
    '#576632',
  );
  const petals = Array.from({ length: 14 }, (_, i) => {
    const pivot = new T.Group();
    pivot.position.set(0.05, 1.04, 0.08);
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = i * 2.4;
    flower.add(pivot);
    const petal = mesh(
      pivot,
      new T.SphereGeometry(1, 16, 12),
      i % 2 ? '#ffe8bf' : '#ff9a6e',
      0,
      0.2,
      0,
    );
    petal.scale.set(0.122, 0.245, 0.06);
    return pivot;
  });
  mesh(
    flower,
    new T.SphereGeometry(0.135, 24, 12),
    '#efa426',
    0.05,
    1.14,
    0.08,
  );
  const tag = new T.Group();
  g.add(tag);
  tube(
    tag,
    [v(0, 0.55, 0.6), v(0, 0.65, 1.18), v(0, 0.68, 1.52)],
    0.019,
    '#926e45',
  );
  box(tag, 1.94, 0.065, 0.94, 0.03, '#f2d8a9', 0, 0.68, 1.75);
  return (t: number) => {
    flower.visible = tag.visible = t > 0;
    flower.scale.setScalar(t);
    flower.rotation.z = 0.16 * Math.sin(t * 6.28);
    petals.forEach((p, i) => (p.rotation.x = (i % 2 ? 1.38 : 1.07) * t ** 3));
    tag.scale.setScalar(t);
  };
}

// Both sides share one surface. In book coordinates x is horizontal,
// y is height above the paper stack and z runs from head to foot.
function turningPage(book: T.Group) {
  const width = 2.9,
    height = 4.12,
    cols = 56,
    rows = 20;
  const front = paint(720, 1024, () => {}),
    back = paint(720, 1024, () => {});
  const geometry = new T.PlaneGeometry(width, height, cols, rows);
  const leaf = new T.Group();
  book.add(leaf);
  for (const [map, side] of [
    [front, T.FrontSide],
    [back, T.BackSide],
  ] as const) {
    const face = mesh(
      leaf,
      geometry,
      new T.MeshStandardMaterial({ map, side, roughness: 1 }),
    );
    face.frustumCulled = false;
    face.castShadow = false;
  }
  leaf.visible = false;
  const positions = geometry.attributes.position;
  // Lay a soft shadow along the projected edge on both stacks. This avoids
  // a hard diagonal shadow across the text when the sheet stands upright.
  const shade = paint(128, 8, (c) => {
    const gradient = c.createLinearGradient(0, 0, 128, 0);
    gradient.addColorStop(0, '#49260993');
    gradient.addColorStop(0.35, '#49260943');
    gradient.addColorStop(1, '#49260900');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 8);
  });
  const shadows = [-1, 1].map(() => {
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1, 1, 1, rows),
      new T.MeshBasicMaterial({
        map: shade,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.frustumCulled = false;
    leaf.add(shadow);
    return shadow;
  });
  function printSide(source: HTMLElement, reverse: boolean) {
    const texture = reverse ? back : front;
    const c = texture.image.getContext('2d')!;
    c.fillStyle = '#fff7df';
    c.fillRect(0, 0, 720, 1024);
    const gutter = c.createLinearGradient(0, 0, 106, 0);
    gutter.addColorStop(0, '#50210056');
    gutter.addColorStop(1, '#50210000');
    c.fillStyle = gutter;
    c.fillRect(0, 0, 106, 1024);
    if (!source.clientWidth) {
      texture.needsUpdate = true;
      return;
    }
    c.fillStyle = '#594536';
    // Copy just the visible column onto the deforming mesh, including code.
    const bounds = source.getBoundingClientRect();
    c.save();
    if (reverse) {
      c.translate(720, 0);
      c.scale(-1, 1);
    }
    const inset = (720 * (width - 1.48 - 1.375)) / width;
    c.translate(
      reverse ? inset : (720 * 0.105) / width,
      (1024 * 0.03) / height,
    );
    c.scale(
      (720 * 2.75) / (bounds.width * width),
      (1024 * 4.06) / (bounds.height * height),
    );
    const panel = source.querySelector('.paper-text')?.getBoundingClientRect();
    for (const rule of source.querySelectorAll(
      '.folio-top,.folio-nav,.folio-outline,.chapters button:not([hidden]),.categories',
    )) {
      const r = rule.getBoundingClientRect();
      if (!r.width || r.bottom > bounds.bottom || r.top < bounds.top) continue;
      c.fillStyle = '#87653a44';
      c.fillRect(
        r.x - bounds.x,
        (rule.matches('.folio-nav,.folio-outline') ? r.top : r.bottom) - bounds.y,
        r.width,
        1,
      );
    }
    for (const pill of source.querySelectorAll(
      '[aria-pressed=true],.folio-read-btn',
    )) {
      if ((pill as HTMLElement).hidden) continue;
      const r = pill.getBoundingClientRect();
      if (!r.width || r.bottom > bounds.bottom || r.top < bounds.top) continue;
      c.fillStyle = pill.matches('.folio-read-btn') ? '#284339' : '#30483b';
      c.beginPath();
      c.roundRect(
        r.x - bounds.x,
        r.y - bounds.y,
        r.width,
        r.height,
        Math.min(r.height / 2, 20),
      );
      c.fill();
    }
    c.textBaseline = 'top';
    const walker = document.createTreeWalker(
      source,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (node instanceof HTMLElement)
            return node.hidden
              ? NodeFilter.FILTER_REJECT
              : NodeFilter.FILTER_SKIP;
          return NodeFilter.FILTER_ACCEPT;
        },
      },
    );
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.data.trim()) continue;
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (!rect.width || rect.right < bounds.left || rect.left > bounds.right)
        continue;
      const el = node.parentElement!;
      const cutoff = el.closest('.paper-text')
        ? panel
        : el.closest('.chapters,.categories')?.getBoundingClientRect();
      if (cutoff && (rect.top >= cutoff.bottom || rect.bottom <= cutoff.top))
        continue;
      const style = getComputedStyle(el);
      c.fillStyle = el.closest('pre') ? '#493828' : style.color;
      c.globalAlpha = el.closest(':disabled') ? 0.35 : 1;
      c.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      // Rectangles advance from left to right by column. Skip earlier pages.
      let lo = 0,
        hi = node.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        range.setStart(node, mid);
        range.setEnd(node, mid + 1);
        if (range.getBoundingClientRect().right < bounds.left) lo = mid + 1;
        else hi = mid;
      }
      for (let k = lo; k < node.length; k++) {
        range.setStart(node, k);
        range.setEnd(node, k + 1);
        const r = range.getBoundingClientRect();
        if (r.left >= bounds.right) break;
        if (
          r.width &&
          (!cutoff || (r.y >= cutoff.top - 1 && r.bottom <= cutoff.bottom + 1))
        )
          c.fillText(node.data[k], r.x - bounds.x, r.y - bounds.y + 1);
      }
    }
    c.restore();
    texture.needsUpdate = true;
  }

  function bend(t: number, corner = 1) {
    leaf.visible = t > 0 && t < 1;
    if (!leaf.visible) return;
    const lift = Math.sin(Math.PI * t);
    const clips: string[][] = [[], []];
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        z = (v - 0.5) * height;
      let x = 0,
        y = 0.643,
        min = 0,
        max = 0;
      for (let i = 0; i <= cols; i++) {
        positions.setXYZ(j * (cols + 1) + i, x - 1.48, y, z);
        min = Math.min(min, x);
        max = Math.max(max, x);
        // Integrate the local tangent along strips of constant length. The
        // lifted corner leads, then the spine pulls the trailing edge over.
        const u = (i + 0.5) / cols;
        const curl = (0.5 - u) * (1.21 - 2.35 * Math.exp(-t * 8));
        const grip = corner > 0 ? v : 1 - v;
        const twist = (grip * grip - 0.42) * (0.16 + 0.62 * u);
        const angle = Math.PI * t + lift * (curl + twist);
        x += (Math.cos(angle) * width) / cols;
        y += (Math.sin(angle) * width) / cols;
      }
      // The camera faces the open book head on. Use the extrema of every
      // row, including overhanging folds, to mask the stationary HTML.
      for (let side = 0; side < 2; side++) {
        const edge = side ? max : min;
        const pct = ((edge - (side ? 0.105 : -2.855)) / 2.75) * 100;
        clips[side].push(
          T.MathUtils.clamp(pct, 0, 100) +
            '% ' +
            (100 * (z + 2.03)) / 4.06 +
            '%',
        );
        const p = shadows[side].geometry.attributes.position;
        const extent = side
          ? Math.min(2.9, edge + 0.07 + 0.48 * lift)
          : Math.max(-2.9, edge - 0.07 - 0.48 * lift);
        p.setXYZ(2 * j, edge - 1.48, 0.639, z);
        p.setXYZ(2 * j + 1, extent - 1.48, 0.639, z);
      }
    }
    for (const s of shadows) {
      s.geometry.attributes.position.needsUpdate = true;
      s.material.opacity = 0.72 * lift;
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    return clips.map(
      (points, i) =>
        'polygon(' +
        (i ? '100% 0,' : '0 0,') +
        points.join(',') +
        (i ? ',100% 100%)' : ',0 100%)'),
    );
  }
  return { printSide, bend };
}
function sticky(g: T.Group, titles: string[], copy: StudyConfig['note']) {
  box(g, 2.25, 0.19, 2.25, 0.038, '#edc961', 0, 0.104, 0);
  const get = (i: number) =>
    noteTexture(titles[i] ?? copy.emptyText, i, titles.length, copy.headerPrefix);
  const lower = label(g, 2.25, 2.25, 0.202, get(1 % titles.length));
  const face = mesh(
    g,
    new T.PlaneGeometry(2.25, 2.25, 36, 36),
    new T.MeshStandardMaterial({
      map: get(0),
      side: T.DoubleSide,
      roughness: 1,
    }),
  );
  face.frustumCulled = false;
  const p = face.geometry.attributes.position,
    uv = face.geometry.attributes.uv;
  function peel(t: number) {
    // Bend along a diagonal axis. Below the moving crease the sheet stays flat.
    const radius = 0.33;
    for (let i = 0; i < p.count; i++) {
      const x = (uv.getX(i) - 0.5) * 2.25,
        z = (0.5 - uv.getY(i)) * 2.25;
      const distance = Math.max(0, 0.6 * x + 0.8 * z - 1.39 + 3.85 * t);
      const angle = Math.min(2.75, distance / radius);
      const tail = distance - radius * angle;
      const shift =
        distance - radius * Math.sin(angle) - tail * Math.cos(angle);
      const lift = radius * (1 - Math.cos(angle)) + tail * Math.sin(angle);
      p.setXYZ(
        i,
        x - 0.6 * shift + 2 * t ** 4,
        0.209 + lift + 1.8 * t ** 4,
        z - 0.8 * shift - 3 * t ** 4,
      );
    }
    p.needsUpdate = true;
    face.geometry.computeVertexNormals();
  }
  peel(0);
  return {
    peel,
    advance(index: number) {
      face.material.map!.dispose();
      face.material.map = lower.material.map;
      lower.material.map = get((index + 1) % titles.length);
      peel(0);
    },
  };
}

export function models(titles: string[], config: StudyConfig = defaultStudyConfig) {
  const groups = Array.from({ length: 6 }, () => new T.Group());
  const cover = new T.Group(),
    lid = new T.Group(),
    cup = new T.Group();
  journal(groups[0], cover, config.journal);
  batchRigid(groups[0]);
  batchRigid(cover);
  const page = turningPage(groups[0]);
  photo(groups[1], config.photo);
  disk(groups[2], lid, config.archive);
  batchRigid(groups[2]);
  batchRigid(lid);
  const notes = sticky(groups[3], titles.length ? titles : [config.note.emptyText], config.note);
  coffee(groups[4], cup);
  plant(groups[5]);
  batchRigid(groups[5]);
  const bloom = blossom(groups[5]);
  bloom(0);
  return { groups, cover, lid, cup, notes, page, bloom };
}

// One 3D scene for both views: close to the canvas, or stepped back in the living room.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blockUv, cover } from './geometry.js';
import { PROFILES, frameScale, frameWidth, moulding } from './moulding.js';

export const WALLS = ['#e4dfd4', '#f0e6d0', '#aebcae', '#2f5148', '#a9695a', '#3c4a5e', '#5b2c2e'];
const DEPTH = 0.035;
const ROOM = { width: 7.6, height: 2.85 };

function drawn(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Small repeatable random numbers, so the room looks the same every time. */
function random(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

function oakFloor() {
  const next = random(7);
  const texture = drawn(1024, 1024, (g, w, h) => {
    for (let col = 0; col < 8; col++) {
      for (let y = -next() * 500; y < h; y += 512) {
        const x = col * 128;
        g.fillStyle = `hsl(${29 + next() * 5} ${32 + next() * 8}% ${47 + next() * 9}%)`;
        g.fillRect(x, y, 128, 512);
        for (let i = 0; i < 34; i++) {
          g.strokeStyle = `rgba(74,45,20,${0.04 + next() * 0.1})`;
          g.lineWidth = 0.5 + next() * 1.6;
          const gx = x + next() * 128;
          g.beginPath();
          g.moveTo(gx, y);
          g.bezierCurveTo(gx + next() * 10 - 5, y + 170, gx + next() * 14 - 7, y + 340, gx + next() * 8 - 4, y + 512);
          g.stroke();
        }
        g.strokeStyle = 'rgba(40,24,12,.55)';
        g.lineWidth = 1.6;
        g.strokeRect(x, y, 128, 512);
      }
    }
  });
  texture.repeat.set(4.4, 4.4);
  return texture;
}

function weave(repeat) {
  const next = random(11);
  const texture = drawn(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      const v = 110 + next() * 80 + (((x + y) / 4) % 2 ? 26 : 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 4, 4);
    }
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/** Hand-trowelled plaster: broad strokes for the relief, faint blotches for the colour. */
function plaster() {
  const strokes = (seed, count, size, strength, base) => drawn(1024, 1024, (g, w, h) => {
    const next = random(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      const [x, y, turn] = [next() * w, next() * h, next() * Math.PI];
      const long = size * (0.4 + next());
      const tone = next() < 0.5 ? 0 : 255;
      const alpha = strength * (0.3 + next());
      // Drawn again across the borders, so the pattern repeats without seams.
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        if (x + dx < -long || x + dx > w + long || y + dy < -long || y + dy > h + long) continue;
        g.save();
        g.translate(x + dx, y + dy);
        g.rotate(turn);
        g.scale(1, 0.32);
        const fade = g.createRadialGradient(0, 0, 0, 0, 0, long);
        fade.addColorStop(0, `rgba(${tone},${tone},${tone},${alpha})`);
        fade.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
        g.fillStyle = fade;
        g.fillRect(-long, -long, long * 2, long * 2);
        g.restore();
      }
    }
  });
  const relief = strokes(31, 1500, 70, 0.16, '#808080');
  relief.colorSpace = THREE.NoColorSpace;
  const colour = strokes(47, 260, 190, 0.02, '#f6f6f6');
  for (const t of [relief, colour]) t.repeat.set(ROOM.width / 2.2, ROOM.height / 2.2);
  return { relief, colour };
}

/** Soft dark corners where light rarely reaches: ceiling line, floor line, side walls, behind the sofa. */
function wallShade() {
  return drawn(1024, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const band = (x0, y0, x1, y1, alpha) => {
      const fade = g.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, `rgba(20,14,10,${alpha})`);
      fade.addColorStop(0.35, `rgba(20,14,10,${alpha * 0.35})`);
      fade.addColorStop(1, 'rgba(20,14,10,0)');
      g.fillStyle = fade;
      g.fillRect(0, 0, w, h);
    };
    band(0, 0, 0, h * 0.24, 0.3);
    band(0, h, 0, h * 0.72, 0.34);
    band(0, 0, w * 0.2, 0, 0.3);
    band(w, 0, w * 0.8, 0, 0.3);
    g.translate(w / 2, h * 0.86);
    g.scale(1, 0.3);
    const blob = g.createRadialGradient(0, 0, 60, 0, 0, 215);
    blob.addColorStop(0, 'rgba(20,14,10,.5)');
    blob.addColorStop(1, 'rgba(20,14,10,0)');
    g.fillStyle = blob;
    g.fillRect(-w, -h * 2, w * 2, h * 4);
  });
}

function floorShade() {
  return drawn(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const blob = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w / 2);
    blob.addColorStop(0, 'rgba(15,9,5,.42)');
    blob.addColorStop(1, 'rgba(15,9,5,0)');
    g.fillStyle = blob;
    g.fillRect(0, 0, w, h);
  });
}

function buildRoom(scene) {
  const add = (geometry, material, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const mat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);

  const { relief, colour } = plaster();
  const wall = mat(WALLS[0], 0.93, { map: colour, bumpMap: relief, bumpScale: 2.2 });
  add(new THREE.PlaneGeometry(ROOM.width, ROOM.height), wall, 0, ROOM.height / 2, 0).castShadow = false;
  const floor = add(new THREE.PlaneGeometry(ROOM.width, 9), mat('#ffffff', 0.55, { map: oakFloor() }), 0, 0, 4.5);
  floor.rotation.x = -Math.PI / 2;
  const shadeOnly = (texture) => new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const overlay = (geometry, texture, x, y, z) => {
    const mesh = add(geometry, shadeOnly(texture), x, y, z);
    mesh.castShadow = mesh.receiveShadow = false;
    return mesh;
  };
  overlay(new THREE.PlaneGeometry(ROOM.width, ROOM.height), wallShade(), 0, ROOM.height / 2, 0.0015);
  const under = floorShade();
  overlay(new THREE.PlaneGeometry(2.9, 1.5), under, 0, 0.002, 0.62).rotation.x = -Math.PI / 2;
  overlay(new THREE.PlaneGeometry(0.75, 0.75), under, -1.85, 0.002, 0.5).rotation.x = -Math.PI / 2;
  overlay(new THREE.PlaneGeometry(1.25, 0.95), under, 0.12, 0.0185, 1.75).rotation.x = -Math.PI / 2;
  const side = mat(WALLS[0], 0.93, { bumpMap: relief, bumpScale: 2.2 });
  side.color = wall.color; // the side walls follow the chosen colour
  for (const s of [-1, 1]) {
    const mesh = add(new THREE.PlaneGeometry(9, ROOM.height), side, (s * ROOM.width) / 2, ROOM.height / 2, 4.5);
    mesh.rotation.y = -s * Math.PI / 2;
    mesh.castShadow = false;
  }
  const ceilingLight = mat('#f4f1ea', 1, { emissive: '#f4f1ea', emissiveIntensity: 0.42 });
  const ceiling = add(new THREE.PlaneGeometry(ROOM.width, 9), ceilingLight, 0, ROOM.height, 4.5);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.castShadow = false;
  // Skirting board and ceiling moulding
  const trim = mat('#f1eee7', 0.55);
  add(box(ROOM.width, 0.13, 0.018, 0.004), trim, 0, 0.065, 0.009);
  add(box(ROOM.width, 0.025, 0.028, 0.008), trim, 0, 0.135, 0.012);
  for (const [height, deep, y] of [[0.05, 0.09, 0.025], [0.035, 0.06, 0.066], [0.03, 0.032, 0.097]]) add(box(ROOM.width, height, deep, 0.01), trim, 0, ROOM.height - y, deep / 2).castShadow = false;

  // Sofa
  const fabric = mat('#c9bda9', 1, { bumpMap: weave(5), bumpScale: 1.2 });
  const sofa = new THREE.Group();
  sofa.position.set(0, 0, 0.62);
  scene.add(sofa);
  add(box(2.3, 0.2, 0.92, 0.05), fabric, 0, 0.23, 0, sofa);
  add(box(2.3, 0.56, 0.2, 0.08), fabric, 0, 0.5, -0.36, sofa);
  for (const s of [-1, 1]) {
    add(box(0.2, 0.44, 0.92, 0.08), fabric, s * 1.1, 0.4, 0, sofa);
    add(box(0.98, 0.17, 0.72, 0.065), fabric, s * 0.495, 0.41, 0.09, sofa);
    const back = add(box(0.96, 0.44, 0.2, 0.09), fabric, s * 0.495, 0.67, -0.2, sofa);
    back.rotation.x = -0.16;
    for (const z of [-0.36, 0.36]) add(new THREE.CylinderGeometry(0.018, 0.013, 0.13), mat('#4b3120', 0.5), s * 1.05, 0.065, z, sofa);
  }
  for (const [x, color, turn] of [[-0.82, '#a65a3c', 0.22], [0.86, '#3f5f58', -0.25], [0.55, '#e7dfd0', -0.05]]) {
    const pillow = add(box(0.44, 0.44, 0.16, 0.078), mat(color, 1, { bumpMap: weave(3), bumpScale: 1.4 }), x, 0.69, 0.02 + (x === 0.55 ? 0.1 : 0), sofa);
    pillow.rotation.set(-0.28, turn, turn * 0.4);
  }

  // Rug and coffee table
  add(box(2.9, 0.016, 1.9, 0.007), mat('#ddd3c1', 1, { bumpMap: weave(16), bumpScale: 3 }), 0, 0.009, 1.75);
  const walnut = mat('#6a4529', 0.45);
  add(new THREE.CylinderGeometry(0.46, 0.44, 0.04, 64), walnut, 0.12, 0.36, 1.75);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    add(new THREE.CylinderGeometry(0.02, 0.014, 0.34, 16), walnut, 0.12 + Math.cos(a) * 0.32, 0.17, 1.75 + Math.sin(a) * 0.32);
  }
  add(box(0.27, 0.035, 0.2, 0.004), mat('#335048', 0.7), 0.0, 0.398, 1.78).rotation.y = 0.3;
  add(box(0.23, 0.028, 0.17, 0.004), mat('#d8c7a6', 0.7), 0.01, 0.43, 1.78).rotation.y = 0.12;
  const vase = [[0, 0], [0.05, 0], [0.075, 0.05], [0.07, 0.11], [0.035, 0.16], [0.032, 0.19], [0.042, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  add(new THREE.LatheGeometry(vase, 48), mat('#efe9dd', 0.35, { side: THREE.DoubleSide }), 0.32, 0.38, 1.68);

  // Floor lamp
  const metal = mat('#8a6a35', 0.35, { metalness: 0.85 });
  add(new THREE.CylinderGeometry(0.14, 0.15, 0.02, 48), metal, 1.72, 0.01, 0.5);
  add(new THREE.CylinderGeometry(0.01, 0.01, 1.5, 12), metal, 1.72, 0.76, 0.5);
  const shade = add(new THREE.CylinderGeometry(0.15, 0.22, 0.3, 48, 1, true), mat('#f6e6c8', 1, { side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: 0.35 }), 1.72, 1.55, 0.5);
  shade.castShadow = false;
  const bulb = new THREE.PointLight('#ffc98a', 0.7, 4, 2);
  bulb.position.set(1.72, 1.52, 0.5);
  scene.add(bulb);

  // Plant
  add(new THREE.CylinderGeometry(0.19, 0.14, 0.34, 48), mat('#b9ada0', 0.8), -1.85, 0.17, 0.5);
  add(new THREE.CylinderGeometry(0.175, 0.175, 0.01, 32), mat('#2d2118', 1), -1.85, 0.338, 0.5);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.11, 0.06, 0.1, 0.24, 0, 0.36);
  leafShape.bezierCurveTo(-0.1, 0.24, -0.11, 0.06, 0, 0);
  const leaf = new THREE.ShapeGeometry(leafShape, 14);
  const bend = leaf.attributes.position;
  for (let i = 0; i < bend.count; i++) bend.setZ(i, -1.5 * bend.getY(i) ** 2 + 2.6 * bend.getX(i) ** 2);
  leaf.computeVertexNormals();
  const next = random(23);
  const stem = mat('#4d5a34', 0.8);
  for (let i = 0; i < 19; i++) {
    const turn = i * 2.4;
    const lean = 0.12 + next() * 0.5;
    const length = 0.4 + next() * 0.75;
    const branch = new THREE.Group();
    branch.position.set(-1.85, 0.33, 0.5);
    branch.rotation.set(0, turn, 0);
    const arm = new THREE.Group();
    arm.rotation.x = lean * 0.62;
    branch.add(arm);
    scene.add(branch);
    add(new THREE.CylinderGeometry(0.004, 0.007, length, 6), stem, 0, length / 2, 0, arm);
    const blade = add(leaf, mat(new THREE.Color().setHSL(0.29 + next() * 0.04, 0.3, 0.2 + next() * 0.1), 0.55, { side: THREE.DoubleSide }), 0, length, 0, arm);
    blade.rotation.x = 0.5 + next() * 0.5;
    blade.scale.setScalar(0.7 + next() * 0.45);
  }
  return { wall, ceilingLight, shade: shade.material, bulb };
}

function buildLight(scene) {
  const sky = new THREE.HemisphereLight('#f4f6fa', '#a08d78', 0.75);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff6ea', 1.75);
  sun.position.set(-3.4, 3.7, 5.2);
  sun.target.position.set(0.2, 1.1, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 3.5, bottom: -3.5, near: 0.5, far: 14 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);
  return { sky, sun };
}

/** Beads near the picture and a row of leaves on the outer slope, as on carved gilt frames. */
function carving() {
  const texture = drawn(128, 256, (g, w, h) => {
    g.fillStyle = '#707070';
    g.fillRect(0, 0, w, h);
    const bump = (x, y, rx, ry, turn = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.scale(rx, ry);
      const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      fade.addColorStop(0, '#fff');
      fade.addColorStop(0.7, '#b5b5b5');
      fade.addColorStop(1, 'rgba(112,112,112,0)');
      g.fillStyle = fade;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    };
    // Canvas y runs opposite to the profile: bottom rows sit next to the picture.
    for (let i = 0; i < 4; i++) bump(16 + i * 32, h * 0.7, 14, 11);
    for (const s of [-1, 1]) {
      bump(w / 2 + s * 26, h * 0.42, 15, 40, s * 0.75);
      bump(w / 2 + s * 52, h * 0.44, 10, 28, s * 1.1);
    }
    bump(w / 2, h * 0.41, 11, 42);
  });
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

/** The soft bloom around a burning lamp. Fades with the material's opacity. */
function haloMaterial() {
  const map = drawn(128, 128, (g, w, h) => {
    const fade = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.18, 'rgba(255,255,255,.55)');
    fade.addColorStop(0.5, 'rgba(255,255,255,.14)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  return new THREE.SpriteMaterial({ map, color: '#ffcf86', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
}

/** A slim wall chandelier: a turned stem, three curved arms with candle lights, and crystal drops. About 60 cm tall. */
function wallChandelier(finish, flame, halo, reflections) {
  const sconce = new THREE.Group();
  const crystal = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.06, metalness: 0.35, envMap: reflections, envMapIntensity: 1.3, transparent: true, opacity: 0.72, flatShading: true });
  const wax = new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.6 });
  const part = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = material === finish || material === wax;
    mesh.userData.metal = material === finish;
    sconce.add(mesh);
    return mesh;
  };
  const turned = (points, segments = 24) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(points.length * 6).map((p) => p.setX(Math.max(0, p.x))), segments);
  part(turned([[0, -0.17], [0.007, -0.16], [0.004, -0.145], [0.017, -0.1], [0.025, -0.04], [0.013, 0.02], [0.006, 0.09], [0.0045, 0.19], [0.009, 0.215], [0.004, 0.235], [0.006, 0.25], [0, 0.275]], 32), finish, 0, 0, 0.01).scale.z = 0.42;
  const cup = turned([[0.002, -0.012], [0.006, -0.006], [0.019, 0], [0.021, 0.005], [0.018, 0.004], [0.006, 0.002], [0, 0.002]]);
  const candle = new THREE.CylinderGeometry(0.0058, 0.0058, 0.062, 16);
  const bulb = turned([[0, 0], [0.006, 0.005], [0.0085, 0.014], [0.0055, 0.028], [0, 0.044]], 16);
  const cut = new THREE.OctahedronGeometry(1);
  const drop = (x, y, z, size, long = 2.1) => part(cut, crystal, x, y, z).scale.set(size, size * long, size);
  // Each arm: how far it swings sideways, how far off the wall, and how high its cup sits.
  for (const [x, z, y] of [[-0.115, 0.085, 0], [0.115, 0.085, 0], [0, 0.135, 0.045]]) {
    const path = new THREE.CatmullRomCurve3([[0, -0.045, 0.014], [x * 0.35, -0.095, 0.014 + z * 0.35], [x * 0.85, -0.075 + y * 0.5, z * 0.92], [x, y - 0.012, z]].map((p) => new THREE.Vector3(...p)));
    part(new THREE.TubeGeometry(path, 36, 0.0032, 10), finish, 0, 0, 0);
    part(cup, finish, x, y, z);
    part(candle, wax, x, y + 0.033, z);
    part(bulb, flame, x, y + 0.064, z);
    const bloom = new THREE.Sprite(halo);
    bloom.position.set(x, y + 0.084, z + 0.012);
    bloom.scale.setScalar(0.17);
    sconce.add(bloom);
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2 + 0.3;
      drop(x + Math.cos(turn) * 0.019, y - 0.019, z + Math.sin(turn) * 0.019, 0.0048, 2.6);
    }
  }
  // A string of beads from the foot of the stem, ending in one long drop.
  for (let i = 0; i < 5; i++) drop(0, -0.18 - i * 0.019, 0.022, 0.0062 + i * 0.0006, 1.25);
  drop(0, -0.298, 0.022, 0.0135, 2.2);
  const touch = part(new THREE.BoxGeometry(0.3, 0.62, 0.17), new THREE.MeshBasicMaterial({ visible: false }), 0, -0.02, 0.085);
  touch.castShadow = false;
  return sconce;
}

/** The canvas block, its frame, the picture light above it and the two wall lights beside it. */
function buildTablo(reflections) {
  const group = new THREE.Group();
  const picture = new THREE.MeshStandardMaterial({ color: '#d9d4c9', roughness: 0.62 });
  const plain = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: 0.5 });
  const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, envMap: reflections, envMapIntensity: 1, ...extra });
  const gilt = {
    gold: metal('#dba63c', 0.36, { bumpMap: carving(), bumpScale: 3 }),
    silver: metal('#8f949b', 0.27),
  };
  const brass = metal('#c99a45', 0.28);
  const nickel = metal('#94989e', 0.25);
  const glow = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffdca6', emissiveIntensity: 0 });
  const lamp = new THREE.Group();
  const spots = [-1, 0, 1].map(() => {
    const spot = new THREE.SpotLight('#ffdfae', 0, 0, 1.15, 1, 1);
    lamp.add(spot, spot.target);
    return spot;
  });
  const fixture = new THREE.Group();
  lamp.add(fixture);
  const touch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  lamp.add(touch);
  // The wall lights always stay in the scene, dark when unused: adding or removing lights makes three.js rebuild every shader.
  const flame = new THREE.MeshStandardMaterial({ color: '#fff4dd', roughness: 0.3, emissive: '#ffd08a', emissiveIntensity: 0 });
  const halo = haloMaterial();
  // Flat against the wall's direction: one that turned to the viewer would cut through the long shade.
  const tubeHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: halo.map, color: halo.color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  // Light from the picture lamp that reaches the wall around it, so the lamp itself looks switched on.
  const lampWash = [-1, 1].map(() => {
    const wash = new THREE.PointLight('#ffd49a', 0, 2.6, 2);
    lamp.add(wash);
    return wash;
  });
  lamp.add(tubeHalo);
  const sconceMetal = { gold: metal('#c99a45', 0.24), silver: metal('#a4a8ae', 0.22) };
  const sconces = new THREE.Group();
  const washes = [-1, 1].map((side) => {
    const sconce = wallChandelier(sconceMetal.gold, flame, halo, reflections);
    sconce.userData.side = side;
    sconces.add(sconce);
    const wash = new THREE.PointLight('#ffd49a', 0, 3.4, 2);
    group.add(wash);
    return wash;
  });
  let glowing = 0;
  const block = new THREE.Mesh(new THREE.BufferGeometry(), [picture, picture]);
  block.castShadow = block.receiveShadow = true;
  const frame = new THREE.Group();
  group.add(block, frame, lamp, sconces);
  let size = { w: 0.9, h: 0.6 };
  let aspect = 1.5;
  let edge = 'wrap';

  function rebuild() {
    const { w, h } = size;
    const geometry = new THREE.BoxGeometry(w, h, DEPTH);
    const { position, normal, uv } = geometry.attributes;
    const crop = cover(aspect, w / h);
    for (let i = 0; i < position.count; i++) {
      const at = [position.getX(i), position.getY(i), position.getZ(i)];
      uv.setXY(i, ...blockUv(at, [normal.getX(i), normal.getY(i)], { w, h, d: DEPTH }, crop));
    }
    // Group 4 is the front; every other face takes the edge material.
    geometry.groups.forEach((g, i) => (g.materialIndex = i === 4 ? 0 : 1));
    block.geometry.dispose();
    block.geometry = geometry;
    block.position.z = DEPTH / 2 + 0.004;
    plain.color.set(edge === 'white' ? '#f4f2ec' : '#171614');
    block.material = [picture, edge === 'wrap' ? picture : plain];
    frame.children.forEach((bar) => bar.geometry.dispose());
    frame.clear();
    if (PROFILES[edge]) {
      const curve = new THREE.SplineCurve(PROFILES[edge].slice(0, -1).map(([x, z]) => new THREE.Vector2(x, z)));
      const smooth = [...curve.getPoints(36).map((p) => [p.x, p.y]), PROFILES[edge].at(-1)];
      const data = moulding(w, h, smooth, frameScale(w, h));
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
      shape.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
      shape.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      shape.setIndex(data.index);
      const mesh = new THREE.Mesh(shape, gilt[edge]);
      mesh.castShadow = mesh.receiveShadow = true;
      frame.add(mesh);
    }
    if (edge === 'wood') {
      const gap = 0.006, t = 0.018, d = DEPTH + 0.014;
      const bar = (bw, bh, x, y) => {
        const mesh = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, d, 2, 0.002), wood);
        mesh.position.set(x, y, d / 2 + 0.002);
        mesh.castShadow = mesh.receiveShadow = true;
        frame.add(mesh);
      };
      for (const s of [-1, 1]) {
        bar(w + 2 * (gap + t), t, 0, s * (h / 2 + gap + t / 2));
        bar(t, h + 2 * gap, s * (w / 2 + gap + t / 2), 0);
      }
    }
    hangLamp();
    hangSconces();
  }

  /** A slim tube across the top on curved arms, sized to the picture. */
  function hangLamp() {
    const { w, h } = size;
    const top = h / 2 + frameWidth(edge, w, h);
    const long = Math.min(1, Math.max(0.16, w * 0.55));
    const reach = Math.min(0.3, 0.13 + h * 0.07);
    const y = top + 0.05;
    const finish = edge === 'silver' ? nickel : brass;
    fixture.children.forEach((part) => part.geometry.dispose());
    fixture.clear();
    const part = (geometry, material) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = material !== glow;
      fixture.add(mesh);
      return mesh;
    };
    // Shade: an open half tube, its mouth turned down and back to the picture.
    const shade = part(new THREE.CylinderGeometry(0.019, 0.019, long, 28, 1, true, 0, Math.PI * 1.25), finish);
    shade.material.side = THREE.DoubleSide;
    shade.rotation.set(0, 0, Math.PI / 2);
    shade.rotateY(-0.15);
    shade.position.set(0, y, reach);
    const tube = part(new THREE.CapsuleGeometry(0.009, long - 0.04, 6, 14), glow);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, y - 0.004, reach - 0.003);
    for (const s of [-1, 1]) {
      const cap = part(new THREE.CylinderGeometry(0.0195, 0.0195, 0.006, 28), finish);
      cap.rotation.z = Math.PI / 2;
      cap.position.set((s * long) / 2, y, reach);
    }
    for (const x of long > 0.45 ? [-long * 0.28, long * 0.28] : [0]) {
      const path = new THREE.CatmullRomCurve3([[top - 0.03, 0.006], [top + 0.03, 0.012], [top + 0.085, reach * 0.4], [top + 0.09, reach * 0.8], [y + 0.018, reach]].map(([py, pz]) => new THREE.Vector3(x, py, pz)));
      part(new THREE.TubeGeometry(path, 32, 0.0045, 10), finish);
    }
    touch.scale.set(long + 0.08, 0.14, reach + 0.06);
    touch.position.set(0, y, reach / 2 + 0.03);
    tubeHalo.scale.set(long * 1.5, 0.2, 1);
    tubeHalo.position.set(0, y - 0.004, reach + 0.024);
    lampWash.forEach((wash, i) => wash.position.set((i ? 1 : -1) * long * 0.28, y + 0.03, reach));
    spots.forEach((spot, i) => {
      const x = (i - 1) * long * 0.38;
      spot.position.set(x, y - 0.012, reach);
      spot.target.position.set(x * 1.5, -h * 0.18, 0);
    });
  }

  /** One wall chandelier on each side, level with the middle of the picture. */
  function hangSconces() {
    const { w, h } = size;
    const scale = Math.min(1.25, Math.max(0.8, 0.62 + h * 0.45));
    const away = w / 2 + frameWidth(edge, w, h) + 0.13 + 0.13 * scale;
    const finish = sconceMetal[edge === 'silver' ? 'silver' : 'gold'];
    sconces.children.forEach((sconce, i) => {
      sconce.position.x = sconce.userData.side * away;
      sconce.scale.setScalar(scale);
      for (const part of sconce.children) if (part.userData.metal) part.material = finish;
      washes[i].position.set(sconce.position.x, 0.1 * scale, 0.26 * scale);
    });
  }

  function shine() {
    flame.emissiveIntensity = glowing * 3;
    halo.opacity = tubeHalo.material.opacity = glowing;
    for (const wash of lampWash) wash.intensity = glowing * 0.3;
    for (const wash of washes) wash.intensity = sconces.visible ? glowing * 0.75 : 0;
  }
  rebuild();
  return {
    group,
    block,
    lamp: touch,
    sconces,
    showSconces(on) { sconces.visible = on; shine(); },
    /** Space taken above the canvas by the frame and the lamp. */
    get headroom() { return frameWidth(edge, size.w, size.h) + 0.15; },
    get sideroom() { return frameWidth(edge, size.w, size.h); },
    setGlow(amount) {
      glowing = amount;
      shine();
      glow.emissiveIntensity = amount * 2.4;
      for (const spot of spots) spot.intensity = amount * 2.6 * Math.sqrt(Math.max(0.3, size.h));
      for (const m of [...Object.values(gilt), ...Object.values(sconceMetal), brass, nickel]) m.envMapIntensity = 1 - 0.62 * amount;
    },
    get size() { return size; },
    setSize(next) { size = next; rebuild(); },
    setEdge(next) { edge = next; rebuild(); },
    setPicture(color, height, imageAspect) {
      picture.map?.dispose();
      picture.bumpMap?.dispose();
      picture.map = color;
      picture.bumpMap = height;
      picture.bumpScale = 1.6;
      picture.color.set(color ? '#ffffff' : '#d9d4c9');
      picture.needsUpdate = true;
      aspect = imageAspect;
      rebuild();
    },
  };
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d9d4c9');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
  const room = buildRoom(scene);
  const { sky, sun } = buildLight(scene);
  const tablo = buildTablo(scene.environment);
  scene.add(tablo.group);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let view = 'close';
  let yaw = 0.5, pitch = 0.06;
  let lit = 0, wantLit = 0, lampPressed = () => {};
  // Switching the lamp on also lowers the daylight, so the glow can be seen.
  function setLit(amount) {
    lit = amount;
    const mix = (day, evening) => day + (evening - day) * lit;
    sky.intensity = mix(0.75, 0.3);
    sun.intensity = mix(1.75, 0.16);
    scene.environmentIntensity = mix(0.3, 0.1);
    room.ceilingLight.emissiveIntensity = mix(0.42, 0.05);
    room.shade.emissiveIntensity = mix(0.35, 0.9);
    room.bulb.intensity = mix(0.7, 1.5);
    tablo.setGlow(lit);
    dirty = true;
  }
  let running = false, dirty = true, moving = null;
  // Close up the wall lights would be cut off at the edges, so they belong to the room only.
  let wantSconces = true;
  const showSconces = () => { tablo.showSconces(wantSconces && (view === 'room' || moving !== null)); dirty = true; };
  showSconces();
  const target = new THREE.Vector3();

  function pose() {
    const { w, h } = tablo.size;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fit = (needW, needH) => Math.max(needH / (2 * tanV), needW / (2 * tanV * camera.aspect));
    const close = view === 'close';
    const look = close ? tablo.group.position.clone().setY(tablo.group.position.y + 0.05) : new THREE.Vector3(camera.aspect < 1 ? tablo.group.position.x * 0.6 : 0, 1.3, 0);
    const distance = close ? fit((w + 2 * tablo.sideroom) * 1.35 + 0.1, (h + 2 * tablo.headroom) * 1.2) : Math.min(7.5, fit(camera.aspect < 1 ? 2.7 : 4.5, 2.6) + 0.5);
    const from = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(look);
    from.y = Math.min(ROOM.height - 0.1, Math.max(0.15, from.y));
    return { from, look };
  }

  function place(goal) {
    camera.position.copy(goal.from);
    target.copy(goal.look);
    camera.lookAt(target);
    dirty = true;
  }

  function hangAt(x, y) {
    const { w, h } = tablo.size;
    const maxX = Math.max(0, 2.9 - w / 2);
    const maxY = ROOM.height - 0.13 - tablo.headroom - h / 2;
    tablo.group.position.set(THREE.MathUtils.clamp(x, -maxX, maxX), THREE.MathUtils.clamp(y, Math.min(maxY, 0.35 + h / 2), maxY), 0);
    dirty = true;
  }
  let placedByHand = false;
  const hangDefault = () => (placedByHand ? hangAt(tablo.group.position.x, tablo.group.position.y) : hangAt(0, Math.max(1.55, 1.02 + tablo.size.h / 2)));

  function frame(now) {
    if (!running) return;
    if (moving) {
      const k = Math.min(1, (now - moving.start) / 1500);
      const ease = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const goal = pose();
      place({ from: moving.from.clone().lerp(goal.from, ease), look: moving.look.clone().lerp(goal.look, ease) });
      if (k === 1) {
        moving = null;
        showSconces();
      }
    }
    if (lit !== wantLit) {
      const step = calm.matches ? 1 : 0.045;
      setLit(lit < wantLit ? Math.min(wantLit, lit + step) : Math.max(wantLit, lit - step));
    }
    if (dirty) {
      dirty = false;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }

  function fitStage() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    place(pose());
  }
  new ResizeObserver(fitStage).observe(canvas.parentElement);

  // Dragging: the canvas itself moves on the wall; anywhere else turns the view.
  const ray = new THREE.Raycaster();
  const onWallPlane = (event) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (drag) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
    const point = onWallPlane(event);
    const hit = view === 'room' && point && ray.intersectObject(tablo.block).length > 0;
    const onLamp = point && (ray.intersectObject(tablo.lamp).length > 0 || (tablo.sconces.visible && ray.intersectObject(tablo.sconces).length > 0));
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, lamp: onLamp && [event.clientX, event.clientY], grab: hit ? point.sub(tablo.group.position) : null };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (drag.grab) {
      const point = onWallPlane(event);
      placedByHand = true;
      if (point) hangAt(point.x - drag.grab.x, point.y - drag.grab.y);
      return;
    }
    const limit = view === 'close' ? 1.05 : 0.42;
    yaw = THREE.MathUtils.clamp(yaw - (event.clientX - drag.x) * 0.005, -limit, limit);
    pitch = THREE.MathUtils.clamp(pitch + (event.clientY - drag.y) * 0.004, view === 'close' ? -0.5 : -0.08, view === 'close' ? 0.5 : 0.16);
    [drag.x, drag.y] = [event.clientX, event.clientY];
    if (!moving) place(pose());
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (event) => {
    if (drag?.id !== event.pointerId) return;
    if (type === 'pointerup' && drag.lamp && Math.hypot(event.clientX - drag.lamp[0], event.clientY - drag.lamp[1]) < 5) lampPressed();
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!step) return;
    event.preventDefault();
    if (view === 'room') {
      placedByHand = true;
      return hangAt(tablo.group.position.x + step[0] * 0.05, tablo.group.position.y + step[1] * 0.05);
    }
    yaw = THREE.MathUtils.clamp(yaw + step[0] * 0.1, -1.05, 1.05);
    pitch = THREE.MathUtils.clamp(pitch + step[1] * 0.08, -0.5, 0.5);
    place(pose());
  });

  const texture = (pixels, w, h, space) => {
    const surface = Object.assign(document.createElement('canvas'), { width: w, height: h });
    surface.getContext('2d').putImageData(new ImageData(pixels, w, h), 0, 0);
    const result = new THREE.CanvasTexture(surface);
    result.colorSpace = space;
    result.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return result;
  };

  return {
    start() {
      if (running) return;
      running = true;
      fitStage();
      requestAnimationFrame(frame);
    },
    stop() { running = false; },
    clear() {
      placedByHand = false;
      tablo.setPicture(null, null, 1.5);
      tablo.setSize({ w: 0.9, h: 0.6 });
      hangDefault();
    },
    setPicture(color, height, w, h) {
      tablo.setPicture(texture(color, w, h, THREE.SRGBColorSpace), texture(height, w, h, THREE.NoColorSpace), w / h);
      dirty = true;
    },
    setSize({ width, height }) {
      tablo.setSize({ w: width / 100, h: height / 100 });
      tablo.setGlow(lit);
      hangDefault();
      if (!moving) place(pose());
    },
    setEdge(edge) { tablo.setEdge(edge); hangDefault(); if (!moving) place(pose()); },
    setLight(on) { wantLit = on ? 1 : 0; },
    setSconces(on) { wantSconces = on; showSconces(); },
    onLamp(handler) { lampPressed = handler; },
    setWallColor(color) { room.wall.color.set(color); dirty = true; },
    setView(next) {
      if (next === view && !moving) return place(pose());
      view = next;
      [yaw, pitch] = next === 'close' ? [0.5, 0.06] : [0, 0.03];
      moving = calm.matches ? null : { from: camera.position.clone(), look: target.clone(), start: performance.now() };
      showSconces();
      if (!moving) place(pose());
    },
  };
}

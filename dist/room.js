import * as T from './vendor/three.module.min.js';

const clamp = T.MathUtils.clamp;
const radians = T.MathUtils.degToRad;
const palette = {
  floor: 0x77543c, wall: 0x354438, ceiling: 0x726451, timber: 0x5f3928,
  dark: 0x202820, cream: 0xcdb894, brass: 0xc38d51, notebook: 0xe2d7b6,
};
const materialCache = new Map();
const sphere = new T.SphereGeometry(1, 20, 14);
const rectangle = new T.BoxGeometry(1, 1, 1);
const cylinder = new T.CylinderGeometry(1, 1, 1, 32);

function material(color, metalness = 0) {
  const key = color + '/' + metalness;
  if (!materialCache.has(key)) materialCache.set(key, new T.MeshStandardMaterial({
    color, roughness: 0.79, metalness,
  }));
  return materialCache.get(key);
}

function mesh(parent, geometry, paint, position, scale) {
  const item = new T.Mesh(geometry, paint);
  item.position.set(...position);
  item.scale.set(...scale);
  parent.add(item);
  return item;
}

function box(parent, color, x, y, z, width, height, depth) {
  return mesh(parent, rectangle, material(color), [x, y, z], [width, height, depth]);
}

function form(parent, color, x, y, z, width, height, depth) {
  return mesh(parent, sphere, material(color), [x, y, z], [width, height, depth]);
}

function round(parent, color, x, y, z, radius, height) {
  return mesh(parent, cylinder, material(color), [x, y, z], [radius, height, radius]);
}

function limb(parent, color, radius, from, to) {
  const start = new T.Vector3(...from);
  const end = new T.Vector3(...to);
  const direction = end.clone().sub(start);
  const center = start.lerp(end, 0.5);
  const shape = mesh(parent, cylinder, material(color), center.toArray(), [radius, direction.length(), radius]);
  shape.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
  return shape;
}

function labelTexture(label, foreground, background) {
  const art = document.createElement('canvas');
  art.width = 256;
  art.height = 64;
  const paint = art.getContext('2d');
  paint.fillStyle = background;
  paint.fillRect(0, 0, art.width, art.height);
  paint.fillStyle = foreground;
  paint.font = '600 29px sans-serif';
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.fillText(label, 128, 32);
  const texture = new T.CanvasTexture(art);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function createPanelist(scene, x, style, index) {
  const [skin, hair, jacket, shirt, styleId] = style;
  const person = new T.Group();
  person.position.set(x, 0, -3.85 + Math.abs(x) * 0.08);
  person.rotation.y = -x * 0.08;
  scene.add(person);

  box(person, 0x3c342a, 0, 0.93, -0.30, 0.71, 1.08, 0.13);
  box(person, 0x746451, 0, 0.55, -0.08, 0.68, 0.13, 0.64);
  for (const side of [-1, 1]) {
    box(person, palette.dark, side * 0.26, 0.27, -0.15, 0.06, 0.50, 0.06);
  }

  const torso = new T.Group();
  person.add(torso);
  form(torso, jacket, 0, 1.25, 0.01, 0.37, 0.44, 0.19);
  form(torso, shirt, 0, 1.38, 0.166, 0.14, 0.24, 0.035);
  for (const side of [-1, 1]) {
    const lapel = box(torso, jacket, side * 0.12, 1.43, 0.19, 0.080, 0.265, 0.027);
    lapel.rotation.z = side * 0.39;
  }
  const head = new T.Group();
  head.position.set(0, 1.84, 0.008);
  torso.add(head);
  if (styleId === 'long') form(head, hair, 0, -0.045, -0.074, 0.224, 0.31, 0.142);
  round(torso, skin, 0, 1.56, 0.018, 0.09, 0.18);
  form(head, skin, 0, 0, 0.012, 0.182, 0.235, 0.161);
  form(head, hair, 0, 0.138, -0.02, 0.194, 0.125, 0.167);
  const swept = form(head, hair, styleId === 'short' ? 0.042 : -0.049, 0.124, 0.091, 0.146, 0.070, 0.089);
  swept.rotation.z = styleId === 'short' ? 0.22 : -0.15;

  for (const side of [-1, 1]) {
    form(head, skin, side * 0.176, -0.012, 0.006, 0.032, 0.059, 0.034);
    form(head, 0x2a211a, side * 0.067, 0.028, 0.156, 0.023, 0.011, 0.012);
    const brow = form(head, hair, side * 0.069, 0.059, 0.152, 0.031, 0.007, 0.013);
    brow.rotation.z = side * 0.10;
    if (styleId === 'glasses') {
      const frame = new T.Mesh(new T.TorusGeometry(0.039, 0.0045, 8, 19), material(0x312b26));
      frame.position.set(side * 0.065, 0.027, 0.169);
      head.add(frame);
    }
  }
  if (styleId === 'glasses') box(head, 0x312b26, 0, 0.026, 0.171, 0.05, 0.007, 0.008);
  form(head, skin, 0, -0.016, 0.164, 0.026, 0.042, 0.035);
  const mouth = form(head, 0x6c4238, 0, -0.083, 0.156, 0.037, 0.006, 0.008);

  const forearm = new T.Group();
  forearm.position.set(0.30, 1.23, 0.24);
  torso.add(forearm);
  limb(forearm, jacket, 0.081, [0, 0, 0], [-0.09, -0.04, 0.37]);
  form(forearm, skin, -0.09, -0.035, 0.391, 0.060, 0.025, 0.081);
  limb(torso, jacket, 0.079, [-0.27, 1.39, 0.055], [-0.31, 1.18, 0.30]);
  limb(torso, jacket, 0.079, [-0.31, 1.18, 0.30], [-0.14, 1.17, 0.62]);
  form(torso, skin, -0.135, 1.164, 0.643, 0.054, 0.024, 0.071);

  const nameplate = new T.Mesh(new T.PlaneGeometry(.43, .107), new T.MeshBasicMaterial({
    map: labelTexture('Panel ' + (index + 1), '#f5e9c8', '#382e24'),
  }));
  nameplate.position.set(x, 1.214, -2.85);
  nameplate.rotation.x = -0.23;
  scene.add(nameplate);
  const marker = mesh(scene, new T.RingGeometry(.067, .09, 28), new T.MeshBasicMaterial({ color: 0xe8f2b5, transparent: true, opacity: .82 }), [x, 2.25, person.position.z + .18], [1, 1, 1]);
  marker.visible = false;
  return { torso, head, mouth, forearm, marker };
}

function createRoom(scene) {
  scene.background = new T.Color(0x332f27);
  scene.fog = new T.Fog(0x473b2d, 11, 25);
  scene.add(new T.HemisphereLight(0xffe5bb, 0x544333, 2.15));
  const left = new T.DirectionalLight(0xffefca, 2.3);
  left.position.set(-5, 5, -0.2);
  scene.add(left);
  const right = new T.DirectionalLight(0xffd3a0, 0.8);
  right.position.set(5, 4, 1.1);
  scene.add(right);

  box(scene, palette.floor, 0, -0.07, 0, 16, 0.12, 16);
  for (let row = 0; row < 21; row++) {
    box(scene, row % 2 ? 0x5c4535 : 0x654a37, 0, 0.001, -6 + row * 0.64, 15.5, .003, .014);
  }
  mesh(scene, rectangle, new T.MeshStandardMaterial({ color: palette.ceiling, emissive: 0x413a2e, emissiveIntensity: .52 }), [0, 4.15, 0], [16, .15, 16]);
  box(scene, palette.wall, 0, 2, -6.4, 15, 4.16, 0.16);
  box(scene, 0x3f493d, 0, 2, 6.9, 15, 4.14, 0.16);
  box(scene, 0x786c52, 7.15, 2, 0.25, 0.16, 4.14, 13.42);
  box(scene, 0x6e705b, -7.15, 2, 0.25, 0.16, 4.14, 13.42);
  box(scene, palette.timber, 0, 0.71, -6.25, 14, 1.38, 0.06);
  box(scene, 0x8c6546, 0, 1.43, -6.20, 14, 0.055, 0.11);
  for (let n = 0; n < 40; n++) {
    const x = -6.9 + n * 0.35;
    box(scene, n % 2 ? 0x53604c : 0x455442, x, 2.77, -6.28, 0.11, 2.60, 0.10);
  }
  for (const z of [-4.6, -2.4, -0.2, 2.0]) {
    const window = mesh(scene, rectangle, new T.MeshBasicMaterial({ color: 0xe7d8ad }), [-7.049, 2.52, z], [0.045, 2.24, 1.91]);
    window.name = 'Window';
    box(scene, 0x4d493b, -7.01, 2.53, z + .98, .10, 2.4, .05);
    box(scene, 0x4d493b, -7.01, 2.55, z, .10, .05, 1.94);
  }

  for (const x of [-4.2, 4.2]) {
    box(scene, 0x282a21, x, 0.49, -5.88, 1.58, 0.98, 0.61);
    box(scene, 0x9b7450, x, 0.995, -5.88, 1.74, 0.08, 0.70);
    const lamp = round(scene, 0xbfa274, x, 1.54, -5.88, 0.24, 0.29);
    lamp.material = new T.MeshStandardMaterial({ color: 0xe3c197, emissive: 0xe1aa53, emissiveIntensity: 0.24 });
    round(scene, palette.brass, x, 1.27, -5.88, 0.032, 0.36);
  }

  const clock = new T.Group();
  clock.position.set(0, 2.98, -6.12);
  scene.add(clock);
  const rim = round(clock, 0x271f19, 0, 0, 0, .38, .076);
  rim.rotation.x = Math.PI / 2;
  const face = round(clock, 0xe5d7b2, 0, 0, .044, .338, .022);
  face.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const tick = box(clock, 0x443829, Math.sin(angle) * .285, Math.cos(angle) * .285, .058, .012, .031, .006);
    tick.rotation.z = -angle;
  }
  function hand(length, angle, color, width) {
    const pivot = new T.Group();
    pivot.rotation.z = -angle;
    box(pivot, color, 0, length * .38, .063, width, length, .008);
    clock.add(pivot);
    return pivot;
  }
  hand(.15, 4.3, 0x423526, .021);
  hand(.232, 1.1, 0x423526, .013);
  const second = hand(.26, 0, 0xaf5035, .006);

  box(scene, 0x4b3021, 0, 1.04, -1.93, 7.55, 0.14, 2.15);
  box(scene, 0x97663f, 0, 1.125, -1.93, 7.61, 0.065, 2.20);
  box(scene, 0x583b2b, 0, 0.65, -1.81, 7.10, .73, .20);
  for (const x of [-2.8, 2.8]) box(scene, 0x473427, x, 0.52, -1.9, .33, 1.03, 1.05);
  for (const x of [-2.85, -1.40, 0, 1.40, 2.85]) {
    const book = box(scene, palette.notebook, x, 1.165, -2.59, .37, .025, .29);
    book.rotation.y = -x * .07;
    const pencil = box(scene, 0x524735, x + .115, 1.181, -2.55, .015, .015, .16);
    pencil.rotation.y = -.3;
    const glass = round(scene, 0x717b69, x + .36, 1.226, -2.69, .064, .12);
    glass.material = new T.MeshStandardMaterial({ color: 0x96a396, transparent: true, opacity: .48, roughness: .2 });
  }

  const styles = [
    [0xbc8766, 0x332e25, 0x415046, 0xc3b89e, 'long'],
    [0x955c43, 0x241e19, 0x294146, 0xc0b8a3, 'short'],
    [0xc9a484, 0x53443b, 0x423e35, 0xbfb197, 'glasses'],
    [0xbb886c, 0x3a2f24, 0x69544a, 0xd9bc96, 'long'],
    [0x86604b, 0x2c241f, 0x2e3c37, 0xbeae91, 'short'],
  ];
  const people = styles.map((style, i) => createPanelist(scene, (i - 2) * 1.42, style, i));
  return { people, second };
}

export function mountRoom(canvas, onLook) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  const scene = new T.Scene();
  const { people, second } = createRoom(scene);
  const camera = new T.PerspectiveCamera(50, 1, 0.04, 28);
  camera.position.set(0, 1.58, 1.68);
  camera.focus = 5.7;
  const stereo = new T.StereoCamera();
  stereo.eyeSep = .058;
  const orientation = new T.Quaternion();
  const zero = new T.Quaternion();
  const centerOffset = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  const screenAxis = new T.Vector3(0, 0, 1);
  const screenRotation = new T.Quaternion();
  const euler = new T.Euler();
  const forward = new T.Vector3();
  const localRotation = new T.Quaternion();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1;
  let height = 1;
  let yaw = 0;
  let pitch = -0.038;
  let drag;
  let split = false;
  let tracking = false;
  let ready = false;
  let active = -1;
  let speaking = false;
  let motionTime = 0;
  let frame;
  let onScreen = true;

  function recenter() {
    if (ready) zero.copy(orientation).invert();
    yaw = 0;
    pitch = -0.038;
  }

  function sensor(event) {
    if (event.alpha == null || event.beta == null || event.gamma == null) return;
    const screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
    euler.set(radians(event.beta), radians(event.alpha), -radians(event.gamma), 'YXZ');
    orientation.setFromEuler(euler).multiply(centerOffset)
      .multiply(screenRotation.setFromAxisAngle(screenAxis, -radians(screenAngle)));
    if (!ready) {
      ready = true;
      recenter();
    }
  }

  function redrawSize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    if (w !== width || h !== height) {
      width = w;
      height = h;
      renderer.setSize(width, height, false);
    }
    const aspect = (split ? width / 2 : width) / height;
    const fov = split ? 69 : aspect < 1.5 ? 59 : 49;
    if (camera.aspect !== aspect || camera.fov !== fov) {
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function eye(cameraView, start, size) {
    renderer.setViewport(start, 0, size, height);
    renderer.setScissor(start, 0, size, height);
    renderer.render(scene, cameraView);
  }

  function draw(now) {
    frame = undefined;
    redrawSize();
    euler.set(pitch, yaw, 0, 'YXZ');
    localRotation.setFromEuler(euler);
    camera.quaternion.copy(localRotation);
    if (split && tracking && ready) camera.quaternion.multiply(zero).multiply(orientation);
    camera.updateMatrixWorld(true);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    onLook?.({ pitch: Math.asin(clamp(forward.y, -1, 1)), yaw: Math.atan2(-forward.x, -forward.z), tracking: ready, now });
    if (motionTime) second.rotation.z = -Math.floor(motionTime / 1000) * Math.PI / 30;
    for (const [i, { torso, head, mouth, forearm, marker }] of people.entries()) {
      const selected = active === i;
      marker.visible = selected;
      marker.material.opacity = speaking && !reduced.matches ? .64 + Math.sin(now * .006) * .22 : .78;
      const idle = reduced.matches ? 0 : Math.sin(now * .00145 + i * .8);
      torso.position.y = idle * .015;
      head.rotation.y = idle * .055;
      head.rotation.x = idle * .032 + (selected ? -.05 : 0);
      mouth.scale.y = selected && speaking && !reduced.matches ? .012 + Math.abs(Math.sin(now * .016)) * .008 : .006;
      forearm.rotation.x = selected && !reduced.matches ? idle * .15 - .07 : 0;
    }
    renderer.setScissorTest(split);
    if (split) {
      stereo.update(camera);
      const half = Math.floor(width / 2);
      eye(stereo.cameraL, 0, half);
      eye(stereo.cameraR, half, width - half);
    } else {
      renderer.setViewport(0, 0, width, height);
      renderer.render(scene, camera);
    }
    schedule();
  }

  function schedule() {
    if (frame === undefined && (onScreen || split) && !document.hidden) frame = requestAnimationFrame(draw);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id || (split && ready)) return;
    yaw = clamp(yaw + (event.clientX - drag.x) * .005, -1.5, 1.5);
    pitch = clamp(pitch + (event.clientY - drag.y) * .005, -.86, .72);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; });
  canvas.addEventListener('keydown', event => {
    const changes = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] };
    const turn = changes[event.key];
    if (!turn) return;
    event.preventDefault();
    yaw = clamp(yaw + turn[0], -1.5, 1.5);
    pitch = clamp(pitch + turn[1], -.86, .72);
  });

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  document.addEventListener('visibilitychange', schedule);
  schedule();

  return {
    recenter,
    setStereo(enabled, useSensor = false) {
      split = enabled;
      tracking = useSensor;
      ready = false;
      recenter();
      if (enabled && useSensor) window.addEventListener('deviceorientation', sensor);
      else window.removeEventListener('deviceorientation', sensor);
      schedule();
    },
    setActive(index, playing) { active = index; speaking = playing; },
    setTime(ms) { motionTime = ms; },
  };
}

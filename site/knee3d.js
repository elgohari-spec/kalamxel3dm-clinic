// مشهد 3D لمفصل الركبة (منظر أمامي). محتاج three.js r128 (THREE) قبله.
// الاستخدام: knee3d(canvasElement, {base:'img/'})
window.knee3d = async function (cv, opt) {
  opt = opt || {};
  const base = opt.base || 'img/';
  const [man, bin] = await Promise.all([
    fetch(base + 'knee.json').then(r => r.json()),
    fetch(base + 'knee.bin').then(r => r.arrayBuffer())
  ]);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  R.outputEncoding = THREE.sRGBEncoding;
  const S = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 20);
  cam.position.set(0, -.08, 3.3);
  S.add(new THREE.HemisphereLight(0xeaf6fa, 0x0b3443, .9));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-2, 3, 4); S.add(key);
  const rim = new THREE.DirectionalLight(0x86d5e3, .9); rim.position.set(3, -1, -3); S.add(rim);

  const mat = (c, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .35, metalness: 0, clearcoat: .6, clearcoatRoughness: .3 }, o || {}));
  const glass = o => mat(0xdcedf3, Object.assign({ transparent: true, opacity: .36, depthWrite: false, side: THREE.DoubleSide }, o || {}));
  const M = {
    femur: glass(), tibia: glass(), fibula: glass(), patella: glass({ opacity: .5 }),
    femCart: mat(0x86d5e3, { transparent: true, opacity: .8 }), tibCart: mat(0x86d5e3, { transparent: true, opacity: .8 }),
    medMen: mat(0x1d5a73), latMen: mat(0x1d5a73),
    acl: mat(0xe0825f), pcl: mat(0xd2694a), mcl: mat(0xe0a088, { transparent: true, opacity: .75 }), lcl: mat(0xe0a088, { transparent: true, opacity: .75 }),
    ptend: mat(0xf1d9c6, { transparent: true, opacity: .55, depthWrite: false }), qtend: mat(0xf1d9c6, { transparent: true, opacity: .55, depthWrite: false })
  };
  const order = { medMen: 1, latMen: 1, acl: 1, pcl: 1, femCart: 2, tibCart: 2, mcl: 3, lcl: 3, femur: 5, tibia: 5, fibula: 5, patella: 6, ptend: 7, qtend: 7 };
  const G = new THREE.Group(); S.add(G);
  for (const p of man.parts) {
    const g = new THREE.BufferGeometry();
    const pos = new Int16Array(bin, p.pos, p.nv * 3), nor = new Int8Array(bin, p.nor, p.nv * 3);
    g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(pos, v => v * man.scale), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from(nor, v => v / 127), 3));
    g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(bin, p.idx, p.ni) : new Uint16Array(bin, p.idx, p.ni), 1));
    const m = new THREE.Mesh(g, M[p.name] || glass());
    m.renderOrder = order[p.name] || 0; m.name = p.name;
    G.add(m);
  }
  G.position.y = .1;
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 38 : 30; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(cv); size();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || opt.still;
  let mx = 0, my = 0, vis = true, t0 = performance.now();
  cv.closest('section')?.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !still) requestAnimationFrame(loop); }).observe(cv);
  const pose = t => { G.rotation.y = (opt.angle != null ? opt.angle : -.5 + Math.sin(t * .00025) * .75) + mx * .5; G.rotation.x = .08 + my * .2; G.position.y = .1 + Math.sin(t * .0008) * .03; };
  function loop(now) { if (!vis) return; pose(now - t0); R.render(S, cam); requestAnimationFrame(loop); }
  if (still) { pose(0); R.render(S, cam); } else requestAnimationFrame(loop);
  return { renderer: R, render: () => R.render(S, cam), pose };
};

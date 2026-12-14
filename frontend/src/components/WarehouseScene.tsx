/**
 * WarehouseScene — a living, animated 3D warehouse floor.
 *
 * Crates ride a conveyor loop past four stage markers
 * (Inventory → Work Orders → Transfers → Customer Orders),
 * shelf stacks sit at the back, dust motes drift in warm light,
 * and the camera breathes slowly with mouse parallax.
 *
 * - variant "backdrop": tall login-side scene, wider camera
 * - variant "band":     short hero band inside the app layout
 *
 * Pauses when the tab is hidden, renders one static frame under
 * prefers-reduced-motion, caps devicePixelRatio at 2, and fully
 * disposes GPU resources on unmount.
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface WarehouseSceneProps {
  variant?: 'backdrop' | 'band';
  className?: string;
}

const PALETTE = {
  paper: 0xf6f0e0,
  floor: 0xefe3c6,
  ink: 0x2b2620,
  sage: 0x67784f,
  sageDeep: 0x4f5f3c,
  sageSoft: 0xa9b98d,
  terra: 0xbc5a32,
  terraSoft: 0xd98a63,
  amber: 0xc98a2d,
  cream: 0xf3e9cf,
  kraft: 0xd9b98a,
};

const CRATE_COLORS = [
  PALETTE.sage,
  PALETTE.terra,
  PALETTE.cream,
  PALETTE.amber,
  PALETTE.sageSoft,
  PALETTE.terraSoft,
  PALETTE.kraft,
];

export default function WarehouseScene({ variant = 'backdrop', className = '' }: WarehouseSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ── Renderer / scene / camera ─────────────────────────── */
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(PALETTE.paper, 26, 46);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const camBase =
      variant === 'band'
        ? new THREE.Vector3(0, 3.9, 9.4)
        : new THREE.Vector3(0, 8.5, 17.5);
    const camTarget =
      variant === 'band' ? new THREE.Vector3(0, 0.9, -0.6) : new THREE.Vector3(0, 0.6, -0.5);
    camera.position.copy(camBase);
    camera.lookAt(camTarget);

    /* ── Lights ────────────────────────────────────────────── */
    scene.add(new THREE.HemisphereLight(0xfff6dd, 0xd9c9a3, 1.15));

    const sun = new THREE.DirectionalLight(0xffe8c0, 2.1);
    sun.position.set(8, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xf3ddcf, 0.5);
    fill.position.set(-10, 6, -4);
    scene.add(fill);

    /* ── Shared geometry / materials ───────────────────────── */
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitEdges = new THREE.EdgesGeometry(unitBox);
    const materialCache = new Map<number, THREE.MeshStandardMaterial>();
    const mat = (color: number, roughness = 0.85) => {
      const key = color * 1000 + roughness;
      let m = materialCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
        materialCache.set(key, m);
      }
      return m;
    };
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: PALETTE.ink,
      transparent: true,
      opacity: 0.5,
    });

    const makeCrate = (w: number, h: number, d: number, color: number) => {
      const group = new THREE.Group();
      const body = new THREE.Mesh(unitBox, mat(color));
      body.scale.set(w, h, d);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const edges = new THREE.LineSegments(unitEdges, edgeMaterial);
      edges.scale.set(w * 1.002, h * 1.002, d * 1.002);
      group.add(edges);

      // packing-tape strip across the top
      const tape = new THREE.Mesh(unitBox, mat(PALETTE.ink, 0.6));
      tape.scale.set(w * 1.01, 0.035, d * 0.3);
      tape.position.y = h / 2 + 0.012;
      group.add(tape);
      return group;
    };

    /* ── Floor ─────────────────────────────────────────────── */
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 46),
      new THREE.MeshStandardMaterial({ color: PALETTE.floor, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(44, 44, PALETTE.sage, 0xcdbd94);
    grid.position.y = 0.02;
    const gridMat = grid.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = 0.32;
    scene.add(grid);

    /* ── Conveyor loop ─────────────────────────────────────── */
    // rounded-rectangle path in the XZ plane
    const pathPoints: THREE.Vector3[] = [];
    const RX = 8.6; // half width
    const RZ = 3.4; // half depth
    const CORNER = 2.6;
    const corners: Array<[number, number, number]> = [
      [RX - CORNER, RZ - CORNER, 0],
      [-(RX - CORNER), RZ - CORNER, Math.PI / 2],
      [-(RX - CORNER), -(RZ - CORNER), Math.PI],
      [RX - CORNER, -(RZ - CORNER), (3 * Math.PI) / 2],
    ];
    for (const [cx, cz, start] of corners) {
      for (let i = 0; i <= 6; i++) {
        const a = start + (i / 6) * (Math.PI / 2);
        pathPoints.push(new THREE.Vector3(cx + CORNER * Math.cos(a), 0, cz + CORNER * Math.sin(a)));
      }
    }
    const curve = new THREE.CatmullRomCurve3(pathPoints, true, 'catmullrom', 0.08);

    // belt bed: dark ink ribbon under the crates
    const beltPoints = curve.getSpacedPoints(140);
    const beltGeo = new THREE.BufferGeometry();
    const beltVerts: number[] = [];
    const beltIdx: number[] = [];
    const BELT_W = 0.95;
    beltPoints.forEach((p, i) => {
      const tangent = curve.getTangentAt(i / (beltPoints.length - 1));
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const l = p.clone().addScaledVector(side, BELT_W);
      const r = p.clone().addScaledVector(side, -BELT_W);
      beltVerts.push(l.x, 0.34, l.z, r.x, 0.34, r.z);
      const a = i * 2;
      const b = ((i + 1) % beltPoints.length) * 2;
      beltIdx.push(a, b, a + 1, b, b + 1, a + 1);
    });
    beltGeo.setAttribute('position', new THREE.Float32BufferAttribute(beltVerts, 3));
    beltGeo.setIndex(beltIdx);
    beltGeo.computeVertexNormals();
    const belt = new THREE.Mesh(
      beltGeo,
      new THREE.MeshStandardMaterial({
        color: 0x4a4234,
        roughness: 0.95,
        side: THREE.DoubleSide,
      }),
    );
    belt.receiveShadow = true;
    scene.add(belt);

    // rollers: small cylinders across the belt, spinning as crates pass
    const rollers: THREE.Mesh[] = [];
    const rollerGeo = new THREE.CylinderGeometry(0.09, 0.09, BELT_W * 2 - 0.1, 10);
    const rollerMat = mat(PALETTE.kraft, 0.7);
    const ROLLER_COUNT = 72;
    for (let i = 0; i < ROLLER_COUNT; i++) {
      const u = i / ROLLER_COUNT;
      const p = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      const roller = new THREE.Mesh(rollerGeo, rollerMat);
      roller.position.set(p.x, 0.3, p.z);
      roller.rotation.z = Math.PI / 2;
      roller.rotation.y = -Math.atan2(tangent.z, tangent.x);
      roller.receiveShadow = true;
      scene.add(roller);
      rollers.push(roller);
    }

    // belt legs
    const legGeo = new THREE.BoxGeometry(0.14, 0.34, 0.14);
    const legMat = mat(PALETTE.ink, 0.7);
    for (let i = 0; i < 28; i++) {
      const u = i / 28;
      const p = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      for (const s of [1, -1]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        const pos = p.clone().addScaledVector(side, s * (BELT_W - 0.12));
        leg.position.set(pos.x, 0.17, pos.z);
        leg.castShadow = true;
        scene.add(leg);
      }
    }

    /* ── Stage markers (the four flow steps) ───────────────── */
    const stageColors = [PALETTE.sage, PALETTE.amber, PALETTE.terra, PALETTE.sageDeep];
    const stageGroups: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const u = i / 4 + 0.02;
      const p = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      // outward = away from loop centre
      const outward = side.dot(p) >= 0 ? side : side.clone().negate();
      const base = p.clone().addScaledVector(outward, BELT_W + 0.85);

      const g = new THREE.Group();
      g.position.set(base.x, 0, base.z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 10), mat(PALETTE.ink, 0.6));
      post.position.y = 0.85;
      post.castShadow = true;
      g.add(post);

      const sign = new THREE.Mesh(unitBox, mat(stageColors[i], 0.7));
      sign.scale.set(0.85, 0.55, 0.1);
      sign.position.y = 1.95;
      sign.castShadow = true;
      g.add(sign);
      const signEdges = new THREE.LineSegments(unitEdges, edgeMaterial);
      signEdges.scale.set(0.852, 0.552, 0.102);
      signEdges.position.y = 1.95;
      g.add(signEdges);

      // little flag on top
      const flag = new THREE.Mesh(unitBox, mat(PALETTE.cream, 0.8));
      flag.scale.set(0.42, 0.24, 0.04);
      flag.position.set(0.24, 2.42, 0);
      g.add(flag);

      g.lookAt(0, 0, 0);
      scene.add(g);
      stageGroups.push(g);
    }

    /* ── Shelf stacks at the back ──────────────────────────── */
    const makeShelf = (x: number, z: number, rotY: number, seed: number) => {
      const shelf = new THREE.Group();
      shelf.position.set(x, 0, z);
      shelf.rotation.y = rotY;
      const W = 4.6;
      const H = 3.1;
      const D = 1.1;

      for (const sx of [-W / 2, W / 2]) {
        for (const sz of [-D / 2, D / 2]) {
          const post = new THREE.Mesh(unitBox, mat(PALETTE.sageDeep, 0.65));
          post.scale.set(0.14, H, 0.14);
          post.position.set(sx, H / 2, sz);
          post.castShadow = true;
          shelf.add(post);
        }
      }
      const levels = [0.25, 1.35, 2.45];
      levels.forEach((y, li) => {
        const plank = new THREE.Mesh(unitBox, mat(PALETTE.kraft, 0.9));
        plank.scale.set(W + 0.2, 0.12, D + 0.15);
        plank.position.y = y;
        plank.castShadow = true;
        plank.receiveShadow = true;
        shelf.add(plank);

        // crates on this level, deterministic pseudo-random layout
        let cursor = -W / 2 + 0.15;
        let n = 0;
        while (cursor < W / 2 - 0.7 && n < 5) {
          const rnd = Math.abs(Math.sin(seed * 12.9898 + li * 78.233 + n * 37.719)) % 1;
          const w = 0.75 + rnd * 0.65;
          const h = 0.62 + ((rnd * 7) % 1) * 0.4;
          const color = CRATE_COLORS[Math.floor(rnd * CRATE_COLORS.length) % CRATE_COLORS.length];
          const crate = makeCrate(w, h, D - 0.25, color);
          crate.position.set(cursor + w / 2, y + 0.06 + h / 2, 0);
          crate.rotation.y = (rnd - 0.5) * 0.07;
          shelf.add(crate);
          cursor += w + 0.16 + rnd * 0.2;
          n++;
        }
      });
      scene.add(shelf);
      return shelf;
    };
    makeShelf(-6.4, -6.6, 0.12, 3);
    makeShelf(0.2, -7.4, 0, 7);
    makeShelf(6.8, -6.6, -0.12, 11);

    // loose crate stacks in the corners
    const stackAt = (x: number, z: number, seed: number) => {
      let y = 0;
      for (let i = 0; i < 3; i++) {
        const rnd = Math.abs(Math.sin(seed * 4.7 + i * 9.1)) % 1;
        const s = 1.15 - i * 0.22;
        const crate = makeCrate(
          s,
          s * 0.78,
          s,
          CRATE_COLORS[Math.floor(rnd * CRATE_COLORS.length) % CRATE_COLORS.length],
        );
        crate.position.set(x + (rnd - 0.5) * 0.15, y + (s * 0.78) / 2, z);
        crate.rotation.y = (rnd - 0.5) * 0.5;
        scene.add(crate);
        y += s * 0.78;
      }
    };
    stackAt(-10.6, 2.6, 5);
    stackAt(10.8, 2.2, 9);
    stackAt(-10.2, -3.4, 13);

    /* ── Crates riding the conveyor ────────────────────────── */
    interface Rider {
      group: THREE.Group;
      offset: number;
      height: number;
      bobPhase: number;
      sway: number;
    }
    const riders: Rider[] = [];
    const RIDER_COUNT = variant === 'band' ? 12 : 15;
    for (let i = 0; i < RIDER_COUNT; i++) {
      const rnd = Math.abs(Math.sin(i * 17.31 + 4.2)) % 1;
      const w = 0.85 + rnd * 0.55;
      const h = 0.65 + ((rnd * 5) % 1) * 0.45;
      const d = 0.85 + ((rnd * 9) % 1) * 0.4;
      const crate = makeCrate(w, h, d, CRATE_COLORS[i % CRATE_COLORS.length]);
      scene.add(crate);
      riders.push({
        group: crate,
        offset: i / RIDER_COUNT + (rnd - 0.5) * 0.012,
        height: h,
        bobPhase: rnd * Math.PI * 2,
        sway: (rnd - 0.5) * 0.1,
      });
    }

    /* ── Dust motes ────────────────────────────────────────── */
    const MOTE_COUNT = 130;
    const moteGeo = new THREE.BufferGeometry();
    const motePos = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 26;
      motePos[i * 3 + 1] = Math.random() * 6.5 + 0.4;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 15;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xc9a86a,
        size: 0.07,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    scene.add(motes);

    /* ── Interaction: mouse parallax ───────────────────────── */
    let mouseX = 0;
    let mouseY = 0;
    let parX = 0;
    let parY = 0;
    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (!reducedMotion) window.addEventListener('mousemove', onMouseMove, { passive: true });

    /* ── Sizing ────────────────────────────────────────────── */
    const resize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // pull back on narrow screens so the loop still fits
      const fit = THREE.MathUtils.clamp(1.55 / camera.aspect, 1, 1.9);
      camera.position.copy(camBase).multiplyScalar(fit);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    /* ── Animation loop ────────────────────────────────────── */
    const clock = new THREE.Clock();
    let raf = 0;
    let running = true;
    const SPEED = 0.016; // loop fraction per second
    const tmpPos = new THREE.Vector3();
    const tmpTan = new THREE.Vector3();

    const frame = () => {
      const t = clock.getElapsedTime();

      for (const rider of riders) {
        const u = ((rider.offset + t * SPEED) % 1 + 1) % 1;
        curve.getPointAt(u, tmpPos);
        curve.getTangentAt(u, tmpTan);
        const bob = Math.sin(t * 5.2 + rider.bobPhase) * 0.022;
        rider.group.position.set(tmpPos.x, 0.36 + rider.height / 2 + bob, tmpPos.z);
        rider.group.rotation.y = Math.atan2(tmpTan.x, tmpTan.z) + rider.sway;
        rider.group.rotation.z = Math.sin(t * 4.1 + rider.bobPhase) * 0.018;
      }

      for (const roller of rollers) {
        roller.rotation.x = t * 2.4;
      }

      stageGroups.forEach((g, i) => {
        g.position.y = Math.sin(t * 1.6 + i * 1.57) * 0.045;
        g.rotation.z = Math.sin(t * 1.1 + i) * 0.012;
      });

      motes.rotation.y = t * 0.014;
      motes.position.y = Math.sin(t * 0.35) * 0.25;

      // gentle camera breathing + parallax
      parX += (mouseX - parX) * 0.035;
      parY += (mouseY - parY) * 0.035;
      const fit = THREE.MathUtils.clamp(1.55 / camera.aspect, 1, 1.9);
      camera.position.set(
        (camBase.x + Math.sin(t * 0.16) * 1.5 + parX * 1.7) * fit,
        (camBase.y + Math.sin(t * 0.22) * 0.45 - parY * 0.9) * fit,
        camBase.z * fit,
      );
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
    };

    const loop = () => {
      if (!running) return;
      frame();
      raf = requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!reducedMotion && !running) {
        running = true;
        clock.getDelta(); // swallow the hidden-tab gap
        loop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (reducedMotion) {
      // one composed still frame, crates parked along the loop
      frame();
    } else {
      loop();
    }

    /* ── Cleanup ───────────────────────────────────────────── */
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('mousemove', onMouseMove);
      ro.disconnect();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && mesh.geometry !== unitBox && mesh.geometry !== unitEdges) {
          mesh.geometry.dispose();
        }
      });
      unitBox.dispose();
      unitEdges.dispose();
      rollerGeo.dispose();
      legGeo.dispose();
      beltGeo.dispose();
      moteGeo.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      materialCache.forEach((m) => m.dispose());
      edgeMaterial.dispose();
      (floor.material as THREE.Material).dispose();
      (belt.material as THREE.Material).dispose();
      (motes.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  return <div ref={mountRef} className={`warehouse-scene ${className}`.trim()} aria-hidden="true" />;
}

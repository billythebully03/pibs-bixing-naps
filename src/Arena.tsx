import { useMemo } from "react";
import * as T from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { PerspectiveCamera } from "@react-three/drei";
export const finish = { flatShading: true, roughness: 0.85, metalness: 0.05 };
export const sides = [-1, 1];
export function Box({
  p,
  s,
  c,
  r = [0, 0, 0],
}: {
  p: number[];
  s: number[];
  c: string;
  r?: number[];
}) {
  return (
    <mesh position={p as any} rotation={r as any} castShadow receiveShadow>
      <boxGeometry args={s as any} />
      <meshStandardMaterial {...finish} color={c} />
    </mesh>
  );
}
function panorama() {
  const a = document.createElement("canvas"),
    w = 6144,
    h = 3072;
  a.width = 4096;
  a.height = 2048;
  const g = a.getContext("2d")!;
  g.scale(2 / 3, 2 / 3);
  let seed = 455;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = g.createLinearGradient(0, 760, 0, 1590);
  ["#81badd", "#f9af95", "#ffd194", "#fff1b7"].forEach((v, i) =>
    sky.addColorStop([0, 0.61, 0.85, 1][i], v),
  );
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const sx = 1070,
    sy = 1390;
  const glow = g.createRadialGradient(sx, sy, 54, sx, sy, 375);
  glow.addColorStop(0, "#fff6ab");
  glow.addColorStop(1, "#ffdc8500");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.beginPath();
  g.arc(sx, sy, 61, 0, 7);
  g.fillStyle = "#fffde0";
  g.fill();
  function poly(c: string, ...v: number[]) {
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i < v.length; i += 2) g.lineTo(v[i], v[i + 1]);
    g.fill();
  }
  for (let i = 0; i < 57; i++) {
    let x = rand() * w,
      y = 1030 + rand() * 355,
      l = 55 + rand() * 255;
    poly(
      "#ffefc981",
      x,
      y,
      x + l * 0.17,
      y - 9,
      x + l * 0.35,
      y - 10,
      x + l * 0.45,
      y - l * 0.11,
      x + l * 0.61,
      y - l * 0.12,
      x + l * 0.72,
      y - 11,
      x + l * 0.9,
      y - 7,
      x + l,
      y,
      x + l * 0.4,
      y + 3,
    );
  }
  [
    ["#efac94", "#ffc29a", "#e79c91"],
    ["#c48991", "#e79c91", "#ba8090"],
    ["#88738e", "#ac7c91", "#806d88"],
    ["#545877", "#726485", "#535574"],
  ].forEach(([base, lit, dark], k) => {
    let x = -300,
      y = 1510;
    while (x < w) {
      let n = x + 70 + rand() * 185,
        b = 1490 + k * 72 + rand() * 55,
        t = Math.min(y, b) - 51 - rand() * 103,
        m = x + (n - x) * (0.3 + rand() * 0.44),
        f = m - 18 + rand() * 36;
      poly(base, x, y, m, t, n, b, n, h, x, h);
      poly(lit, x, y, m, t, f, t + 57, x + 26, Math.max(y, b) + 65);
      poly(dark, m, t, n, b, n, b + 142, f, t + 57);
      poly(base, f, t + 57, n, b, n - 25, b + 55);
      x = n;
      y = b;
    }
    if (k > 1)
      for (let j = 0; j < 1200; j++) {
        let x = rand() * w,
          y = 1580 + Math.sin(x * 0.017) * 26 + rand() * 110 + (k - 2) * 90,
          l = 22 + rand() * 88;
        for (let z = 0; z < 3; z++) {
          const b = y + z * l * 0.23,
            d = l * (0.1 + z * 0.033);
          poly(base, x, b - l * 0.55, x - d, b, x + d, b);
        }
      }
  });
  const tex = new T.CanvasTexture(a);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function markings() {
  const a = document.createElement("canvas");
  a.width = a.height = 2048;
  const g = a.getContext("2d")!;
  g.fillStyle = "#889dc2";
  g.fillRect(0, 0, 2048, 2048);
  g.translate(1024, 1024);
  g.strokeStyle = g.fillStyle = "#e3ecf4";
  for (const [radius, line] of [
    [456, 11],
    [419, 4],
    [236, 5],
  ]) {
    g.lineWidth = line;
    g.beginPath();
    g.arc(0, 0, radius, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    if (i % 10 < 5) {
      g.beginPath();
      g.arc(0, 0, 438, 0.01, 0.146);
      g.lineWidth = 9;
      g.stroke();
    }
    g.rotate(Math.PI / 20);
  }
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    let r = i % 2 ? 93 : 215;
    g.lineTo(Math.sin((i * Math.PI) / 5) * r, -Math.cos((i * Math.PI) / 5) * r);
  }
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.fillRect(-906, -906, 1812, 11);
    g.fillRect(-866, -866, 1732, 4);
    g.fillRect(-161, -905, 322, 35);
    g.rotate(Math.PI / 2);
  }
  const tex = new T.CanvasTexture(a);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
export function Arena() {
  const sky = useMemo(panorama, []),
    map = useMemo(markings, []);
  return (
    <>
      <PerspectiveCamera
        makeDefault
        near={0.03}
        far={60}
        fov={58}
        position={[0, 1.96, 3.65]}
        rotation={[-0.21, 0, 0]}
      />
      <primitive attach="background" object={sky} />
      <fog attach="fog" args={["#d8e2dc", 18, 45]} />
      <hemisphereLight args={["#ffeff2", "#a9baff", 1.78]} />
      <directionalLight
        color="#ffdfb4"
        intensity={2.45}
        position={[-6, 7, -4]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.00025}
        shadow-normalBias={0.012}
      />
      <directionalLight position={[3, 5, 4]} intensity={1.13} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[11, 11]} />
        <meshStandardMaterial {...finish} map={map} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5.5, 0.15, 5.5]} position={[0, -0.15, 0]} />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2}>
            <CuboidCollider
              args={[5.2, 2, 0.09]}
              position={[0, 2, -5.15]}
              restitution={0.38}
            />
            <Box p={[-5, 1, -5]} s={[0.23, 2.03, 0.23]} c="#242640" />
            {["#2049ac", "#fff6ea", "#e2263c"].map((c, j) => (
              <group key={c} position={[0, 0.5 + j * 0.59, -5]}>
                <mesh rotation-z={Math.PI / 2} castShadow>
                  <cylinderGeometry args={[0.038, 0.038, 10, 10]} />
                  <meshStandardMaterial {...finish} color={c} />
                </mesh>
                <Box
                  p={[-4.88, 0, 0.12]}
                  s={[0.46, 0.41, 0.31]}
                  c={i % 2 ? "#1641ab" : "#da2037"}
                  r={[0, -Math.PI / 4, 0]}
                />
                {sides.map((s) => (
                  <Box
                    key={s}
                    p={[s * 4.57, 0, 0]}
                    s={[0.24, 0.098, 0.099]}
                    c="#25283c"
                  />
                ))}
              </group>
            ))}
          </group>
        ))}
      </RigidBody>
    </>
  );
}

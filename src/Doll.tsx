import { useEffect, useMemo } from "react";
import {
  RigidBody,
  CuboidCollider,
  useSphericalJoint,
  useRevoluteJoint,
  useBeforePhysicsStep,
  useRapier,
  type RapierRigidBody as Body,
} from "@react-three/rapier";
import { Euler, Vector3 as V, Quaternion as Q, MathUtils } from "three";
import { Head, Torso, Hip, Limb } from "./Models";
export type Enemy = {
  id: number;
  hero: number;
  x: number;
  z: number;
  hp: number;
  stun: number;
  hit: number;
  b: Body[];
  attack: number;
};
export const g = {
  enemies: new Set<Enemy>(),
  t: 0,
  hero: 0,
  hp: 100,
  active: false,
  yaw: 0,
  pitch: -0.21,
  pos: new V(0, 1.96, 3.65),
  keys: new Set<string>(),
  actions: new Set<string>(),
  stick: [0, 0],
  held: null as Enemy | null,
  duck: false,
  flash: 0,
  shake: 0,
  particles: [] as { p: V; v: V; life: number }[],
  hpChange: (_v: number) => {},
};
export function sparks(p: V, count = 14) {
  for (let i = 0; i < count; i++)
    g.particles.push({
      p: p.clone(),
      v: new V().randomDirection().multiplyScalar(1 + Math.random() * 2),
      life: 0.12 + Math.random() * 0.23,
    });
}
export function damage(e: Enemy, d: number, f: V, stun = 0.2) {
  if (e.hp <= 0) return;
  e.hp -= d;
  e.stun = Math.max(e.stun, g.t + stun);
  e.hit = g.t;
  sparks(new V().copy(e.b[1].translation()));
  for (const b of e.b) b.applyImpulse(f.clone().multiplyScalar(b.mass()), true);
}
const xyz: number[][] = [
  [0, 1.08, 0],
  [0, 1.52, 0],
  [0, 2.023, 0],
];
for (const s of [-1, 1])
  xyz.push(
    [s * 0.103, 0.772, 0],
    [s * 0.103, 0.289, 0],
    [s * 0.282, 1.49, 0],
    [s * 0.282, 1.099, 0],
  );
const mass = [1.3, 2.1, 0.85, 0.82, 0.63, 0.46, 0.38, 0.82, 0.63, 0.46, 0.38];
function Joints({ b, i, s }: { b: any[]; i: number; s: number }) {
  useSphericalJoint(b[0], b[i], [
    [s * 0.103, -0.09, 0],
    [0, 0.218, 0],
  ]);
  useRevoluteJoint(b[i], b[i + 1], [
    [0, -0.262, 0],
    [0, 0.221, 0],
    [1, 0, 0],
    [-0.05, 2.25],
  ]);
  useSphericalJoint(b[1], b[i + 2], [
    [s * 0.282, 0.16, 0],
    [0, 0.19, 0],
  ]);
  useRevoluteJoint(b[i + 2], b[i + 3], [
    [0, -0.196, 0],
    [0, 0.195, 0],
    [1, 0, 0],
    [-2.58, 0.03],
  ]);
  return null;
}
function Spine({ b }: { b: any[] }) {
  useSphericalJoint(b[0], b[1], [
    [0, 0.158, 0],
    [0, -0.282, 0],
  ]);
  useSphericalJoint(b[1], b[2], [
    [0, 0.26, 0],
    [0, -0.243, 0],
  ]);
  return null;
}
function aim(b: Body, yaw: number, x: number, z: number) {
  const q = new Q()
    .setFromEuler(new Euler(x, yaw, z, "YXZ"))
    .multiply(new Q().copy(b.rotation()).invert());
  const v = new V(q.x, q.y, q.z)
    .multiplyScalar(Math.sign(q.w) * 31)
    .clampLength(0, 14);
  b.setAngvel(new V().copy(b.angvel()).lerp(v, 0.54), true);
}
export function Doll({ e }: { e: Enemy }) {
  const refs = useMemo(
    () => xyz.map(() => ({ current: null as Body | null })),
    [],
  );
  const { rapier } = useRapier();
  const id = e.hero;
  useEffect(() => {
    e.b = refs.map((r) => r.current!);
    g.enemies.add(e);
    return () => {
      g.enemies.delete(e);
    };
  }, [e, refs]);
  useBeforePhysicsStep((world) => {
    const b = e.b;
    if (!b[0] || e.hp <= 0) return;
    const hip = b[0],
      p = hip.translation(),
      t = g.t,
      dir = new V().copy(g.pos).sub(p);
    dir.y = 0;
    const dist = dir.length();
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z),
      walk = g.active && dist > 1.3,
      step = Math.sin(t * 10 + e.id) * (walk ? 0.5 : 0.04),
      sway = Math.sin(t * 2.2 + e.id);
    if (g.held === e) {
      aim(b[2], yaw, 0.16, 0.08 * sway);
      aim(b[1], yaw, -0.08, 0.13 * sway);
      for (const i of [3, 7])
        aim(b[i], yaw, (i === 3 ? 1 : -1) * Math.sin(t * 14) * 0.93, 0);
      return;
    }
    if (t < e.stun) return;
    const ground = world.castRay(
      new rapier.Ray(p, { x: 0, y: -1, z: 0 }),
      3,
      true,
      rapier.QueryFilterFlags.ONLY_FIXED,
    );
    if (ground) {
      const lift =
        (MathUtils.clamp(
          9.81 +
            (1.067 + 0.012 * sway - ground.timeOfImpact) * 132 -
            hip.linvel().y * 16,
          -12,
          48,
        ) *
          8.23) /
        60;
      for (const i of [1, 2])
        b[i].applyImpulse(
          { x: 0, y: lift * (i === 1 ? 0.73 : 0.27), z: 0 },
          true,
        );
    }
    const speed = walk
      ? Math.min(1.32, (dist - 1.28) * 3)
      : dist < 1.08
        ? -1.2
        : 0;
    for (const part of b) {
      let v = part.linvel(),
        factor = part.mass() * 0.092;
      part.applyImpulse(
        {
          x: (dir.x * speed - v.x) * factor,
          y: 0,
          z: (dir.z * speed - v.z) * factor,
        },
        true,
      );
    }
    aim(hip, yaw, 0, 0.025 * sway);
    aim(b[1], yaw, 0.032 + 0.04 * sway, -0.055 * sway);
    aim(b[2], yaw, -0.018, 0.069 * sway);
    if (g.active && dist < 1.66 && t > e.attack + 2.05) e.attack = t;
    const dt = t - e.attack,
      extend = dt < 0.56 ? Math.sin((Math.PI * dt) / 0.56) : 0;
    if (
      dt >= 0.25 &&
      dt < 0.25 + 1 / 60 &&
      dist < 1.91 &&
      g.pos.y > 1.52 &&
      g.pos.y < 2.45 &&
      g.hp > 0
    ) {
      g.hp = Math.max(0, g.hp - 8);
      g.hpChange(g.hp);
      g.flash = t + 0.24;
      g.shake = t + 0.16;
      g.pos.addScaledVector(dir, 0.24);
    }
    for (const i of [3, 7]) {
      let s = i === 3 ? -1 : 1,
        a = s * step,
        f = s === (Math.round(e.attack) % 2 === 0 ? 1 : -1) ? extend : 0;
      aim(b[i], yaw, a - 0.09, s * 0.137);
      b[i].applyTorqueImpulse(
        { x: 0.009 * a * Math.cos(yaw), y: 0, z: -0.009 * a * Math.sin(yaw) },
        true,
      );
      aim(b[i + 1], yaw, 0.115 + a * 0.48, s * 0.038);
      aim(b[i + 2], yaw, -0.44 + s * 0.16 + 0.11 * sway - 0.96 * f, s * 0.34);
      aim(b[i + 3], yaw, -2.36 + s * 0.19 + 0.12 * sway + 0.85 * f, -s * 0.42);
    }
  });
  return (
    <>
      {xyz.map(([x, y, z], i) => {
        const j = (i - 3) % 4;
        return (
          <RigidBody
            key={i}
            ref={refs[i]}
            position={[x + e.x, y, z + e.z]}
            colliders={false}
            angularDamping={1.4}
            linearDamping={0.12}
            userData={{ enemy: e.id }}
          >
            <CuboidCollider
              mass={mass[i]}
              friction={j === 1 ? 0.045 : 0.29}
              collisionGroups={
                (2 << (e.id % 14)) * 65536 + (65535 ^ (2 << (e.id % 14)))
              }
              args={
                i === 0
                  ? [0.17, 0.13, 0.12]
                  : i === 1
                    ? [0.21, 0.245, 0.13]
                    : i === 2
                      ? [0.145, 0.192, 0.149]
                      : j === 1
                        ? [0.07, 0.279, 0.084]
                        : [0.071, j === 0 ? 0.218 : 0.184, 0.073]
              }
            />
            {i === 0 ? (
              <Hip id={id} />
            ) : i === 1 ? (
              <Torso id={id} />
            ) : i === 2 ? (
              <Head id={id} />
            ) : (
              <Limb id={id} leg={j < 2} lower={j % 2 === 1} />
            )}
          </RigidBody>
        );
      })}
      <Spine b={refs} />
      <Joints b={refs} i={3} s={-1} />
      <Joints b={refs} i={7} s={1} />
    </>
  );
}

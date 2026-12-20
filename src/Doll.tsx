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
import { Head, Torso, Hip, Limb, eyeMotion } from "./Models";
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
  nextAttack?: number;
  comboHits?: number;
  hitDone?: boolean;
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
export function damage(
  e: Enemy,
  d: number,
  f: V,
  stun = 0.2,
  part?: number,
) {
  if (e.hp <= 0) return;
  e.hp -= d;
  e.stun = Math.max(e.stun, g.t + stun);
  e.hit = g.t;
  const body = e.b[part ?? 1];
  if (body) {
    sparks(new V().copy(body.translation()));
    body.applyImpulse(f.clone().multiplyScalar(body.mass()), true);
  }
}
const xyz: number[][] = [
  [0, 1.13, 0],
  [0, 1.62, 0],
  [0, 2.15, 0],
];
for (const s of [-1, 1])
  xyz.push(
    [s * 0.112, 0.83, 0],
    [s * 0.112, 0.305, 0],
    [s * 0.302, 1.59, 0],
    [s * 0.302, 1.17, 0],
  );
const mass = [1.3, 2.1, 0.85, 0.82, 0.63, 0.46, 0.38, 0.82, 0.63, 0.46, 0.38];
function Joints({ b, i, s }: { b: any[]; i: number; s: number }) {
  useSphericalJoint(b[0], b[i], [
    [s * 0.103, -0.06, 0],
    [0, 0.24, 0],
  ]);
  useRevoluteJoint(b[i], b[i + 1], [
    [0, -0.262, 0],
    [0, 0.245, 0],
    [1, 0, 0],
    [-0.05, 2.25],
  ]);
  useSphericalJoint(b[1], b[i + 2], [
    [s * 0.302, 0.16, 0],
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
    [0, -0.332, 0],
  ]);
  useSphericalJoint(b[1], b[2], [
    [0, 0.26, 0],
    [0, -0.273, 0],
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
      t = g.t;
    let targetEnemy: Enemy | undefined,
      targetPos = new V().copy(g.pos),
      rivalDistance = Infinity;
    for (const rival of g.enemies) {
      if (rival === e || rival.hp <= 0 || !rival.b[1]) continue;
      const rp = rival.b[1].translation(),
        d = Math.hypot(rp.x - p.x, rp.z - p.z);
      if (d < rivalDistance) {
        rivalDistance = d;
        targetEnemy = rival;
      }
    }
    const playerDistance = Math.hypot(g.pos.x - p.x, g.pos.z - p.z);
    // Give nearby rivals a chance to pick fights with one another instead of
    // forming a single dogpile around the player.
    if (targetEnemy && rivalDistance < playerDistance * 0.92 + 0.35)
      targetPos.copy(targetEnemy.b[1].translation());
    else targetEnemy = undefined;
    const dir = targetPos.clone().sub(p);
    dir.y = 0;
    const dist = dir.length();
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z),
      close = dist < 1.62,
      step = Math.sin(t * 12 + e.id) * (dist > 1.45 ? 0.36 : 0.06),
      sway = Math.sin(t * 2.4 + e.id);
    if (t < e.stun) {
      eyeMotion.hit = 1;
      eyeMotion.fallen = p.y < 0.78;
      return;
    }
    const ground = world.castRay(
      new rapier.Ray(p, { x: 0, y: -1, z: 0 }),
      3,
      true,
      rapier.QueryFilterFlags.ONLY_FIXED,
    );
    if (ground && p.y > 0.48) {
      const lift =
        (MathUtils.clamp(
          9.81 + (1.11 - ground.timeOfImpact) * 132 - hip.linvel().y * 16,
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
    const strafe = Math.sin(t * 1.8 + e.id * 2.3) * (close ? 0.32 : 0.2),
      side = new V(dir.z, 0, -dir.x),
      speed = dist > 1.48 ? Math.min(0.92, (dist - 1.34) * 2.1) : dist < 1.02 ? -0.72 : 0,
      desired = dir.clone().multiplyScalar(speed).addScaledVector(side, strafe);
    for (const part of b) {
      const v = part.linvel(), factor = part.mass() * 0.105;
      part.applyImpulse(
        {
          x: (desired.x - v.x) * factor,
          y: 0,
          z: (desired.z - v.z) * factor,
        },
        true,
      );
    }
    aim(hip, yaw, 0, 0.035 * sway);
    aim(b[1], yaw, 0.035 + 0.055 * sway, -0.075 * sway);
    aim(b[2], yaw, -0.02, 0.085 * sway);

    e.nextAttack ??= -5;
    e.comboHits ??= 0;
    e.hitDone ??= false;
    if (dist < 1.72 && t >= e.nextAttack && e.comboHits <= 0) {
      e.attack = t;
      e.nextAttack = t + 1.38 + Math.random() * 0.55;
      e.comboHits = Math.random() < 0.38 ? 2 : 1;
      e.hitDone = false;
    }
    let dt = t - e.attack;
    if (e.comboHits! > 0 && dt >= 0.26 && dt < 0.34 && !e.hitDone) {
      e.hitDone = true;
      const punch = dir.clone().multiplyScalar(2.7).add(new V(0, 1.05, 0));
      if (targetEnemy && dist < 1.84) {
        const hitPart =
          Math.abs(targetEnemy.b[2].translation().y - (p.y + 1.02)) < 0.32 ? 2 : 1;
        damage(targetEnemy, 11, punch, 0.48, hitPart);
      } else if (
        !targetEnemy &&
        dist < 1.78 &&
        g.pos.y > 1.52 &&
        g.pos.y < 2.47 &&
        g.hp > 0
      ) {
        g.hp = Math.max(0, g.hp - 7);
        g.hpChange(g.hp);
        g.flash = t + 0.22;
        g.shake = t + 0.17;
        g.pos.addScaledVector(dir, 0.16);
      }
      e.comboHits!--;
      if (e.comboHits! > 0) {
        e.attack = t + 0.39;
        e.hitDone = false;
      }
    }
    dt = t - e.attack;
    const extend = dt >= 0 && dt < 0.55 ? Math.sin((Math.PI * dt) / 0.55) : 0;
    for (const i of [3, 7]) {
      const s = i === 3 ? -1 : 1,
        swing = s === (e.id % 2 ? 1 : -1) ? extend : extend * 0.55;
      aim(b[i], yaw, s * step - 0.08, s * 0.14);
      b[i].applyTorqueImpulse(
        { x: 0.008 * step * Math.cos(yaw), y: 0, z: -0.008 * step * Math.sin(yaw) },
        true,
      );
      aim(b[i + 1], yaw, 0.12 + s * step * 0.18, s * 0.04);
      aim(b[i + 2], yaw, -0.42 + s * 0.14 + 0.12 * sway - 1.08 * swing, s * 0.34);
      aim(b[i + 3], yaw, -2.34 + s * 0.18 + 0.1 * sway + 0.88 * swing, -s * 0.42);
    }
    const playerBearing = Math.atan2(g.pos.x - p.x, g.pos.z - p.z);
    eyeMotion.x = Math.sin(playerBearing - yaw);
    eyeMotion.y = Math.cos(yaw - g.yaw) * 0.25 + (targetPos.y - (p.y + 1.4)) * 0.35;
    eyeMotion.hit = t < e.hit + 0.24 ? 1 : 0;
    eyeMotion.fallen = p.y < 0.78;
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
                        ? [0.07, 0.295, 0.084]
                        : [0.078, j === 0 ? 0.235 : 0.184, 0.078]
              }
            />
            {i === 0 ? (
              <Hip id={id} />
            ) : i === 1 ? (
              <group scale={[1.055, 1.035, 1.055]}>
                <Torso id={id} />
              </group>
            ) : i === 2 ? (
              <group scale={[0.91, 0.91, 0.91]}>
                <Head id={id} />
              </group>
            ) : (
              <group scale={[1.045, 1.035, 1.045]}>
                <Limb id={id} leg={j < 2} lower={j % 2 === 1} />
              </group>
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

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  RigidBody,
  CuboidCollider,
  useBeforePhysicsStep,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import * as T from "three";
import { g, damage, sparks, type Enemy } from "./Doll";
import { Glove } from "./Models";
import { Box, finish, sides } from "./Arena";
const V = T.Vector3,
  clamp = T.MathUtils.clamp;
interface Shot {
  id: number;
  cup: boolean;
  p: T.Vector3;
  v: T.Vector3;
  expires: number;
}
function Projectile({ shot }: { shot: Shot }) {
  const { cup, p, v } = shot,
    spent = useRef(false);
  return (
    <RigidBody
      ccd
      position={p}
      linearVelocity={v.toArray()}
      angularVelocity={[4, 6, 3]}
      colliders={false}
      onCollisionEnter={({ other }) => {
        if (spent.current) return;
        const id = (other.rigidBody?.userData as any)?.enemy;
        const target = [...g.enemies].find((e) => e.id === id);
        if (target) {
          damage(
            target,
            cup ? 42 : 55,
            v
              .clone()
              .normalize()
              .multiplyScalar(cup ? 2 : 4)
              .add(new V(0, 1, 0)),
            0.52,
          );
          spent.current = true;
        }
      }}
    >
      <CuboidCollider
        args={cup ? [0.076, 0.084, 0.076] : [0.231, 0.17, 0.065]}
        mass={cup ? 0.14 : 0.85}
        restitution={0.42}
      />
      {cup ? (
        <>
          <mesh castShadow>
            <cylinderGeometry args={[0.084, 0.059, 0.156, 9]} />
            <meshStandardMaterial {...finish} color="white" />
          </mesh>
          <mesh position-x={0.08}>
            <torusGeometry args={[0.045, 0.011, 5, 8]} />
            <meshStandardMaterial {...finish} color="white" />
          </mesh>
        </>
      ) : (
        <>
          <Box p={[0, 0, 0]} s={[0.462, 0.34, 0.13]} c="#642e1e" />
          <Box p={[0, 0.206, 0]} s={[0.165, 0.073, 0.048]} c="#332026" />
          {sides.map((s) => (
            <Box
              key={s}
              p={[s * 0.15, 0.11, 0]}
              s={[0.051, 0.062, 0.144]}
              c="#ffb638"
            />
          ))}
        </>
      )}
    </RigidBody>
  );
}
// Generate the short, dry snap locally, without fetching any audio files.
let audio: AudioContext | undefined;
export function enableAudio() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
}
function snap() {
  if (!audio) return;
  const rate = audio.sampleRate,
    buffer = audio.createBuffer(1, Math.floor(rate * 0.12), rate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    data[i] =
      (Math.random() - 0.5) * Math.exp(-t * 210) +
      0.46 * Math.sin(2 * Math.PI * (1050 - 2400 * t) * t) * Math.exp(-t * 75);
  }
  const sound = audio.createBufferSource();
  sound.buffer = buffer;
  sound.connect(audio.destination);
  sound.start();
}
function state() {
  return {
    jump: 0,
    vy: 0,
    duck: 0,
    hand: -1,
    attack: -2,
    laser: -1,
    reset: -1,
    dash: 0,
    cool: [0, 0],
    hold: null as any,
    beam: new V(),
    sway: 0,
  };
}
export function Combat({ hero, reset }: { hero: number; reset: () => void }) {
  const { world, rapier } = useRapier(),
    [shots, setShots] = useState<Shot[]>([]),
    s = useRef(state()).current,
    hook = useRef<RapierRigidBody>(null!),
    view = useRef<T.Group>(null!),
    hands = useRef<T.Group>(null!),
    beams = useRef<T.Group>(null!),
    dust = useRef<T.InstancedMesh>(null!);
  function release() {
    if (s.hold) {
      world.removeImpulseJoint(s.hold, true);
      s.hold = null;
    }
    g.held = null;
  }
  useBeforePhysicsStep(() => {
    const t = (g.t += 1 / 60),
      k = g.keys,
      action = (name: string) => g.actions.delete(name),
      forward = new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw)),
      right = new V(-forward.z, 0, forward.x),
      look = forward.clone().multiplyScalar(Math.cos(g.pitch));
    look.y = Math.sin(g.pitch);
    if (shots.some((x) => x.expires < t))
      setShots((old) => old.filter((x) => x.expires > t));
    if (g.hp === 0) {
      release();
      if (s.reset < 0) s.reset = t + 1.45;
      g.pos.y = Math.max(0.23, g.pos.y - 0.067);
      if (t > s.reset) {
        Object.assign(s, state());
        setShots([]);
        reset();
      }
      return;
    }
    if (hero !== 0 && s.hold) release();
    if (action("Jump") && s.jump <= 0) s.vy = 5.2;
    s.vy -= 14 / 60;
    s.jump = Math.max(0, s.jump + s.vy / 60);
    if (!s.jump) s.vy = 0;
    s.duck +=
      ((g.duck || k.has("KeyC") || k.has("ControlLeft") ? 1 : 0) - s.duck) *
      0.28;
    const move = forward
      .clone()
      .multiplyScalar(+k.has("KeyW") - +k.has("KeyS") - g.stick[1])
      .addScaledVector(right, +k.has("KeyD") - +k.has("KeyA") + g.stick[0])
      .clampLength(0, 1);
    s.sway += move.length() * 0.16;
    g.pos
      .addScaledVector(move, (3.6 - 1.9 * s.duck) / 60)
      .addScaledVector(right, s.dash / 60);
    s.dash *= 0.91;
    g.pos.y = 1.96 + s.jump - s.duck * 0.73 + 0.021 * Math.sin(s.sway);
    let target: Enemy | undefined,
      best = 99,
      distance = 99;
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const delta = new V().copy(e.b[1].translation()).sub(g.pos),
        d = delta.length(),
        dot = delta.clone().normalize().dot(look),
        score = d * (2 - dot) + 6 * (1 - dot);
      if (dot > 0.73 && score < best) {
        target = e;
        best = score;
        distance = d;
      }
      delta.y = 0;
      if (delta.length() < 0.92 && e !== g.held)
        g.pos.addScaledVector(delta.normalize(), -0.045);
    }
    g.pos.x = clamp(g.pos.x, -4.68, 4.68);
    g.pos.z = clamp(g.pos.z, -4.68, 4.68);
    const push = forward
      .clone()
      .multiplyScalar(3.15)
      .add(new V(0, 1.03, 0));
    if ((action("Punch") || k.has("Punch")) && t > s.attack + 0.37) {
      s.attack = t;
      s.hand *= -1;
      if (target && distance < 2.21) {
        damage(target, 24, push, 0.145);
        g.shake = t + 0.067;
      }
    }
    if (g.held && g.held.hp <= 0) release();
    if (s.hold)
      hook.current.setNextKinematicTranslation(
        new V().copy(hook.current.translation()).lerp(
          g.pos
            .clone()
            .addScaledVector(look, 1.94)
            .add(new V(0, 0.432, 0)),
          0.14,
        ),
      );
    for (let i = 0; i < 2; i++)
      if (action("Ability " + (i + 1)) && t >= s.cool[i]) {
        s.cool[i] = t + 0.46;
        s.hand = 1;
        s.attack = t;
        if (hero === 0 && !i) {
          if (g.held) {
            const e = g.held;
            release();
            damage(
              e,
              65,
              forward
                .clone()
                .multiplyScalar(8)
                .add(new V(0, 2.1, 0)),
              1.35,
            );
          } else if (target && distance < 5) {
            const b = target.b[2],
              anchor = new V(0, -0.19, 0);
            hook.current.setTranslation(
              anchor.clone().applyQuaternion(b.rotation()).add(b.translation()),
              true,
            );
            s.hold = world.createImpulseJoint(
              rapier.JointData.spherical(new V(), anchor),
              hook.current,
              b,
              true,
            );
            g.held = target;
          }
        } else if (hero === 0) {
          s.laser = t + 0.57;
          s.cool[i] = t + 0.95;
        } else if (hero === 1 && i) {
          s.dash = k.has("KeyA") || g.stick[0] < 0 ? -15 : 15;
          for (const e of g.enemies) {
            let d = new V().copy(e.b[1].translation()).sub(g.pos);
            if (d.length() < 3.2) {
              d.y = 0.38;
              damage(e, 16, d.normalize().multiplyScalar(5), 0.47);
            }
          }
        } else if (hero === 2 && !i) {
          snap();
          if (target) {
            damage(target, 10, forward.clone().multiplyScalar(0.6), 2.5);
            s.cool[i] = t + 2.5;
          }
        } else {
          const cup = hero === 2,
            p = g.pos
              .clone()
              .addScaledVector(right, 0.33)
              .addScaledVector(look, 0.48);
          p.y -= 0.16;
          const v = target
              ? new V().copy(target.b[cup ? 2 : 1].translation()).sub(p)
              : look.clone().multiplyScalar(7),
            speed = cup ? 19 : 12,
            time = v.length() / speed;
          v.normalize().multiplyScalar(speed);
          v.y += 4.9 * time;
          const shot = { cup, p, v, id: t, expires: t + 4 };
          setShots((old) => [...old, shot]);
        }
      }
    if (hero === 0 && (k.has("Ability 2") || k.has("KeyE"))) s.laser = t + 0.12;
    if (s.laser > t) {
      s.beam.copy(g.pos).addScaledVector(look, 10);
      if (target) {
        s.beam.copy(target.b[1].translation());
        if (Math.floor(t * 60) % 5 === 0)
          damage(target, 6, forward.clone().multiplyScalar(0.27), 0.041);
      }
      sparks(s.beam, 2);
    }
  });
  useFrame(({ camera, size }, dt) => {
    const t = g.t,
      ratio = size.width / size.height,
      cam = camera as T.PerspectiveCamera,
      fov = ratio < 0.84 ? 68 : 58;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    camera.position.copy(g.pos);
    camera.rotation.set(g.pitch, g.yaw, g.hp === 0 ? 0.42 : 0, "YXZ");
    if (t < g.shake) camera.position.x += 0.026 * Math.sin(t * 158);
    view.current.position.copy(camera.position);
    view.current.quaternion.copy(camera.quaternion);
    const w = Math.tan((fov * Math.PI) / 360),
      h = w * Math.min(1.66, ratio),
      scale = Math.min(0.83, h * 1.43);
    hands.current.children.forEach((a, i) => {
      const side = i * 2 - 1,
        hit =
          side === s.hand
            ? Math.max(
                g.held && side === 1 ? 1 : 0,
                Math.sin(Math.PI * clamp((t - s.attack) / 0.32, 0, 1)),
              )
            : 0;
      a.position.set(
        side * h * (0.5 - 0.38 * hit),
        -w * ((ratio < 0.84 ? 0.472 : 0.515) - 0.36 * hit) +
          Math.sin(t * 2.6 + i) * 0.009 +
          (g.held && side === 1 ? 0.247 : 0),
        -0.635 - hit * 0.48,
      );
      a.scale.setScalar(scale);
      a.rotation.set(-0.68 - hit * 0.39, 0, side * 0.49, "ZXY");
    });
    beams.current.visible = s.laser > t;
    beams.current.children.forEach((m, i) => {
      const start = new V((i ? 1 : -1) * 0.11, -0.067, -0.17)
        .applyQuaternion(camera.quaternion)
        .add(g.pos);
      m.position.lerpVectors(start, s.beam, 0.5);
      m.scale.z = start.distanceTo(s.beam);
      m.lookAt(s.beam);
    });
    const obj = new T.Object3D();
    g.particles = g.particles.filter((x) => (x.life -= dt) > 0).slice(-160);
    dust.current.count = g.particles.length;
    g.particles.forEach(({ p, v, life }, i) => {
      v.y -= dt * 6;
      p.addScaledVector(v, dt);
      obj.position.copy(p);
      obj.scale.setScalar(life * 0.083);
      obj.updateMatrix();
      dust.current.setMatrixAt(i, obj.matrix);
    });
    dust.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <RigidBody type="kinematicPosition" colliders={false} ref={hook} />
      <group ref={view}>
        <group ref={hands}>
          {sides.map((i) => (
            <group key={i}>
              <Glove id={hero} player />
            </group>
          ))}
        </group>
      </group>
      <group ref={beams}>
        {sides.map((i) => (
          <mesh key={i}>
            <cylinderGeometry
              args={[0.013, 0.013, 1, 8]}
              onUpdate={(geo) => {
                if (!geo.userData.done) {
                  geo.rotateX(Math.PI / 2);
                  geo.userData.done = true;
                }
              }}
            />
            <meshStandardMaterial
              {...finish}
              color="red"
              emissive="#ff0015"
              emissiveIntensity={4}
            />
          </mesh>
        ))}
      </group>
      <instancedMesh
        ref={dust}
        args={[undefined, undefined, 160]}
        frustumCulled={false}
      >
        <icosahedronGeometry />
        <meshStandardMaterial {...finish} emissive="#ff9b14" color="#ffdc47" />
      </instancedMesh>
      {shots.map((x) => (
        <Projectile key={x.id} shot={x} />
      ))}
    </>
  );
}

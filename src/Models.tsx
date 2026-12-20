import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, type Mesh } from "three";
import { Box, finish, sides } from "./Arena";
const skin = "#f5a470",
  gold = "#ffb938",
  red = "#d51029",
  blue = "#193675";
const suits = [blue, "#25223a", "#364153"];
export const eyeMotion = { x: 0, y: 0, hit: 0, fallen: false };

function Eye({ side }: { side: number }) {
  const pupil = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!pupil.current) return;
    const jitter = eyeMotion.hit > 0 ? Math.sin(clock.elapsedTime * 55 + side) * 0.012 : 0;
    const drift = Math.sin(clock.elapsedTime * 1.7 + side * 2) * 0.004;
    pupil.current.position.x =
      eyeMotion.x * 0.013 + drift + jitter * side;
    pupil.current.position.y =
      eyeMotion.y * 0.012 +
      (eyeMotion.fallen ? -0.006 : 0) +
      Math.sin(clock.elapsedTime * 2.3 + side) * 0.003;
  });
  const scleraRadius = side < 0 ? 0.056 : 0.047;
  return (
    <group position={[side * 0.073, 0.034 + (side < 0 ? 0 : 0.009), 0.148]}>
      <mesh position-z={0} castShadow>
        <circleGeometry args={[scleraRadius, 16]} />
        <meshStandardMaterial {...finish} color="#fffdf6" />
      </mesh>
      <mesh ref={pupil} position={[0, 0, 0.006]}>
        <circleGeometry args={[0.021, 12]} />
        <meshStandardMaterial {...finish} color="#111018" />
      </mesh>
    </group>
  );
}
export function Form({
  c,
  rows,
  n = 8,
  p = [0, 0, 0],
  r = [0, 0, 0],
}: {
  c: string;
  rows: number[][];
  n?: number;
  p?: number[];
  r?: number[];
}) {
  const pts = useMemo(() => {
    const pts: number[] = [];
    function v(i: number, j: number) {
      let [y, x, z = x, a = 0, b = 0] = rows[i],
        u = ((j + 0.5) * Math.PI * 2) / n;
      return [a + x * Math.sin(u), y, b + z * Math.cos(u)];
    }
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < n; j++)
        pts.push(
          ...v(i - 1, j),
          ...v(i - 1, j + 1),
          ...v(i, j),
          ...v(i, j),
          ...v(i - 1, j + 1),
          ...v(i, j + 1),
        );
    for (const i of [0, rows.length - 1])
      for (let j = 1; j < n - 1; j++)
        pts.push(...v(i, 0), ...v(i, j), ...v(i, j + 1));
    return new Float32Array(pts);
  }, [n, JSON.stringify(rows)]);
  return (
    <mesh position={p as any} rotation={r as any} castShadow receiveShadow>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pts, 3]} />
      </bufferGeometry>
      <meshStandardMaterial {...finish} side={DoubleSide} color={c} />
    </mesh>
  );
}
function Ball({ c, p, s }: { c: string; p: number[]; s: number[] }) {
  return (
    <mesh position={p as any} scale={s as any} castShadow>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial {...finish} color={c} />
    </mesh>
  );
}
export function Head({ id }: { id: number }) {
  const hair = ["#e6ac48", "#793815", "#87421e"][id];
  return (
    <>
      <Form
        c={skin}
        rows={[
          [-0.26, 0.091],
          [-0.17, 0.119, 0.121, 0, 0.018],
          [-0.04, 0.157, 0.15],
          [0.126, 0.185, 0.165],
          [0.21, 0.12],
        ]}
      />
      {sides.map((s) => (
        <Eye key={s} side={s} />
      ))}
      <Form
        c={hair}
        rows={[
          [-0.082, 0.14, 0.077, 0, -0.086],
          [0.08, 0.191, 0.129, 0, -0.054],
          [0.158, 0.2, 0.195],
          [0.241, 0.152, 0.138, -0.022],
          [0.26, 0.094, 0.095, -0.042],
        ]}
      />
      {id === 1 ? (
        <Form
          c="#924620"
          r={[0, 0, 0.22]}
          rows={[
            [0.117, 0.109, 0.07, -0.034, 0.106],
            [0.184, 0.178, 0.11, -0.011, 0.08],
            [0.254, 0.099, 0.097, 0, 0.039],
          ]}
        />
      ) : (
        Array.from({ length: 7 }, (_, i) => (
          <Ball
            key={i}
            c={hair}
            p={[
              (i - 3) * 0.046,
              0.204 - Math.abs(i - 3) * 0.011,
              0.103 - Math.abs(i - 3) * 0.013,
            ]}
            s={[0.065, id === 0 ? 0.074 : 0.075 + (i % 2) * 0.023, 0.079]}
          />
        ))
      )}
    </>
  );
}
export function Torso({ id }: { id: number }) {
  return (
    <>
      <Form
        c={suits[id]}
        rows={[
          [-0.294, 0.194, 0.133],
          [-0.18, 0.182, 0.13],
          [0.13, 0.274, 0.164],
          [0.219, 0.278, 0.129],
          [0.27, 0.106, 0.105],
        ]}
      />
      {id === 0 ? (
        <>
          <Form
            c={red}
            rows={[
              [0.198, 0.121],
              [0.308, 0.112],
            ]}
          />
          <Form
            c={red}
            n={5}
            rows={[
              [-1.05, 0.45, 0.053, 0, -0.255],
              [0.2, 0.321, 0.062, 0, -0.119],
            ]}
          />
          {sides.map((s) => (
            <Ball
              key={s}
              c={gold}
              p={[s * 0.249, 0.188, 0]}
              s={[0.112, 0.078, 0.152]}
            />
          ))}
        </>
      ) : (
        <>
          <Form
            c={id === 1 ? "#ff3983" : "#e7f6ff"}
            rows={[
              [-0.26, 0.078, 0.02, 0, 0.125],
              [0.136, 0.147, 0.032, 0, 0.142],
              [0.26, 0.115, 0.11, 0, 0.065],
            ]}
          />
          {sides.map((s) => (
            <Form
              key={s}
              c={id === 1 ? "#383448" : "#4b5662"}
              n={4}
              rows={[
                [-0.222, 0.012, 0.012, s * 0.035, 0.143],
                [0.089, 0.072, 0.027, s * 0.124, 0.157],
                [0.16, 0.046, 0.031, s * 0.118, 0.149],
                [0.21, 0.071, 0.034, s * 0.134, 0.132],
                [0.265, 0.018, 0.03, s * 0.101, 0.096],
              ]}
            />
          ))}
          {id === 1 ? (
            <>
              <Form
                c="#161832"
                n={5}
                rows={[
                  [-0.245, 0.005, 0.01, 0.014, 0.157],
                  [-0.2, 0.05, 0.018, 0.012, 0.164],
                  [0.143, 0.023, 0.018, 0, 0.187],
                  [0.188, 0.051, 0.025, 0, 0.182],
                ]}
              />
              <Box
                c="#ff6996"
                p={[0.192, 0.074, 0.123]}
                s={[0.064, 0.023, 0.022]}
              />
            </>
          ) : (
            <Form
              c="#20262c"
              rows={[
                [-0.274, 0.153, 0.05, 0, 0.133],
                [0.123, 0.018, 0.024, 0, 0.165],
              ]}
            />
          )}
        </>
      )}
    </>
  );
}
export function Hip({ id }: { id: number }) {
  return (
    <>
      <Form
        c={suits[id]}
        rows={[
          [-0.132, 0.203, 0.122],
          [0.18, 0.195, 0.134],
        ]}
      />
      <Form
        c={id === 0 ? gold : "#17121b"}
        rows={[
          [0.093, 0.201, 0.139],
          [0.152, 0.204, 0.14],
        ]}
      />
      <Box p={[0, 0.123, 0.131]} s={[0.094, 0.062, 0.025]} c={gold} />
    </>
  );
}
export function Limb({
  id,
  leg,
  lower,
}: {
  id: number;
  leg: boolean;
  lower: boolean;
}) {
  let c = suits[id];
  if (leg)
    return lower ? (
      <>
        <Form
          c={id === 0 ? red : c}
          rows={[
            [-0.237, 0.069],
            [-0.042, 0.093],
            [0.224, 0.087],
          ]}
        />
        <Form
          c={id === 0 ? red : "#171522"}
          rows={[
            [-0.289, 0.087, 0.158, 0, 0.061],
            [-0.21, 0.085, 0.148, 0, 0.06],
            [-0.15, 0.072, 0.081],
          ]}
        />
      </>
    ) : (
      <Form
        c={c}
        rows={[
          [-0.27, 0.091],
          [0.085, 0.108],
          [0.219, 0.098],
        ]}
      />
    );
  return lower ? (
    <group rotation-x={Math.PI}>
      <Glove id={id} />
    </group>
  ) : (
    <Form
      c={c}
      rows={[
        [-0.218, 0.069],
        [0.142, 0.103],
        [0.213, 0.076],
      ]}
    />
  );
}
export function Glove({
  id,
  player = false,
}: {
  id: number;
  player?: boolean;
}) {
  let c = id === 0 ? red : skin;
  return (
    <>
      <Form
        c={suits[id]}
        rows={[
          [player ? -2.55 : -0.202, player ? 0.247 : 0.083],
          [-0.175, 0.087],
          [0.102, 0.073],
        ]}
      />
      {id === 0 ? (
        <>
          <Form
            c="#b91020"
            rows={[
              [-0.134, 0.105],
              [0.054, 0.084],
            ]}
          />
          <Form
            c={gold}
            rows={[
              [-0.095, 0.106],
              [-0.044, 0.106],
            ]}
          />
          <Form
            c={gold}
            rows={[
              [-0.019, 0.1],
              [-0.002, 0.101],
            ]}
          />
        </>
      ) : (
        <Form
          c={id === 1 ? "#ff528c" : "#fafafa"}
          rows={[
            [0.019, 0.081],
            [0.086, 0.078],
          ]}
        />
      )}
      <Form
        c={c}
        rows={
          player
            ? [
                [0.041, 0.082, 0.081],
                [0.094, 0.12, 0.11],
                [0.208, 0.128, 0.114, 0, -0.02],
                [0.276, 0.085, 0.078, 0, -0.022],
              ]
            : [
                [0.052, 0.064],
                [0.134, 0.083, 0.076],
                [0.221, 0.075, 0.069],
                [0.265, 0.044],
              ]
        }
      />
    </>
  );
}

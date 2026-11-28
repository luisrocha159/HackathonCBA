import type { Lang } from "../types";

export type Expression = "greeting" | "thinking" | "happy" | "alert" | "calm";

const expressions = {
  greeting: {
    label: ["saludando", "greeting"],
    eyes: "M40 51q3-4 6 0m8 0q3-4 6 0",
    mouth: "M45 58q5 6 10 0",
    arm: "M29 71Q17 72 16 54l-2-8",
  },
  thinking: {
    label: ["pensando", "thinking"],
    eyes: "M41 53l4-2m10 0 4-2",
    mouth: "M48 59q3-2 5 0",
    arm: "M29 71Q17 73 21 60l13 3",
  },
  happy: {
    label: ["contento", "happy"],
    eyes: "M40 52q3-6 6 0m8 0q3-6 6 0",
    mouth: "M44 57q6 2 12 0-5 12-12 0z",
    arm: "M29 71Q17 72 14 57l-5-5",
  },
  alert: {
    label: ["atento", "alert"],
    eyes: "M42 49v4m16-4v4",
    mouth: "M48 59a2.5 2 0 1 0 5 0 2.5 2 0 1 0-5 0",
    arm: "M29 71Q17 71 18 61l1-9",
  },
  calm: {
    label: ["tranquilo", "calm"],
    eyes: "M40 51q3 4 6 0m8 0q3 4 6 0",
    mouth: "M46 58q4 4 8 0",
    arm: "M29 71q-7 4-8 13",
  },
} satisfies Record<
  Expression,
  { label: [string, string]; eyes: string; mouth: string; arm: string }
>;

export function Chefcito({
  lang,
  expression,
  size = 88,
}: {
  lang: Lang;
  expression: Expression;
  size?: 32 | 88;
}) {
  const pose = expressions[expression];
  return (
    <svg
      className="chefcito"
      data-expression={expression}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={"Chefcito · " + pose.label[lang === "es" ? 0 : 1]}
      xmlns="http://www.w3.org/2000/svg"
    >
      <ellipse cx="50" cy="94" rx="31" ry="4" fill="var(--surface-tint)" />
      <g
        stroke="var(--ink)"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M38 86v6h-9q-2 0-2 3h20v-9m16 0v6h9q2 0 2 3H54v-9"
          fill="var(--primary)"
        />
        <path
          className="chefcito-arm"
          d={pose.arm}
          stroke="var(--ink)"
          strokeWidth="9"
          fill="none"
        />
        <path
          className="chefcito-arm"
          d={pose.arm}
          stroke="var(--art-food-bread-light)"
          strokeWidth="5"
          fill="none"
        />
        <path d="M72 71q10 7 17 5" strokeWidth="9" fill="none" />
        <path
          d="M72 71q10 7 17 5"
          stroke="var(--art-food-bread-light)"
          strokeWidth="5"
          fill="none"
        />
        <path d="M28 72q5-9 22-9t22 9l2 16q-25 9-48 0z" fill="var(--surface)" />
        <path d="M36 69l7 5h14l7-5 3 20q-16 5-34 0z" fill="var(--primary)" />
        <path d="M43 83h14m-12 4h10" stroke="var(--accent)" strokeWidth="2" />
        <path
          d="M31 49q-7-3-7 4t8 6m37-10q7-3 7 4t-8 6"
          fill="var(--art-food-bread-light)"
        />
        <rect
          x="30"
          y="34"
          width="40"
          height="33"
          rx="15"
          fill="var(--art-food-bread-light)"
        />
        <path
          d="M31 41v-8c-8-3-11-12-6-18 5-7 13-6 17-1 2-11 16-12 20-1 6-4 14-1 17 5s0 13-9 15v8z"
          fill="var(--surface)"
        />
        <path d="M31 34h39" stroke="var(--primary)" />
        <path d="M44 24l2 10m10-10-2 10" stroke="var(--line-admin)" />
        <path
          className="chefcito-eyes"
          d={pose.eyes}
          strokeWidth="2.7"
          fill="none"
        />
        <path
          className="chefcito-mouth"
          d={pose.mouth}
          strokeWidth="2.3"
          fill={expression === "happy" ? "var(--ink)" : "none"}
        />
        <path d="M73 73q10-4 21 0l-3 5H77z" fill="var(--surface)" />
        <path
          d="M76 72q6-7 14-3l2 3z"
          fill="var(--art-food-breading)"
          strokeWidth="1.5"
        />
        <path
          d="M80 69q0-5 5-4 4 0 4 4z"
          fill="var(--art-food-egg-white)"
          strokeWidth="1.2"
        />
        <circle
          cx="85"
          cy="67"
          r="1.8"
          fill="var(--art-food-yolk)"
          stroke="none"
        />
      </g>
    </svg>
  );
}

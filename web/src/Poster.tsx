// A two-ink market sign: Tunari behind a scalloped ceramic plate.
export function Poster() {
  return (
    <svg viewBox="0 0 580 440" aria-hidden="true" className="valle-poster">
      <defs>
        <pattern id="grain" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="2" r=".8" fill="#fff6d5" opacity=".24" />
        </pattern>
        <pattern
          id="ceramic"
          width="32"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="m0 0 16 14L32 0"
            fill="none"
            stroke="#efb346"
            strokeWidth="4"
          />
        </pattern>
      </defs>
      <circle cx="420" cy="105" r="59" fill="#f4bc53" />
      <path
        d="M-10 253 95 166l38 21 83-101 63 67 22-14 80 76 51-40 158 100v92H-10Z"
        fill="#779979"
      />
      <path
        d="m91 224 124-138-19 69-24 8-36 56m79-133 29 84 47 25-14-43"
        fill="#bfd0a6"
      />
      <path
        d="m0 265 89-57 84 36 86-47 83 45 67-37 171 60v100H0"
        fill="#497853"
      />
      <path d="M0 294q159-81 292-30t288 12v164H0" fill="#204f37" />
      <g transform="rotate(-9 271 318)">
        <ellipse cx="289" cy="342" rx="206" ry="72" fill="#133d2a" />
        <ellipse cx="278" cy="320" rx="211" ry="72" fill="#e3ab52" />
        <ellipse cx="278" cy="311" rx="211" ry="71" fill="#f9e4ae" />
        <ellipse
          cx="278"
          cy="310"
          rx="195"
          ry="59"
          fill="none"
          stroke="#25604a"
          strokeWidth="6"
          strokeDasharray="13 6"
        />
        <ellipse cx="278" cy="310" rx="171" ry="48" fill="#e6c786" />
        <path
          d="M127 314q-2-29 32-41 10-23 45-14 29-23 56 2 28 5 36 36z"
          fill="#fff3ce"
        />
        <path
          d="m153 320 33-25 18 4-26 27m17 0 38-28 15 6-32 28m77 9 53-28 12 9-42 25m22-4 44-26 15 8-34 25"
          fill="#efaa37"
        />
        <path
          d="M181 296q-4-23 37-31 11-34 56-26 37-17 66 1 41-6 50 23 34 15 16 39-20 23-59 21-31 14-67 5-45 10-72-7-28-2-27-25Z"
          fill="#ac502c"
        />
        <path
          d="m202 294 12-6m14 26 8-5m144-32 9-3m-39 26 11-7m-96 12 8-5m86-52 10-4"
          stroke="#793c29"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M249 259q-1-17 22-21 15-23 36-11 12 0 22 12 25 2 24 20-1 14-18 16-18 20-39 11-38 8-48-8-9-8 1-19"
          fill="#fff5d4"
        />
        <ellipse cx="302" cy="253" rx="23" ry="17" fill="#edac31" />
        <path
          d="m378 263 30-10 21 13-32 10m-16 3 39 1-5 13-34-1"
          fill="#d5633f"
        />
        <path
          d="m374 269 38-16m-24 31 37-10"
          stroke="#6d9149"
          strokeWidth="7"
        />
      </g>
      <path d="M0 422h580v18H0" fill="url(#ceramic)" />
      <rect width="580" height="440" fill="url(#grain)" />
    </svg>
  );
}

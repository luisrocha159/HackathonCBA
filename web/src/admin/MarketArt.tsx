// Original two-ink illustration of a Cochabamba market stall.
export function MarketArt() {
  return (
    <svg
      viewBox="0 0 230 150"
      fill="none"
      className="adm-market-art"
      aria-hidden="true"
    >
      <g
        stroke="var(--art-market-mountain)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M0 88 37 63l12 7 32-32 26 18 29-36 53 45 15-8 26 19M35 65l9 1 4 5m27-27 6 4 6-4m41-14 7 6 6-5 10 5" />
        <path d="M9 122h213M0 130h61m106 0h62" />
      </g>
      <g
        stroke="var(--art-market-outline)"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path fill="var(--art-market-canopy)" d="m54 44 113-4 17 26-140 4z" />
        <path
          fill="var(--art-market-stripe)"
          d="m72 44 12-.5-3 25-16 .5zm31-1.5 13-.5 3 26-16 .5zm35-1 12-.5 10 26-16 .5z"
        />
        <path
          fill="var(--art-market-scallop)"
          d="m44 70 140-4v7q-8 9-17 0-8 10-17 .5-8 9-17 0-8 9-18 .5-8 9-16 .5-10 9-19 1-9 8-18 .5-8 8-18 0z"
        />
        <path d="m55 80 2 36m116-38 1 34M47 115l135-4v8l-135 5z" />
        <path fill="var(--art-market-counter)" d="m53 124 123-5-2 19-118 4z" />
        <path d="m65 127 1 10m10-11 1 10m77-14 1 11m9-12 1 11" />
        <path
          fill="var(--art-market-produce)"
          d="M68 108q-6-13 4-16l3-7 2 7q12 2 5 15zm17 0q-5-12 3-15l2-5 2 5q10 2 4 14z"
        />
        <path
          fill="var(--art-market-leaves)"
          d="m112 108-8-14 7 3-2-10 8 7 1-12 6 13 6-6-5 17z"
        />
        <path
          fill="var(--art-market-fruit)"
          d="M134 106q-8-13 3-14 1-9 9-6 9-2 10 7 6 2 2 10z"
        />
        <path d="m61 107 40-1-2 7-34 1zm47-1 53-2-2 7-48 1z" />
      </g>
    </svg>
  );
}

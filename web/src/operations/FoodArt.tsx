// Dibujos propios, trazados en una retícula común para que la carta conserve su escala.
function Egg({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M-26 0c-1-10 12-15 20-13 9 2 15-4 24 0 7 3 9 8 8 14-1 8-11 14-19 13-8-1-14 5-22 0-7-4-13-7-11-14Z"
        fill="var(--art-food-egg-white)"
        stroke="var(--art-food-egg-edge)"
        strokeWidth="1.4"
      />
      <ellipse cx="1" cy="0" rx="12" ry="9" fill="var(--art-food-yolk)" />
      <ellipse cx="1" cy="-2" rx="10" ry="7" fill="var(--art-food-yolk-light)" />
      <path d="M-6-4q3-4 8-3" stroke="var(--art-food-yolk-gloss)" strokeWidth="2.5" fill="none" />
    </g>
  );
}
function Plate({ double }: { double: boolean }) {
  return (
    <g transform="rotate(-8 120 66)">
      <ellipse cx="123" cy="88" rx="87" ry="30" fill="var(--art-food-plate-shadow)" opacity=".18" />
      <ellipse
        cx="119"
        cy="72"
        rx="91"
        ry="42"
        fill="var(--art-food-stoneware)"
        stroke="var(--art-food-stoneware-edge)"
        strokeWidth="1.4"
      />
      <ellipse
        cx="119"
        cy="67"
        rx="91"
        ry="41"
        fill="var(--art-food-porcelain)"
        stroke="var(--art-food-porcelain-edge)"
        strokeWidth="2.3"
      />
      <ellipse
        cx="119"
        cy="67"
        rx="84"
        ry="36"
        fill="none"
        stroke="var(--art-food-plate-rim)"
        strokeWidth="2.5"
        strokeDasharray="3 4.5"
      />
      <ellipse
        cx="119"
        cy="67"
        rx="76"
        ry="30"
        fill="var(--art-food-plate-center)"
        stroke="var(--art-food-plate-line)"
        strokeWidth="1.4"
      />
      <path
        d="M56 64q2-15 16-18 0-10 11-10 6-8 17-6 12-4 15 9 13 3 9 16-3 16-31 22Z"
        fill="var(--art-food-rice)"
        stroke="var(--art-food-rice-outline)"
        strokeWidth="1.3"
      />
      <path
        d="m69 55 5-2m5-10 5 1m10-8 4 1m4 7 6 1m-30 8 4 1m9-6 4 1"
        stroke="var(--art-food-rice-grain)"
        strokeWidth="2"
      />
      <g fill="var(--art-food-potato)" stroke="var(--art-food-potato-edge)" strokeWidth="1.5">
        <path d="m121 42 19-16 7 4-16 22Z" />
        <path d="m137 47 23-16 6 6-22 18Z" />
        <path d="m145 53 25-10 8 5-27 15Z" />
        <path d="m141 47 6-21 7 1-2 18Z" />
      </g>
      <path
        d="M55 70c1-11 19-15 33-17 19-4 26-12 46-12 19-1 35 3 43 13 11 13-3 25-15 31-17 9-33 12-55 13-18 0-49-9-52-21Z"
        fill="var(--art-food-breading)"
        stroke="var(--art-food-breading-edge)"
        strokeWidth="2"
      />
      <path
        d="M56 69c2-10 20-13 31-15 17-5 32-15 52-14 15 0 33 3 38 13 4 10-10 22-22 27-20 10-39 13-55 12-18-2-42-9-44-19Z"
        fill="var(--art-food-cutlet)"
      />
      <path
        d="m66 70 5-2m8 14 4 1m10-3 2 1m14 5 4-1m30-2 5-2m18-8 3-2m-8-25 3 1m-29-5 4-1m-54 15 3-1m16-3 3-1m53 18 4-2"
        stroke="var(--art-food-crumbs-dark)"
        strokeWidth="2.1"
      />
      <path
        d="m75 71 3 1m19 17 4 1m33-4 4-2m24-11 4-1m-11-21 4-1m7 5 3 1m-48 22 2 1"
        stroke="var(--art-food-crumbs-light)"
        strokeWidth="2.2"
      />
      <Egg x={double ? 102 : 117} y={60} scale={double ? 0.8 : 1.05} />
      {double && <Egg x={137} y={57} scale={0.8} />}
      <g strokeWidth="1.3">
        <path
          d="m151 73 9-9 9 2-8 9Zm-7 5 8-7 7 2-7 7Zm17-3 8-7 6 2-6 8Z"
          fill="var(--art-food-tomato)"
          stroke="var(--art-food-tomato-edge)"
        />
        <path
          d="m148 74 5 3 8-7m-3 9 7-6m0-5 4-3"
          fill="none"
          stroke="var(--art-food-onion)"
          strokeWidth="2.5"
        />
        <path
          d="m147 74 4-6 3 2-3 6Zm15 6 3-6 4 2-3 4Z"
          fill="var(--art-food-parsley)"
          stroke="var(--art-food-parsley-edge)"
        />
      </g>
    </g>
  );
}
function Sandwich() {
  return (
    <g transform="rotate(-6 120 65)">
      <ellipse cx="125" cy="99" rx="75" ry="12" fill="var(--art-food-sandwich-shadow)" opacity=".18" />
      <path
        d="m38 85 106-33 60 29-92 30Z"
        fill="var(--art-food-wrapper)"
        stroke="var(--art-food-wrapper-edge)"
        strokeWidth="1.4"
      />
      <path d="m50 86 99-28m-84 35 96-30" stroke="var(--art-food-wrapper-stripe)" strokeWidth="2" />
      <path
        d="M56 76q21-14 71-19 51-2 59 12 5 10-11 17-35 18-89 14-29-2-30-19Z"
        fill="var(--art-food-crust)"
        stroke="var(--art-food-crust-edge)"
        strokeWidth="2"
      />
      <path
        d="M56 74q14-12 60-15 54-7 67 5 6 7-7 13-29 16-83 16-31-2-37-14Z"
        fill="var(--art-food-crumb)"
        stroke="var(--art-food-crumb-edge)"
        strokeWidth="1.3"
      />
      <path
        d="m51 72 14-8 11 3 14-8 14 1 17-8 12 2 13-6 14 3 14-3 10 5-10 10-13 1-13 8-14-1-11 7-13-1-19 5-12-2-15 2Z"
        fill="var(--art-food-lettuce)"
        stroke="var(--art-food-lettuce-edge)"
        strokeWidth="1.4"
      />
      <path
        d="M56 67q0-8 22-14l64-13q32-4 39 8l4 12q-4 10-36 16l-52 9q-31 3-38-6Z"
        fill="var(--art-food-fillet)"
        stroke="var(--art-food-fillet-edge)"
        strokeWidth="2"
      />
      <path
        d="m69 73 6 1m10 3 4-2m25-3 5-1m20-6 6 0m16-6 4-1"
        stroke="var(--art-food-fillet-light)"
        strokeWidth="2.5"
      />
      <path
        d="m63 63 42-11 10 6-42 12zm58-12 38-9 11 4-37 11Z"
        fill="var(--art-food-tomato-slice)"
      />
      <path
        d="M70 58q-3-8 17-14l40-10q23-5 34 2 10 9-2 15-13 1-22 9-8 7-21 3l-24 7q-11 4-13-4Z"
        fill="var(--art-food-sandwich-egg)"
        stroke="var(--art-food-sandwich-egg-edge)"
        strokeWidth="1.3"
      />
      <ellipse cx="112" cy="56" rx="14" ry="8" fill="var(--art-food-sandwich-yolk)" />
      <path
        d="M51 59q1-21 33-32 30-14 65-12 29 1 34 17l1 9q-11 12-47 19l-51 10q-27 3-35-7Z"
        fill="var(--art-food-bread)"
        stroke="var(--art-food-bread-edge)"
        strokeWidth="2"
      />
      <path
        d="M52 57q4-21 34-30 34-14 68-10 21 2 28 14 5 9-13 14-37 6-75 17-31 7-42-1Z"
        fill="var(--art-food-bread-light)"
      />
      <path
        d="M79 49q2-11 22-18m9 10q6-12 22-17m7 12q4-8 14-11"
        fill="none"
        stroke="var(--art-food-bread-grain)"
        strokeWidth="4"
      />
      <path
        d="m66 51 3-2m25-8 5-2m24-8 5-2m28-6 3-1m5 12 4-2"
        stroke="var(--art-food-sesame)"
        strokeWidth="2.5"
      />
    </g>
  );
}
function Juice() {
  return (
    <g>
      <ellipse cx="123" cy="100" rx="50" ry="8" fill="var(--art-food-tumbler-shadow)" opacity=".19" />
      <path
        d="m112 29 5 64q1 9 22 9 18 0 21-9l6-64Z"
        fill="var(--art-food-glass)"
        stroke="var(--art-food-glass-edge)"
        strokeWidth="2"
      />
      <path d="m116 42 5 49q1 7 18 7 16 0 18-7l5-49Z" fill="var(--art-food-juice)" />
      <path d="m118 44 4 46q4 7 12 6l-3-49Z" fill="var(--art-food-juice-light)" />
      <path
        d="m119 42 3 37m32 10 4-40"
        stroke="var(--art-food-glass-gloss)"
        strokeWidth="3"
        opacity=".9"
      />
      <ellipse
        cx="139"
        cy="42"
        rx="23"
        ry="6"
        fill="var(--art-food-citrus)"
        stroke="var(--art-food-citrus-edge)"
      />
      <ellipse
        cx="139"
        cy="29"
        rx="27"
        ry="7"
        fill="none"
        stroke="var(--art-food-glass-edge)"
        strokeWidth="2"
      />
      <path
        d="m143 39 6-27 11-8"
        fill="none"
        stroke="var(--art-food-straw)"
        strokeWidth="3.5"
      />
      <path
        d="M87 73c3-13 19-18 31-9 12 9 9 25-1 31-12 10-35-3-30-22Z"
        fill="var(--art-food-orange)"
        stroke="var(--art-food-orange-edge)"
        strokeWidth="1.5"
      />
      <path d="M104 62q-3-11 12-11-4 10-12 11Z" fill="var(--art-food-leaf)" />
      <g transform="rotate(-16 91 85)">
        <ellipse
          cx="91"
          cy="85"
          rx="23"
          ry="19"
          fill="var(--art-food-peel)"
          stroke="var(--art-food-peel-edge)"
          strokeWidth="1.5"
        />
        <ellipse cx="91" cy="84" rx="19" ry="15" fill="var(--art-food-pulp)" />
        <ellipse cx="91" cy="84" rx="16.5" ry="12.8" fill="var(--art-food-pulp-light)" />
        <path
          d="m91 84-14-5m14 5-4-12m4 12 10-10m-10 10 16 2m-16-2 8 11m-8-11-6 11m6-11-14 5"
          stroke="var(--art-food-wedge-gloss)"
          strokeWidth="2"
        />
      </g>
    </g>
  );
}
function Soda() {
  return (
    <g transform="rotate(8 127 64)">
      <ellipse cx="127" cy="101" rx="39" ry="6" fill="var(--art-food-bottle-shadow)" opacity=".17" />
      <path
        d="M115 14h16l1 22q0 6 8 14 7 6 6 16l-2 28q-1 8-20 8-20 0-21-7l-2-29q0-8 6-15 9-8 9-17Z"
        fill="var(--art-food-bottle)"
        stroke="var(--art-food-bottle-edge)"
        strokeWidth="2"
      />
      <path
        d="M112 46q1 7-5 14l2 32q0 6 14 6 15 0 16-5l2-30q0-8-7-17Z"
        fill="var(--art-food-soda)"
      />
      <path
        d="M104 58q18 6 39-1l-1 21q-18 8-38-1Z"
        fill="var(--art-food-label)"
        stroke="var(--art-food-label-edge)"
        strokeWidth="1.2"
      />
      <path
        d="M106 62q15 5 35-1m-35 13q17 6 33-1"
        fill="none"
        stroke="var(--art-food-label-gloss)"
        strokeWidth="1.4"
      />
      <path d="m116 71 6-7 5 5 3-3 5 5Z" fill="var(--art-food-label-ink)" />
      <path
        d="m110 54 5-8 3-19m-10 53 1 10m26 3 1-7"
        fill="none"
        stroke="var(--art-food-bottle-gloss)"
        strokeWidth="2.5"
      />
      <path
        d="M114 10q9-4 19-1v7q-11 4-20 0Z"
        fill="var(--art-food-cap)"
        stroke="var(--art-food-cap-edge)"
        strokeWidth="1.5"
      />
      <path
        d="m117 12 0 3m4-4 0 4m4-4 0 3m4-4v3"
        stroke="var(--art-food-cap-line)"
        strokeWidth="1.5"
      />
    </g>
  );
}
const productArtViewBoxes: Record<string, string> = {
  "PROD-03": "38 9 170 105",
  "PROD-04": "66 1 108 108",
  "PROD-05": "82 5 80 105",
};

export function FoodArt({ id }: { id: string }) {
  return (
    <svg
      className="ops-food-art"
      viewBox={productArtViewBoxes[id] ?? "26 20 188 101"}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {id === "PROD-03" ? (
        <Sandwich />
      ) : id === "PROD-04" ? (
        <Juice />
      ) : id === "PROD-05" ? (
        <Soda />
      ) : (
        <Plate double={id === "PROD-02"} />
      )}
    </svg>
  );
}

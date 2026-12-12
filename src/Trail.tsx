export function Mark() {
  return (
    <svg width="33" height="32" viewBox="0 0 44 38" aria-hidden="true">
      <path
        d="M3 24Q11 3 18 26Q20 33 24 24L33 5"
        stroke="#6542ce"
        strokeWidth="5.6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="38" cy="23" r="5.2" fill="#f88b58" />
    </svg>
  )
}
export function Trail() {
  return (
    <svg
      className="trail"
      viewBox="0 0 360 208"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#e0dcff" />
          <stop offset=".65" stopColor="#f6e4ed" />
          <stop offset="1" stopColor="#ffe4bd" />
        </linearGradient>
        <linearGradient id="dusk">
          <stop stopColor="#7366ce" />
          <stop offset="1" stopColor="#9980ea" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".83"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <g id="tree">
          <path d="M-1 1V-18H1V1" fill="#37286e" />
          <path d="M0-43L-6-26L-3-27L-9-15L-5-16L-12-5Q-1-3 12-6L5-17L9-16L3-29L6-27Z" />
        </g>
      </defs>
      <rect width="360" height="208" fill="url(#sky)" />
      <circle cx="294" cy="67" r="32" fill="#ffb474" />
      <circle cx="294" cy="67" r="26" fill="#ffc581" />
      <path
        fill="#fff8eb"
        d="M238 55h49q-2-5-9-4q-8-13-18-1q-14-2-22 5m67 20h55v-8q-8-7-17 1q-16-2-21 5z"
      />
      <path
        d="M230 28q4-2 7 3q3-6 8-5m-27 12q3-1 5 2q2-4 6-4"
        stroke="#594b8c"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        fill="#c4b9f1"
        d="M0 178Q40 166 88 173Q164 178 223 119L265 91L283 102L320 84L360 92V208H0"
      />
      <path
        fill="#a29be4"
        d="M85 208Q152 150 208 144Q253 140 290 112Q335 80 360 100V208"
      />
      <path fill="#897cd9" d="M316 117Q340 94 360 80V129Z" />
      <path
        fill="url(#dusk)"
        d="M0 192Q90 156 136 175Q168 180 213 151Q273 92 360 119V208H0"
      />
      <path
        fill="#5647ac"
        d="M0 172Q56 171 125 196Q204 214 271 153Q315 117 360 121V208H0"
      />
      <path
        fill="#ffdea4"
        d="M304 111Q253 118 287 132C332 150 205 162 246 181Q278 193 268 208H218C228 193 183 183 219 163C238 152 304 143 275 134Q245 119 304 111"
      />
      <path
        fill="#382e7e"
        d="M0 192Q56 166 156 208H0M275 208Q313 171 360 168V208"
      />
      <g fill="#3e3187">
        {[
          [309, 176, 0.57],
          [321, 181, 0.82],
          [339, 183, 1.5],
          [355, 179, 1.05],
          [192, 190, 0.6],
          [201, 183, 0.38],
          [180, 192, 0.38],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href="#tree"
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
          />
        ))}
      </g>
      <path stroke="#35235f" strokeWidth="2" d="M304 112V85" />
      <path d="M305 85l18 6-18 7" fill="#f56441" />
      <path
        d="M144 193q19-67 43-36q18-54 42-29q17-46 34-24"
        stroke="#fff"
        strokeDasharray="3 4"
        strokeWidth="1.8"
        fill="none"
        opacity=".82"
      />
      <circle
        cx="263"
        cy="103"
        r="7"
        fill="#ff8352"
        stroke="#fff5dc"
        strokeWidth="2.5"
      />
      <rect
        width="360"
        height="208"
        filter="url(#grain)"
        opacity=".095"
        style={{ mixBlendMode: 'multiply' }}
      />
    </svg>
  )
}

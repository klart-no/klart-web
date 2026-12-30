/** Vector illustrations scale with both the printed QR card and the mobile invitation. */
export const illustrations = [
  "Solnedgang",
  "Fjellro",
  "Blomstereng",
  "Måneskinn",
];
export default function Artwork({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 300 105"
      aria-hidden="true"
      className="mx-auto mb-4 w-full max-w-72"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {index === 0 && (
        <>
          <path d="M97 69a53 53 0 0 1 106 0" fill="#e99872" stroke="none" />
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              d="M150 10v-7"
              transform={"rotate(" + (i - 8) * 10 + " 150 69)"}
            />
          ))}
          <path d="M26 69h248M70 76h99m17 0h43M108 84h77m-57 8h35M42 28q8-1 12 6 3-7 12-8M71 39q5 0 8 4 2-4 7-4" />
        </>
      )}
      {index === 1 && (
        <>
          <circle cx="180" cy="38" r="29" fill="#cfac76" stroke="none" />
          <path
            d="M12 83 80 37l14 10 41-37 64 58 28-29 61 44Z"
            fill="#d3e3df"
          />
          <path d="m107 36 20-9 10 7 6-6 23 10M46 82l61-45m28-27-16 37-54 35m126 0 37-43-8 22 24 21M87 90h121m-89 7h64" />
        </>
      )}
      {index === 2 &&
        [-2, -1, 0, 1, 2].map((i) => (
          <g key={i} transform={"rotate(" + i * 26 + " 150 100)"}>
            <path
              d="M150 99Q139 64 150 28m-4 43q-19-6-19-24 18 9 19 24m0 9q18-4 21-24-19 9-21 24"
              fill="#bcc6a2"
            />
            <g transform={"translate(150 " + (i % 2 ? 35 : 23) + ")"}>
              {Array.from({ length: 7 }, (_, n) => (
                <ellipse
                  key={n}
                  rx="5"
                  ry="10"
                  cy="-9"
                  transform={"rotate(" + (n * 360) / 7 + ")"}
                  fill={i % 2 ? "#eca58f" : "#fff8eb"}
                />
              ))}
              <circle r="5" fill="#d29342" />
            </g>
          </g>
        ))}
      {index === 3 && (
        <>
          <path
            d="M164 10a42 42 0 1 0 28 61A45 45 0 0 1 164 10Z"
            fill="currentColor"
          />
          {[53, 87, 106, 188, 216, 255].map((x, i) => (
            <path
              key={x}
              transform={
                "translate(" +
                x +
                " " +
                [63, 33, 80, 38, 62, 26][i] +
                ") scale(" +
                (i % 2 ? 1 : 0.6) +
                ")"
              }
              d="M0-13Q0 0 9 0Q0 0 0 13Q0 0-9 0Q0 0 0-13Z"
              fill="currentColor"
            />
          ))}
        </>
      )}
    </svg>
  );
}

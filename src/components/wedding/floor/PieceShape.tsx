import { seats, type Piece } from "@/lib/floor";

const arrowKeys: Record<string, [number, number]> = {
  ArrowUp: [0, -0.1],
  ArrowDown: [0, 0.1],
  ArrowLeft: [-0.1, 0],
  ArrowRight: [0.1, 0],
};

type Props = {
  piece: Piece;
  selected: boolean;
  names: Map<string, string>;
  waiting: Set<string>;
  chosenPerson: string;
  onPointerDown: (e: React.PointerEvent) => void;
  onSelect: () => void;
  onNudge: (dx: number, dy: number) => void;
  onRemove: () => void;
  onDeselect: () => void;
  onSeat: (index: number, personId: string) => void;
};

// One table or room element on the drawing, with its chairs.
export default function PieceShape(props: Props) {
  const { piece: t, names, waiting } = props;
  const dark = t.kind === "stage" || t.kind === "dj" || t.kind === "bar";
  const hasChairs = t.places.length > 0;
  function keys(e: React.KeyboardEvent) {
    if (e.key === "Enter") return props.onSelect();
    if (e.key === "Escape") return props.onDeselect();
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return props.onRemove();
    }
    const delta = arrowKeys[e.key];
    if (delta) {
      e.preventDefault();
      props.onSelect();
      props.onNudge(delta[0], delta[1]);
    }
  }
  function chairClick(i: number) {
    if (props.chosenPerson) props.onSeat(i, props.chosenPerson);
    else props.onSelect();
  }
  return (
    <g transform={`translate(${t.x} ${t.y}) rotate(${t.angle})`}>
      <g
        role="button"
        aria-label={t.label}
        tabIndex={0}
        style={{ touchAction: "none", cursor: "move" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          props.onPointerDown(e);
        }}
        onKeyDown={keys}
      >
        <rect
          x={-t.width / 2}
          y={-t.height / 2}
          width={t.width}
          height={t.height}
          rx={t.kind === "round" ? t.width / 2 : 0.09}
          fill={
            t.kind === "rug"
              ? t.pattern === "stripe" || t.pattern === "diamond"
                ? "url(#" + t.pattern + ")"
                : "#e6c8bb"
              : dark
                ? "#13213a"
                : hasChairs
                  ? "#f5e9cf"
                  : "#dce7df"
          }
          stroke={props.selected ? "#b28230" : "#697482"}
          strokeWidth={props.selected ? 0.07 : 0.025}
        />
        <text
          textAnchor="middle"
          dominantBaseline="middle"
          fill={dark ? "white" : "#122137"}
          fontSize={Math.min(
            0.28,
            (t.width * 1.57) / Math.max(5, t.label.length),
            t.height * 0.57,
          )}
          pointerEvents="none"
          transform={t.angle > 90 && t.angle < 270 ? "rotate(180)" : undefined}
        >
          {t.label}
        </text>
        {t.kind === "stage" && (
          <text
            y={t.height / 2 - 0.12}
            fill="#e8d8b0"
            textAnchor="middle"
            fontSize=".25"
            pointerEvents="none"
          >
            ▼
          </text>
        )}
      </g>
      {seats(t).map((s, i) => {
        const taken = names.has(s.id);
        const pending = waiting.has(s.id);
        return (
          <g
            key={i}
            transform={`translate(${s.x} ${s.y})`}
            role="button"
            aria-label={`${t.label} plass ${i + 1}: ${names.get(s.id) || "ledig"}`}
            tabIndex={0}
            style={{ cursor: "pointer" }}
            onClick={() => chairClick(i)}
            onKeyDown={(e) => e.key === "Enter" && chairClick(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const who = e.dataTransfer.getData("text/plain");
              if (who) props.onSeat(i, who);
            }}
          >
            <title>{names.get(s.id) || "Ledig plass"}</title>
            <circle
              r=".228"
              fill={pending ? "#f5c66b" : taken ? "#204f4b" : "#fff"}
              stroke="#294556"
              strokeWidth=".025"
            />
            <path
              d="M-.09 .16 L.09 .16 L0 .30Z"
              fill="#bd882d"
              transform={`rotate(${s.angle})`}
              pointerEvents="none"
            />
            <text
              fontSize=".21"
              fill={taken && !pending ? "white" : "#13213a"}
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${-t.angle})`}
              pointerEvents="none"
            >
              {i + 1}
            </text>
          </g>
        );
      })}
    </g>
  );
}

// Number field in metres. Saves on blur or Enter, and resets if the value is out of range.
const toTenths = (n: number) => Math.round(n * 10) / 10;

export default function MetreInput({
  label,
  value,
  max,
  min = 0.2,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  onChange: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step=".1"
        key={value}
        defaultValue={toTenths(value)}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (n >= min && n <= max) onChange(toTenths(n));
          else e.target.value = String(toTenths(value));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}

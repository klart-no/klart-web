// Problems with the plan that the couple should know about before saving.
export default function PlanWarnings({
  tooBig,
  overlap,
  stale,
}: {
  tooBig: boolean;
  overlap: boolean;
  stale: number;
}) {
  if (!tooBig && !overlap && !stale) return null;
  return (
    <div role="status" className="space-y-1 rounded-lg bg-gold-100 p-3">
      {tooBig && <p>Et element er større enn rommet. Endre mål før lagring.</p>}
      {overlap && <p>Sjekk avstanden mellom elementene. Noen kan overlappe.</p>}
      {stale > 0 && (
        <p>
          {stale} plasser er frigjort fordi noen har endret svar eller er
          slettet. De tømmes når du lagrer.
        </p>
      )}
    </div>
  );
}

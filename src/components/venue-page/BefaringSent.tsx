export default function BefaringSent({ venueName }: { venueName: string }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold">Forespørselen er kontrollert</h2>
      <p className="mt-2 text-stone-600">
        Dette er en test. Ingen melding er sendt til {venueName}.
      </p>
    </div>
  );
}

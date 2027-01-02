// Steg 4 for fotografer: CV og kompetanse. Lister skrives én per linje.
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { getTranslations } from "next-intl/server";

export default async function PhotographerCvStep() {
  const p = await getTranslations("Signup.photo");
  const LISTS = [
    { name: "education", label: p("education"), hint: p("educationHint") },
    { name: "awards", label: p("awards"), hint: p("awardsHint") },
    { name: "published", label: p("published"), hint: p("publishedHint") },
  ];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          {p("years")}
          <input
            name="yearsExperience"
            type="number"
            min={0}
            placeholder="9"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {p("weddings")}
          <input
            name="weddingsShot"
            type="number"
            min={0}
            placeholder="180"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {p("delivery")}
          <input
            name="deliveryTime"
            placeholder={p("deliveryExample")}
            className={fieldClass}
          />
        </label>
      </div>
      {LISTS.map((l) => (
        <label key={l.name} className={labelClass}>
          {l.label}
          <textarea
            name={l.name}
            rows={2}
            placeholder={l.hint}
            className={fieldClass}
          />
        </label>
      ))}
      <label className={labelClass}>
        {p("memberships")}
        <input
          name="memberships"
          placeholder={p("membershipsExample")}
          className={fieldClass}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          {p("instagram")}
          <input
            name="instagram"
            placeholder={p("instagramExample")}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {p("website")}
          <input
            name="website"
            type="url"
            placeholder="https://"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {p("equipment")}
          <input
            name="equipment"
            placeholder={p("equipmentExample")}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {p("second")}
          <select name="secondShooter" className={fieldClass}>
            <option value="">{p("notGiven")}</option>
            <option value="ja">{p("yes")}</option>
            <option value="nei">{p("no")}</option>
          </select>
        </label>
      </div>
    </>
  );
}

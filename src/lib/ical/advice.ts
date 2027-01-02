// Plain advice for each failure code. No Node imports, so the browser can show it too.
export function syncAdvice(code: string): string {
  switch (code) {
    case "url":
      return "Lenken ser ikke riktig ut. Lim inn hele iCal-lenken (https://…) fra kalenderen din.";
    case "blocked":
      return "Lenken peker til en adresse vi ikke kan hente fra. Bruk den offentlige iCal-lenken fra Google, Outlook eller Apple.";
    case "dns":
      return "Fant ikke nettstedet i lenken. Sjekk at lenken er kopiert helt.";
    case "status":
      return "Kalenderen svarte ikke med en kalenderfil. Lenken kan være slått av eller byttet ut. Lag en ny i kalenderen din.";
    case "format":
      return "Lenken ga ikke en gyldig kalender. Sjekk at det er iCal-lenken (slutter ofte på .ics).";
    case "timeout":
    case "size":
    case "redirects":
    case "limit":
      return "Kalenderen er for stor eller treg til å hente. Prøv igjen senere.";
    default:
      return "Kunne ikke hente kalenderen akkurat nå. Prøv igjen senere.";
  }
}

// The key of the translated advice for a failure code ("Calendar.advice.<key>").
export function adviceKey(
  code: string,
): "url" | "blocked" | "dns" | "status" | "format" | "slow" | "other" {
  switch (code) {
    case "url":
    case "blocked":
    case "dns":
    case "status":
    case "format":
      return code;
    case "timeout":
    case "size":
    case "redirects":
    case "limit":
      return "slow";
    default:
      return "other";
  }
}

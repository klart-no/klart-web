import { notFound } from "next/navigation";

// Any address that matches no page ends here, so the not-found page is shown
// inside the language layout instead of a bare default.
export default function CatchAll() {
  notFound();
}

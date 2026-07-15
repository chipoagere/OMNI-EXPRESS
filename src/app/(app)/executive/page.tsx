import { redirect } from "next/navigation";

// Executive analytics now live under Reports.
export default function ExecutivePage() {
  redirect("/reports");
}

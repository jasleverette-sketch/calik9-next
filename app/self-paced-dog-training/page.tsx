import { redirect } from "next/navigation";

// Retired Jan 2027: the Academy is now $27/month with no trainer-led live
// sessions, which replaced this $27 self-paced videos page. The previous page is in git history.
export default function Page() {
  redirect("/academy");
}

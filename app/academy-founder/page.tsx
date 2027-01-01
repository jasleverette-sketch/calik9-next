import { permanentRedirect } from "next/navigation";

// The past-client founder rate ($47/mo) was retired when the Academy moved to
// $27/month (Jan 2027). Old links land on the Academy page.
export default function Page() {
  permanentRedirect("/academy");
}

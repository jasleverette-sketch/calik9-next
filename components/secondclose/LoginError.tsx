"use client";

import { useSearchParams } from "next/navigation";

export default function LoginError() {
  return useSearchParams().get("error") ? <p role="alert" className="mt-4 text-[15px] font-semibold text-red-700">That password didn&rsquo;t work. Try again.</p> : null;
}

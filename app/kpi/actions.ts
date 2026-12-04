"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { KPI_COOKIE, passwordMatches, sessionValue } from "@/lib/kpi-auth";

export async function signIn(formData: FormData) {
  const input = String(formData.get("password") || "");
  if (!passwordMatches(input)) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    redirect("/kpi?error=1");
  }
  (await cookies()).set(KPI_COOKIE, sessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/kpi",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/kpi");
}

export async function signOut() {
  (await cookies()).delete({ name: KPI_COOKIE, path: "/kpi" });
  redirect("/kpi");
}

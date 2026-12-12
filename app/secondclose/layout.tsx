import type { Metadata } from "next";
import LoginError from "@/components/secondclose/LoginError";
import { signIn, signOut } from "./actions";
import { passwordReady, openDemo, staffName } from "@/lib/secondclose/auth";
import { isDemo } from "@/lib/secondclose/config";

export const metadata: Metadata = { title: "SecondClose", description: "", robots: { index: false, follow: false, noarchive: true }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";
export const maxDuration = 300; // writing a new draft waits for the AI

export default async function Layout({ children }: { children: React.ReactNode }) {
  const name = await staffName();
  if (!name) return <Login />;
  return (
    <div className="min-h-screen bg-off text-[16px] leading-normal text-ink">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/secondclose" className="inline-flex min-h-[44px] items-center text-[18px] font-semibold">SecondClose</a>
          <div className="flex items-center gap-4 text-[15px]">
            {isDemo() && <span className="text-gray-muted">Demo with invented people</span>}
            <span>{name}</span>
            {!openDemo() && <form action={signOut}><button className="min-h-[44px] cursor-pointer font-semibold text-blue-500">Sign out</button></form>}
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

function Login() {
  const field = "mt-1 block w-full rounded-md border border-blue-100 px-3 py-2.5 text-[16px] outline-none focus:border-blue-500";
  return (
    <div className="flex min-h-screen items-center justify-center bg-off px-4">
      {passwordReady() ? (
        <form action={signIn} className="w-full max-w-sm rounded-lg border border-border bg-white p-6 shadow-md sm:p-8">
          <h1 className="text-[22px] font-semibold">SecondClose</h1>
          <label className="mt-5 block text-[15px] font-semibold">Your name<input name="name" autoComplete="name" required maxLength={40} className={field} /></label>
          <label className="mt-4 block text-[15px] font-semibold">Password<input name="password" type="password" autoComplete="current-password" required className={field} /></label>
          <LoginError />
          <button className="btn btn-blue mt-6 w-full">Sign in</button>
        </form>
      ) : (
        <p className="max-w-md text-[17px]">The dashboard isn&rsquo;t set up yet. Add a <code>SECONDCLOSE_DASHBOARD_PASSWORD</code> of at least 12 characters in Vercel, then redeploy.</p>
      )}
    </div>
  );
}

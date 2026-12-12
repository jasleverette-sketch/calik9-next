import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
      <h1 className="text-[24px] font-semibold">That record isn&rsquo;t here</h1>
      <p className="mt-2">It may have been deleted.</p>
      <Link href="/secondclose" className="mt-3 inline-flex min-h-[44px] items-center font-semibold text-blue-500">All evaluations</Link>
    </main>
  );
}

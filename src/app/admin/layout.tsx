import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !(await isAdmin())) redirect("/signin?error=unauthorized");
  return (
    <div className="pt-16">
      <nav aria-label="Admin" className="flex gap-6 border-b border-stone-200 bg-stone-100 px-6 py-3 text-sm font-medium text-stone-700">
        <Link href="/admin/newsletter">Newsletter</Link>
        <Link href="/admin">Articles</Link>
        <Link href="/admin/media">Media</Link>
      </nav>
      {children}
    </div>
  );
}

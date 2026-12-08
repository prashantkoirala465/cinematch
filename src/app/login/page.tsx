import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") ? next : "/?mode=duo";
  const user = await getAuthenticatedUser();

  if (user) {
    redirect(safeNext);
  }

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] items-center justify-center bg-surface px-4 py-12">
      <LoginForm nextPath={safeNext} />
    </div>
  );
}

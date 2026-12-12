"use server";

import { redirect } from "next/navigation";

import { safeNext } from "@/lib/auth/safe-next";
import { createClient } from "@/lib/supabase/server";

export type LoginResult = { error: string | null };

export async function loginAction(_prev: LoginResult, fd: FormData): Promise<LoginResult> {
  const email = fd.get("email")?.toString().trim().toLowerCase();
  const password = fd.get("password")?.toString();
  const next = safeNext(fd.get("next")?.toString());

  if (!email || !password) return { error: "Email and password are required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error("[login]", error.message);
    return { error: "Invalid email or password." };
  }

  redirect(next);
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BrandLockup } from "@/components/brand-lockup";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Staff sign in — Lucky Lab Wheel" },
      { name: "description", content: "Secure staff access to Lucky Lab Wheel entries." },
      { property: "og:title", content: "Staff sign in — Lucky Lab Wheel" },
      { property: "og:description", content: "Secure staff access to Lucky Lab Wheel entries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: StaffSignIn,
});

function StaffSignIn() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setPending(false);
    if (signInError) {
      setError("The email or password is incorrect.");
      return;
    }
    await navigate({ to: "/admin" });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-md flex-col items-center gap-8">
        <BrandLockup />
        <section className="w-full rounded-3xl border border-border bg-card p-7 shadow-[var(--shadow-soft)] sm:p-9">
          <h1 className="text-3xl font-bold text-brand-navy">Staff sign in</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with an authorised staff account.
          </p>
          <form className="mt-7 flex flex-col gap-5" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="staff-email" className="mb-2 block text-sm font-semibold">
                Email
              </label>
              <input
                id="staff-email"
                type="email"
                autoComplete="username"
                required
                maxLength={255}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-input/30 bg-background px-4 py-3 placeholder:text-muted-foreground"
              />
            </div>
            <div>
              <label htmlFor="staff-password" className="mb-2 block text-sm font-semibold">
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={200}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-input/30 bg-background px-4 py-3"
              />
            </div>
            <button
              disabled={pending}
              className="rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Signing in…" : "Staff sign in"}
            </button>
            {error && (
              <p className="text-sm text-brand-navy" role="alert">
                {error}
              </p>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}

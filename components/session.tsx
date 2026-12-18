import { createClient } from "@supabase/supabase-js";
import { useState } from "react";
import { Button } from "./ui/button";
import { Layers } from "lucide-react";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const auth = url && key ? createClient(url, key).auth : null;
export async function api<T>(path: string, body: object): Promise<T> {
  const token = (await auth?.getSession())?.data.session?.access_token;
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ reason: "Try again shortly." }));
  if (!res.ok || data.success === false)
    throw Error(
      data.reason === "not tech content"
        ? "This page was not classified as technology content."
        : data.reason,
    );
  return data;
}
export function Brand() {
  return (
    <a href="/" className="brand">
      <span>
        <Layers size={24} strokeWidth={2.4} />
      </span>
      TechScroll
    </a>
  );
}
export function Login() {
  const [signup, set] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <main className="center">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          fail("");
          const values = new FormData(e.currentTarget),
            get = (k: string) => String(values.get(k));
          const details = {
            email: get("email").trim(),
            password: get("password"),
          };
          try {
            if (!auth) throw Error("Configure Supabase before signing in.");
            if (signup)
              await api("session", {
                signup,
                ...details,
                invite: get("invite"),
                username: get("username"),
              });
            const { error } = await auth.signInWithPassword(details);
            if (error) throw error;
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <Brand />
        <h1>{signup ? "Join TechScroll" : "Welcome back"}</h1>
        {signup && (
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              required
              pattern="[A-Za-z0-9_]{3,24}"
              placeholder="3–24 letters, numbers or underscores"
            />
          </label>
        )}
        <label>
          Email
          <input required type="email" name="email" autoComplete="email" />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            minLength={8}
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        {signup && (
          <label>
            Invite code
            <input required name="invite" type="password" />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy}>{signup ? "Create account" : "Sign in"}</Button>
        <button
          type="button"
          onClick={() => {
            set(!signup);
            fail("");
          }}
        >
          {signup ? "Already registered? Sign in" : "Have an invite? Join now"}
        </button>
      </form>
    </main>
  );
}

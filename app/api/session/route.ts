import { bridge, relay } from "@/lib/bridge";
import { admin, endpoint, member, Problem } from "@/lib/api";
import { demo, tx } from "@/lib/db";
import { z } from "zod";
export const POST = endpoint(async (r) => {
  const body = await r.json();
  if (!body.signup) return bridge ? relay("session", {}, r) : member(r);
  const { invite, email, password, username } = z
    .object({
      invite: z.string().max(128).optional(),
      email: z.email(),
      password: z.string().min(8).max(72),
      username: z
        .string()
        .toLowerCase()
        .regex(/^[a-z0-9_]{3,24}$/),
    })
    .parse(body);
  if (
    !process.env.TECHSCROLL_EDGE_RUNTIME &&
    (demo || !process.env.INVITE_CODE || process.env.INVITE_CODE !== invite)
  )
    throw new Problem("Check your invite code.");
  if (bridge)
    return relay("session", { signup: true, email, password, username });
  const auth = admin().auth.admin;
  const { data, error } = await auth.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error)
    throw new Problem("Check the email or sign in if already registered.");
  try {
    await tx((q) =>
      q("insert into users(id,username) values($1,$2)", [
        data.user.id,
        username,
      ]),
    );
  } catch {
    await auth.deleteUser(data.user.id);
    throw new Problem("Could not register. Try another username.");
  }
  return { success: true };
});

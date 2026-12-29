import { loginWithPassword, createSessionToken, setSessionCookie } from "@/lib/auth";
import { error, json } from "@/lib/api";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!email || !password) return error("Email and password required");

  const user = await loginWithPassword(email, password);
  if (!user) return error("Invalid credentials", 401);

  const token = await createSessionToken(user.id);
  await setSessionCookie(token);
  return json({ id: user.id, email: user.email, name: user.name, role: user.role });
}

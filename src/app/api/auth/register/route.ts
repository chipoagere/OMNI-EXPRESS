import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { createUser, findUserByEmail } from "@/lib/store";
import { createSession, roleHome } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(2, "Name is too short."),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  whatsapp: z.string().trim().min(6, "Enter a valid WhatsApp number."),
  nationalId: z.string().trim().min(4, "Enter your national ID number."),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid details." },
      { status: 400 }
    );
  }

  const { name, email, password, whatsapp, nationalId } = parsed.data;
  if (findUserByEmail(email)) {
    return NextResponse.json(
      { error: "An account with that email already exists." },
      { status: 409 }
    );
  }

  const user = createUser({
    name,
    email,
    passwordHash: bcrypt.hashSync(password, 10),
    whatsapp,
    nationalId,
  });

  await createSession({ userId: user.id, role: user.role });
  return NextResponse.json({ ok: true, home: roleHome(user.role) });
}

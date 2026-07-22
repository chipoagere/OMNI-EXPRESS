import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { scanIdDocument } from "@/lib/ai";
import {
  getTransaction,
  setIdVerified,
  verifyTransaction,
} from "@/lib/store";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { image, txId } = await req.json().catch(() => ({}));
  if (!image || typeof image !== "string" || !image.startsWith("data:image")) {
    return NextResponse.json({ error: "A national ID image is required." }, { status: 400 });
  }

  const result = await scanIdDocument({
    imageDataUrl: image,
    expectedName: user.name,
    expectedIdNumber: user.nationalId,
  });

  if (result.ok) {
    await setIdVerified(user.id, true);

    if (txId) {
      const tx = await getTransaction(String(txId));
      if (!tx) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
      if (user.role === "USER" && tx.ownerId !== user.id) {
        return NextResponse.json(
          { error: "This collection belongs to another agent." },
          { status: 403 }
        );
      }
      await verifyTransaction(tx.id, "document");
    }
  }

  return NextResponse.json(result);
}

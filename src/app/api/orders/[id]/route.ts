import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { getOrderWithAccess } from "@/lib/orderAccess";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = req.nextUrl.searchParams.get("token");
    const order = await getOrderWithAccess(params.id, token);
    return NextResponse.json({ order });
  } catch (err) {
    return jsonError(err);
  }
}

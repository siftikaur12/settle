import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ address: process.env.INBOUND_ADDRESS || null });
}

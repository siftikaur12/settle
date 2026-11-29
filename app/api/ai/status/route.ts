import { NextResponse } from "next/server";
import { aiConfig } from "@/lib/ai/llm";

export const dynamic = "force-dynamic";

export function GET() {
  const c = aiConfig();
  return NextResponse.json(c ? { enabled: true, provider: c.provider, model: c.model } : { enabled: false });
}

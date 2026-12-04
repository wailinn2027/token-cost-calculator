import { NextResponse } from "next/server";
import { getPricingCatalogue } from "@/lib/pricing/service";

export async function GET() {
  try {
    const catalogue = await getPricingCatalogue(false);
    return NextResponse.json(catalogue, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=1800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load pricing catalogue" },
      { status: 500, headers: { "X-Content-Type-Options": "nosniff" } }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { checkoutProductCart } from "@/actions/product-checkout";

export async function POST(req: NextRequest) {
  let address;
  try {
    const body = await req.json();
    address = body?.address;
  } catch {
    // no body is fine — address will be undefined
  }

  const result = await checkoutProductCart(address);

  if (result.error) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}

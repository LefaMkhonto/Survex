import { NextRequest, NextResponse } from "next/server";
import {
  addProductToCart,
  clearProductCart,
  getProductCart,
  removeProductCartItem,
  updateProductCartQuantity,
} from "@/actions/product-cart";

export async function GET() {
  const result = await getProductCart();
  if ((result as any).error) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = await addProductToCart({
    listingId: body.listingId,
    quantity: body.quantity,
    selectedCustomisations: body.selectedCustomisations,
  });

  if (result.error) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const result = await updateProductCartQuantity({
    cartItemId: body.cartItemId,
    quantity: body.quantity,
  });

  if (result.error) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const cartItemId = searchParams.get("cartItemId");

  if (cartItemId) {
    const result = await removeProductCartItem({ cartItemId });
    if (result.error) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  }

  const result = await clearProductCart();
  if (result.error) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}

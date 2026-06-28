import { createClient } from "@/lib/supabase/server";
import MarketingNavShell from "./MarketingNavShell";

interface MarketingNavProps {
  showCart?: boolean;
  /** Pass when the parent server component has already fetched auth state */
  isAuthenticated?: boolean;
  isCustomer?: boolean;
  isBusinessOwner?: boolean;
  cartCount?: number;
}

export default async function MarketingNav({
  showCart = false,
  isAuthenticated,
  isCustomer,
  cartCount = 0,
}: MarketingNavProps) {
  let resolvedAuth = isAuthenticated;

  if (resolvedAuth === undefined) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    resolvedAuth = Boolean(data.user);
  }

  return (
    <MarketingNavShell
      resolvedAuth={Boolean(resolvedAuth)}
      showCart={showCart}
      isCustomer={isCustomer}
      cartCount={cartCount}
    />
  );
}

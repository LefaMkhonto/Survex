import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "@/components/dashboard/menu/OverviewTab";
import CategoriesTab from "@/components/dashboard/menu/CategoriesTab";
import ItemsTab from "@/components/dashboard/menu/ItemsTab";
import MenuVisibilityBanner from "@/components/dashboard/menu/MenuVisibilityBanner";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import {
  getStoreReadiness,
  type StoreReadiness,
} from "@/src/lib/store-visibility";

export default async function MenuPage() {
  // Fetch menu data from API endpoint
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/menu`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch menu data");
  }

  const { sections, listings, sectionFormStatus } = await response.json();

  // Store visibility (non-fatal if it fails)
  let readiness: StoreReadiness | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const business = user
      ? await db.query.businesses.findFirst({
          where: eq(businesses.profiles_id, user.id),
          columns: { id: true },
        })
      : null;
    if (business) readiness = await getStoreReadiness(business.id);
  } catch {
    readiness = null;
  }

  const missingFormIds = (readiness?.servicesMissingForm ?? []).map((s) => s.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Menu Management</h1>
        <p className="text-sm text-slate-500">
          Organize your offerings into sections and manage items.
        </p>
      </div>

      {readiness ? (
        <MenuVisibilityBanner
          isLive={readiness.isLive}
          itemsShowing={readiness.liveProducts + readiness.liveServices}
        />
      ) : null}

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="items">Items</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab sections={sections} listings={listings} sectionFormStatus={sectionFormStatus} missingFormIds={missingFormIds} />
        </TabsContent>

        <TabsContent value="categories">
          <CategoriesTab sections={sections} listings={listings} />
        </TabsContent>

        <TabsContent value="items">
          <ItemsTab sections={sections} listings={listings} missingFormIds={missingFormIds} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

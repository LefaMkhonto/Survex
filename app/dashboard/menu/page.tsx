import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "@/components/dashboard/menu/OverviewTab";
import CategoriesTab from "@/components/dashboard/menu/CategoriesTab";
import ItemsTab from "@/components/dashboard/menu/ItemsTab";
import { cookies } from "next/headers";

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

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Menu Management</h1>
        <p className="text-sm text-slate-500">
          Organize your offerings into sections and manage items.
        </p>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="items">Items</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab sections={sections} listings={listings} sectionFormStatus={sectionFormStatus} />
        </TabsContent>

        <TabsContent value="categories">
          <CategoriesTab sections={sections} listings={listings} />
        </TabsContent>

        <TabsContent value="items">
          <ItemsTab sections={sections} listings={listings} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

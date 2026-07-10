import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"

export function OrderTabs() {
  return (
    <Tabs defaultValue="active" className="w-96">
      <TabsList>
        <TabsTrigger value="active">Active</TabsTrigger>
        <TabsTrigger value="completed">Completed</TabsTrigger>
        <TabsTrigger value="disputed">Disputed</TabsTrigger>
      </TabsList>
      <TabsContent value="active" className="text-sm text-muted-foreground">
        3 orders awaiting delivery confirmation.
      </TabsContent>
      <TabsContent value="completed" className="text-sm text-muted-foreground">
        18 orders completed this month.
      </TabsContent>
      <TabsContent value="disputed" className="text-sm text-muted-foreground">
        1 order in arbitration.
      </TabsContent>
    </Tabs>
  )
}

export function LineVariant() {
  return (
    <Tabs defaultValue="products" className="w-96">
      <TabsList variant="line">
        <TabsTrigger value="products">Products</TabsTrigger>
        <TabsTrigger value="services">Services</TabsTrigger>
      </TabsList>
      <TabsContent value="products" className="text-sm text-muted-foreground">
        12 listings published.
      </TabsContent>
      <TabsContent value="services" className="text-sm text-muted-foreground">
        4 service menus published.
      </TabsContent>
    </Tabs>
  )
}

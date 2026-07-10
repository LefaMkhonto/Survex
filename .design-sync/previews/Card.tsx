import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export function OrderSummary() {
  return (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Order #SVX-2043</CardTitle>
        <CardDescription>Placed 3 days ago</CardDescription>
        <CardAction>
          <Badge variant="secondary">Pending confirmation</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          2x Handmade ceramic mugs — delivery to Cape Town, 8001.
        </p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm">
          Message seller
        </Button>
        <Button size="sm">Confirm receipt</Button>
      </CardFooter>
    </Card>
  )
}

export function Compact() {
  return (
    <Card size="sm" className="w-64">
      <CardHeader>
        <CardTitle>Escrow balance</CardTitle>
        <CardDescription>Held until milestone confirmed</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">R 4,250.00</p>
      </CardContent>
    </Card>
  )
}

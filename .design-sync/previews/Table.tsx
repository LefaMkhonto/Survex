import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

const orders = [
  { id: "SVX-2043", buyer: "Thandi M.", total: "R 420.00", status: "Pending" },
  { id: "SVX-2041", buyer: "Sipho N.", total: "R 1,150.00", status: "Completed" },
  { id: "SVX-2038", buyer: "Aisha K.", total: "R 780.00", status: "Disputed" },
]

export function RecentOrders() {
  return (
    <Table className="w-[36rem]">
      <TableCaption>Recent orders on your storefront</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Buyer</TableHead>
          <TableHead>Total</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id}>
            <TableCell className="font-medium">{order.id}</TableCell>
            <TableCell>{order.buyer}</TableCell>
            <TableCell>{order.total}</TableCell>
            <TableCell>
              <Badge
                variant={
                  order.status === "Disputed" ? "destructive" : "secondary"
                }
              >
                {order.status}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

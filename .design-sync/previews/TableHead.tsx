import { Table, TableHeader, TableRow, TableHead } from "@/components/ui/table"

export function HeaderRow() {
  return (
    <Table className="w-96">
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Buyer</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
    </Table>
  )
}

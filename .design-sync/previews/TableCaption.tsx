import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table"

export function InTable() {
  return (
    <Table className="w-96">
      <TableCaption>A list of your recent payouts.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>12 Jun 2026</TableCell>
          <TableCell>R 1,240.00</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

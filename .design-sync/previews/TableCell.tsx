import { Table, TableBody, TableRow, TableCell } from "@/components/ui/table"

export function InRow() {
  return (
    <Table className="w-80">
      <TableBody>
        <TableRow>
          <TableCell className="font-medium">SVX-2043</TableCell>
          <TableCell>2x Ceramic mug</TableCell>
          <TableCell>R 420.00</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export function ConfirmDelivery() {
  return (
    <Dialog open>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm delivery received</DialogTitle>
          <DialogDescription>
            Once confirmed, escrow funds are released to the seller. This
            can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline">Cancel</Button>
          <Button>Confirm receipt</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

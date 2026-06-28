import { NextRequest, NextResponse } from "next/server";
import {
  acknowledgeDisputeMilestone,
  acceptMilestone,
  cancelMilestone,
  completeMilestone,
  disputeMilestone,
  escalateMilestoneToArbitration,
  startMilestoneTransaction,
  startMilestone,
} from "@/actions/milestone-actions";
import { updateMilestoneExpectedDate } from "@/actions/update-milestone-expected-date";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action as string | undefined;

    // Support both allocationId (legacy) and milestoneId (new milestone-per-transaction model)
    const allocationId = body.allocationId as string | undefined;
    const milestoneId = body.milestoneId as string | undefined;
    const message = body.message as string | undefined;

    if ((!allocationId && !milestoneId) || !action) {
      return NextResponse.json(
        { error: "allocationId or milestoneId, and action are required" },
        { status: 400 },
      );
    }

    const actionMap = {
      start: startMilestone,
      start_transaction: startMilestoneTransaction,
      complete: completeMilestone,
      accept: acceptMilestone,
      dispute: disputeMilestone,
      acknowledge_dispute: acknowledgeDisputeMilestone,
      escalate_arbitration: escalateMilestoneToArbitration,
      cancel: cancelMilestone,
    } as const;

    if (!(action in actionMap)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const handler = actionMap[action as keyof typeof actionMap];
    const result = await handler({ allocationId, milestoneId, message } as any);

    if (typeof result.error === "string" && result.error.length > 0) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/service/milestones error", error);
    return NextResponse.json(
      { error: "Failed to process milestone action" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const milestoneId = body.milestoneId as string;
    const expectedDate = body.expectedDate as string;

    if (!milestoneId || !expectedDate) {
      return NextResponse.json(
        { error: "milestoneId and expectedDate are required" },
        { status: 400 },
      );
    }

    const result = await updateMilestoneExpectedDate({
      milestoneId,
      expectedDate,
    });

    if (typeof result.error === "string" && result.error.length > 0) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("PATCH /api/service/milestones error", error);
    return NextResponse.json(
      { error: "Failed to update milestone date" },
      { status: 500 },
    );
  }
}

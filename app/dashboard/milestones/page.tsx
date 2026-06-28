import OwnerMilestoneCalendar from "@/components/dashboard/milestones/OwnerMilestoneCalendar";
import { cookies } from "next/headers";

export default async function DashboardMilestonesPage() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/dashboard/milestones`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (response.status === 401) {
    return <div className="text-sm text-red-600">You must be logged in.</div>;
  }

  if (response.status === 404) {
    return (
      <div className="text-sm text-red-600">Business profile not found.</div>
    );
  }

  if (!response.ok) {
    throw new Error("Failed to fetch milestones data");
  }

  const { events } = await response.json();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Milestone Calendar</h1>
        <p className="text-sm text-slate-500">
          Manage expected milestone release dates across active jobs.
        </p>
      </div>

      <OwnerMilestoneCalendar events={events} />
    </div>
  );
}

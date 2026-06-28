import { Metadata } from "next";
import ChangeUsernameForm from "@/components/forms/changeUsernameForm";
import { getCurrentUserEmail } from "@/lib/get-current-user";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Change Username",
};

const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
export default async function ResetPage() {
  const userEmail = await getCurrentUserEmail();
  const userRes = await fetch(
    `${baseUrl}/api/database/user/getUserByEmail?email=${userEmail}`,
  );
  const userData = await userRes.json();
  if (userData.success != true) {
    console.error("Error:", userData.error);
  }
  const dbUser = userData.data;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Change Username</h1>
          <p className="text-sm text-slate-500 mt-1">Update your name and surname</p>
        </div>
        <ChangeUsernameForm
          name={dbUser?.name}
          surname={dbUser?.surname}
        />
      </div>
    </div>
  );
}

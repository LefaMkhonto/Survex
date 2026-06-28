import { Metadata } from "next";
import { getCurrentUserEmail } from "@/lib/get-current-user";
import AccountDetails from "@/components/common/AccountDetails";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Account Details",
};

const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
export default async function Page() {
  const userEmail = await getCurrentUserEmail();
  const userRes = await fetch(
    `${baseUrl}/api/database/user/getUserByEmail?email=${userEmail}`,
  );
  const userData = await userRes.json();
  if (userData.success != true) {
    console.error("Error:", userData.error);
  }
  const dbUser = userData.data;

  // If the user is not found in the database (e.g., account deleted), redirect to a logout page
  if (!dbUser) {
    return redirect("/logout");
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Account Details</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your account information and settings
          </p>
        </div>
        <AccountDetails
          email={dbUser?.email}
          name={dbUser?.name}
          surname={dbUser?.surname}
        />
      </div>
    </div>
  );
}

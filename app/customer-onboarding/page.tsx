import { Metadata } from "next";
import CustomerOnboardingForm from "@/components/forms/CustomerOnboardingForm";

export const metadata: Metadata = {
  title: "Complete Your Profile",
};

export default async function CustomerOnboardingPage() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Complete Your Profile</h1>
          <p className="text-gray-600">
            Help us learn more about you to provide a better experience
          </p>
        </div>
        <CustomerOnboardingForm />
      </div>
    </div>
  );
}

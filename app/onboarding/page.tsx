import { BusinessOnboardingForm } from "@/components/forms/BusinessOnboardingForm";

export default async function OnboardingPage() {
  // If we get here, user is authenticated, show the form
  return (
    <div className="w-full min-h-screen bg-linear-to-br from-gray-50 to-gray-100 py-12">
      <div className="flex flex-col items-center">
        <h1 className="text-4xl font-bold text-center mb-2 text-gray-900">
          Setup Your Business
        </h1>
        <p className="text-center text-gray-600 mb-12 max-w-2xl">
          Complete your business profile to get started. You'll be able to
          update this information anytime from your dashboard settings.
        </p>

        <BusinessOnboardingForm />
      </div>
    </div>
  );
}

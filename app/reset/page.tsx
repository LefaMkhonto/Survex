import { Metadata } from "next";
import { Suspense } from "react";
import ResetForm from "@/components/forms/reset-form";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default async function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}

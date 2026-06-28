import { Metadata } from "next";
import { Suspense } from "react";
import SignUpForm from "@/components/forms/SignUpForm";

export const metadata: Metadata = {
  title: "Sign Up",
};

export default async function Home() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}

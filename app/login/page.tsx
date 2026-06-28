import { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/forms/LoginForm";

export const metadata: Metadata = {
  title: "Login",
};

export default async function Home() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

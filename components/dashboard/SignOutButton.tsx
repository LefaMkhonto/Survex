"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/actions/sign-out";

export default function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await signOut();
        });
      }}
      className="flex h-auto w-full items-center justify-start gap-3 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
    >
      <LogOut className="h-5 w-5" />
      {isPending ? "Signing Out..." : "Sign Out"}
    </Button>
  );
}

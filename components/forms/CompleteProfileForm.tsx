"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { completeProfileSchema } from "@/validation/complete-profile";
import { completeProfile } from "@/actions/complete-profile";
import { FormError } from "../custom/customFormError";
import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";

interface CompleteProfileFormProps {
  defaultValues: {
    name: string;
    surname: string;
    phone_number: string;
  };
}

export default function CompleteProfileForm({
  defaultValues,
}: CompleteProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");

  const form = useForm<z.infer<typeof completeProfileSchema>>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues,
  });

  async function onSubmit(values: z.infer<typeof completeProfileSchema>) {
    setError("");
    startTransition(async () => {
      const result = await completeProfile(values);
      if (result?.error) {
        setError(result.error);
      } else if (result?.destination) {
        router.push(result.destination);
      }
    });
  }

  return (
    <Card className="w-full max-w-md mx-4">
      <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Complete your profile</h1>
              <p className="text-sm text-muted-foreground mt-1">
                We need a few more details before you can continue.
              </p>
            </div>

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="John"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>Enter your first name</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="surname"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Doe"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>Enter your last name</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="0123456789"
                      {...field}
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Enter your 10-digit phone number
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && <FormError message={error} />}

            <Button className="w-full" type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Continue"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

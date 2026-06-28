"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BeatLoader } from "react-spinners";
import { useSearchParams } from "next/navigation";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { FormError } from "@/components/custom/customFormError";
import { Suspense } from "react";
import { handlePaymentSuccessByTransactionId } from "@/actions/handle-payment-success";

export default function PaymentSuccess() {
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const searchParams = useSearchParams();

  const transactionId = searchParams?.get("transactionId");
  const onSubmit = useCallback(() => {
    if (success || error) return;

    if (!transactionId) {
      setError("Missing transactionId!");
      return;
    }

    // First: call server endpoint (durable backend handler)
    fetch(
      `/api/payment/success?transactionId=${encodeURIComponent(transactionId)}&source=client`,
      {
        method: "POST",
      },
    )
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setSuccess(data.message || "Payment completed successfully.");
          setError(undefined);
        } else {
          setError(data.error || "Failed to process payment.");
          setSuccess(undefined);
        }
      })
      .catch(() => {
        setError("Something went wrong");
        setSuccess(undefined);
      });
  }, [transactionId, success, error]);

  useEffect(() => {
    onSubmit();
  }, [onSubmit]);
  return (
    <Suspense>
      <div className="flex items-center justify-center h-screen bg-white">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="p-6 space-y-4">
          <p>Finalizing your payment</p>
          {!success && !error && <BeatLoader />}
          {error && <FormError message={error} />}
          {success && <FormSuccess message={success} />}
          <Button className="w-full" asChild>
            <Link href="/customer-dashboard">Back to Dashboard</Link>
          </Button>
          </CardContent>
        </Card>
      </div>
    </Suspense>
  );
}

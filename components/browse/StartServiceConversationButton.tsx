"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/custom/customFormError";

type FormField = {
  id: string;
  field_key: string;
  label: string;
  field_type:
    | "text"
    | "textarea"
    | "select"
    | "multiselect"
    | "checkbox"
    | "toggle"
    | "number"
    | "date";
  placeholder: string;
  options: string[];
  required: boolean;
  display_order: number;
};

type ServiceFormPayload = {
  form: {
    id: string;
    title: string;
    description: string;
  } | null;
  fields: FormField[];
};

export default function StartServiceConversationButton({
  listingId,
  sectionId,
  isAuthenticated = true,
  storefrontPath = "/browse",
}: {
  listingId: string;
  sectionId?: string;
  isAuthenticated?: boolean;
  storefrontPath?: string;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [activeForm, setActiveForm] = useState<ServiceFormPayload | null>(null);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [multiResponses, setMultiResponses] = useState<
    Record<string, string[]>
  >({});

  const fetchFormForListing = async (): Promise<ServiceFormPayload> => {
    const params = new URLSearchParams({ listingId });
    if (sectionId) {
      params.set("sectionId", sectionId);
    }

    const response = await fetch(`/api/service/forms?${params.toString()}`);
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Failed to fetch service form");
    }

    return payload as ServiceFormPayload;
  };

  const onClick = async () => {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(storefrontPath)}`);
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const serviceForm = await fetchFormForListing();

      if (!serviceForm.form || serviceForm.fields.length === 0) {
        setError("This service is currently unavailable.");
        return;
      }

      setActiveForm(serviceForm);
      setResponses({});
      setMultiResponses({});
      setOpen(true);
    } catch (startError) {
      const message =
        startError instanceof Error
          ? startError.message
          : "Failed to start conversation";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const updateMultiResponse = (
    fieldKey: string,
    option: string,
    checked: boolean,
  ) => {
    setMultiResponses((prev) => {
      const current = prev[fieldKey] || [];
      if (checked) {
        return { ...prev, [fieldKey]: [...current, option] };
      }

      return {
        ...prev,
        [fieldKey]: current.filter((item) => item !== option),
      };
    });
  };

  const validateForm = () => {
    if (!activeForm?.form) {
      return "No service form available.";
    }

    for (const field of activeForm.fields) {
      if (!field.required) {
        continue;
      }

      if (field.field_type === "multiselect") {
        if (!(multiResponses[field.field_key] || []).length) {
          return `Missing required field: ${field.label}`;
        }
        continue;
      }

      const value = responses[field.field_key] || "";
      if (!value.trim()) {
        return `Missing required field: ${field.label}`;
      }
    }

    return null;
  };

  const submitFormAndStartChat = async () => {
    if (!activeForm?.form) {
      setError("No service form available.");
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setIsSubmittingForm(true);

    try {
      const body: {
        listingId: string;
        formId: string;
        sectionId?: string;
        responses: Array<{
          fieldId: string;
          fieldKey: string;
          value: string;
          values: string[];
        }>;
      } = {
        listingId,
        formId: activeForm.form.id,
        responses: activeForm.fields.map((field) => ({
          fieldId: field.id,
          fieldKey: field.field_key,
          value: responses[field.field_key] || "",
          values: multiResponses[field.field_key] || [],
        })),
      };

      if (sectionId) {
        body.sectionId = sectionId;
      }

      const response = await fetch("/api/service/forms/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || "Failed to submit form");
        return;
      }

      setOpen(false);
      if (payload?.conversationId) {
        router.push(`/customer-dashboard/chats/${payload.conversationId}`);
      } else {
        router.push("/customer-dashboard");
      }
      router.refresh();
    } catch (submitError) {
      setError("Failed to submit form");
    } finally {
      setIsSubmittingForm(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        onClick={onClick}
        type="button"
        disabled={isLoading}
        className="w-full"
      >
        {isLoading ? "Opening Form..." : "Start Service"}
      </Button>
      {error && <p className="text-xs text-red-600">{error}</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {activeForm?.form?.title || "Service Request"}
            </DialogTitle>
            <DialogDescription>
              {activeForm?.form?.description ||
                "Complete this request form before chat begins."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {activeForm?.fields.map((field) => {
              const normalizedFieldType =
                field.field_type === "toggle" ? "checkbox" : field.field_type;

              return (
                <div key={field.id} className="space-y-2">
                  <label className="text-sm font-medium">
                    {field.label}
                    {field.required && (
                      <span className="text-red-600 ml-1">*</span>
                    )}
                  </label>

                  {normalizedFieldType === "text" && (
                    <Input
                      value={responses[field.field_key] || ""}
                      onChange={(event) =>
                        setResponses((prev) => ({
                          ...prev,
                          [field.field_key]: event.target.value,
                        }))
                      }
                      placeholder={field.placeholder || "Type your answer"}
                    />
                  )}

                  {normalizedFieldType === "textarea" && (
                    <Textarea
                      rows={4}
                      value={responses[field.field_key] || ""}
                      onChange={(event) =>
                        setResponses((prev) => ({
                          ...prev,
                          [field.field_key]: event.target.value,
                        }))
                      }
                      placeholder={field.placeholder || "Type your answer"}
                    />
                  )}

                  {normalizedFieldType === "number" && (
                    <Input
                      type="number"
                      value={responses[field.field_key] || ""}
                      onChange={(event) =>
                        setResponses((prev) => ({
                          ...prev,
                          [field.field_key]: event.target.value,
                        }))
                      }
                      placeholder={field.placeholder || "0"}
                    />
                  )}

                  {normalizedFieldType === "date" && (
                    <Input
                      type="date"
                      value={responses[field.field_key] || ""}
                      onChange={(event) =>
                        setResponses((prev) => ({
                          ...prev,
                          [field.field_key]: event.target.value,
                        }))
                      }
                    />
                  )}

                  {normalizedFieldType === "select" && (
                    <Select
                      value={responses[field.field_key] || ""}
                      onValueChange={(value) =>
                        setResponses((prev) => ({
                          ...prev,
                          [field.field_key]: value,
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={field.placeholder || "Select an option"}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {normalizedFieldType === "checkbox" && (
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={responses[field.field_key] === "true"}
                        onCheckedChange={(checked) =>
                          setResponses((prev) => ({
                            ...prev,
                            [field.field_key]: checked === true ? "true" : "",
                          }))
                        }
                      />
                      <span>{field.placeholder || "Yes"}</span>
                    </label>
                  )}

                  {normalizedFieldType === "multiselect" && (
                    <div className="space-y-2 border rounded-md p-3 bg-slate-50">
                      {field.options.map((option) => {
                        const checked = (
                          multiResponses[field.field_key] || []
                        ).includes(option);

                        return (
                          <label
                            key={option}
                            className="flex items-center gap-2 text-sm cursor-pointer"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(state) =>
                                updateMultiResponse(
                                  field.field_key,
                                  option,
                                  state === true,
                                )
                              }
                            />
                            <span>{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <FormError message={error} />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmittingForm}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={submitFormAndStartChat}
              disabled={isSubmittingForm}
            >
              {isSubmittingForm ? "Submitting..." : "Submit and Start Chat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

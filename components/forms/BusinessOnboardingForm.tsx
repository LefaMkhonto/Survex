"use client";

import { useState, useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { businessOnboardingSchema } from "@/validation/business-onboarding";
import { createBusiness } from "@/actions/create-business";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";

interface Category {
  id: string;
  value: string;
  label: string;
  type: string;
}

interface CategoriesByType {
  [key: string]: Category[];
}

export function BusinessOnboardingForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [currentStep, setCurrentStep] = useState(1);
  const [categories, setCategories] = useState<CategoriesByType>({});
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [headerPreview, setHeaderPreview] = useState<string | null>(null);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [logoCropSrc, setLogoCropSrc] = useState<string>("");
  const [headerCropSrc, setHeaderCropSrc] = useState<string>("");
  const [logoCropOpen, setLogoCropOpen] = useState(false);
  const [headerCropOpen, setHeaderCropOpen] = useState(false);

  const form = useForm<z.infer<typeof businessOnboardingSchema>>({
    resolver: zodResolver(businessOnboardingSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      categories: [],
      description: "",
      logo_url: "",
      header_image: "",
      city: "",
      suburb: "",
      province: "",
      delivery: false,
      conditional_delivery: false,
      deliveryFee: "",
      delivery_price_threshold: "",
      delivery_discount_percentage: "",
    },
  });

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch("/api/categories");
        const data: CategoriesByType = await response.json();
        setCategories(data);
        console.log("Categories loaded:", categories);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
        setError("Failed to load categories");
      } finally {
        setIsLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoCropSrc(reader.result as string);
        setLogoCropOpen(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleHeaderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setHeaderCropSrc(reader.result as string);
        setHeaderCropOpen(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const validateStep = async (step: number) => {
    let fieldsToValidate: (keyof z.infer<typeof businessOnboardingSchema>)[] =
      [];

    switch (step) {
      case 1:
        fieldsToValidate = ["name", "categories", "description", "city", "suburb", "province"];
        break;
      case 2:
        fieldsToValidate = ["logo_url", "header_image"];
        break;
      case 3:
        fieldsToValidate = ["delivery"];
        if (form.getValues("delivery")) {
          fieldsToValidate.push("deliveryFee");
        }
        if (form.getValues("conditional_delivery")) {
          fieldsToValidate.push(
            "delivery_price_threshold",
            "delivery_discount_percentage",
          );
        }
        break;
    }

    const result = await form.trigger(fieldsToValidate);
    return result;
  };

  const handleNext = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const isValid = await validateStep(currentStep);
    if (isValid && currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onSubmit = async (values: z.infer<typeof businessOnboardingSchema>) => {
    setError("");
    setSuccess("");

    startTransition(async () => {
      const result = await createBusiness(values);

      if (result.error) {
        setError(result.error);
      } else {
        setSuccess(result.success || "Business created successfully!");
        // Redirect to dashboard after a short delay
        setTimeout(() => {
          router.push("/dashboard");
        }, 1500);
      }
    });
  };

  const progressPercentage = (currentStep / 3) * 100;

  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      <div className="space-y-6">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-slate-700">
            <span>Step {currentStep} of 3</span>
            <span>{Math.round(progressPercentage)}%</span>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Step 1: General Information */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold">Business Information</h2>

                {/* Business Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter your business name"
                          {...field}
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormDescription>2-100 characters</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Categories Section */}
                <FormField
                  control={form.control}
                  name="categories"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Categories</FormLabel>
                      <FormDescription>
                        Select the categories that best describe your business
                      </FormDescription>

                      {isLoadingCategories ? (
                        <p>Loading categories...</p>
                      ) : (
                        <div className="grid grid-cols-2 gap-8">
                          {categories.product &&
                            categories.product.length > 0 && (
                              <div className="space-y-3">
                                <h3 className="font-semibold text-slate-900">
                                  Products
                                </h3>
                                <div className="space-y-3">
                                  {categories.product.map((cat) => {
                                    const checked =
                                      field.value?.includes(cat.value) || false;
                                    return (
                                      <div
                                        key={cat.id}
                                        className="flex items-center space-x-2"
                                      >
                                        <Checkbox
                                          id={`cat-${cat.id}`}
                                          checked={checked}
                                          onCheckedChange={(isChecked) => {
                                            const current = field.value || [];
                                            if (isChecked) {
                                              if (current.length >= 5) return;
                                              field.onChange([
                                                ...current,
                                                cat.value,
                                              ]);
                                              return;
                                            }
                                            field.onChange(
                                              current.filter(
                                                (category) =>
                                                  category !== cat.value,
                                              ),
                                            );
                                          }}
                                          disabled={
                                            isPending ||
                                            (!field.value?.includes(
                                              cat.value,
                                            ) &&
                                              (field.value?.length ?? 0) >= 5)
                                          }
                                        />
                                        <Label
                                          htmlFor={`cat-${cat.id}`}
                                          className="text-sm cursor-pointer"
                                        >
                                          {cat.label}
                                        </Label>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                          {categories.service &&
                            categories.service.length > 0 && (
                              <div className="space-y-3">
                                <h3 className="font-semibold text-slate-900">
                                  Services
                                </h3>
                                <div className="space-y-3">
                                  {categories.service.map((cat) => {
                                    const checked =
                                      field.value?.includes(cat.value) || false;
                                    return (
                                      <div
                                        key={cat.id}
                                        className="flex items-center space-x-2"
                                      >
                                        <Checkbox
                                          id={`cat-${cat.id}`}
                                          checked={checked}
                                          onCheckedChange={(isChecked) => {
                                            const current = field.value || [];
                                            if (isChecked) {
                                              if (current.length >= 5) return;
                                              field.onChange([
                                                ...current,
                                                cat.value,
                                              ]);
                                              return;
                                            }
                                            field.onChange(
                                              current.filter(
                                                (category) =>
                                                  category !== cat.value,
                                              ),
                                            );
                                          }}
                                          disabled={
                                            isPending ||
                                            (!field.value?.includes(
                                              cat.value,
                                            ) &&
                                              (field.value?.length ?? 0) >= 5)
                                          }
                                        />
                                        <Label
                                          htmlFor={`cat-${cat.id}`}
                                          className="text-sm cursor-pointer"
                                        >
                                          {cat.label}
                                        </Label>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Description */}
                {/* Category selection counter */}
                <p
                  className={`-mt-4 text-sm ${
                    (form.watch("categories")?.length ?? 0) >= 5
                      ? "text-orange-600 font-medium"
                      : "text-slate-500"
                  }`}
                >
                  {form.watch("categories")?.length ?? 0} / 5 categories
                  selected
                </p>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe your business and what you offer..."
                          {...field}
                          rows={4}
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormDescription>
                        10-500 characters describing your business
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Location */}
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-slate-900">Location <span className="text-slate-400 font-normal text-sm">(optional)</span></h3>
                    <p className="text-sm text-slate-500 mt-0.5">Helps customers know where your business is based.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="suburb"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Suburb</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g., Sandton"
                              {...field}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City / Town</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g., Johannesburg"
                              {...field}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="province"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Province</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value || ""}
                          disabled={isPending}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select a province" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {[
                              "Eastern Cape",
                              "Free State",
                              "Gauteng",
                              "KwaZulu-Natal",
                              "Limpopo",
                              "Mpumalanga",
                              "Northern Cape",
                              "North West",
                              "Western Cape",
                            ].map((p) => (
                              <SelectItem key={p} value={p}>
                                {p}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            )}

            {/* Step 2: Images */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold">Business Images</h2>

                {/* Logo Upload */}
                <FormField
                  control={form.control}
                  name="logo_url"
                  render={() => (
                    <FormItem>
                      <FormLabel>Business Logo</FormLabel>
                      <FormControl>
                        <div className="space-y-4">
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoChange}
                            disabled={isPending}
                            className="cursor-pointer"
                          />
                          {logoPreview && (
                            <div className="relative w-40 h-40 border rounded-lg overflow-hidden bg-slate-100">
                              <img
                                src={logoPreview}
                                alt="Logo preview"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Upload a square logo image (recommended 200x200px)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Header Upload */}
                <FormField
                  control={form.control}
                  name="header_image"
                  render={() => (
                    <FormItem>
                      <FormLabel>Header Image</FormLabel>
                      <FormControl>
                        <div className="space-y-4">
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={handleHeaderChange}
                            disabled={isPending}
                            className="cursor-pointer"
                          />
                          {headerPreview && (
                            <div className="relative w-full h-40 border rounded-lg overflow-hidden bg-slate-100">
                              <img
                                src={headerPreview}
                                alt="Header preview"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Upload a wide header image (recommended 1200x300px)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Step 3: Delivery Settings */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold">Delivery Settings</h2>

                {/* Delivery Yes/No */}
                <FormField
                  control={form.control}
                  name="delivery"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Does your business provide delivery?
                      </FormLabel>
                      <Select
                        onValueChange={(value) => {
                          const hasDelivery = value === "yes";
                          field.onChange(hasDelivery);

                          if (!hasDelivery) {
                            form.setValue("deliveryFee", "");
                            form.setValue("conditional_delivery", false);
                            form.setValue("delivery_price_threshold", "");
                            form.setValue("delivery_discount_percentage", "");
                          }
                        }}
                        value={field.value ? "yes" : "no"}
                        disabled={isPending}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select delivery option" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Delivery Fee - Only show if delivery is true */}
                {form.watch("delivery") && (
                  <>
                    <FormField
                      control={form.control}
                      name="deliveryFee"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Delivery Fee (R)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="e.g., 50"
                              step="0.01"
                              min="0"
                              {...field}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormDescription>
                            Base delivery fee for orders
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Conditional Delivery Checkbox */}
                    <FormField
                      control={form.control}
                      name="conditional_delivery"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                          <FormControl>
                            <Checkbox
                              checked={field.value || false}
                              onCheckedChange={(checked) => {
                                const isChecked = checked === true;
                                field.onChange(isChecked);
                                if (!isChecked) {
                                  form.setValue("delivery_price_threshold", "");
                                  form.setValue(
                                    "delivery_discount_percentage",
                                    "",
                                  );
                                }
                              }}
                              disabled={isPending}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Offer discount on delivery for orders above a
                              threshold?
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    {/* Conditional Delivery Fields - Only show if conditional_delivery is true */}
                    {form.watch("conditional_delivery") && (
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="delivery_price_threshold"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Order Threshold (R)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="e.g., 100"
                                  step="0.01"
                                  min="0"
                                  {...field}
                                  disabled={isPending}
                                />
                              </FormControl>
                              <FormDescription>
                                Orders above this amount get the discount
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="delivery_discount_percentage"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Discount Percentage (%)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="e.g., 10"
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  {...field}
                                  disabled={isPending}
                                />
                              </FormControl>
                              <FormDescription>
                                Percentage off delivery fee (0-100%)
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </>
                )}

                {error && <FormError message={error} />}
                {success && <FormSuccess message={success} />}
              </div>
            )}

            {/* Error/Success Messages */}
            {(currentStep === 1 || currentStep === 2) && (
              <>{error && <FormError message={error} />}</>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-4 mt-8">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 1 || isPending}
                className="flex-1"
              >
                Back
              </Button>

              {currentStep < 3 ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={isPending}
                  className="flex-1"
                >
                  Next
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={isPending}
                  className="flex-1"
                >
                  {isPending ? "Creating Business..." : "Complete Setup"}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </div>
      {/* Logo crop dialog (1:1 square) */}
      {logoCropSrc && (
        <ImageCropDialog
          open={logoCropOpen}
          onClose={() => setLogoCropOpen(false)}
          imageSrc={logoCropSrc}
          aspect={1}
          title="Crop Logo"
          onCropComplete={(cropped) => {
            form.setValue("logo_url", cropped);
            setLogoPreview(cropped);
          }}
        />
      )}
      {/* Header crop dialog (4:1 wide) */}
      {headerCropSrc && (
        <ImageCropDialog
          open={headerCropOpen}
          onClose={() => setHeaderCropOpen(false)}
          imageSrc={headerCropSrc}
          aspect={4}
          title="Crop Header Image"
          onCropComplete={(cropped) => {
            form.setValue("header_image", cropped);
            setHeaderPreview(cropped);
          }}
        />
      )}
    </div>
  );
}

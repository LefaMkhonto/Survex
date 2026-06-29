"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTransition, useState } from "react";
import { updateBusiness } from "@/actions/update-business";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";

const schema = z
  .object({
    name: z.string().min(2).max(100),
    categories: z.array(z.string()).min(1).max(5),
    description: z.string().min(10).max(500),
    city: z.string().max(100).optional(),
    suburb: z.string().max(100).optional(),
    province: z.string().max(100).optional(),
    delivery: z.boolean(),
    deliveryFee: z.string().optional(),
    conditional_delivery: z.boolean().optional(),
    delivery_price_threshold: z.string().optional(),
    delivery_discount_percentage: z.string().optional(),
    logo_url: z.string().optional(),
    header_image: z.string().optional(),
  })
  .refine((d) => !d.delivery || (d.deliveryFee && d.deliveryFee !== ""), {
    message: "Delivery fee required when delivery is enabled",
    path: ["deliveryFee"],
  });

type FormValues = z.infer<typeof schema>;

interface Category {
  id: string;
  value: string;
  label: string;
  type: string;
}

interface Props {
  defaultValues: FormValues;
  currentLogoUrl?: string;
  currentHeaderUrl?: string;
  categoriesByType: { product?: Category[]; service?: Category[] };
}

const PROVINCES = [
  "Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal",
  "Limpopo", "Mpumalanga", "Northern Cape", "North West", "Western Cape",
];

export default function EditBusinessForm({
  defaultValues,
  currentLogoUrl,
  currentHeaderUrl,
  categoriesByType,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [logoPreview, setLogoPreview] = useState<string | null>(currentLogoUrl ?? null);
  const [headerPreview, setHeaderPreview] = useState<string | null>(currentHeaderUrl ?? null);
  const [logoCropSrc, setLogoCropSrc] = useState("");
  const [headerCropSrc, setHeaderCropSrc] = useState("");
  const [logoCropOpen, setLogoCropOpen] = useState(false);
  const [headerCropOpen, setHeaderCropOpen] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  function onSubmit(values: FormValues) {
    setError(undefined);
    setSuccess(undefined);
    startTransition(async () => {
      const result = await updateBusiness(values);
      if (result.error) setError(result.error);
      else setSuccess(result.success);
    });
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoCropSrc(reader.result as string);
      setLogoCropOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleHeaderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setHeaderCropSrc(reader.result as string);
      setHeaderCropOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const delivery = form.watch("delivery");
  const conditionalDelivery = form.watch("conditional_delivery");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

        {/* ── Business Info ── */}
        <section className="space-y-5">
          <h3 className="font-semibold text-slate-900 border-b pb-2">Business Information</h3>

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Business Name</FormLabel>
                <FormControl>
                  <Input {...field} disabled={isPending} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea rows={4} {...field} disabled={isPending} />
                </FormControl>
                <FormDescription>10–500 characters</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="categories"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Categories</FormLabel>
                <FormDescription>Up to 5 categories</FormDescription>
                <div className="grid grid-cols-2 gap-6 pt-1">
                  {(["product", "service"] as const).map((type) =>
                    (categoriesByType[type]?.length ?? 0) > 0 ? (
                      <div key={type} className="space-y-2">
                        <p className="text-sm font-medium capitalize">{type}s</p>
                        {categoriesByType[type]!.map((cat) => {
                          const checked = field.value?.includes(cat.value) ?? false;
                          return (
                            <div key={cat.id} className="flex items-center gap-2">
                              <Checkbox
                                id={`cat-${cat.id}`}
                                checked={checked}
                                disabled={
                                  isPending ||
                                  (!checked && (field.value?.length ?? 0) >= 5)
                                }
                                onCheckedChange={(isChecked) => {
                                  const current = field.value ?? [];
                                  field.onChange(
                                    isChecked
                                      ? [...current, cat.value]
                                      : current.filter((c) => c !== cat.value),
                                  );
                                }}
                              />
                              <Label htmlFor={`cat-${cat.id}`} className="text-sm cursor-pointer">
                                {cat.label}
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                    ) : null,
                  )}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </section>

        {/* ── Location ── */}
        <section className="space-y-4">
          <h3 className="font-semibold text-slate-900 border-b pb-2">Location</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="suburb"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Suburb</FormLabel>
                  <FormControl>
                    <Input placeholder="Sandton" {...field} disabled={isPending} />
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
                    <Input placeholder="Johannesburg" {...field} disabled={isPending} />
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
                  value={field.value ?? ""}
                  disabled={isPending}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select province" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PROVINCES.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </section>

        {/* ── Images ── */}
        <section className="space-y-4">
          <h3 className="font-semibold text-slate-900 border-b pb-2">Images</h3>

          <div className="space-y-3">
            <Label>Business Logo</Label>
            {logoPreview && (
              <div className="w-24 h-24 rounded-lg overflow-hidden border bg-slate-100">
                <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
              </div>
            )}
            <Input
              type="file"
              accept="image/*"
              onChange={handleLogoChange}
              disabled={isPending}
              className="cursor-pointer max-w-xs"
            />
            <p className="text-xs text-slate-500">Leave blank to keep current logo</p>
          </div>

          <div className="space-y-3">
            <Label>Header Image</Label>
            {headerPreview && (
              <div className="w-full h-32 rounded-lg overflow-hidden border bg-slate-100 max-w-md">
                <img src={headerPreview} alt="Header" className="w-full h-full object-cover" />
              </div>
            )}
            <Input
              type="file"
              accept="image/*"
              onChange={handleHeaderChange}
              disabled={isPending}
              className="cursor-pointer max-w-xs"
            />
            <p className="text-xs text-slate-500">Leave blank to keep current header</p>
          </div>
        </section>

        {/* ── Delivery ── */}
        <section className="space-y-4">
          <h3 className="font-semibold text-slate-900 border-b pb-2">Delivery Settings</h3>

          <FormField
            control={form.control}
            name="delivery"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Do you offer delivery?</FormLabel>
                <Select
                  onValueChange={(v) => {
                    const has = v === "yes";
                    field.onChange(has);
                    if (!has) {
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
                    <SelectTrigger>
                      <SelectValue />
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

          {delivery && (
            <>
              <FormField
                control={form.control}
                name="deliveryFee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Fee (R)</FormLabel>
                    <FormControl>
                      <Input type="number" min="0" step="0.01" placeholder="50" {...field} disabled={isPending} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="conditional_delivery"
                render={({ field }) => (
                  <FormItem className="flex items-start gap-3 rounded-md border p-4">
                    <FormControl>
                      <Checkbox
                        checked={field.value ?? false}
                        onCheckedChange={(v) => {
                          field.onChange(v === true);
                          if (v !== true) {
                            form.setValue("delivery_price_threshold", "");
                            form.setValue("delivery_discount_percentage", "");
                          }
                        }}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormLabel className="font-normal cursor-pointer">
                      Offer a delivery discount for orders above a threshold
                    </FormLabel>
                  </FormItem>
                )}
              />

              {conditionalDelivery && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="delivery_price_threshold"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Order Threshold (R)</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" step="0.01" placeholder="100" {...field} disabled={isPending} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="delivery_discount_percentage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Discount (%)</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" max="100" step="0.01" placeholder="10" {...field} disabled={isPending} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </>
          )}
        </section>

        <FormError message={error} />
        <FormSuccess message={success} />

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? "Saving..." : "Save Changes"}
        </Button>
      </form>

      {/* Image crop dialogs */}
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
    </Form>
  );
}

"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { EditableServiceField } from "./ServiceFormFieldEditor";

interface ServiceFormPreviewProps {
  title: string;
  description: string;
  fields: EditableServiceField[];
}

export default function ServiceFormPreview({
  title,
  description,
  fields,
}: ServiceFormPreviewProps) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 bg-slate-50 space-y-4">
      <div>
        <h3 className="font-semibold text-lg">
          {title.trim() || "Service Inquiry Form"}
        </h3>
        <p className="text-sm text-slate-600">
          {description.trim() ||
            "Customers will complete this before chat starts."}
        </p>
      </div>

      <div className="space-y-4">
        {fields.map((field, index) => {
          const normalizedFieldType =
            field.fieldType === "toggle" ? "checkbox" : field.fieldType;

          return (
            <div
              key={field.id || `${field.fieldKey}-${index}`}
              className="space-y-2"
            >
              <label className="text-sm font-medium">
                {field.label || `Question ${index + 1}`}
                {field.required && <span className="text-red-600 ml-1">*</span>}
              </label>

              {normalizedFieldType === "text" && (
                <Input
                  placeholder={field.placeholder || "Type your answer"}
                  disabled
                />
              )}

              {normalizedFieldType === "textarea" && (
                <Textarea
                  placeholder={field.placeholder || "Type your answer"}
                  rows={3}
                  disabled
                />
              )}

              {normalizedFieldType === "number" && (
                <Input
                  type="number"
                  placeholder={field.placeholder || "0"}
                  disabled
                />
              )}

              {normalizedFieldType === "date" && <Input type="date" disabled />}

              {normalizedFieldType === "checkbox" && (
                <div className="flex items-center gap-2">
                  <Checkbox checked={false} disabled />
                  <span className="text-sm text-slate-600">
                    Customer can toggle this
                  </span>
                </div>
              )}

              {normalizedFieldType === "select" && (
                <Select disabled>
                  <SelectTrigger>
                    <SelectValue
                      placeholder={field.placeholder || "Choose an option"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(field.options || []).map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {normalizedFieldType === "multiselect" && (
                <div className="space-y-2 rounded-xl border border-slate-200 p-3 bg-white">
                  {(field.options || []).map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox checked={false} disabled />
                      <span>{option}</span>
                    </label>
                  ))}
                  {(!field.options || field.options.length === 0) && (
                    <p className="text-xs text-slate-500">
                      No options configured yet.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {fields.length === 0 && (
          <Textarea
            disabled
            value="Add fields to preview how customers will see this form."
            rows={3}
          />
        )}
      </div>
    </div>
  );
}

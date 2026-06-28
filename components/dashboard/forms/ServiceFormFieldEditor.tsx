"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

export type EditableServiceField = {
  id?: string;
  fieldKey: string;
  label: string;
  fieldType:
    | "text"
    | "textarea"
    | "select"
    | "multiselect"
    | "checkbox"
    | "toggle"
    | "number"
    | "date";
  placeholder?: string;
  options?: string[];
  required?: boolean;
  displayOrder?: number;
};

interface ServiceFormFieldEditorProps {
  field: EditableServiceField;
  index: number;
  disableRemove: boolean;
  onChange: (index: number, next: EditableServiceField) => void;
  onRemove: (index: number) => void;
}

const fieldTypeOptions: Array<EditableServiceField["fieldType"]> = [
  "text",
  "textarea",
  "select",
  "multiselect",
  "checkbox",
  "number",
  "date",
];

export default function ServiceFormFieldEditor({
  field,
  index,
  disableRemove,
  onChange,
  onRemove,
}: ServiceFormFieldEditorProps) {
  const [optionsText, setOptionsText] = useState(
    (field.options || []).join("\n"),
  );

  useEffect(() => {
    if (field.fieldType !== "select" && field.fieldType !== "multiselect") {
      return;
    }

    setOptionsText((field.options || []).join("\n"));
  }, [field.fieldType, field.options]);

  const commitOptions = () => {
    onChange(index, {
      ...field,
      options: optionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 p-4 space-y-4 bg-white">
      <div className="flex items-center justify-between">
        <h4 className="font-medium">Field {index + 1}</h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onRemove(index)}
          disabled={disableRemove}
        >
          <Trash2 className="h-4 w-4 mr-1" />
          Remove
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Label</label>
          <Input
            value={field.label}
            onChange={(event) =>
              onChange(index, {
                ...field,
                label: event.target.value,
              })
            }
            placeholder="What service do you need?"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Field Key</label>
          <Input
            value={field.fieldKey}
            onChange={(event) =>
              onChange(index, {
                ...field,
                fieldKey: event.target.value,
              })
            }
            placeholder="service_need"
          />
          <p className="text-xs text-slate-500">
            Use letters, numbers, and underscores only.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Field Type</label>
          <Select
            value={field.fieldType}
            onValueChange={(value: EditableServiceField["fieldType"]) =>
              onChange(index, {
                ...field,
                fieldType: value,
                options:
                  value === "select" || value === "multiselect"
                    ? field.options || ["Option 1"]
                    : [],
              })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select field type" />
            </SelectTrigger>
            <SelectContent>
              {fieldTypeOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Placeholder (optional)</label>
          <Input
            value={field.placeholder || ""}
            onChange={(event) =>
              onChange(index, {
                ...field,
                placeholder: event.target.value,
              })
            }
            placeholder="Type your answer"
          />
        </div>
      </div>

      {(field.fieldType === "select" || field.fieldType === "multiselect") && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Options (one per line)</label>
          <Textarea
            value={optionsText}
            onChange={(event) => setOptionsText(event.target.value)}
            onBlur={commitOptions}
            placeholder={"Small\nMedium\nLarge"}
            rows={4}
          />
          <p className="text-xs text-slate-500">
            Enter each option on a new line
          </p>
        </div>
      )}

      <div className="flex items-center gap-2">
        <Checkbox
          checked={Boolean(field.required)}
          onCheckedChange={(checked) =>
            onChange(index, {
              ...field,
              required: checked === true,
            })
          }
          id={`required-${index}`}
        />
        <label htmlFor={`required-${index}`} className="text-sm cursor-pointer">
          Required field
        </label>
      </div>
    </div>
  );
}

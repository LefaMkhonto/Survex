"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormError } from "@/components/custom/customFormError";
import { FormSuccess } from "@/components/custom/customFormSuccess";
import { Plus } from "lucide-react";
import ServiceFormFieldEditor, {
  type EditableServiceField,
} from "./ServiceFormFieldEditor";
import ServiceFormPreview from "./ServiceFormPreview";

type ServiceListingOption = {
  id: string;
  title: string;
};

type ExistingServiceForm = {
  id: string;
  sectionId: string;
  title: string;
  description: string;
  isActive: boolean;
  updatedAt: string;
  fields: EditableServiceField[];
};

interface ServiceFormBuilderSectionProps {
  serviceSections: ServiceListingOption[];
  forms: ExistingServiceForm[];
}

const EMPTY_FIELD = (index: number): EditableServiceField => ({
  fieldKey: `question_${index + 1}`,
  label: "",
  fieldType: "text",
  placeholder: "",
  options: [],
  required: false,
  displayOrder: index,
});

export default function ServiceFormBuilderSection({
  serviceSections,
  forms,
}: ServiceFormBuilderSectionProps) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<EditableServiceField[]>([
    EMPTY_FIELD(0),
  ]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!sectionId && serviceSections.length > 0) {
      setSectionId(serviceSections[0].id);
    }
  }, [sectionId, serviceSections]);

  const formBySection = useMemo(() => {
    const map = new Map<string, ExistingServiceForm>();
    forms.forEach((form) => {
      map.set(form.sectionId, form);
    });
    return map;
  }, [forms]);

  useEffect(() => {
    if (!sectionId) return;

    const existing = formBySection.get(sectionId);

    if (!existing) {
      setTitle("");
      setDescription("");
      setFields([EMPTY_FIELD(0)]);
      setError("");
      setSuccess("");
      return;
    }

    setTitle(existing.title);
    setDescription(existing.description || "");
    setFields(
      existing.fields.length
        ? existing.fields.map((field, index) => ({
            ...field,
            displayOrder: field.displayOrder ?? index,
          }))
        : [EMPTY_FIELD(0)],
    );
    setError("");
    setSuccess("");
  }, [sectionId, formBySection]);

  const selectedSection = serviceSections.find(
    (service) => service.id === sectionId,
  );
  const editingExisting = sectionId ? formBySection.get(sectionId) : null;

  const setFieldAt = (index: number, next: EditableServiceField) => {
    setFields((prev) => prev.map((field, i) => (i === index ? next : field)));
  };

  const addField = () => {
    setFields((prev) => [...prev, EMPTY_FIELD(prev.length)]);
  };

  const removeField = (index: number) => {
    setFields((prev) => {
      if (prev.length <= 1) {
        return prev;
      }
      return prev
        .filter((_, i) => i !== index)
        .map((field, idx) => ({ ...field, displayOrder: idx }));
    });
  };

  const validateBeforeSubmit = (): string | null => {
    if (!sectionId) {
      return "Please select a service section.";
    }

    if (!title.trim()) {
      return "Please enter a form title.";
    }

    if (fields.length === 0) {
      return "Add at least one field.";
    }

    const usedKeys = new Set<string>();
    for (const [index, field] of fields.entries()) {
      if (!field.label.trim()) {
        return `Field ${index + 1} needs a label.`;
      }

      if (!field.fieldKey.trim()) {
        return `Field ${index + 1} needs a field key.`;
      }

      if (!/^[a-zA-Z0-9_]+$/.test(field.fieldKey.trim())) {
        return `Field ${index + 1} key can only contain letters, numbers, and underscores.`;
      }

      const normalizedKey = field.fieldKey.trim().toLowerCase();
      if (usedKeys.has(normalizedKey)) {
        return `Duplicate field key: ${field.fieldKey}`;
      }
      usedKeys.add(normalizedKey);

      if (
        (field.fieldType === "select" || field.fieldType === "multiselect") &&
        (!field.options || field.options.length === 0)
      ) {
        return `Field ${index + 1} requires at least one option.`;
      }
    }

    return null;
  };

  const onSave = async () => {
    setError("");
    setSuccess("");

    const validationError = validateBeforeSubmit();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch("/api/service/forms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sectionId,
          title: title.trim(),
          description: description.trim(),
          fields: fields.map((field, index) => ({
            id: field.id,
            fieldKey: field.fieldKey.trim(),
            label: field.label.trim(),
            fieldType: field.fieldType,
            placeholder: (field.placeholder || "").trim(),
            options: (field.options || [])
              .map((option) => option.trim())
              .filter(Boolean),
            required: Boolean(field.required),
            displayOrder: index,
          })),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "Failed to save form.");
        return;
      }

      setSuccess(payload.success || "Form saved.");
      router.refresh();
    } catch (saveError) {
      setError("Failed to save form.");
    } finally {
      setIsSaving(false);
    }
  };

  if (serviceSections.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-2">
          Build Service Request Form
        </h2>
        <p className="text-slate-600 text-sm">
          You need at least one service section before you can create a custom
          pre-chat form.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-1">
          Build Service Request Form
        </h2>
        <p className="text-sm text-slate-600">
          Customers will complete this form before a service chat starts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Service Section</label>
          <Select value={sectionId} onValueChange={setSectionId}>
            <SelectTrigger>
              <SelectValue placeholder="Select section" />
            </SelectTrigger>
            <SelectContent>
              {serviceSections.map((service) => (
                <SelectItem key={service.id} value={service.id}>
                  {service.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-500">
            {editingExisting
              ? "An existing form was loaded for this section."
              : "No saved form yet for this section. Build one below."}
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Form Title</label>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Service Request Details"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Description (optional)</label>
        <Textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Help us understand your request before we start chatting."
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Form Fields</h3>
          <Button type="button" variant="outline" size="sm" onClick={addField}>
            <Plus className="h-4 w-4 mr-1" />
            Add Field
          </Button>
        </div>

        {fields.map((field, index) => (
          <ServiceFormFieldEditor
            key={field.id || `${field.fieldKey}-${index}`}
            field={field}
            index={index}
            disableRemove={fields.length <= 1}
            onChange={setFieldAt}
            onRemove={removeField}
          />
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="font-medium">Preview</h3>
        <ServiceFormPreview
          title={title}
          description={description}
          fields={fields}
        />
      </div>

      <FormError message={error} />
      <FormSuccess message={success} />

      <div className="flex items-center gap-3">
        <Button
          type="button"
          onClick={onSave}
          disabled={isSaving || !selectedSection}
        >
          {isSaving
            ? "Saving..."
            : editingExisting
              ? "Update Form"
              : "Save Form"}
        </Button>
        <p className="text-xs text-slate-500">
          {selectedSection
            ? `This form applies to: ${selectedSection.title}`
            : "Select a service section to continue."}
        </p>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, ClipboardList, Plus } from "lucide-react";
import { FormError } from "@/components/custom/customFormError";
import ServiceFormFieldEditor, {
  type EditableServiceField,
} from "@/components/dashboard/forms/ServiceFormFieldEditor";

interface SectionIntakeFormSetupProps {
  sectionId: string;
  onFormReady: (ready: boolean) => void;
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

export default function SectionIntakeFormSetup({
  sectionId,
  onFormReady,
}: SectionIntakeFormSetupProps) {
  const [loading, setLoading] = useState(true);
  const [formExists, setFormExists] = useState(false);
  const [formTitle, setFormTitle] = useState("Service Request Details");
  const [fields, setFields] = useState<EditableServiceField[]>([EMPTY_FIELD(0)]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!sectionId) return;

    setLoading(true);
    fetch(`/api/service/forms?sectionId=${sectionId}`)
      .then((res) => res.json())
      .then((data) => {
        const exists = Boolean(data.form);
        setFormExists(exists);
        onFormReady(exists);
      })
      .catch(() => {
        setFormExists(false);
        onFormReady(false);
      })
      .finally(() => setLoading(false));
  }, [sectionId]);

  const setFieldAt = (index: number, next: EditableServiceField) => {
    setFields((prev) => prev.map((f, i) => (i === index ? next : f)));
  };

  const addField = () => {
    setFields((prev) => [...prev, EMPTY_FIELD(prev.length)]);
  };

  const removeField = (index: number) => {
    setFields((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((_, i) => i !== index)
        .map((f, idx) => ({ ...f, displayOrder: idx }));
    });
  };

  const validate = (): string | null => {
    if (!formTitle.trim()) return "Please enter a form title.";
    if (fields.length === 0) return "Add at least one field.";

    const usedKeys = new Set<string>();
    for (const [i, field] of fields.entries()) {
      if (!field.label.trim()) return `Field ${i + 1} needs a label.`;
      if (!field.fieldKey.trim()) return `Field ${i + 1} needs a field key.`;
      if (!/^[a-zA-Z0-9_]+$/.test(field.fieldKey.trim()))
        return `Field ${i + 1} key can only contain letters, numbers, and underscores.`;
      const key = field.fieldKey.trim().toLowerCase();
      if (usedKeys.has(key)) return `Duplicate field key: ${field.fieldKey}`;
      usedKeys.add(key);
      if (
        (field.fieldType === "select" || field.fieldType === "multiselect") &&
        (!field.options || field.options.length === 0)
      )
        return `Field ${i + 1} requires at least one option.`;
    }
    return null;
  };

  const saveForm = async () => {
    setError("");
    const err = validate();
    if (err) {
      setError(err);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/service/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId,
          title: formTitle.trim(),
          description: "",
          fields: fields.map((f, i) => ({
            id: f.id,
            fieldKey: f.fieldKey.trim(),
            label: f.label.trim(),
            fieldType: f.fieldType,
            placeholder: (f.placeholder || "").trim(),
            options: (f.options || []).map((o) => o.trim()).filter(Boolean),
            required: Boolean(f.required),
            displayOrder: i,
          })),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Failed to save form.");
        return;
      }

      setFormExists(true);
      onFormReady(true);
    } catch {
      setError("Failed to save form.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 animate-pulse">
        Checking for an existing intake form…
      </div>
    );
  }

  if (formExists) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-emerald-800">
            Intake form already set up for this section
          </p>
          <p className="text-xs text-emerald-700 mt-0.5">
            Buyers will complete this form before messaging you.{" "}
            <a
              href="/dashboard/forms"
              className="underline font-medium"
              target="_blank"
              rel="noreferrer"
            >
              Edit form
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5 space-y-5">
      <div className="flex items-start gap-3">
        <ClipboardList className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-900">
            Intake form required
          </p>
          <p className="text-xs text-amber-800 mt-0.5">
            Every service section needs an intake form. Buyers will fill this in
            before the first message so you always have the details you need to
            quote accurately.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Form Title *</label>
        <Input
          value={formTitle}
          onChange={(e) => setFormTitle(e.target.value)}
          placeholder="Service Request Details"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-medium">Fields *</h4>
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

      {error && <FormError message={error} />}

      <Button type="button" onClick={saveForm} disabled={saving}>
        {saving ? "Saving form…" : "Save Intake Form"}
      </Button>
    </div>
  );
}

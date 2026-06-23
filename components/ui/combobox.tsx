"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface Subcategory {
  id: string;
  value: string;
  label: string;
  category_id?: string | null;
  category_label?: string | null;
}

interface SubcategoryComboboxProps {
  subcategories: Subcategory[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}

export function SubcategoryCombobox({
  subcategories,
  value,
  onChange,
  disabled,
  invalid,
}: SubcategoryComboboxProps) {
  const [open, setOpen] = useState(false);

  const selected = subcategories.find((s) => s.value === value);
  const displayLabel =
    selected?.label ?? (value === "other" ? "Other (not listed)" : "");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal",
            !value && "text-muted-foreground",
            invalid && "border-destructive",
          )}
        >
          {value ? displayLabel : "Select a subcategory"}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0"
        style={{ width: "var(--radix-popover-trigger-width)" }}
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search subcategories..." />
          <CommandList>
            {/* "Other" appears only when no results match the search query */}
            <CommandEmpty>
              <div className="flex flex-col items-start px-1 py-0.5">
                <p className="px-2 py-1 text-sm text-muted-foreground">
                  No subcategory found.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onChange("other");
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                >
                  <Check
                    className={cn(
                      "h-4 w-4",
                      value === "other" ? "opacity-100" : "opacity-0",
                    )}
                  />
                  Other (not listed)
                </button>
              </div>
            </CommandEmpty>
            <CommandGroup>
              {subcategories.map((sub) => (
                <CommandItem
                  key={sub.id}
                  value={sub.label}
                  onSelect={() => {
                    onChange(sub.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === sub.value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {sub.label}
                  {sub.category_label && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      ({sub.category_label})
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

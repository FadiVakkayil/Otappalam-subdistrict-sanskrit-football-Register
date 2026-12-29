"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, School } from "lucide-react";
import { cn } from "@/lib/utils";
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
import { ML_COPY } from "@/lib/constants/malayalam";

export interface SchoolOption {
  id: string;
  name: string;
}

export function SchoolCombobox({
  schools,
  value,
  onSelect,
  disabled,
  invalid,
}: {
  schools: SchoolOption[];
  value: string;
  onSelect: (school: SchoolOption) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = schools.find((s) => s.id === value);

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
            "h-12 w-full justify-between px-3.5 text-left font-normal",
            !selected && "text-ink-muted",
            invalid && "border-error focus-visible:ring-error/20"
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5 truncate">
            <School
              className="h-4 w-4 shrink-0 text-brand-primary"
              aria-hidden="true"
            />
            <span className="truncate font-medium">
              {selected ? selected.name : "Select your school..."}
            </span>
          </span>
          <ChevronsUpDown
            className="ml-2 h-4 w-4 shrink-0 text-ink-muted"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="p-0">
        <Command>
          <CommandInput placeholder={ML_COPY.schoolSearchPlaceholder} />
          <CommandList>
            <CommandEmpty className="font-ml">{ML_COPY.schoolEmpty}</CommandEmpty>
            <CommandGroup>
              {schools.map((school) => (
                <CommandItem
                  key={school.id}
                  value={school.name}
                  onSelect={() => {
                    onSelect(school);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "h-4 w-4 shrink-0 text-brand-primary",
                      value === school.id ? "opacity-100" : "opacity-0"
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{school.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

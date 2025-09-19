
"use client"

import * as React from "react"
import { Check, ChevronsUpDown, PlusCircle } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface ComboboxOption {
  value: string;
  label: string;
}

interface ComboboxProps {
  options: ComboboxOption[];
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  onAddNew?: (newEntityName: string) => void;
  addNewLabel?: string;
}

export function Combobox({ 
  options, 
  value, 
  onChange, 
  placeholder = "Select option...",
  searchPlaceholder = "Search...",
  emptyText = "No options found.",
  onAddNew,
  addNewLabel = "Añadir nuevo",
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");

  const selectedOption = React.useMemo(() => 
    options.find((option) => option.value === value),
    [options, value]
  );
  
  const handleAddNew = () => {
    if (onAddNew && searchTerm) {
      onAddNew(searchTerm);
      setSearchTerm("");
      setOpen(false);
    }
  }

  // Determine if the "Add New" button should be shown.
  // It should appear if a search term is entered and doesn't match any option,
  // or if the options list is empty and the user starts typing.
  const showAddNew = onAddNew && searchTerm;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          {selectedOption ? selectedOption.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command>
          <CommandInput 
            placeholder={searchPlaceholder} 
            value={searchTerm}
            onValueChange={setSearchTerm}
          />
          <CommandList>
            <CommandEmpty>
                <div className="text-center text-sm p-4 text-muted-foreground">
                    {emptyText}
                    {showAddNew && (
                        <Button variant="link" onClick={handleAddNew} className="text-sm p-1 h-auto mt-2">
                            <PlusCircle className="mr-2 h-4 w-4" />
                            {addNewLabel} "{searchTerm}"
                        </Button>
                    )}
                </div>
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label} // Search by label
                  onSelect={() => {
                    onChange(option.value === value ? "" : option.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

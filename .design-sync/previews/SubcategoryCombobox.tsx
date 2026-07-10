import { useState } from "react"
import { SubcategoryCombobox } from "@/components/ui/combobox"

const subcategories = [
  { id: "1", value: "ceramics", label: "Ceramics & Pottery", category_label: "Crafts" },
  { id: "2", value: "baking", label: "Baking & Pastries", category_label: "Food" },
  { id: "3", value: "gardening", label: "Gardening Services", category_label: "Home" },
]

export function Default() {
  const [value, setValue] = useState("ceramics")
  return (
    <div className="w-72">
      <SubcategoryCombobox
        subcategories={subcategories}
        value={value}
        onChange={setValue}
      />
    </div>
  )
}

export function Empty() {
  const [value, setValue] = useState("")
  return (
    <div className="w-72">
      <SubcategoryCombobox
        subcategories={subcategories}
        value={value}
        onChange={setValue}
      />
    </div>
  )
}

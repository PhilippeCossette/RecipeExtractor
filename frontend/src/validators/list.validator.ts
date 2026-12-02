import { z } from "zod";
import { LIST_COLOR_VALUES } from "@/components/lists/listColors";

// Same rules as the API (validators/list.validator.js).
export const ListFormSchema = z.object({
  name: z.string().trim().min(1, "Give the list a name").max(50, "At most 50 characters"),
  description: z.string().trim().max(300, "At most 300 characters"),
  color: z.enum(LIST_COLOR_VALUES, "Pick a colour"),
});

export type ListFormValues = z.infer<typeof ListFormSchema>;

import { z } from "zod";

export const listingSearchSchema = z.object({
  q: z.string().optional(),
  sort: z.string().optional(),
  brand: z.array(z.string()).optional(),
  cat: z.array(z.string()).optional(),
  size: z.array(z.string()).optional(),
  color: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  stock: z.boolean().optional(),
});
export type ListingSearch = z.infer<typeof listingSearchSchema>;

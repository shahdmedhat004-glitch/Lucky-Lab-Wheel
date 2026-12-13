import { z } from "zod";

export const nameSchema = z.string().trim().min(1).max(100);
export const egyptianPhoneSchema = z
  .string()
  .trim()
  .regex(/^01[0125][0-9]{8}$/, "Enter 11 digits starting with 010, 011, 012 or 015.");

export const playerSchema = z.object({
  name: nameSchema,
  phone: egyptianPhoneSchema,
});

export function isValidPlayerName(value: string): boolean {
  return nameSchema.safeParse(value).success;
}

export function isValidEgyptianPhone(value: string): boolean {
  return egyptianPhoneSchema.safeParse(value).success;
}

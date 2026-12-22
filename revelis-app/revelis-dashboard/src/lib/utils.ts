import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Indian-format thousands separators, e.g. 1,23,456. */
export const num = (n: number) => new Intl.NumberFormat("en-IN").format(n);

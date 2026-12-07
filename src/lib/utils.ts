import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export class NotImplementedError extends Error {
  constructor(featureName: string, plannedNote = "Scheduled for a subsequent PromptX AI update.") {
    super(`${featureName} is not implemented yet. ${plannedNote}`);
    this.name = "NotImplementedError";
  }
}

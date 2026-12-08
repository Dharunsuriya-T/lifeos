import { createContext } from "react";

export type ToastType = "success" | "error" | "info";

export interface FeedbackContextType {
  showToast: (message: string, type?: ToastType) => void;
  showConfirm: (message: string, onConfirm: () => void, onCancel?: () => void) => void;
}

export const FeedbackContext = createContext<FeedbackContextType | undefined>(undefined);

import React, { useState, useCallback, useEffect } from "react";
import { FeedbackContext, type ToastType } from "./feedbackContext";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ConfirmOptions {
  message: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const showConfirm = useCallback((message: string, onConfirm: () => void, onCancel?: () => void) => {
    setConfirmState({
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmState(null);
      },
      onCancel: () => {
        if (onCancel) onCancel();
        setConfirmState(null);
      },
    });
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        confirmState.onCancel?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmState]);

  return (
    <FeedbackContext.Provider value={{ showToast, showConfirm }}>
      {children}

      {/* Floating Toast Stack */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast-card toast-${toast.type}`}>
            <span className="toast-icon">
              {toast.type === "success" && "✓"}
              {toast.type === "error" && "✕"}
              {toast.type === "info" && "ℹ"}
            </span>
            <span className="toast-message">{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Confirmation Modal */}
      {confirmState && (
        <div
          className="modal-overlay confirm-modal-overlay"
          onClick={() => confirmState.onCancel?.()}
        >
          <div
            className="modal-content confirm-modal-content"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Action"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="confirm-modal-title">Confirm Action</h3>
            <p className="confirm-modal-message">{confirmState.message}</p>
            <div className="confirm-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={confirmState.onCancel}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmState.onConfirm}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

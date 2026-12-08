import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RegisterPage from "./RegisterPage";
import * as authApi from "../api/authApi";
import { AxiosError } from "axios";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("@react-oauth/google", () => ({
  GoogleLogin: ({ onSuccess, onError }: { onSuccess: (res: { credential?: string }) => void; onError: () => void }) => (
    <div>
      <button
        type="button"
        data-testid="mock-google-success"
        onClick={() => onSuccess({ credential: "eyJhbGciOiJSUzI1NiJ9.eyJlbWFpbCI6ImF0dGFja2VyQGdtYWlsLmNvbSJ9.sig" })}
      >
        Google Register
      </button>
      <button
        type="button"
        data-testid="mock-google-empty"
        onClick={() => onSuccess({})}
      >
        Google Empty
      </button>
      <button type="button" data-testid="mock-google-error" onClick={onError}>
        Google Error
      </button>
    </div>
  ),
}));

describe("RegisterPage Google OAuth security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("stores backend-issued tokens on valid Google authentication", async () => {
    vi.spyOn(authApi, "googleLogin").mockResolvedValue({
      accessToken: "real-jwt-access",
      refreshToken: "real-opaque-refresh",
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("mock-google-success"));

    await waitFor(() => {
      expect(localStorage.getItem("accessToken")).toBe("real-jwt-access");
      expect(localStorage.getItem("refreshToken")).toBe("real-opaque-refresh");
    });
  });

  it("never creates fake offline tokens when backend /auth/google rejects credential", async () => {
    const axiosErr = new AxiosError("Unauthorized", "401", undefined, {}, {
      status: 401,
      statusText: "Unauthorized",
      headers: {},
      config: {} as never,
      data: { message: "Invalid Google ID token" },
    });
    vi.spyOn(authApi, "googleLogin").mockRejectedValue(axiosErr);
    const registerSpy = vi.spyOn(authApi, "register");
    const loginSpy = vi.spyOn(authApi, "login");

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("mock-google-success"));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid Google ID token");
    });

    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
    expect(registerSpy).not.toHaveBeenCalled();
    expect(loginSpy).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("never creates fake offline session when backend is unavailable", async () => {
    const networkErr = new AxiosError("Network Error", "ERR_NETWORK", undefined, {});
    vi.spyOn(authApi, "googleLogin").mockRejectedValue(networkErr);

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("mock-google-success"));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Cannot reach the authentication server");
    });

    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
  });

  it("rejects empty Google credential without calling backend", async () => {
    const googleSpy = vi.spyOn(authApi, "googleLogin");

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("mock-google-empty"));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Google did not return a valid credential");
    });
    expect(googleSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem("accessToken")).toBeNull();
  });

  it("preserves normal email/password registration", async () => {
    const regSpy = vi.spyOn(authApi, "register").mockResolvedValue({
      id: "123",
      email: "user@example.com",
      firstName: "Jane",
      lastName: "Doe",
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText("John"), { target: { value: "Jane" } });
    fireEvent.change(screen.getByPlaceholderText("Doe"), { target: { value: "Doe" } });
    fireEvent.change(screen.getByPlaceholderText("john@example.com"), { target: { value: "user@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: "Password123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledWith({
        firstName: "Jane",
        lastName: "Doe",
        email: "user@example.com",
        password: "Password123!",
      });
    });
  });
});

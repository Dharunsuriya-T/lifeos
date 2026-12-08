import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import api from "./axios";
import { getAccessToken, getRefreshToken, saveTokens } from "../utils/auth";

describe("Frontend axios refresh-token rotation interceptor", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("rotates and persists both accessToken and new refreshToken on 401", async () => {
    saveTokens("expired-access", "old-refresh");

    let callCount = 0;
    api.defaults.adapter = async (config) => {
      callCount++;
      if (callCount === 1) {
        return Promise.reject({
          config,
          response: { status: 401, data: { message: "Expired" } },
        });
      }
      expect(config.headers.Authorization).toBe("Bearer new-access");
      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const postSpy = vi.spyOn(axios, "post").mockResolvedValue({
      data: { accessToken: "new-access", refreshToken: "rotated-refresh" },
    });

    const res = await api.get("/users/me");
    expect(res.data).toEqual({ ok: true });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBe("new-access");
    expect(getRefreshToken()).toBe("rotated-refresh");
  });

  it("clears tokens when refresh fails", async () => {
    saveTokens("expired-access", "revoked-refresh");

    api.defaults.adapter = async (config) =>
      Promise.reject({
        config,
        response: { status: 401 },
      });

    vi.spyOn(axios, "post").mockRejectedValue(new Error("401 Unauthorized"));

    await expect(api.get("/users/me")).rejects.toThrow();
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });
});

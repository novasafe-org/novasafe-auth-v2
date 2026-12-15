import { apiFetch } from "../http";

const PREFIX = "/api/v1/settings";

export interface DeviceLoginAlertStatusResponse {
  success: boolean;
  status?: "pending" | "confirmed" | "rejected" | string;
  deviceKey?: string;
  deviceName?: string;
  platform?: string;
  message?: string;
}

export const settingsApi = {
  setLoginPassword(newPassword: string, token: string) {
    return apiFetch<{ success: boolean; message?: string }>(`${PREFIX}/set-login-password`, {
      method: "POST",
      body: { newPassword },
      token,
    });
  },

  /** Device B polls this while waiting for It’s me / Not me (allows revoked sessions). */
  getDeviceLoginAlertStatus(alertId: string, token: string) {
    return apiFetch<DeviceLoginAlertStatusResponse>(
      `${PREFIX}/devices/alerts/${encodeURIComponent(alertId)}/status`,
      {
        method: "GET",
        token,
      },
    );
  },

  requestDeviceLoginOtp(alertId: string, token: string) {
    return apiFetch<{ success: boolean; message?: string; destinationHint?: string }>(
      `${PREFIX}/devices/alerts/${encodeURIComponent(alertId)}/request-otp`,
      {
        method: "POST",
        body: {},
        token,
      },
    );
  },

  verifyDeviceLoginOtp(alertId: string, otp: string, token: string) {
    return apiFetch<{
      success: boolean;
      status?: string;
      message?: string;
    }>(`${PREFIX}/devices/alerts/${encodeURIComponent(alertId)}/verify-otp`, {
      method: "POST",
      body: { otp },
      token,
    });
  },
};

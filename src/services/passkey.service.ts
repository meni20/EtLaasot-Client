import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { createServerAxiosInstance } from "../config/axiosInstance";

export interface PasskeyCredentialSummary {
  id: string;
  label: string;
  deviceType: "singleDevice" | "multiDevice";
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

const api = createServerAxiosInstance("/auth/passkeys");
const HINTS_KEY = "passkey-login-hints";
function hints(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(HINTS_KEY) ?? "[]");
    return Array.isArray(value)
      ? value
          .filter((item): item is string => typeof item === "string")
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
}
function rememberHint(hint?: string) {
  if (!hint) return;
  try {
    localStorage.setItem(
      HINTS_KEY,
      JSON.stringify(
        [hint, ...hints().filter((item) => item !== hint)].slice(0, 10),
      ),
    );
  } catch {
    /* Password login remains available when storage is disabled. */
  }
}

export const passkeysSupported = () =>
  import.meta.env.VITE_WEBAUTHN_ENABLED === "true" &&
  typeof window !== "undefined" &&
  window.isSecureContext &&
  typeof window.PublicKeyCredential !== "undefined" &&
  typeof navigator.credentials?.create === "function" &&
  typeof navigator.credentials?.get === "function";

export const passkeyService = {
  async list() {
    const result = (
      await api.get<{
        enabled: boolean;
        credentials: PasskeyCredentialSummary[];
        loginHint?: string;
      }>("")
    ).data;
    rememberHint(result.loginHint);
    return result;
  },
  async visibleFor(identifier: string) {
    if (!passkeysSupported() || !hints().length) return false;
    const { data } = await api.post<{ available: boolean }>("/visibility", {
      identifier,
      hints: hints(),
    });
    return data.available === true;
  },

  async register(label?: string) {
    const { data } = await api.post<{
      challengeId: string;
      options: PublicKeyCredentialCreationOptionsJSON;
    }>("/registration/options");
    const response = await startRegistration({ optionsJSON: data.options });
    const result = (
      await api.post<{
        verified: boolean;
        credentialId: string;
        loginHint?: string;
      }>("/registration/verify", {
        challengeId: data.challengeId,
        response,
        label,
      })
    ).data;
    rememberHint(result.loginHint);
    return result;
  },

  async authenticate(identifier?: string) {
    const { data } = await api.post<{
      challengeId: string;
      options: PublicKeyCredentialRequestOptionsJSON;
    }>(
      identifier === undefined ? "/discoverable/options" : "/authentication/options",
      identifier === undefined ? {} : { identifier, hints: hints() },
    );
    const response = await startAuthentication({ optionsJSON: data.options });
    return (
      await api.post<{ token?: string }>("/authentication/verify", {
        challengeId: data.challengeId,
        response,
      })
    ).data;
  },

  async remove(credentialId: string) {
    await api.delete(`/${encodeURIComponent(credentialId)}`);
  },
};

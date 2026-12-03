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

export const passkeysSupported = () =>
  import.meta.env.VITE_WEBAUTHN_ENABLED === "true" &&
  typeof window !== "undefined" &&
  window.isSecureContext &&
  typeof window.PublicKeyCredential !== "undefined" &&
  typeof navigator.credentials?.create === "function" &&
  typeof navigator.credentials?.get === "function";

export const passkeyService = {
  async list() {
    return (
      await api.get<{
        enabled: boolean;
        credentials: PasskeyCredentialSummary[];
      }>("")
    ).data;
  },

  async register(label?: string) {
    const { data } = await api.post<{
      challengeId: string;
      options: PublicKeyCredentialCreationOptionsJSON;
    }>("/registration/options");
    const response = await startRegistration({ optionsJSON: data.options });
    return (
      await api.post<{ verified: boolean; credentialId: string }>(
        "/registration/verify",
        { challengeId: data.challengeId, response, label },
      )
    ).data;
  },

  async authenticate(identifier: string) {
    const { data } = await api.post<{
      challengeId: string;
      options: PublicKeyCredentialRequestOptionsJSON;
    }>("/authentication/options", { identifier });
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

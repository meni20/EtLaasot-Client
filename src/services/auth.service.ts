import type { AxiosInstance } from "axios";
import { createServerAxiosInstance } from "../config/axiosInstance";
import { passkeyService } from "./passkey.service";

export class AuthService {
  private api: AxiosInstance;

  constructor() {
    this.api = createServerAxiosInstance("/auth");
  }

  public async login(identifier: string, password: string) {
    const res = await this.api.post('/login', {
      identifier,
      password,
    });

    return res.data;
  }

  public async loginWithPasskey(identifier?: string) {
    return passkeyService.authenticate(identifier);
  }

  public async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const res = await this.api.patch('/change-password', payload);

    return res.data;
  }

  public async getMe() {
    const res = await this.api.get('/me');

    return res.data;
  }

  public async logout() {
    const res = await this.api.post('/logout');
    return res.data;
  }
}

const authService = new AuthService();
export default authService;

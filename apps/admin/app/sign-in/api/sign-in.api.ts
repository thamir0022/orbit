import { httpClient } from "@/lib/http";
import type { SignInFormData } from "../schema/sign-in.schema";

export async function signInApi(data: SignInFormData): Promise<void> {
  await httpClient.post("/auth/sign-in", data, { skipAuthHandling: true });
}

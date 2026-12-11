"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toApiError } from "@orbit/http-client";
import { Button } from "@orbit/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@orbit/ui/components/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@orbit/ui/components/field";
import { Input } from "@orbit/ui/components/input";
import { useSignInMutation } from "./api/use-sign-in-mutation";
import { signInSchema, type SignInFormData } from "./schema/sign-in.schema";
import OrbitLogo from "@/components/orbit-logo";

/** Signs an admin in and displays validation or request errors in the form. */
export default function AdminSignInPage() {
  const router = useRouter();
  const signIn = useSignInMutation();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  function submit(values: SignInFormData) {
    signIn.mutate(values, {
      onSuccess: () => router.replace("/dashboard"),
      onError: (cause) => {
        const error = toApiError(cause);
        if (error.type !== "CANCELED")
          setError("root", { message: error.message });
      },
    });
  }

  return (
    <form
      className="w-full max-w-sm px-4"
      aria-labelledby="sign-in-description"
      aria-busy={signIn.isPending}
      onSubmit={handleSubmit(submit)}
      noValidate
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex justify-center">
            <OrbitLogo className="" size="small" variant="brand_name" />
          </CardTitle>
          <CardDescription
            id="sign-in-description"
            className="sm:text-sm md:text-base lg:text-lg text-center"
          >
            Administator sign in
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="sign-in-email">Email</FieldLabel>
              <Input
                {...register("email")}
                id="sign-in-email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={!!errors.email}
                aria-describedby={
                  errors.email ? "sign-in-email-error" : undefined
                }
              />
              <FieldError id="sign-in-email-error">
                {errors.email?.message}
              </FieldError>
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="sign-in-password">Password</FieldLabel>
              <Input
                {...register("password")}
                id="sign-in-password"
                type="password"
                autoComplete="current-password"
                required
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "sign-in-password-error" : undefined
                }
              />
              <FieldError id="sign-in-password-error">
                {errors.password?.message}
              </FieldError>
            </Field>
            <FieldError>{errors.root?.message}</FieldError>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={signIn.isPending}
            onClick={() => reset()}
          >
            Reset
          </Button>
          <Button type="submit" disabled={signIn.isPending}>
            {signIn.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

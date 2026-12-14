import { headers } from "next/headers";
import { Suspense } from "react";
import { SkeletonBlock } from "@/components/account/ui";
import SignUpClient from "./sign-up-client";

async function getAppOrigin() {
  const requestHeaders = await headers();
  const explicitOrigin = requestHeaders.get("origin");
  if (explicitOrigin) {
    return explicitOrigin;
  }
  const proto = requestHeaders.get("x-forwarded-proto") ?? "http";
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3005";
  return `${proto}://${host}`;
}

export default async function SignUpPage() {
  const appOrigin = await getAppOrigin();
  return (
    <Suspense fallback={<main className="auth-page"><section className="auth-card"><SkeletonBlock rows={5} /></section></main>}>
      <SignUpClient appOrigin={appOrigin} />
    </Suspense>
  );
}

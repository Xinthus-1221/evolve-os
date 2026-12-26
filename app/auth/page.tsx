import type { Metadata } from "next";
import { AuthPanel } from "@/features/auth/auth-panel";

export const metadata: Metadata = {
  title: "Account",
};

export default function AuthPage() {
  return (
    <div className="py-6 sm:py-10">
      <AuthPanel />
    </div>
  );
}

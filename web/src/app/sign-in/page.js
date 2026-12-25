import SignIn from "@/components/home/SignIn";
import { Bar } from "@/components/Brand";

export const metadata = { title: "Sign in or sign up", description: "Keep a private copy of your move-in photos and papers.", robots: { index: false } };

export default function SignInPage() {
  return (
    <div className="sheet" data-scene="signin">
      <Bar here="signin" />
      <SignIn />
    </div>
  );
}

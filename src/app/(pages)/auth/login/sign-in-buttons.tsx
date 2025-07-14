import LoginForm from '@/components/auth/login-form';

interface SignInButtonsProps {
  providers: Record<string, unknown>;
  callbackUrl?: string;
}

export default function SignInButtons({
  callbackUrl = '/',
}: SignInButtonsProps) {
  return <LoginForm callbackUrl={callbackUrl} />;
}

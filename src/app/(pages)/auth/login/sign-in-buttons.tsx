import LoginForm from '@/components/auth/login-form';

interface SignInButtonsProps {
  providers: Record<string, any>;
  callbackUrl?: string;
}

export default function SignInButtons({
  providers,
  callbackUrl = '/',
}: SignInButtonsProps) {
  return <LoginForm callbackUrl={callbackUrl} />;
}

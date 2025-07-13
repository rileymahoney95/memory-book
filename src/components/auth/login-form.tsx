'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { Eye, EyeOff, Mail, Lock, AlertCircle, RefreshCw } from 'lucide-react';
import { validateEmailFormat, sanitizeEmail } from '@/lib/auth/password-utils';

interface LoginFormProps {
  callbackUrl?: string;
}

interface FormData {
  email: string;
  password: string;
}

interface FormErrors {
  email?: string;
  password?: string;
  general?: string;
}

export default function LoginForm({ callbackUrl = '/' }: LoginFormProps) {
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmittingOAuth, setIsSubmittingOAuth] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Email validation
    const sanitizedEmail = sanitizeEmail(formData.email);
    if (!sanitizedEmail) {
      newErrors.email = 'Email is required';
    } else if (!validateEmailFormat(sanitizedEmail)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = 'Password is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear field-specific errors when user types
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }

    // Clear general error
    if (errors.general) {
      setErrors((prev) => ({ ...prev, general: undefined }));
    }

    // Clear verification state when user changes email
    if (field === 'email' && needsVerification) {
      setNeedsVerification(false);
      setVerificationMessage('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setErrors({});
    setNeedsVerification(false);
    setVerificationMessage('');

    try {
      const result = await signIn('credentials', {
        email: sanitizeEmail(formData.email),
        password: formData.password,
        redirect: false,
      });

      if (result?.error) {
        // Handle specific authentication errors
        if (result.error === 'CredentialsSignin') {
          // This is a generic error from NextAuth for failed credentials
          // The actual error details are not exposed for security reasons
          setErrors({
            general:
              'Invalid email or password. Please check your credentials and try again.',
          });

          // Check if this might be an email verification issue
          setNeedsVerification(true);
        } else {
          setErrors({
            general: 'Sign in failed. Please try again.',
          });
        }
      } else if (result?.ok) {
        // Successful sign in - NextAuth will handle the redirect
        window.location.href = result.url || callbackUrl;
      } else {
        setErrors({
          general: 'An unexpected error occurred. Please try again.',
        });
      }
    } catch (error) {
      setErrors({
        general: 'Network error. Please check your connection and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!formData.email) {
      setVerificationMessage('Please enter your email address first.');
      return;
    }

    setIsResendingVerification(true);
    setVerificationMessage('');

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: sanitizeEmail(formData.email) }),
      });

      const data = await response.json();

      if (data.success) {
        setVerificationMessage(
          'Verification email sent! Please check your inbox and spam folder.'
        );
      } else {
        if (data.error === 'already_verified') {
          setVerificationMessage(
            'Your email is already verified. Try signing in again.'
          );
          setNeedsVerification(false);
        } else if (data.error === 'cooldown_active') {
          const minutes = Math.ceil((data.cooldownRemaining || 600) / 60);
          setVerificationMessage(
            `Please wait ${minutes} minutes before requesting another verification email.`
          );
        } else {
          setVerificationMessage(
            data.message ||
              'Failed to send verification email. Please try again.'
          );
        }
      }
    } catch (error) {
      setVerificationMessage(
        'Failed to send verification email. Please try again.'
      );
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmittingOAuth(true);
    try {
      await signIn('google', {
        callbackUrl,
      });
    } catch (error) {
      setErrors({ general: 'Google sign-in failed. Please try again.' });
      setIsSubmittingOAuth(false);
    }
  };

  return (
    <div className='space-y-6'>
      {/* OAuth Section */}
      <div className='space-y-4'>
        <button
          onClick={handleGoogleSignIn}
          disabled={isSubmittingOAuth}
          className='w-full flex items-center justify-center space-x-3 px-4 py-3 h-12 rounded-lg font-medium text-sm transition-all duration-200 bg-white hover:bg-amber-50 text-gray-700 shadow-sm hover:shadow-md border-2 border-gray-300 hover:border-amber-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98]'
        >
          {isSubmittingOAuth ? (
            <>
              <div className='animate-spin rounded-full h-5 w-5 border-b-2 border-gray-700'></div>
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <svg className='w-5 h-5' viewBox='0 0 24 24'>
                <path
                  fill='currentColor'
                  d='M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z'
                />
                <path
                  fill='currentColor'
                  d='M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z'
                />
                <path
                  fill='currentColor'
                  d='M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z'
                />
                <path
                  fill='currentColor'
                  d='M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z'
                />
              </svg>
              <span>Continue with Google</span>
            </>
          )}
        </button>
      </div>

      {/* Divider */}
      <div className='relative'>
        <div className='absolute inset-0 flex items-center'>
          <div className='w-full border-t border-gray-300' />
        </div>
        <div className='relative flex justify-center text-sm'>
          <span className='px-2 bg-white text-gray-500'>
            Or sign in with email
          </span>
        </div>
      </div>

      {/* Email/Password Form */}
      <form onSubmit={handleSubmit} className='space-y-4'>
        {/* General Error */}
        {errors.general && (
          <div className='p-3 bg-red-50 border border-red-200 rounded-md flex items-center gap-2'>
            <AlertCircle className='h-4 w-4 text-red-600 flex-shrink-0' />
            <p className='text-sm text-red-700'>{errors.general}</p>
          </div>
        )}

        {/* Email Verification Notice */}
        {needsVerification && (
          <div className='p-4 bg-blue-50 border border-blue-200 rounded-md'>
            <div className='flex items-start gap-2'>
              <AlertCircle className='h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5' />
              <div className='space-y-2'>
                <p className='text-sm text-blue-800 font-medium'>
                  Email verification required
                </p>
                <p className='text-sm text-blue-700'>
                  If your account exists but isn't verified, you'll need to
                  verify your email address before signing in.
                </p>
                <button
                  type='button'
                  onClick={handleResendVerification}
                  disabled={isResendingVerification}
                  className='inline-flex items-center gap-1 px-3 py-1 text-sm font-medium text-blue-700 bg-blue-100 hover:bg-blue-200 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                >
                  {isResendingVerification ? (
                    <>
                      <RefreshCw className='h-3 w-3 animate-spin' />
                      Sending...
                    </>
                  ) : (
                    <>
                      <RefreshCw className='h-3 w-3' />
                      Send verification email
                    </>
                  )}
                </button>
                {verificationMessage && (
                  <p
                    className={`text-sm ${
                      verificationMessage.includes('sent')
                        ? 'text-green-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {verificationMessage}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Email Field */}
        <div>
          <label
            htmlFor='email'
            className='block text-sm font-medium text-gray-700 mb-1'
          >
            Email Address
          </label>
          <div className='relative'>
            <Mail className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400' />
            <input
              id='email'
              type='email'
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-colors ${
                errors.email ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder='Enter your email address'
              autoComplete='email'
            />
          </div>
          {errors.email && (
            <p className='mt-1 text-sm text-red-600'>{errors.email}</p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <label
            htmlFor='password'
            className='block text-sm font-medium text-gray-700 mb-1'
          >
            Password
          </label>
          <div className='relative'>
            <Lock className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400' />
            <input
              id='password'
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className={`w-full pl-10 pr-12 py-3 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-colors ${
                errors.password ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder='Enter your password'
              autoComplete='current-password'
            />
            <button
              type='button'
              onClick={() => setShowPassword(!showPassword)}
              className='absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600'
            >
              {showPassword ? (
                <EyeOff className='h-4 w-4' />
              ) : (
                <Eye className='h-4 w-4' />
              )}
            </button>
          </div>
          {errors.password && (
            <p className='mt-1 text-sm text-red-600'>{errors.password}</p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type='submit'
          disabled={isSubmitting}
          className='w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
        >
          {isSubmitting ? (
            <div className='flex items-center justify-center gap-2'>
              <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-white'></div>
              Signing In...
            </div>
          ) : (
            'Sign In'
          )}
        </button>

        {/* Forgot Password Link */}
        <div className='text-center'>
          <Link
            href='/auth/forgot-password'
            className='text-sm text-amber-600 hover:text-amber-700 font-medium transition-colors'
          >
            Forgot your password?
          </Link>
        </div>

        {/* Registration Link */}
        <div className='text-center pt-4'>
          <p className='text-sm text-gray-600'>
            Don't have an account?{' '}
            <Link
              href='/auth/signup'
              className='font-medium text-amber-600 hover:text-amber-700'
            >
              Create your first memorial
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}

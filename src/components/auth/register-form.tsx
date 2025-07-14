'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { Eye, EyeOff, Mail, Lock, User, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { validatePasswordStrength, validateEmailFormat, sanitizeEmail } from '@/lib/auth/password-utils';

interface RegisterFormProps {
  onSuccess?: () => void;
  redirectTo?: string;
}

interface FormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  general?: string;
}

export default function RegisterForm({ onSuccess, redirectTo = '/onboarding/welcome' }: RegisterFormProps) {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmittingOAuth, setIsSubmittingOAuth] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Real-time password validation
  const passwordValidation = formData.password ? validatePasswordStrength(formData.password) : null;

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.trim().length < 1) {
      newErrors.name = 'Name must be at least 1 character';
    } else if (formData.name.trim().length > 100) {
      newErrors.name = 'Name cannot exceed 100 characters';
    }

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
    } else if (!passwordValidation?.isValid) {
      newErrors.password = 'Please choose a stronger password';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear specific field error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
    
    // Clear general error
    if (errors.general) {
      setErrors(prev => ({ ...prev, general: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: sanitizeEmail(formData.email),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setRegistrationSuccess(true);
        setSuccessMessage(data.message);
        onSuccess?.();
      } else {
        // Handle specific error types
        if (data.error === 'email_exists') {
          setErrors({ email: data.message });
        } else if (data.error === 'weak_password') {
          setErrors({ password: data.message });
        } else if (data.error === 'validation_failed' && data.details?.errors) {
          const validationErrors: FormErrors = {};
          data.details.errors.forEach((error: string) => {
            if (error.includes('Email')) validationErrors.email = error;
            else if (error.includes('Password')) validationErrors.password = error;
            else if (error.includes('Name')) validationErrors.name = error;
            else validationErrors.general = error;
          });
          setErrors(validationErrors);
        } else {
          setErrors({ general: data.message || 'Registration failed. Please try again.' });
        }
      }
    } catch {
      setErrors({ general: 'Network error. Please check your connection and try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setIsSubmittingOAuth(true);
    try {
      await signIn('google', {
        callbackUrl: redirectTo,
      });
    } catch {
      setErrors({ general: 'Google sign-up failed. Please try again.' });
      setIsSubmittingOAuth(false);
    }
  };

  if (registrationSuccess) {
    return (
      <div className='space-y-6'>
        <div className='text-center p-6 bg-green-50 border border-green-200 rounded-lg'>
          <CheckCircle className='h-12 w-12 text-green-600 mx-auto mb-4' />
          <h3 className='text-lg font-semibold text-green-900 mb-2'>Account Created Successfully!</h3>
          <p className='text-sm text-green-700 mb-4'>{successMessage}</p>
          <Link
            href='/auth/login'
            className='inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-md transition-colors'
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      {/* OAuth Section */}
      <div className='space-y-4'>
        <button
          onClick={handleGoogleSignUp}
          disabled={isSubmittingOAuth}
          className='w-full flex items-center justify-center space-x-3 px-4 py-3 h-12 rounded-lg font-medium text-sm transition-all duration-200 bg-white hover:bg-amber-50 text-gray-700 shadow-sm hover:shadow-md border-2 border-gray-300 hover:border-amber-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98]'
        >
          {isSubmittingOAuth ? (
            <>
              <div className='animate-spin rounded-full h-5 w-5 border-b-2 border-gray-700'></div>
              <span>Signing up...</span>
            </>
          ) : (
            <>
              <svg className='w-5 h-5' viewBox='0 0 24 24'>
                <path fill='currentColor' d='M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z' />
                <path fill='currentColor' d='M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z' />
                <path fill='currentColor' d='M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z' />
                <path fill='currentColor' d='M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z' />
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
          <span className='px-2 bg-white text-gray-500'>Or create account with email</span>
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

        {/* Name Field */}
        <div>
          <label htmlFor='name' className='block text-sm font-medium text-gray-700 mb-1'>
            Full Name
          </label>
          <div className='relative'>
            <User className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400' />
            <input
              id='name'
              type='text'
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-colors ${
                errors.name ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder='Enter your full name'
            />
          </div>
          {errors.name && (
            <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
              <XCircle className='h-3 w-3' />
              {errors.name}
            </p>
          )}
        </div>

        {/* Email Field */}
        <div>
          <label htmlFor='email' className='block text-sm font-medium text-gray-700 mb-1'>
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
            />
          </div>
          {errors.email && (
            <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
              <XCircle className='h-3 w-3' />
              {errors.email}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <label htmlFor='password' className='block text-sm font-medium text-gray-700 mb-1'>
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
              placeholder='Create a strong password'
            />
            <button
              type='button'
              onClick={() => setShowPassword(!showPassword)}
              className='absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600'
            >
              {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
            </button>
          </div>

          {/* Password Strength Indicator */}
          {formData.password && passwordValidation && (
            <div className='mt-2 space-y-2'>
              <div className='flex items-center gap-2'>
                <div className={`w-full h-2 rounded-full bg-gray-200 overflow-hidden`}>
                  <div
                    className={`h-full transition-all duration-300 ${
                      passwordValidation.score >= 80 ? 'bg-green-500' :
                      passwordValidation.score >= 60 ? 'bg-yellow-500' :
                      'bg-red-500'
                    }`}
                    style={{ width: `${passwordValidation.score}%` }}
                  />
                </div>
                <span className={`text-xs font-medium ${
                  passwordValidation.score >= 80 ? 'text-green-600' :
                  passwordValidation.score >= 60 ? 'text-yellow-600' :
                  'text-red-600'
                }`}>
                  {passwordValidation.score >= 80 ? 'Strong' :
                   passwordValidation.score >= 60 ? 'Good' : 'Weak'}
                </span>
              </div>
              
              {passwordValidation.errors.length > 0 && (
                <ul className='text-xs text-gray-600 space-y-1'>
                  {passwordValidation.errors.map((error, index) => (
                    <li key={index} className='flex items-center gap-1'>
                      <XCircle className='h-3 w-3 text-red-500' />
                      {error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {errors.password && (
            <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
              <XCircle className='h-3 w-3' />
              {errors.password}
            </p>
          )}
        </div>

        {/* Confirm Password Field */}
        <div>
          <label htmlFor='confirmPassword' className='block text-sm font-medium text-gray-700 mb-1'>
            Confirm Password
          </label>
          <div className='relative'>
            <Lock className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400' />
            <input
              id='confirmPassword'
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              className={`w-full pl-10 pr-12 py-3 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-colors ${
                errors.confirmPassword ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder='Confirm your password'
            />
            <button
              type='button'
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className='absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600'
            >
              {showConfirmPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
              <XCircle className='h-3 w-3' />
              {errors.confirmPassword}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type='submit'
          disabled={isSubmitting || !passwordValidation?.isValid}
          className='w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
        >
          {isSubmitting ? (
            <div className='flex items-center justify-center gap-2'>
              <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-white'></div>
              Creating Account...
            </div>
          ) : (
            'Create Account'
          )}
        </button>

        {/* Sign In Link */}
        <div className='text-center pt-4'>
          <p className='text-sm text-gray-600'>
            Already have an account?{' '}
            <Link href='/auth/login' className='font-medium text-amber-600 hover:text-amber-700'>
              Sign in here
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Lock, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { validatePasswordStrength } from '@/lib/auth/password-utils';

interface ResetPasswordFormProps {
  token: string;
  email: string;
  onSuccess?: () => void;
}

interface FormData {
  password: string;
  confirmPassword: string;
}

interface FormErrors {
  password?: string;
  confirmPassword?: string;
  general?: string;
}

export default function ResetPasswordForm({ token, email, onSuccess }: ResetPasswordFormProps) {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    password: '',
    confirmPassword: '',
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Real-time password validation
  const passwordValidation = formData.password ? validatePasswordStrength(formData.password) : null;

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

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
    
    // Clear field-specific errors when user types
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
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          email,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setIsSuccess(true);
        
        if (onSuccess) {
          onSuccess();
        }

        // Redirect to login page after a brief delay
        setTimeout(() => {
          router.push('/auth/login?message=password-reset-success');
        }, 3000);
      } else {
        if (data.error === 'invalid_token') {
          setErrors({ 
            general: 'This password reset link is invalid or has expired. Please request a new one.' 
          });
        } else if (data.error === 'token_expired') {
          setErrors({ 
            general: 'This password reset link has expired. Please request a new one.' 
          });
        } else if (data.error === 'password_too_weak') {
          setErrors({ 
            password: 'Please choose a stronger password with at least 8 characters.' 
          });
        } else {
          setErrors({ 
            general: data.message || 'Failed to reset password. Please try again.' 
          });
        }
      }
    } catch {
      setErrors({ 
        general: 'Network error. Please check your connection and try again.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className='space-y-6'>
        {/* Success Message */}
        <div className='p-4 bg-green-50 border border-green-200 rounded-md'>
          <div className='flex items-start gap-3'>
            <CheckCircle className='h-5 w-5 text-green-600 flex-shrink-0 mt-0.5' />
            <div className='space-y-2'>
              <p className='text-sm text-green-800 font-medium'>
                Password reset successful
              </p>
              <p className='text-sm text-green-700'>
                Your password has been successfully updated. You can now sign in with your new password.
              </p>
              <p className='text-sm text-green-700'>
                Redirecting you to the sign-in page...
              </p>
            </div>
          </div>
        </div>

        {/* Manual Navigation */}
        <div className='text-center'>
          <Link
            href='/auth/login'
            className='inline-flex items-center gap-2 py-2 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <form onSubmit={handleSubmit} className='space-y-4'>
        {/* General Error */}
        {errors.general && (
          <div className='p-3 bg-red-50 border border-red-200 rounded-md flex items-center gap-2'>
            <AlertCircle className='h-4 w-4 text-red-600 flex-shrink-0' />
            <p className='text-sm text-red-700'>{errors.general}</p>
          </div>
        )}

        {/* Instructions */}
        <div className='p-4 bg-blue-50 border border-blue-200 rounded-md'>
          <p className='text-sm text-blue-800'>
            Choose a new password for your account: <span className='font-medium'>{email}</span>
          </p>
        </div>

        {/* Password Field */}
        <div>
          <label htmlFor='password' className='block text-sm font-medium text-gray-700 mb-1'>
            New Password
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
              autoComplete='new-password'
              autoFocus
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
                      <XCircle className='h-2 w-2 text-red-500' />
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
            Confirm New Password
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
              autoComplete='new-password'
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
          disabled={isSubmitting}
          className='w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
        >
          {isSubmitting ? (
            <div className='flex items-center justify-center gap-2'>
              <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-white'></div>
              Updating Password...
            </div>
          ) : (
            'Reset Password'
          )}
        </button>

        {/* Additional Links */}
        <div className='text-center pt-4'>
          <p className='text-sm text-gray-600'>
            Remember your password?{' '}
            <Link href='/auth/login' className='font-medium text-amber-600 hover:text-amber-700'>
              Sign in
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}
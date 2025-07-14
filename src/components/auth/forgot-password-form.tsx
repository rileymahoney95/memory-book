'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, AlertCircle, ArrowLeft, CheckCircle } from 'lucide-react';
import { validateEmailFormat, sanitizeEmail } from '@/lib/auth/password-utils';

interface ForgotPasswordFormProps {
  onSuccess?: () => void;
}

interface FormData {
  email: string;
}

interface FormErrors {
  email?: string;
  general?: string;
}

export default function ForgotPasswordForm({ onSuccess }: ForgotPasswordFormProps) {
  const [formData, setFormData] = useState<FormData>({
    email: '',
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Email validation
    const sanitizedEmail = sanitizeEmail(formData.email);
    if (!sanitizedEmail) {
      newErrors.email = 'Email is required';
    } else if (!validateEmailFormat(sanitizedEmail)) {
      newErrors.email = 'Please enter a valid email address';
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

    // Clear success state when user starts typing again
    if (isSuccess) {
      setIsSuccess(false);
      setSuccessMessage('');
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
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          email: sanitizeEmail(formData.email) 
        }),
      });

      const data = await response.json();

      if (data.success) {
        setIsSuccess(true);
        setSuccessMessage(data.message || 'Password reset instructions have been sent to your email.');
        setFormData({ email: '' });
        
        if (onSuccess) {
          onSuccess();
        }
      } else {
        if (data.error === 'user_not_found') {
          setErrors({ 
            email: 'No account found with this email address.' 
          });
        } else if (data.error === 'cooldown_active') {
          const minutes = Math.ceil((data.cooldownRemaining || 600) / 60);
          setErrors({
            general: `Please wait ${minutes} minutes before requesting another password reset.`
          });
        } else {
          setErrors({ 
            general: data.message || 'Failed to send password reset email. Please try again.' 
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
                Password reset email sent
              </p>
              <p className='text-sm text-green-700'>
                {successMessage}
              </p>
              <p className='text-sm text-green-700'>
                Please check your inbox and spam folder. The reset link will expire in 24 hours.
              </p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className='space-y-3'>
          <Link
            href='/auth/login'
            className='w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg'
          >
            Return to Sign In
          </Link>
          
          <button
            onClick={() => {
              setIsSuccess(false);
              setSuccessMessage('');
              setFormData({ email: '' });
            }}
            className='w-full py-2 px-4 text-sm text-amber-600 hover:text-amber-700 font-medium transition-colors'
          >
            Send another reset email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      {/* Back Link */}
      <Link 
        href='/auth/login'
        className='inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800 transition-colors'
      >
        <ArrowLeft className='h-4 w-4' />
        Back to Sign In
      </Link>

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
            Enter your email address and we&apos;ll send you a link to reset your password.
          </p>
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
              autoComplete='email'
              autoFocus
            />
          </div>
          {errors.email && (
            <p className='mt-1 text-sm text-red-600'>{errors.email}</p>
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
              Sending Reset Email...
            </div>
          ) : (
            'Send Password Reset Email'
          )}
        </button>

        {/* Additional Links */}
        <div className='text-center pt-4 space-y-2'>
          <p className='text-sm text-gray-600'>
            Remember your password?{' '}
            <Link href='/auth/login' className='font-medium text-amber-600 hover:text-amber-700'>
              Sign in
            </Link>
          </p>
          <p className='text-sm text-gray-600'>
            Don&apos;t have an account?{' '}
            <Link href='/auth/signup' className='font-medium text-amber-600 hover:text-amber-700'>
              Create your first memorial
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}
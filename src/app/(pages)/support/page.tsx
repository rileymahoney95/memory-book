'use client';

import type React from 'react';

import { useState } from 'react';
import Link from 'next/link';
import { Heart, ArrowLeft, Send, CheckCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export default function SupportPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    category: '',
    priority: '',
    subject: '',
    description: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch('/api/support/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to send support request');
      }

      setTicketId(result.ticketId);
      setIsSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'An error occurred'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    formData.name && formData.email && formData.subject && formData.description;

  if (isSubmitted) {
    return (
      <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
        {/* Header */}
        <header className='border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60'>
          <div className='container flex h-16 items-center justify-between'>
            <Link href='/' className='flex items-center gap-2'>
              <Heart className='h-6 w-6 text-amber-500' />
              <span className='text-xl font-semibold'>MemoryBook</span>
            </Link>
            <nav className='hidden md:flex items-center gap-6'>
              <Link
                href='/#features'
                className='text-sm font-medium hover:text-amber-500 transition-colors'
              >
                Features
              </Link>
              <Link
                href='/#how-it-works'
                className='text-sm font-medium hover:text-amber-500 transition-colors'
              >
                How It Works
              </Link>
              <Link
                href='/#testimonials'
                className='text-sm font-medium hover:text-amber-500 transition-colors'
              >
                Testimonials
              </Link>
              <Link
                href='/#pricing'
                className='text-sm font-medium hover:text-amber-500 transition-colors'
              >
                Pricing
              </Link>
            </nav>
            <div className='flex items-center gap-4'>
              <Link
                href='/login'
                className='text-sm font-medium hover:text-amber-500 transition-colors'
              >
                Log in
              </Link>
              <Button className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'>
                Get Started
              </Button>
            </div>
          </div>
        </header>

        <main className='container py-20'>
          <div className='max-w-2xl mx-auto text-center'>
            <div className='mb-8'>
              <div className='w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center'>
                <CheckCircle className='h-10 w-10 text-white' />
              </div>
              <h1 className='text-3xl font-bold text-gray-900 mb-4'>
                Support Request Submitted!
              </h1>
              <p className='text-lg text-muted-foreground mb-6'>
                Thank you for reaching out. We&apos;ve received your support request
                and will get back to you within 24 hours.
              </p>
              {ticketId && (
                <div className='bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6'>
                  <p className='text-sm font-medium text-amber-800'>
                    Your ticket ID:{' '}
                    <span className='font-mono'>{ticketId}</span>
                  </p>
                  <p className='text-xs text-amber-700 mt-1'>
                    Please save this ID for your records. You&apos;ll also receive it
                    via email.
                  </p>
                </div>
              )}
              <div className='bg-white/90 backdrop-blur rounded-lg p-6 border border-amber-200'>
                <h3 className='font-semibold text-gray-900 mb-2'>
                  What happens next?
                </h3>
                <ul className='text-left text-muted-foreground space-y-2'>
                  <li>
                    • You&apos;ll receive a confirmation email with your ticket
                    number
                  </li>
                  <li>• Our support team will review your request</li>
                  <li>• We&apos;ll respond within 24 hours with next steps</li>
                  <li>• You can track your request status via email updates</li>
                </ul>
              </div>
            </div>
            <div className='flex flex-col sm:flex-row gap-4 justify-center'>
              <Link href='/'>
                <Button
                  variant='outline'
                  className='border-amber-500 text-amber-600 hover:bg-amber-50 bg-transparent'
                >
                  Return Home
                </Button>
              </Link>
              <Button
                onClick={() => {
                  setIsSubmitted(false);
                  setFormData({
                    name: '',
                    email: '',
                    category: '',
                    priority: '',
                    subject: '',
                    description: '',
                  });
                  setSubmitError(null);
                  setTicketId(null);
                }}
                className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700'
              >
                Submit Another Request
              </Button>
            </div>
          </div>
        </main>

        {/* Background Decoration */}
        <div className='fixed inset-0 -z-10 overflow-hidden'>
          <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
          <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      <main className='container py-12'>
        {/* Back Navigation */}
        <Link
          href='/'
          className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-amber-600 transition-colors mb-8'
        >
          <ArrowLeft className='h-4 w-4' />
          Back to home
        </Link>

        <div className='max-w-4xl mx-auto'>
          {/* Page Header */}
          <div className='text-center mb-12'>
            <h1 className='text-3xl font-bold text-gray-900 mb-4'>
              Get Support
            </h1>
            <p className='text-lg text-muted-foreground max-w-2xl mx-auto'>
              Need help with MemoryBook? We&apos;re here to assist you. Submit a
              support request and our team will get back to you as soon as
              possible.
            </p>
          </div>

          {/* Support Form */}
          <div className='lg:col-span-2'>
            <Card className='border-none shadow-lg bg-white/90 backdrop-blur'>
              <CardHeader>
                <CardTitle>Submit Support Request</CardTitle>
              </CardHeader>
              <CardContent>
                {submitError && (
                  <div className='bg-red-50 border border-red-200 rounded-lg p-4 mb-6'>
                    <p className='text-sm font-medium text-red-800'>
                      Error submitting support request
                    </p>
                    <p className='text-xs text-red-700 mt-1'>{submitError}</p>
                  </div>
                )}
                <form onSubmit={handleSubmit} className='space-y-6'>
                  {/* Contact Information */}
                  <div className='grid md:grid-cols-2 gap-4'>
                    <div>
                      <Label htmlFor='name'>Full Name *</Label>
                      <Input
                        id='name'
                        value={formData.name}
                        onChange={(e) =>
                          handleInputChange('name', e.target.value)
                        }
                        className='focus:ring-amber-500 focus:border-amber-500'
                        placeholder='Enter your full name'
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor='email'>Email Address *</Label>
                      <Input
                        id='email'
                        type='email'
                        value={formData.email}
                        onChange={(e) =>
                          handleInputChange('email', e.target.value)
                        }
                        className='focus:ring-amber-500 focus:border-amber-500'
                        placeholder='Enter your email'
                        required
                      />
                    </div>
                  </div>

                  {/* Category and Priority */}
                  {/* <div className='grid md:grid-cols-2 gap-4'>
                      <div>
                        <Label htmlFor='category'>Category *</Label>
                        <Select
                          value={formData.category}
                          onValueChange={(value: string) =>
                            handleInputChange('category', value)
                          }
                        >
                          <SelectTrigger className='focus:ring-amber-500 focus:border-amber-500'>
                            <SelectValue placeholder='Select a category' />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value='technical'>
                              Technical Issues
                            </SelectItem>
                            <SelectItem value='billing'>
                              Billing & Account
                            </SelectItem>
                            <SelectItem value='memorial'>
                              Memorial Management
                            </SelectItem>
                            <SelectItem value='general'>
                              General Questions
                            </SelectItem>
                            <SelectItem value='feature'>
                              Feature Request
                            </SelectItem>
                            <SelectItem value='other'>Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor='priority'>Priority</Label>
                        <Select
                          value={formData.priority}
                          onValueChange={(value: string) =>
                            handleInputChange('priority', value)
                          }
                        >
                          <SelectTrigger className='focus:ring-amber-500 focus:border-amber-500'>
                            <SelectValue placeholder='Select priority' />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value='low'>
                              Low - General inquiry
                            </SelectItem>
                            <SelectItem value='medium'>
                              Medium - Issue affecting usage
                            </SelectItem>
                            <SelectItem value='high'>
                              High - Urgent issue
                            </SelectItem>
                            <SelectItem value='critical'>
                              Critical - Service unavailable
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div> */}

                  {/* Subject */}
                  <div>
                    <Label htmlFor='subject'>Subject *</Label>
                    <Input
                      id='subject'
                      value={formData.subject}
                      onChange={(e) =>
                        handleInputChange('subject', e.target.value)
                      }
                      className='focus:ring-amber-500 focus:border-amber-500'
                      placeholder='Brief description of your issue'
                      required
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <Label htmlFor='description'>Description *</Label>
                    <Textarea
                      id='description'
                      value={formData.description}
                      onChange={(e) =>
                        handleInputChange('description', e.target.value)
                      }
                      className='min-h-[120px] focus:ring-amber-500 focus:border-amber-500'
                      placeholder='Please provide detailed information about your issue, including steps to reproduce if applicable...'
                      required
                    />
                  </div>

                  {/* Submit Button */}
                  <div className='flex justify-end'>
                    <Button
                      type='submit'
                      disabled={!isFormValid || isSubmitting}
                      className='bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 disabled:opacity-50'
                    >
                      {isSubmitting ? (
                        <>
                          <div className='w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2' />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Send className='h-4 w-4 mr-2' />
                          Submit Request
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Background Decoration */}
      <div className='fixed inset-0 -z-10 overflow-hidden'>
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}

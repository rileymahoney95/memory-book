'use client';

import { ReactNode, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AutoResizeTextarea } from '@/components/ui/auto-resize-textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Edit3, Save, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EditableSectionProps {
  title: string;
  isOwner: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onSave: () => Promise<void>;
  onCancel: () => void;
  children: ReactNode;
  editForm?: ReactNode;
  className?: string;
}

export function EditableSection({
  title,
  isOwner,
  isEditing,
  onStartEdit,
  onSave,
  onCancel,
  children,
  editForm,
  className
}: EditableSectionProps) {
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className={cn(
      'border-none shadow-lg bg-white/90 backdrop-blur hover:shadow-xl transition-all duration-300 group',
      className
    )}>
      <CardHeader className='flex flex-row items-center justify-between'>
        <CardTitle className='text-xl font-bold text-gray-900'>
          {title}
        </CardTitle>
        {isOwner && (
          !isEditing ? (
            <Button
              size='sm'
              variant='ghost'
              onClick={onStartEdit}
              className='opacity-0 group-hover:opacity-100 transition-opacity text-amber-600 hover:text-amber-700 hover:bg-amber-50'
            >
              <Edit3 className='h-4 w-4' />
            </Button>
          ) : (
            <div className='flex gap-2'>
              <Button
                size='sm'
                onClick={handleSave}
                disabled={isSaving}
                className='bg-amber-500 hover:bg-amber-600 disabled:opacity-50'
              >
                {isSaving ? (
                  <Loader2 className='h-4 w-4 animate-spin' />
                ) : (
                  <Save className='h-4 w-4' />
                )}
              </Button>
              <Button
                size='sm'
                variant='outline'
                onClick={onCancel}
                disabled={isSaving}
              >
                <X className='h-4 w-4' />
              </Button>
            </div>
          )
        )}
      </CardHeader>
      <CardContent>
        {isEditing && editForm ? editForm : children}
      </CardContent>
    </Card>
  );
}

interface EditableFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'textarea' | 'url' | 'date' | 'datetime-local';
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

export function EditableField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  maxLength,
  className
}: EditableFieldProps) {
  const commonProps = {
    value: value || '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => 
      onChange(e.target.value),
    placeholder,
    maxLength,
    className: cn(
      'focus:ring-amber-500 focus:border-amber-500',
      className
    )
  };

  return (
    <div className='space-y-2'>
      <Label htmlFor={label.toLowerCase().replace(/\s+/g, '-')} className='text-sm font-medium text-gray-700'>
        {label}
      </Label>
      {type === 'textarea' ? (
        <AutoResizeTextarea
          id={label.toLowerCase().replace(/\s+/g, '-')}
          {...commonProps}
          minHeight={100}
          maxHeight={500}
          className={className}
        />
      ) : (
        <Input
          id={label.toLowerCase().replace(/\s+/g, '-')}
          type={type}
          {...commonProps}
        />
      )}
    </div>
  );
}
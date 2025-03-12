'use client';

import { CSSProperties } from 'react';
import { BarLoader, BeatLoader, ClipLoader, FadeLoader, ScaleLoader } from 'react-spinners';

type LoadingSpinnerProps = {
  size?: number;
  color?: string;
  type?: 'clip' | 'fade' | 'beat' | 'scale' | 'bar';
  text?: string;
  fullPage?: boolean;
  style?: CSSProperties;
};

export default function LoadingSpinner({
  size = 50,
  color = '#3B82F6', // Default to blue
  type = 'clip',
  text,
  fullPage = false,
  style,
}: LoadingSpinnerProps) {
  const containerClass = fullPage
    ? 'fixed inset-0 flex items-center justify-center bg-white bg-opacity-80 z-50'
    : 'flex flex-col items-center justify-center py-6';

  const getSpinner = () => {
    switch (type) {
      case 'fade':
        return <FadeLoader color={color} loading={true} />;
      case 'beat':
        return <BeatLoader color={color} loading={true} size={size / 2.5} />;
      case 'scale':
        return <ScaleLoader color={color} loading={true} height={size} />;
      case 'bar':
        return <BarLoader color={color} loading={true} width={size * 2} />;
      case 'clip':
      default:
        return <ClipLoader color={color} loading={true} size={size} />;
    }
  };

  return (
    <div className={containerClass} style={style}>
      <div className="flex flex-col items-center">
        {getSpinner()}
        {text && <p className="mt-4 text-gray-600 font-medium">{text}</p>}
      </div>
    </div>
  );
} 
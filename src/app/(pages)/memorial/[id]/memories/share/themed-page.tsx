'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  Heart,
  ArrowLeft,
  Camera,
  Video,
  Mic,
  MicOff,
  Trash2,
  FileText,
  ImageIcon,
  Loader2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import MediaUpload from '@/components/media-upload/media-upload';
import { MediaType } from '@/lib/s3/types';
import { useAuthRedirect } from '@/lib/auth-utils-client';

interface MediaFile {
  id: string;
  file: File;
  preview: string;
  caption: string;
}

interface AudioRecording {
  id: string;
  blob: Blob;
  duration: number;
  url: string;
}

interface ThemedSharePageProps {
  memorialId: string;
  firstName: string;
}

export default function ThemedSharePage({
  memorialId,
  firstName,
}: ThemedSharePageProps) {
  const [activeTab, setActiveTab] = useState('text');
  const [textMemory, setTextMemory] = useState('');
  const [photos, setPhotos] = useState<MediaFile[]>([]);
  const [videos, setVideos] = useState<MediaFile[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [audioRecordings, setAudioRecordings] = useState<AudioRecording[]>([]);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Contributor information for manual uploads (text and audio)
  const [contributorFirstName, setContributorFirstName] = useState('');
  const [contributorLastName, setContributorLastName] = useState('');

  // Session management and upload functionality
  const { data: session, status: sessionStatus } = useSession();
  const { redirectToLogin } = useAuthRedirect();
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sessionStatus === 'loading') return; // Still loading

    if (!session) {
      redirectToLogin(); // Will redirect to login with current URL as callback
      return;
    }
  }, [session, sessionStatus, redirectToLogin]);

  // Clear upload status when switching tabs
  const handleTabChange = (newTab: string) => {
    setActiveTab(newTab);
    setUploadStatus({ type: null, message: '' }); // Clear status when switching tabs
    // Reset contributor information when switching tabs
    setContributorFirstName('');
    setContributorLastName('');
  };

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: 'audio/wav',
        });
        const audioUrl = URL.createObjectURL(audioBlob);
        const newRecording: AudioRecording = {
          id: Date.now().toString(),
          blob: audioBlob,
          duration: recordingTime,
          url: audioUrl,
        };
        setAudioRecordings((prev) => [...prev, newRecording]);
        setRecordingTime(0);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error starting recording:', error);
    }
  }, [recordingTime]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    }
  }, [isRecording]);

  const handleFileUpload = (
    files: FileList | null,
    type: 'photo' | 'video'
  ) => {
    if (!files) return;

    // Clear any existing upload status when starting new upload
    setUploadStatus({ type: null, message: '' });

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const newFile: MediaFile = {
          id: Date.now().toString() + Math.random(),
          file,
          preview: e.target?.result as string,
          caption: '',
        };

        if (type === 'photo') {
          setPhotos((prev) => [...prev, newFile]);
        } else {
          setVideos((prev) => [...prev, newFile]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const updateCaption = (
    id: string,
    caption: string,
    type: 'photo' | 'video'
  ) => {
    if (type === 'photo') {
      setPhotos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, caption } : p))
      );
    } else {
      setVideos((prev) =>
        prev.map((v) => (v.id === id ? { ...v, caption } : v))
      );
    }
  };

  const removeFile = (id: string, type: 'photo' | 'video') => {
    if (type === 'photo') {
      setPhotos((prev) => prev.filter((p) => p.id !== id));
    } else {
      setVideos((prev) => prev.filter((v) => v.id !== id));
    }
  };

  const removeAudioRecording = (id: string) => {
    setAudioRecordings((prev) => {
      const recording = prev.find((r) => r.id === id);
      if (recording) {
        URL.revokeObjectURL(recording.url);
      }
      return prev.filter((r) => r.id !== id);
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);

    try {
      // Handle different types of memory submissions based on active tab
      if (activeTab === 'text' && textMemory.trim()) {
        // Submit text memory to memorial API
        await submitTextMemory(textMemory);
      } else if (activeTab === 'photos' && photos.length > 0) {
        // Upload all selected photos
        await uploadSelectedFiles(photos, 'image');
      } else if (activeTab === 'videos' && videos.length > 0) {
        // Upload all selected videos
        await uploadSelectedFiles(videos, 'video');
      } else if (activeTab === 'audio' && audioRecordings.length > 0) {
        // Upload all audio recordings
        await uploadAudioRecordings();
      } else {
        setUploadStatus({
          type: 'error',
          message: 'Please add content to share your memory.',
        });
      }
    } catch (error) {
      setUploadStatus({
        type: 'error',
        message: 'Unable to share memory at this time. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const uploadSelectedFiles = async (
    files: MediaFile[],
    mediaType: 'image' | 'video'
  ) => {
    try {
      for (const fileItem of files) {
        // Get presigned URL
        const response = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            userId: session?.user?.id,
            filename: fileItem.file.name,
            contentType: fileItem.file.type,
            mediaType,
            fileSize: fileItem.file.size,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to get upload URL');
        }

        const { url, fields, key } = await response.json();

        // Create form data for S3 upload
        const formData = new FormData();
        Object.entries(fields).forEach(([fieldName, value]) => {
          formData.append(fieldName, value as string);
        });
        formData.append('file', fileItem.file);

        // Upload to S3
        const uploadResponse = await fetch(url, {
          method: 'POST',
          body: formData,
        });

        if (!uploadResponse.ok) {
          throw new Error(`Upload failed for ${fileItem.file.name}`);
        }

        // Create metadata record in DynamoDB
        const metadataResponse = await fetch('/api/media/metadata', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            key,
            mediaType,
            contentType: fileItem.file.type,
            fileSize: fileItem.file.size,
            caption: fileItem.caption.trim() || undefined,
            contributorFirstName: contributorFirstName.trim() || undefined,
            contributorLastName: contributorLastName.trim() || undefined,
          }),
        });

        if (!metadataResponse.ok) {
          throw new Error('Failed to create metadata record');
        }
      }

      setUploadStatus({
        type: 'success',
        message: `${files.length} ${mediaType === 'image' ? 'photo' : 'video'}${
          files.length > 1 ? 's' : ''
        } uploaded successfully.`,
      });

      // Clear the uploaded files and contributor information
      if (mediaType === 'image') {
        setPhotos([]);
      } else {
        setVideos([]);
      }
      setContributorFirstName('');
      setContributorLastName('');
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : 'Upload failed');
    }
  };

  const hasContent =
    (activeTab === 'text' && textMemory.trim()) ||
    (activeTab === 'photos' && photos.length > 0) ||
    (activeTab === 'videos' && videos.length > 0) ||
    (activeTab === 'audio' && audioRecordings.length > 0);

  const handleUploadComplete = (metadata: {
    key: string;
    mediaType: MediaType;
    contentType: string;
  }) => {
    const mediaName =
      metadata.mediaType === 'image'
        ? 'Photo'
        : metadata.mediaType === 'video'
        ? 'Video'
        : 'File';
    setUploadStatus({
      type: 'success',
      message: `${mediaName} uploaded successfully.`,
    });
    setIsSubmitting(false); // Reset submitting state after successful upload
  };

  const handleError = (error: string) => {
    setUploadStatus({
      type: 'error',
      message: 'Upload failed. Please try again.',
    });
    setIsSubmitting(false); // Reset submitting state after upload error
  };

  const handleUploadStart = () => {
    // Clear upload status when MediaUpload component starts uploading
    setUploadStatus({ type: null, message: '' });
  };

  const submitTextMemory = async (content: string) => {
    // Create a text file and upload it like other media
    const textFile = new File(
      [content.trim()],
      `text-memory-${Date.now()}.txt`,
      {
        type: 'text/plain',
      }
    );

    // Get presigned URL for text upload
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        memorialId,
        userId: session?.user?.id,
        filename: textFile.name,
        contentType: textFile.type,
        mediaType: 'text',
        fileSize: textFile.size,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to get upload URL for text memory');
    }

    const { url, fields, key } = await response.json();

    // Create form data for S3 upload
    const formData = new FormData();
    Object.entries(fields).forEach(([fieldName, value]) => {
      formData.append(fieldName, value as string);
    });
    formData.append('file', textFile);

    // Upload to S3
    const uploadResponse = await fetch(url, {
      method: 'POST',
      body: formData,
    });

    if (!uploadResponse.ok) {
      throw new Error('Text memory upload failed');
    }

    // Create metadata record in DynamoDB
    const metadataResponse = await fetch('/api/media/metadata', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        memorialId,
        key,
        mediaType: 'text',
        contentType: textFile.type,
        fileSize: textFile.size,
        contributorFirstName: contributorFirstName.trim() || undefined,
        contributorLastName: contributorLastName.trim() || undefined,
      }),
    });

    if (!metadataResponse.ok) {
      throw new Error('Failed to create text memory metadata record');
    }

    setUploadStatus({
      type: 'success',
      message: 'Your memory has been shared successfully.',
    });

    // Clear the text and contributor information after successful submission
    setTextMemory('');
    setContributorFirstName('');
    setContributorLastName('');
  };

  const uploadAudioRecordings = async () => {
    try {
      for (const recording of audioRecordings) {
        // Convert blob to File object
        const audioFile = new File(
          [recording.blob],
          `audio-memory-${recording.id}.wav`,
          {
            type: 'audio/wav',
          }
        );

        // Get presigned URL for audio upload
        const response = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            userId: session?.user?.id,
            filename: audioFile.name,
            contentType: audioFile.type,
            mediaType: 'audio',
            fileSize: audioFile.size,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to get upload URL for audio');
        }

        const { url, fields, key } = await response.json();

        // Create form data for S3 upload
        const formData = new FormData();
        Object.entries(fields).forEach(([fieldName, value]) => {
          formData.append(fieldName, value as string);
        });
        formData.append('file', audioFile);

        // Upload to S3
        const uploadResponse = await fetch(url, {
          method: 'POST',
          body: formData,
        });

        if (!uploadResponse.ok) {
          throw new Error(`Audio upload failed for ${audioFile.name}`);
        }

        // Create metadata record in DynamoDB
        const metadataResponse = await fetch('/api/media/metadata', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memorialId,
            key,
            mediaType: 'audio',
            contentType: audioFile.type,
            fileSize: audioFile.size,
            duration: recording.duration,
            contributorFirstName: contributorFirstName.trim() || undefined,
            contributorLastName: contributorLastName.trim() || undefined,
          }),
        });

        if (!metadataResponse.ok) {
          throw new Error('Failed to create audio metadata record');
        }
      }

      setUploadStatus({
        type: 'success',
        message: `${audioRecordings.length} audio recording${
          audioRecordings.length > 1 ? 's' : ''
        } uploaded successfully.`,
      });

      // Clear audio recordings and contributor information after successful upload and cleanup URLs
      audioRecordings.forEach((recording) => {
        URL.revokeObjectURL(recording.url);
      });
      setAudioRecordings([]);
      setContributorFirstName('');
      setContributorLastName('');
    } catch (error) {
      throw new Error(
        error instanceof Error ? error.message : 'Audio upload failed'
      );
    }
  };

  // Loading state
  if (sessionStatus === 'loading') {
    return (
      <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex items-center justify-center'>
        <div className='text-center'>
          <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500 mx-auto'></div>
          <p className='mt-2 text-gray-600'>Loading...</p>
        </div>
      </div>
    );
  }

  // Session check
  if (!session) {
    return (
      <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex items-center justify-center'>
        <div className='text-center'>
          <p className='text-gray-600'>Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100'>
      <div className='max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-8'>
        {/* Memory Form */}
        <Card className='border-none shadow-xl bg-white/90 backdrop-blur-sm border border-gray-100'>
          <CardHeader className='pb-6'>
            <CardTitle className='flex items-center gap-3 text-xl font-semibold text-gray-800'>
              <Heart className='h-6 w-6 text-amber-500' />
              Create Your Memory
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs
              value={activeTab}
              onValueChange={handleTabChange}
              className='w-full'
            >
              <TabsList className='grid w-full grid-cols-4 mb-8 bg-white/90 backdrop-blur-sm shadow-sm'>
                <TabsTrigger
                  value='text'
                  className='flex items-center gap-2 text-sm font-medium'
                >
                  <FileText className='h-4 w-4' />
                  Text
                </TabsTrigger>
                <TabsTrigger
                  value='photos'
                  className='flex items-center gap-2 text-sm font-medium'
                >
                  <ImageIcon className='h-4 w-4' />
                  Photos
                  {photos.length > 0 && (
                    <Badge variant='secondary' className='ml-1 text-xs'>
                      {photos.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value='videos'
                  className='flex items-center gap-2 text-sm font-medium'
                >
                  <Video className='h-4 w-4' />
                  Videos
                  {videos.length > 0 && (
                    <Badge variant='secondary' className='ml-1 text-xs'>
                      {videos.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value='audio'
                  className='flex items-center gap-2 text-sm font-medium'
                >
                  <Mic className='h-4 w-4' />
                  Audio
                  {audioRecordings.length > 0 && (
                    <Badge variant='secondary' className='ml-1 text-xs'>
                      {audioRecordings.length}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent value='text' className='space-y-6'>
                <div>
                  <Label
                    htmlFor='memory-text'
                    className='text-base font-semibold text-gray-800'
                  >
                    Share your memory
                  </Label>
                  <p className='text-sm text-gray-600 mb-4 leading-relaxed'>
                    Tell us about a special moment, story, or memory you have of{' '}
                    {firstName}
                  </p>

                  {/* Contributor Information */}
                  <div className='mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200'>
                    <Label className='text-sm font-medium text-gray-700 mb-3 block'>
                      Who is sharing this memory? (Optional)
                    </Label>
                    <div className='grid grid-cols-2 gap-3'>
                      <div>
                        <Label
                          htmlFor='textContributorFirstName'
                          className='text-xs text-gray-600'
                        >
                          First Name
                        </Label>
                        <Input
                          id='textContributorFirstName'
                          placeholder='First name'
                          value={contributorFirstName}
                          onChange={(e) =>
                            setContributorFirstName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                      <div>
                        <Label
                          htmlFor='textContributorLastName'
                          className='text-xs text-gray-600'
                        >
                          Last Name
                        </Label>
                        <Input
                          id='textContributorLastName'
                          placeholder='Last name'
                          value={contributorLastName}
                          onChange={(e) =>
                            setContributorLastName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                    </div>
                  </div>

                  <Textarea
                    id='memory-text'
                    placeholder={`I remember when ${firstName}...`}
                    value={textMemory}
                    onChange={(e) => setTextMemory(e.target.value)}
                    className='min-h-[200px] resize-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white/90 backdrop-blur-sm shadow-sm border border-gray-300 rounded-lg'
                    maxLength={10000}
                  />
                  <div className='flex justify-between items-center mt-3'>
                    <span className='text-sm text-gray-500'>
                      {textMemory.length}/10,000 characters
                    </span>
                    <Progress
                      value={(textMemory.length / 10000) * 100}
                      className='w-32 h-2'
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value='photos' className='space-y-6'>
                <div>
                  <Label className='text-base font-semibold text-gray-800'>
                    Upload Photos
                  </Label>
                  <p className='text-sm text-gray-600 mb-4 leading-relaxed'>
                    Share photos that capture special memories with {firstName}
                  </p>

                  {/* Contributor Information */}
                  <div className='mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200'>
                    <Label className='text-sm font-medium text-gray-700 mb-3 block'>
                      Who is sharing this memory? (Optional)
                    </Label>
                    <div className='grid grid-cols-2 gap-3'>
                      <div>
                        <Label
                          htmlFor='photoContributorFirstName'
                          className='text-xs text-gray-600'
                        >
                          First Name
                        </Label>
                        <Input
                          id='photoContributorFirstName'
                          placeholder='First name'
                          value={contributorFirstName}
                          onChange={(e) =>
                            setContributorFirstName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                      <div>
                        <Label
                          htmlFor='photoContributorLastName'
                          className='text-xs text-gray-600'
                        >
                          Last Name
                        </Label>
                        <Input
                          id='photoContributorLastName'
                          placeholder='Last name'
                          value={contributorLastName}
                          onChange={(e) =>
                            setContributorLastName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type='file'
                    accept='image/*'
                    multiple
                    onChange={(e) => handleFileUpload(e.target.files, 'photo')}
                    className='hidden'
                  />

                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    variant='outline'
                    className='w-full h-32 border-2 border-dashed border-orange-300 hover:border-orange-400 hover:bg-orange-50 transition-all duration-200 bg-white/90 backdrop-blur-sm shadow-sm'
                  >
                    <div className='text-center'>
                      <Camera className='h-8 w-8 text-orange-500 mx-auto mb-2' />
                      <p className='text-sm font-medium text-gray-700'>
                        Or click to upload additional photos
                      </p>
                      <p className='text-xs text-gray-500'>
                        PNG, JPG, GIF up to 15MB each
                      </p>
                    </div>
                  </Button>

                  {photos.length > 0 && (
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mt-6'>
                      {photos.map((photo) => (
                        <Card
                          key={photo.id}
                          className='overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-gray-100'
                        >
                          <div className='relative'>
                            <img
                              src={photo.preview || '/placeholder.svg'}
                              alt='Memory photo'
                              className='w-full h-48 object-cover'
                            />
                            <Button
                              size='sm'
                              variant='destructive'
                              className='absolute top-2 right-2 shadow-lg'
                              onClick={() => removeFile(photo.id, 'photo')}
                            >
                              <Trash2 className='h-4 w-4' />
                            </Button>
                          </div>
                          <CardContent className='p-4'>
                            <Label
                              htmlFor={`photo-caption-${photo.id}`}
                              className='text-sm font-medium text-gray-700'
                            >
                              Caption (optional)
                            </Label>
                            <Input
                              id={`photo-caption-${photo.id}`}
                              placeholder='Add a caption...'
                              value={photo.caption}
                              onChange={(e) =>
                                updateCaption(photo.id, e.target.value, 'photo')
                              }
                              className='mt-2 focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white/90'
                            />
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value='videos' className='space-y-6'>
                <div>
                  <Label className='text-base font-semibold text-gray-800'>
                    Upload Videos
                  </Label>
                  <p className='text-sm text-gray-600 mb-4 leading-relaxed'>
                    Share video memories that bring {firstName}'s story to life
                  </p>

                  {/* Contributor Information */}
                  <div className='mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200'>
                    <Label className='text-sm font-medium text-gray-700 mb-3 block'>
                      Who is sharing this memory? (Optional)
                    </Label>
                    <div className='grid grid-cols-2 gap-3'>
                      <div>
                        <Label
                          htmlFor='videoContributorFirstName'
                          className='text-xs text-gray-600'
                        >
                          First Name
                        </Label>
                        <Input
                          id='videoContributorFirstName'
                          placeholder='First name'
                          value={contributorFirstName}
                          onChange={(e) =>
                            setContributorFirstName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                      <div>
                        <Label
                          htmlFor='videoContributorLastName'
                          className='text-xs text-gray-600'
                        >
                          Last Name
                        </Label>
                        <Input
                          id='videoContributorLastName'
                          placeholder='Last name'
                          value={contributorLastName}
                          onChange={(e) =>
                            setContributorLastName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                    </div>
                  </div>

                  <input
                    ref={videoInputRef}
                    type='file'
                    accept='video/*'
                    multiple
                    onChange={(e) => handleFileUpload(e.target.files, 'video')}
                    className='hidden'
                  />

                  <Button
                    onClick={() => videoInputRef.current?.click()}
                    variant='outline'
                    className='w-full h-32 border-2 border-dashed border-orange-300 hover:border-orange-400 hover:bg-orange-50 transition-all duration-200 bg-white/90 backdrop-blur-sm shadow-sm'
                  >
                    <div className='text-center'>
                      <Video className='h-8 w-8 text-orange-500 mx-auto mb-2' />
                      <p className='text-sm font-medium text-gray-700'>
                        Or click to upload additional videos
                      </p>
                      <p className='text-xs text-gray-500'>
                        MP4, MOV, AVI up to 500MB each
                      </p>
                    </div>
                  </Button>

                  {videos.length > 0 && (
                    <div className='grid grid-cols-1 gap-6 mt-6'>
                      {videos.map((video) => (
                        <Card
                          key={video.id}
                          className='overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-gray-100'
                        >
                          <div className='relative'>
                            <video
                              src={video.preview}
                              className='w-full h-48 object-cover'
                              controls
                            />
                            <Button
                              size='sm'
                              variant='destructive'
                              className='absolute top-2 right-2 shadow-lg'
                              onClick={() => removeFile(video.id, 'video')}
                            >
                              <Trash2 className='h-4 w-4' />
                            </Button>
                          </div>
                          <CardContent className='p-4'>
                            <Label
                              htmlFor={`video-caption-${video.id}`}
                              className='text-sm font-medium text-gray-700'
                            >
                              Caption (optional)
                            </Label>
                            <Input
                              id={`video-caption-${video.id}`}
                              placeholder='Add a caption...'
                              value={video.caption}
                              onChange={(e) =>
                                updateCaption(video.id, e.target.value, 'video')
                              }
                              className='mt-2 focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white/90'
                            />
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value='audio' className='space-y-6'>
                <div>
                  <Label className='text-base font-semibold text-gray-800'>
                    Record Audio Memory
                  </Label>
                  <p className='text-sm text-gray-600 mb-4 leading-relaxed'>
                    Record a voice message sharing your memories of {firstName}
                  </p>

                  {/* Contributor Information */}
                  <div className='mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200'>
                    <Label className='text-sm font-medium text-gray-700 mb-3 block'>
                      Who is sharing this memory? (Optional)
                    </Label>
                    <div className='grid grid-cols-2 gap-3'>
                      <div>
                        <Label
                          htmlFor='audioContributorFirstName'
                          className='text-xs text-gray-600'
                        >
                          First Name
                        </Label>
                        <Input
                          id='audioContributorFirstName'
                          placeholder='First name'
                          value={contributorFirstName}
                          onChange={(e) =>
                            setContributorFirstName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                      <div>
                        <Label
                          htmlFor='audioContributorLastName'
                          className='text-xs text-gray-600'
                        >
                          Last Name
                        </Label>
                        <Input
                          id='audioContributorLastName'
                          placeholder='Last name'
                          value={contributorLastName}
                          onChange={(e) =>
                            setContributorLastName(e.target.value)
                          }
                          className='mt-1'
                        />
                      </div>
                    </div>
                  </div>

                  <Card className='p-6 text-center shadow-sm border border-gray-100 bg-white/90 backdrop-blur-sm'>
                    {!isRecording ? (
                      <div className='space-y-4'>
                        <div className='mx-auto w-20 h-20 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 flex items-center justify-center shadow-lg'>
                          <Mic className='h-8 w-8 text-white' />
                        </div>
                        <div>
                          <h3 className='font-semibold mb-2 text-gray-800'>
                            Ready to record
                          </h3>
                          <p className='text-sm text-gray-600 mb-4 leading-relaxed'>
                            Click the button below to start recording your
                            memory
                          </p>
                          <Button
                            onClick={startRecording}
                            className='bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-md'
                          >
                            <Mic className='h-4 w-4 mr-2' />
                            Start Recording
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className='space-y-4'>
                        <div className='mx-auto w-20 h-20 rounded-full bg-red-500 flex items-center justify-center animate-pulse shadow-lg'>
                          <MicOff className='h-8 w-8 text-white' />
                        </div>
                        <div>
                          <h3 className='font-semibold mb-2 text-gray-800'>
                            Recording...
                          </h3>
                          <p className='text-2xl font-mono text-red-500 mb-4 font-semibold'>
                            {formatTime(recordingTime)}
                          </p>
                          <Button
                            onClick={stopRecording}
                            variant='destructive'
                            className='shadow-md'
                          >
                            <MicOff className='h-4 w-4 mr-2' />
                            Stop Recording
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>

                  {audioRecordings.length > 0 && (
                    <div className='space-y-4 mt-6'>
                      <h4 className='font-semibold text-gray-800'>
                        Your Recordings
                      </h4>
                      {audioRecordings.map((recording) => (
                        <Card
                          key={recording.id}
                          className='p-4 shadow-sm border border-gray-100 bg-white/90 backdrop-blur-sm'
                        >
                          <div className='flex items-center justify-between'>
                            <div className='flex items-center gap-3'>
                              <div className='w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center'>
                                <Mic className='h-4 w-4 text-orange-600' />
                              </div>
                              <div>
                                <p className='font-medium text-gray-800'>
                                  Audio Memory
                                </p>
                                <p className='text-sm text-gray-600'>
                                  Duration: {formatTime(recording.duration)}
                                </p>
                              </div>
                            </div>
                            <div className='flex items-center gap-2'>
                              <audio
                                controls
                                src={recording.url}
                                className='h-8'
                              />
                              <Button
                                size='sm'
                                variant='destructive'
                                className='shadow-sm'
                                onClick={() =>
                                  removeAudioRecording(recording.id)
                                }
                              >
                                <Trash2 className='h-4 w-4' />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            {/* Upload Status Display */}
            {uploadStatus.type && (
              <div className='mt-6'>
                <div
                  className={`p-4 rounded-lg shadow-sm ${
                    uploadStatus.type === 'success'
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {uploadStatus.message}
                </div>
              </div>
            )}

            {/* Submit Section */}
            <div className='mt-8 pt-6 border-t border-gray-200'>
              <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
                <div className='text-sm text-gray-600'>
                  {hasContent ? (
                    <span className='text-green-600 font-medium'>
                      ✓ Memory ready to share
                    </span>
                  ) : (
                    <span>Add content to share your memory</span>
                  )}
                </div>
                <div className='flex gap-3'>
                  <Button variant='outline' className='shadow-sm'>
                    Save Draft
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={!hasContent || isSubmitting}
                    className='bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-md'
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className='animate-spin h-4 w-4 mr-2' />
                        Sharing
                      </>
                    ) : (
                      'Share Memory'
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Background Decoration */}
      <div className='fixed inset-0 -z-10 overflow-hidden'>
        <div className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-amber-200/30 to-orange-300/30 blur-3xl'></div>
        <div className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-gradient-to-tr from-orange-200/30 to-amber-300/30 blur-3xl'></div>
      </div>
    </div>
  );
}

# Project Brief: MemoryBook

## Project Overview

MemoryBook is a Next.js-based digital memorial platform that allows users to create, manage, and share multimedia memorials for their loved ones. The platform provides a seamless way to preserve memories through photos, videos, and stories while offering subscription-based plans for extended features.

## Core Problem Statement

Families and friends need a dedicated, respectful platform to preserve and share memories of loved ones that goes beyond traditional social media platforms. Current solutions lack the specific features, privacy controls, and reverent presentation needed for memorial content.

## Primary Goals

1. **Create Digital Memorials**: Enable users to create beautiful, personalized memorial pages for deceased loved ones
2. **Media Management**: Provide robust photo and video upload, storage, and organization capabilities
3. **Collaborative Memories**: Allow multiple family members and friends to contribute content and memories
4. **Social Engagement**: Enable meaningful interactions through likes and respectful comments on shared memories
5. **Subscription Model**: Implement tiered pricing plans with different storage and feature limits
6. **Respectful Experience**: Maintain a dignified, peaceful user experience appropriate for grief and remembrance

## Key Success Metrics

- User signup and memorial creation completion rate
- Successful payment conversion from free to premium plans
- User engagement with media upload and management features
- Collaborative participation (multiple contributors per memorial)
- Social interaction rates (likes and comments on shared memories)
- User retention and subscription renewals

## Target Users

- **Primary**: Family members creating memorials for deceased relatives
- **Secondary**: Friends contributing to existing memorials
- **Tertiary**: Organizations creating memorials for community members

## Core Features (MVP)

1. User authentication (Google OAuth + email/password)
2. Memorial creation with basic information
3. Photo/video upload and storage
4. Media gallery with lightbox viewing
5. Social interactions (likes and comments on memories)
6. Subscription plans and payment processing
7. User dashboard for memorial management
8. Collaborative access and permissions

## Technical Foundation

- **Framework**: Next.js 15 with TypeScript
- **Authentication**: NextAuth.js with Google OAuth
- **Database**: AWS DynamoDB with multi-table design for scalable data storage
- **File Storage**: AWS S3 for media files with presigned uploads
- **Payment**: Stripe integration for subscription management
- **Hosting**: Vercel deployment
- **Styling**: Tailwind CSS for responsive design

## Project Constraints

- Must handle large media files efficiently
- Requires careful privacy and access controls
- Must scale to support multiple memorials per user
- Payment processing must be secure and compliant
- User experience must be intuitive during emotional/difficult times

## Definition of Done

The project is complete when users can:

1. Sign up and authenticate successfully
2. Create and customize memorial pages
3. Upload and organize photos/videos
4. Invite others to contribute to memorials
5. Like and comment on shared memories in a respectful manner
6. Manage their own social contributions (edit/delete comments)
7. Complete payment transactions for premium features
8. Manage their account and memorials through a dashboard
9. View and interact with memorial content in a beautiful, respectful interface

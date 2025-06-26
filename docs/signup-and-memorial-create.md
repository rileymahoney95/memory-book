# MemoryBook Signup Flow and Memorial Creation Plan

Below is a step-by-step outline detailing how a user would go from landing on your site to creating a memorial and making a payment. It weaves together the user experience (UX) with the system requirements (NextAuth, AWS resources, etc.) that you already have in place. This can serve as a roadmap for prioritizing features and implementing a smooth flow.

---

## 1. Landing Page and Sign-Up Flow

### 1.1 Landing Page
1. **Hero Section**: Large banner with a call to action (“Create a Memorial,” “Get Started,” etc.).  
2. **Value Proposition**: Brief explanation of MemoryBook’s purpose and benefits.  
3. **Sign Up Button**: Prominent button leading to the sign-up process.  

**Technical Implementation:**
- **Route:** `/` or root domain.
- **Marketing Content:** Use static content or a CMS for easy updates.
- **Call to Action Button:** Link to your sign-up route (e.g. `/signup`).

### 1.2 Sign-Up (Using NextAuth)
1. **Options to Sign Up**: 
   - **Sign up with Google** (using NextAuth Google provider).  
   - **Email/Password Sign Up** (optional, if you want to support manual sign up).  
2. **Account Creation**:
   - **Google Auth**: Collect user’s name, email, Google profile image, etc., from the OAuth response.  
   - **Email/Password**: Collect user’s name, email, password; store in user DB.  

**Technical Implementation:**
- **NextAuth Configuration**: 
  - Make sure you have a Google OAuth client ID/secret set up.  
  - If using email/password, set up the appropriate credentials provider.  
- **DynamoDB**: A `Users` table containing user ID, name, email, etc. If you are letting NextAuth handle the user data in a default adapter, ensure it’s stored properly in your DB.  
- **Redirect on Success**: Post sign-up, redirect to your “Onboarding/Wizard” flow (e.g. `/onboarding`).  

---

## 2. Onboarding Wizard (Post-Sign-Up)

The idea of an “Onboarding Wizard” is to gather essential information in a guided flow.

### 2.1 Welcome Screen
1. **Greeting**: “Welcome to MemoryBook!”  
2. **Explanation**: Quick explanation of how to create a memorial.  
3. **Button**: “Create My First Memorial” -> moves user to Step 2.

**Technical Implementation:**
- **Route:** `/onboarding/welcome`.  
- **Data Storage**: Not much is saved here except perhaps a flag in the user record that they’ve completed the welcome step.  

### 2.2 Memorial Setup (Wizard Step)
1. **Memorial Title / Name**: “What is your loved one’s name?”  
2. **Basic Details**: e.g., birth date, date of passing, short summary or obituary snippet.  
3. **Cover Image**: Option to upload a primary photo or select from previously uploaded images (if any).  
4. **Next Button**: Moves user to the next step.

**Technical Implementation:**
- **Data Model**: 
  - `Memorial` table in DynamoDB with fields: 
    - `memorialId` (UUID),
    - `ownerId` (the user who created it),
    - `nameOfLovedOne`,
    - `dates`,
    - `shortBio`,
    - `coverImageURL`,
    - etc.
- **API Route**: `/api/memorial/create`.  
  - Accepts POST data with the memorial details, saves to DynamoDB.  
  - Returns the newly created memorial object (including a `memorialId`).  
- **S3 Interaction**: If the user uploads a cover image, you can use your existing S3 upload component or a separate route to handle cover image.  
- **UX**: Provide progress indicators (e.g., “Step 1 of 4”).  

### 2.3 Memorial Customization (Wizard Step)
1. **Optional Additional Fields**: e.g., location of service, funeral or memorial event dates, personal messages.  
2. **Theme/Style**: If you plan to offer different color schemes or themes for the memorial page, the user can pick one.  
3. **Next Button**: Moves user to payment plan selection.

**Technical Implementation:**
- **API Route**: `/api/memorial/update/{memorialId}`.  
  - Accepts PATCH/PUT data to update fields like theme, location, etc.  
- **DynamoDB**: Update the existing `Memorial` record.  

---

## 3. Plan Selection and Payment Flow

### 3.1 Plan Selection
1. **Free vs. Premium Plans**: Outline what the user gets for each plan (e.g., storage limits, advanced features).  
2. **Select Plan**: User chooses which plan they want.  
3. **Proceed to Checkout** button.

**Technical Implementation:**
- **UI**: Cards listing plan features and cost.  
- **Plan Data**: Could be in a small JSON config or stored in DynamoDB.  

### 3.2 Checkout (Stripe or Other Payment Provider)
1. **Payment Method**: Collect credit card or payment details (Stripe Elements or Payment Provider’s widget).  
2. **Billing Information**: Name, address, email confirmation if needed.  
3. **Confirm Payment**: Summarize plan cost and any recurring charges.  

**Technical Implementation:**
- **Server-Side**: 
  - Create a Checkout Session with Stripe (or provider) via an API route: `/api/payment/checkout`.  
  - Store the session ID in your system.  
- **Front-End**: 
  - Use the session ID to present the payment UI.  
  - On successful payment, user is redirected to your “Payment Success” page.  

### 3.3 Payment Success & Subscription Activation
1. **Payment Success Screen**: “Congrats! Your memorial is now live.”  
2. **Subscription Info**: If using subscription-based pricing, note that the user’s plan is now active.  
3. **View Memorial**: Button that directs user to the newly created memorial page.  

**Technical Implementation:**
- **Webhook**: Use a Stripe (or payment provider) webhook to confirm successful payment.  
  - On success, update the `Memorial` item in DynamoDB with a `planType` or `isActive: true` field.  
  - Optionally store subscription data in a `Subscriptions` table or in the user’s profile.  
- **Route**: `/payment/success`.  

---

## 4. Memorial Page

### 4.1 Memorial Overview Page
1. **Header Section**: Deceased’s name, birth and death dates, cover image.  
2. **Obituary or Summary**: Short biography.  
3. **Tab Navigation**: 
   - **Overview**  
   - **Media Gallery**  
   - **Upload Media**  
   - (Optional) Guestbook, Stories, etc.  

**Technical Implementation:**
- **Route**: `/{memorialId}` or `/memorial/{memorialId}`.  
- **Data Fetching**: 
  - A server-side or client-side call to your `/api/memorial/{memorialId}` to get the memorial details from DynamoDB.  
- **Protected Content**: Some or all tabs could be behind an authentication check if you only want invited contributors to upload or see certain content.  

### 4.2 Media Gallery
1. **Grid or Mosaic Layout**: Display photos that have been uploaded.  
2. **Filtering/Tagging**: Optionally, let users filter by date or tag.  
3. **Lightbox View**: Click an image to enlarge.  

**Technical Implementation:**
- **S3**: Images in S3.  
- **DynamoDB**: Each media item has metadata (filename, memorialId, userId, etc.).  
- **API**: `/api/media?memorialId=xxx` fetches all media for that memorial.  

### 4.3 Upload Media
1. **Drag & Drop or Button**: A box to select images from local drive.  
2. **File Validation**: Accept only images or show an error if the plan doesn’t allow more uploads.  
3. **Upload**: Files are sent to your S3 upload route.  
4. **Metadata Storage**: On success, store metadata in DynamoDB via your existing Lambda/API route.

**Technical Implementation:**
- **AWS S3 Signed URLs**: Already implemented.  
- **API**: Calls your `POST /api/media/upload`.  
- **UI**: Provide progress indicators and success/failure feedback.  

---

## 5. Post-Payment User Management

### 5.1 My Account / Dashboard
1. **Memorial List**: If a user can create multiple memorials, show them all.  
2. **Subscription Management**: Show current plan, renewal date, upgrade options.  
3. **Profile Settings**: Name, email, password (if applicable), or link to manage Google account.  

**Technical Implementation:**
- **NextAuth Session**: Identify the user, fetch associated memorials from DynamoDB.  
- **Route**: `/dashboard` or `/account`.  

### 5.2 Invite Collaborators
1. **Add Contributor Button**: Let the owner invite friends/family to view/upload.  
2. **Email Invitation**: A link that allows the invited user to either sign up or, if they already have an account, log in.  
3. **Permissions**: Distinguish between “view-only” and “can-upload media” roles.  

**Technical Implementation:**
- **API**: `/api/memorial/invite`.  
- **DynamoDB**: 
  - A secondary table or a field in `Memorial` for `collaborators`.  
  - Store each collaborator’s userId and role.  
- **Auth Check**: On the memorial page, read user’s role to determine if they can upload content.

---

## 6. Edge Cases & Additional Considerations

1. **Free Trials / Grace Periods**: If you want to allow them to create a memorial and upload a small number of images before paying.  
2. **Refunds / Cancellations**: Handling subscription cancellations or refunds.  
3. **Multiple Memorials**: Some users might want to create multiple memorials for different relatives. Factor this into your data model.  
4. **Email Notifications**: 
   - After successful payment, “Your Memorial is Live!”  
   - After invites, “You’ve been invited to contribute…”  
5. **Access Control**: Decide if you want the memorial to be fully public, or only visible to invited guests.

---

## Putting It All Together in a Cohesive User Flow

1. **User Lands on Homepage**  
   - Sees marketing content, clicks “Get Started.”  
2. **Sign Up**  
   - Chooses Google SSO or Email/Password.  
   - NextAuth handles authentication; user record is stored in DB.  
   - User is redirected to `/onboarding/welcome`.  
3. **Onboarding Wizard**  
   - **Welcome** -> **Memorial Creation** -> **Customization** -> **Plan Selection** -> **Payment**.  
4. **Payment Completion**  
   - If payment success, user is redirected to a “Thank you” page, subscription is active.  
5. **View Memorial**  
   - The user can now see their newly created memorial with the info they provided.  
   - They can add photos immediately or invite others.  

---

## Summary

By following these steps, you’ll create a guided experience from the initial sign up all the way to finalizing payment and managing the memorial. You have much of the core functionality (NextAuth for user auth, S3/DynamoDB for media and data storage, working upload component), so the main work is stitching them together into a frictionless, user-friendly onboarding wizard and payment experience. Once that is in place, you can expand on features like collaborator invitations, advanced gallery features, or additional customization for each memorial.

This plan gives you a clear roadmap for:
- **UI/UX** (step-by-step user flow),
- **Backend** (API endpoints, data models, access control),
- **Payment** (checkout, subscription handling, webhooks),
- **Post-Payment** (memorial management, invites, account dashboard).

Following this structure ensures you provide a straightforward journey for users, increasing their likelihood of completing the memorial creation and successfully paying for the plan they select.
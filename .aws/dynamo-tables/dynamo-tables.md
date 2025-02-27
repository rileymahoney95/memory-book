# DynamoDB Table Schemas for MemoryBook

## 1. Users Table

### Table Name
Users

### Primary Key
- **Partition Key**: `userId` (String)

### Sort Key
- **Sort Key**: none

### Attributes
| Attribute     | Description                                                  |
|---------------|--------------------------------------------------------------|
| `userId`      | **PK**. A unique identifier for the user (e.g., a UUID).     |
| `name`        | The user’s display name.                                     |
| `email`       | The user’s email address (optional GSI).                     |
| `createdAt`   | Timestamp of user creation.                                  |
| `profilePhoto`| URL or S3 key for their profile picture (if applicable).     |
| `role`        | The user's role (e.g. "admin", "user").                      |

---

## 2. Memorials Table

### Table Name
Memorials

### Primary Key
- **Partition Key**: `memorialId` (String)

### Sort Key
- **Sort Key**: none

### Attributes
| Attribute       | Description                                                                 |
|-----------------|-----------------------------------------------------------------------------|
| `memorialId`    | **PK**. Unique ID for the memorial (UUID or similar).                        |
| `name`          | Memorial name or the name of the deceased (e.g., "John Doe").               |
| `memorialType`  | The type of memorial (e.g., "in-person", "virtual").               |
| `memorialUrl`   | The URL of the memorial.                                      |
| `memorialPhoto` | The URL of the memorial photo.                                      |
| `dateOfBirth`   | Date of birth.                                                              |
| `dateOfDeath`   | Date of death.                                                              |
| `shortBio`      | Brief memorial biography text.                                              |
| `ownerUserId`   | The `userId` of the memorial’s primary owner.                               |
| `slug`          | A unique slug if you want friendly URLs (e.g., "john-doe").                 |
| `createdAt`     | Timestamp when the memorial was created.                                    |
| `status`        | The status of the memorial (e.g., "active", "archived").         |
| `visibility`    | The visibility of the memorial (e.g., "public", "private", "deleted").      |
| `serviceDate`   | The date of the memorial service.                                  |
| `location`      | The location of the memorial.                                      |
| `serviceUrl`    | The URL of the memorial service.                                      |

---

## 3. Media Table

This table stores media metadata for each memorial. We’ll use a composite key so that each memorial can have many media items.

### Table Name
Media

### Primary Key
- **Partition Key**: `memorialId` (String)
- **Sort Key**: `mediaId` (String)

**`memorialId`** groups all media items under the same memorial, and **`mediaId`** uniquely identifies each piece of media (could be a UUID or something that references the upload event).

### Attributes
| Attribute         | Description                                                                               |
|-------------------|-------------------------------------------------------------------------------------------|
| `memorialId`      | **PK**. The same `memorialId` from the Memorials table so we can group items by memorial. |
| `mediaId`         | **SK**. Unique ID for the media item.                                                    |
| `status`          | The status of the media item (e.g., "public", "private", "deleted").                     |
| `s3Key`           | The S3 object key/path.                                                                  |
| `contentType`     | MIME type (e.g., "image/jpeg").                                                           |
| `mediaType`       | The type of media (e.g., "image", "video").                                                 |
| `fileSize`        | The size of the file in bytes.                                                           |
| `caption`         | Optional caption or description for the media.                                            |
| `originalFileName` | The original file name of the media.                                                   |
| `processingStatus` | The status of the media processing (e.g., "pending", "completed", "failed").             |
| `uploadedByUserId`  | The `userId` of whoever uploaded the media.                                              |
| `uploadedByEmail` | The email of whoever uploaded the media.                                                 |
| `uploadedAt`      | Timestamp when the media was uploaded.                                                   |

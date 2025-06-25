# TODO

- Build out memorial dashboard
  
  Summary of the Fix

  The issue was that DynamoDB table schema was still expecting mediaId as the sort key, but we changed our MediaRecord interface to use uuid.

  What I implemented:

  1. Dual-field approach: The application logic uses uuid but DynamoDB operations use mediaId
  2. Compatibility layer: When creating records, I set mediaId: uuid in the DynamoDB item
  3. Updated all database operations: All DynamoDB Key objects now use mediaId: uuid instead of uuid

  How it works now:
  - Application logic continues to use uuid field
  - DynamoDB operations use mediaId as the sort key (with the UUID value)
  - Clean URLs still work: /api/media/{memorialId}/{uuid}/delete
  - No data migration needed

  Next Steps for Full Migration (Optional):

  If you want to fully migrate to UUID-based DynamoDB schema:

  1. Update DynamoDB table schema to use uuid as sort key instead of mediaId
  2. Remove the compatibility layer in createMediaRecord
  3. Update all Key objects back to use uuid instead of mediaId

MEDIA#1749518512434#1749518510916-Sarah birthday card 2:2.jpg

89496519-a831-4ac6-8fb0-44f5bc305c6a



Memorial creation
  - stock photos for cover photo

Emailing

flesh out public vs private
  - secure invite link??

- Improve media upload flow
  - media management flow

- Rate limiting

- make search case insensitive

# CloudFront Security Configuration for MemoryBook

## Issue Resolution: COEP Blocking CloudFront Images

The `(blocked:NotSameOriginAfterDefaultedToSameOriginByCoep)` error has been resolved by updating the security middleware to be more permissive for media resources.

### Changes Made

1. **Cross-Origin-Embedder-Policy**: Changed from `require-corp` to `unsafe-none`
2. **Cross-Origin-Resource-Policy**: Set to `cross-origin` for media endpoints
3. **CORS Configuration**: Added CloudFront domain support

### CloudFront Distribution Configuration

To ensure optimal security and functionality, configure your CloudFront distribution with these headers:

#### Response Headers Policy

```yaml
# CloudFront Response Headers Policy
Cross-Origin-Resource-Policy: cross-origin
Cross-Origin-Embedder-Policy: unsafe-none
Access-Control-Allow-Origin: https://your-domain.com
Access-Control-Allow-Methods: GET, HEAD, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
Cache-Control: public, max-age=31536000, immutable
```

#### S3 Bucket CORS Configuration

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": [
      "https://your-domain.com",
      "http://localhost:3000"
    ],
    "ExposeHeaders": [
      "ETag",
      "Content-Length",
      "Content-Type"
    ],
    "MaxAgeSeconds": 3000
  }
]
```

### Environment Variables

Add to your `.env.local` or production environment:

```bash
# CloudFront domain for CORS allowlist
CLOUDFRONT_DOMAIN_URL=https://your-cloudfront-domain.cloudfront.net

# Your main application URL
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Security Considerations

#### Current Configuration (Recommended for Media Apps)
- **COEP**: `unsafe-none` - Allows cross-origin resources without CORP headers
- **CORP**: `cross-origin` for media, `same-origin` for other resources
- **COOP**: `same-origin` - Maintains popup security

#### Alternative High-Security Configuration
If you need stronger isolation and can configure CloudFront properly:

```javascript
// For high-security environments with proper CloudFront setup
response.headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
```

This requires CloudFront to send proper CORP headers.

### Testing the Fix

1. **Clear Browser Cache**: Hard refresh (Cmd+Shift+R or Ctrl+Shift+R)
2. **Check Network Tab**: Verify images load without COEP errors
3. **Test Different Browsers**: Ensure cross-browser compatibility

### CloudFront Response Headers Configuration

In your CloudFront distribution, add a Response Headers Policy with:

```
Cross-Origin-Resource-Policy: cross-origin
Vary: Origin
Access-Control-Allow-Origin: https://your-domain.com
Access-Control-Allow-Methods: GET, HEAD, OPTIONS
Access-Control-Max-Age: 86400
```

### Production Deployment Checklist

- [ ] Update CloudFront distribution with proper headers
- [ ] Configure S3 bucket CORS policy
- [ ] Set environment variables for CloudFront domain
- [ ] Test image loading in production
- [ ] Verify security headers in browser dev tools
- [ ] Monitor for any new COEP/CORP errors

### Monitoring

Monitor your application logs for:
- COEP/CORP related errors
- Failed image loads from CloudFront
- CORS preflight failures

The middleware will log these security events for debugging.

## Summary

The COEP blocking issue has been resolved by:
1. Using `unsafe-none` COEP policy (safe for media applications)
2. Allowing cross-origin access for media resources
3. Maintaining security for non-media endpoints
4. Adding CloudFront domain support

Your CloudFront images should now load correctly without security errors.
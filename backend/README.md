# ProfFile Backend

Firebase Authentication backend server for the ProfFile application.

## Features

- 🔥 Firebase Admin SDK integration
- 🔐 Google OAuth authentication
- 🛡️ JWT token verification
- 🚀 Express.js REST API
- 🔒 Security middleware (CORS, Helmet, Rate limiting)
- ✅ Input validation
- 📝 Comprehensive error handling
- 🧪 Health check endpoints

## Quick Start

### Prerequisites

- Node.js (v16 or higher)
- Firebase project with Authentication enabled
- Google Cloud Console project with OAuth 2.0 configured

### Installation

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Fill in your Firebase and Google OAuth credentials in `.env` file.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:5000`

## Firebase Setup

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select existing one
3. Enable Authentication and add Google as sign-in provider

### 2. Generate Service Account Key

1. Go to Project Settings > Service Accounts
2. Click "Generate new private key"
3. Download the JSON file
4. Copy the values to your `.env` file

### 3. Configure Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your Firebase project
3. Go to APIs & Services > Credentials
4. Create OAuth 2.0 Client IDs
5. Add authorized origins and redirect URIs
6. Copy Client ID and Secret to `.env` file

## Environment Variables

Required environment variables (see `.env.example` for complete list):

```env
# Server Configuration
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173

# Firebase Admin SDK
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/google` | Verify Google ID token | No |
| POST | `/api/auth/verify` | Verify Firebase token | Yes |
| GET | `/api/auth/profile` | Get user profile | Yes |
| POST | `/api/auth/revoke` | Revoke refresh tokens | Yes |
| DELETE | `/api/auth/delete` | Delete user account | Yes |
| GET | `/api/auth/health` | Service health check | No |

### General

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |

## Usage Examples

### Google Sign-In

```javascript
// Frontend: Send Google ID token to backend
const response = await fetch('http://localhost:5000/api/auth/google', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    idToken: googleIdToken, // From Google Sign-In
  }),
});

const data = await response.json();
// Use data.customToken to sign in to Firebase
```

### Authenticated Requests

```javascript
// Include Firebase ID token in Authorization header
const response = await fetch('http://localhost:5000/api/auth/profile', {
  headers: {
    'Authorization': `Bearer ${firebaseIdToken}`,
  },
});
```

## Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **CORS**: Configured for your frontend domain
- **Helmet**: Security headers
- **Input Validation**: Request validation with express-validator
- **Token Verification**: Firebase ID token validation
- **Error Handling**: Comprehensive error responses

## Development

### Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run tests (not implemented yet)

### Project Structure

```
backend/
├── config/
│   ├── firebase.js       # Firebase Admin SDK setup
│   └── googleAuth.js     # Google OAuth client
├── middleware/
│   ├── auth.js          # Authentication middleware
│   └── errorHandler.js  # Error handling middleware
├── routes/
│   └── auth.js          # Authentication routes
├── .env.example         # Environment variables template
├── .gitignore          # Git ignore rules
├── package.json        # Dependencies and scripts
└── server.js           # Main server file
```

## Error Handling

The API returns consistent error responses:

```json
{
  "error": true,
  "message": "Error description",
  "code": "error_code"
}
```

Common error codes:
- `auth/id-token-expired` - Token has expired
- `auth/id-token-revoked` - Token has been revoked
- `auth/invalid-id-token` - Invalid token format
- `auth/user-not-found` - User not found

## Health Checks

Monitor your service health:

```bash
# Server health
curl http://localhost:5000/health

# Auth service health
curl http://localhost:5000/api/auth/health
```

## Deployment

### Environment Setup

1. Set `NODE_ENV=production`
2. Configure production Firebase project
3. Set production Google OAuth credentials
4. Update `FRONTEND_URL` to your production domain

### Security Considerations

- Never commit `.env` files
- Use environment variables for all secrets
- Enable Firebase App Check in production
- Configure proper CORS origins
- Use HTTPS in production
- Monitor Firebase usage and quotas

## Troubleshooting

### Common Issues

1. **Firebase initialization fails**
   - Check all required environment variables are set
   - Ensure private key format is correct (with \n characters)
   - Verify service account has proper permissions

2. **Google OAuth fails**
   - Verify Client ID and Secret are correct
   - Check authorized origins in Google Cloud Console
   - Ensure Google Sign-In is enabled in Firebase

3. **CORS errors**
   - Update `FRONTEND_URL` in environment variables
   - Check that your frontend domain is correct

4. **Token verification fails**
   - Ensure token is sent with 'Bearer ' prefix
   - Check token hasn't expired
   - Verify Firebase project configuration

## Support

For issues and questions:
1. Check Firebase Console for authentication logs
2. Review server logs for error details
3. Verify environment configuration
4. Test with health check endpoints

## License

This project is licensed under the ISC License.
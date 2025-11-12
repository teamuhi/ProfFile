const { OAuth2Client } = require('google-auth-library');

class GoogleAuthService {
  constructor() {
    this.client = null;
    this.clientId = process.env.GOOGLE_CLIENT_ID;
    this.clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    
    if (this.clientId) {
      this.client = new OAuth2Client(this.clientId, this.clientSecret);
    }
  }

  /**
   * Verify Google ID Token
   * @param {string} idToken - Google ID token
   * @returns {Promise<Object>} - Verified token payload
   */
  async verifyIdToken(idToken) {
    if (!this.client) {
      throw new Error('Google OAuth client not configured. Check GOOGLE_CLIENT_ID environment variable.');
    }

    try {
      const ticket = await this.client.verifyIdToken({
        idToken: idToken,
        audience: this.clientId,
      });

      const payload = ticket.getPayload();
      
      return {
        googleId: payload.sub,
        email: payload.email,
        name: payload.name,
        givenName: payload.given_name,
        familyName: payload.family_name,
        picture: payload.picture,
        emailVerified: payload.email_verified,
        locale: payload.locale,
        hostedDomain: payload.hd, // Google Workspace domain, if applicable
      };
    } catch (error) {
      console.error('Google token verification failed:', error);
      throw new Error(`Google token verification failed: ${error.message}`);
    }
  }

  /**
   * Get Google OAuth URL for authorization
   * @param {string} redirectUri - Redirect URI after authorization
   * @param {Array} scopes - OAuth scopes to request
   * @returns {string} - Authorization URL
   */
  getAuthUrl(redirectUri, scopes = ['openid', 'email', 'profile']) {
    if (!this.client) {
      throw new Error('Google OAuth client not configured');
    }

    return this.client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes,
      redirect_uri: redirectUri,
    });
  }

  /**
   * Exchange authorization code for tokens
   * @param {string} code - Authorization code from Google
   * @param {string} redirectUri - Redirect URI used in authorization
   * @returns {Promise<Object>} - Token response
   */
  async getTokens(code, redirectUri) {
    if (!this.client) {
      throw new Error('Google OAuth client not configured');
    }

    try {
      const { tokens } = await this.client.getToken({
        code: code,
        redirect_uri: redirectUri,
      });

      return tokens;
    } catch (error) {
      console.error('Token exchange failed:', error);
      throw new Error(`Token exchange failed: ${error.message}`);
    }
  }

  /**
   * Get user info using access token
   * @param {string} accessToken - Google access token
   * @returns {Promise<Object>} - User information
   */
  async getUserInfo(accessToken) {
    if (!this.client) {
      throw new Error('Google OAuth client not configured');
    }

    try {
      this.client.setCredentials({ access_token: accessToken });
      
      const response = await this.client.request({
        url: 'https://www.googleapis.com/oauth2/v2/userinfo',
      });

      return response.data;
    } catch (error) {
      console.error('Failed to get user info:', error);
      throw new Error(`Failed to get user info: ${error.message}`);
    }
  }

  /**
   * Check if Google OAuth is properly configured
   * @returns {boolean} - Configuration status
   */
  isConfigured() {
    return !!(this.client && this.clientId);
  }

  /**
   * Get configuration status
   * @returns {Object} - Configuration details
   */
  getConfigStatus() {
    return {
      configured: this.isConfigured(),
      hasClientId: !!this.clientId,
      hasClientSecret: !!this.clientSecret,
    };
  }
}

// Create singleton instance
const googleAuthService = new GoogleAuthService();

module.exports = googleAuthService;
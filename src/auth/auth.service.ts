import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Parse from 'parse/node';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private configService: ConfigService) {
    // Initialize Parse SDK using environment variables
    const appId = this.configService.get<string>('PARSE_APP_ID');
    const masterKey = this.configService.get<string>('PARSE_MASTER_KEY');
    const serverUrl = this.configService.get<string>('PARSE_SERVER_URL');

    if (!appId || !masterKey || !serverUrl) {
      throw new Error('Parse configuration is missing in environment variables.');
    }

    Parse.initialize(appId, masterKey);
    Parse.serverURL = serverUrl;
  }

  /**
   * Signs up a new user.
   * @param username The username for the new user.
   * @param password The password for the new user.
   * @param email The email for the new user.
   * @returns A Promise that resolves to an object containing the user ID and session token.
   */
  async signUp(username: string, password: string, email: string): Promise<{ id: string; sessionToken: string }> {
    try {
      const user = new Parse.User();
      user.set('username', username);
      user.set('password', password);
      user.set('email', email);

      const newUser = await user.signUp();
      this.logger.log(`User ${username} signed up successfully.`);
      return { id: newUser.id, sessionToken: newUser.getSessionToken() };
    } catch (error) {
      this.logger.error(`Error signing up user ${username}: ${error.message}`);
      throw error; // Re-throw to be handled by the controller
    }
  }

  /**
   * Logs in a user.
   * @param username The username of the user.
   * @param password The password of the user.
   * @returns A Promise that resolves to an object containing the user ID and session token.
   */
  async login(username: string, password: string): Promise<{ id: string; sessionToken: string }> {
    try {
      const user = await Parse.User.logIn(username, password);
      this.logger.log(`User ${username} logged in successfully.`);
      return { id: user.id, sessionToken: user.getSessionToken() };
    } catch (error) {
      this.logger.error(`Error logging in user ${username}: ${error.message}`);
      throw error; // Re-throw to be handled by the controller
    }
  }

  /**
   * Logs out the current user.
   * @param sessionToken The session token of the user to log out.
   * @returns A Promise that resolves when logout is successful.
   */
  async logout(sessionToken: string): Promise<void> {
    try {
      // For logout, we typically just invalidate the session on the client side
      // by deleting the token. However, if you need server-side invalidation,
      // you might need to manage a list of invalidated tokens.
      // Parse Server doesn't have a built-in logout endpoint that invalidates tokens server-side.
      // The session token itself is what authenticates the user.
      // For now, we'll just log the action.
      this.logger.log(`Logout requested for session token (token not invalidated server-side): ${sessionToken.substring(0, 10)}...`);
      // If you need true server-side logout, consider implementing a token blacklist mechanism.
    } catch (error) {
      this.logger.error(`Error during logout for token ${sessionToken.substring(0, 10)}...: ${error.message}`);
      // Logout errors are often not critical to propagate to the client
      // but logging them is good for monitoring.
    }
  }

  /**
   * Validates a session token and retrieves user information.
   * This is the core method that other services will call to verify a user's identity.
   * @param sessionToken The session token to validate.
   * @returns A Promise that resolves to an object containing user info (id, username, tenantId) if the token is valid.
   * @throws Error if the token is invalid or validation fails.
   */
  async validateToken(sessionToken: string): Promise<{ id: string; username: string; tenantId: string }> {
    try {
      // Use Parse.User.become to validate the session token and get the user object
      const user = await Parse.User.become(sessionToken);
      this.logger.log(`Session token validated for user ${user.getUsername()}.`);

      // Assuming tenantId is stored as a field on the Parse User object
      // You might need to adjust this based on your actual Parse User schema
      const tenantId = user.get('tenantId');
      
      if (!tenantId) {
          this.logger.warn(`User ${user.getUsername()} does not have a tenantId assigned.`);
          throw new Error('User is not associated with a tenant.');
      }

      // Return essential user information needed by other services
      return { 
          id: user.id, // Parse User's unique ID
          username: user.getUsername(), // Username
          tenantId: tenantId // Tenant identifier
      };
    } catch (error) {
      this.logger.error(`Error validating session token: ${error.message}`, error.stack);
      throw new Error('Invalid session token'); // Throw a generic error for the caller
    }
  }
}
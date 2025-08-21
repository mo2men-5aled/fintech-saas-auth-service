import { Controller, Post, Body, Delete, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { AuthService } from './auth.service';

// DTOs for request validation (you can create these in a separate dto/ folder if desired)
class SignUpDto {
  username: string;
  password: string;
  email: string;
}

class LoginDto {
  username: string;
  password: string;
}

class ValidateTokenDto {
  sessionToken: string;
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  async signUp(@Body() signUpDto: SignUpDto) {
    try {
      const result = await this.authService.signUp(signUpDto.username, signUpDto.password, signUpDto.email);
      return {
        message: 'User signed up successfully',
        userId: result.id,
        sessionToken: result.sessionToken,
      };
    } catch (error) {
      // Handle specific Parse errors if needed, or let NestJS handle generic ones
      this.logger.error('Signup failed', error.stack);
      throw error; // Re-throw to be handled by global filters or NestJS default error handling
    }
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    try {
      const result = await this.authService.login(loginDto.username, loginDto.password);
      return {
        message: 'Login successful',
        userId: result.id,
        sessionToken: result.sessionToken,
      };
    } catch (error) {
      this.logger.error('Login failed', error.stack);
      throw error; // Re-throw to be handled by global filters or NestJS default error handling
    }
  }

  // Token validation endpoint for other services
  // This endpoint will be called by other services to verify a user's session token
  @Post('validate')
  @HttpCode(HttpStatus.OK) // Explicitly set 200 OK status
  async validateToken(@Body() validateTokenDto: ValidateTokenDto) {
    try {
      const userInfo = await this.authService.validateToken(validateTokenDto.sessionToken);
      return {
        valid: true,
        user: userInfo,
      };
    } catch (error) {
      this.logger.error('Token validation failed', error.stack);
      // Return a 200 OK with a JSON body indicating invalid token, rather than a 4xx/5xx
      // This makes it easier for calling services to handle the response consistently.
      return {
        valid: false,
        message: error.message,
      };
    }
  }

  // Optional: Logout endpoint (primarily for client-side token invalidation guidance)
  @Delete('logout')
  @HttpCode(HttpStatus.NO_CONTENT) // 204 No Content for successful logout
  async logout(@Body('sessionToken') sessionToken: string) {
    if (!sessionToken) {
       // You might want to return a 400 Bad Request here if sessionToken is missing
       return { message: 'Session token is required for logout' };
    }
    
    // Call the service to log the logout action (note: Parse doesn't invalidate tokens server-side by default)
    await this.authService.logout(sessionToken);
    // Client should delete the token locally
    return { message: 'Logout processed (token should be deleted client-side)' };
  }
}
import type { VerifiedCognitoIdentity } from "../modules/auth/auth.types.js";
import type { UserProfile } from "../modules/users/user.types.js";

declare global {
  namespace Express {
    interface Request {
      auth?: VerifiedCognitoIdentity;
      user?: UserProfile;
    }
  }
}

export {};

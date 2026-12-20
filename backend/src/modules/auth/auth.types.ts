export interface VerifiedCognitoIdentity {
  cognitoSub: string;
  email: string | null;
  fullName: string | null;
  username: string | null;
  tokenUse: "access";
  scope: string[];
}

export interface CognitoTokenVerifier {
  verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity>;
}

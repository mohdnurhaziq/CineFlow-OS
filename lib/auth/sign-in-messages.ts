/** What a client is told when signing in fails, by the error `loginWithCredentials` returns. */
export function signInErrorMessage(error: string | undefined): string {
  switch (error) {
    case "RATE_LIMITED":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "TENANT_MISMATCH":
      return "This account belongs to a different studio.";
    case "INVALID_CREDENTIALS":
      return "Invalid email or password.";
    case "ACCOUNT_REMOVED":
      return "This account was removed by the studio.";
    default:
      return "Sign-in is temporarily unavailable. Please retry.";
  }
}

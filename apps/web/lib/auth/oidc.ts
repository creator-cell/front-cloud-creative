type AuthorizeUrlInput = {
  authorizeBaseUrl: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scope?: string;
};

export const buildAuthorizeUrl = ({
  authorizeBaseUrl,
  clientId,
  redirectUri,
  state,
  codeChallenge,
  scope = "openid profile email"
}: AuthorizeUrlInput): string => {
  const url = new URL(authorizeBaseUrl);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scope);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
};

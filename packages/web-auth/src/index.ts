// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// @zarel-ai/web-auth — authentication UI for Desk (and any Zarel app).
//
// Public surface: the sign-in forms (<Login>, <Register>, <RedeemCode>, <UpstreamChoices>) over a SignInTransport,
// <AuthFrame>, the OpenID Connect public client and the session it boots, and the overridable copy
// contract. Visual primitives come from the host via @zarel-ai/react's <PrimitivesProvider>.

export { Login } from './components/login.js';
export type { LoginProps } from './components/login.js';
export { Register } from './components/register.js';
export type { RegisterProps, RegistrationAgreement, UpstreamRegistration } from './components/register.js';
export { UpstreamChoices } from './components/upstream-choices.js';
export type { UpstreamChoicesProps } from './components/upstream-choices.js';
export { upstreamNoticeOf } from './components/upstream-notice.js';
export { RedeemCode } from './components/redeem-code.js';
export { Consent } from './components/consent.js';
export type { ConsentClient, ConsentProps } from './components/consent.js';
export { Recover } from './components/recover.js';
export type { RecoverProps } from './components/recover.js';
export { AccountPage } from './components/account-page.js';
export type { AccountPageProps } from './components/account-page.js';
export { AccountRefusal } from './account-api.js';
export type { AccountApi, AccountConsent, AccountMe, AccountMethod, AccountSessionView, AccountUpstream } from './account-api.js';
export type { RedeemCodeProps } from './components/redeem-code.js';
export { AuthFrame } from './components/auth-frame.js';
export { AuthDivider, AuthLink } from './components/auth-form.js';
export { SignInFailureNotice } from './components/sign-in-failure-notice.js';
export type { SignInFailureNoticeProps } from './components/sign-in-failure-notice.js';
export type { AuthFrameProps } from './components/auth-frame.js';
export { AuthProvider, useAuth, ANONYMOUS_USER_NAME, REFRESH_LOCK_NAME } from './auth-provider.js';
export type { AuthProviderProps, AuthContextValue } from './auth-provider.js';

export {
    AuthError,
    setDefaultAuthFetcher,
    getDefaultAuthFetcher,
    requireAuthFetcher,
} from './auth-fetcher.js';
export type { AuthFetcher, AuthLoginResult } from './auth-fetcher.js';
export { SignInRefusal } from './sign-in-transport.js';
export type {
    RecoverRedeemInput, RedeemInput, RegisterInput, RegistrationFieldDef, SignInInput, SignInTransport,
    UpstreamKind, UpstreamOption, UpstreamPrefill, UpstreamRedeemInput, UpstreamRegisterInput,
} from './sign-in-transport.js';

export { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES, resolveMessages, fill, MIN_PASSWORD_LENGTH } from './messages.js';
export type { AuthMessages } from './messages.js';

export { createOidcClient, OidcError } from './oidc-client.js';
export type { AccessToken, CallbackOutcome, OidcClient, OidcClientConfig, SignInFailure, SignInOptions } from './oidc-client.js';
export { CALLBACK_PATH, bootSession, oidcAuthFetcher } from './oidc-session.js';
export { takeAuthorizationResponse } from './authorization-response.js';
export type { AuthorizationResponse } from './authorization-response.js';

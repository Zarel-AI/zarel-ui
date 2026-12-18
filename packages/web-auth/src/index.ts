// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// @zarel-ai/web-auth — authentication UI for Desk (and any Zarel app).
//
// Public surface: the sign-in forms (<Login>, <Register>, <RedeemCode>, <UpstreamChoices>) over a SignInTransport,
// <AuthFrame>, the OpenID Connect public client and the session it boots, and the overridable copy
// contract. Visual primitives come from the host via @zarel-ai/react's <PrimitivesProvider>.

export { Login } from './components/login';
export type { LoginProps } from './components/login';
export { Register } from './components/register';
export type { RegisterProps, RegistrationAgreement, UpstreamRegistration } from './components/register';
export { UpstreamChoices } from './components/upstream-choices';
export type { UpstreamChoicesProps } from './components/upstream-choices';
export { upstreamNoticeOf } from './components/upstream-notice';
export { RedeemCode } from './components/redeem-code';
export { Consent } from './components/consent';
export type { ConsentClient, ConsentProps } from './components/consent';
export { Recover } from './components/recover';
export type { RecoverProps } from './components/recover';
export { AccountPage } from './components/account-page';
export type { AccountPageProps } from './components/account-page';
export { AccountRefusal } from './account-api';
export type { AccountApi, AccountConsent, AccountMe, AccountMethod, AccountSessionView, AccountUpstream } from './account-api';
export type { RedeemCodeProps } from './components/redeem-code';
export { AuthFrame } from './components/auth-frame';
export { AuthDivider, AuthLink } from './components/auth-form';
export { SignInFailureNotice } from './components/sign-in-failure-notice';
export type { SignInFailureNoticeProps } from './components/sign-in-failure-notice';
export type { AuthFrameProps } from './components/auth-frame';
export { AuthProvider, useAuth, ANONYMOUS_USER_NAME, REFRESH_LOCK_NAME } from './auth-provider';
export type { AuthProviderProps, AuthContextValue } from './auth-provider';

export {
    AuthError,
    setDefaultAuthFetcher,
    getDefaultAuthFetcher,
    requireAuthFetcher,
} from './auth-fetcher';
export type { AuthFetcher, AuthLoginResult } from './auth-fetcher';
export { SignInRefusal } from './sign-in-transport';
export type {
    RecoverRedeemInput, RedeemInput, RegisterInput, RegistrationFieldDef, SignInInput, SignInTransport,
    UpstreamKind, UpstreamOption, UpstreamPrefill, UpstreamRedeemInput, UpstreamRegisterInput,
} from './sign-in-transport';

export { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES, resolveMessages, fill, MIN_PASSWORD_LENGTH } from './messages';
export type { AuthMessages } from './messages';

export { createOidcClient, OidcError } from './oidc-client';
export type { AccessToken, CallbackOutcome, OidcClient, OidcClientConfig, SignInFailure, SignInOptions } from './oidc-client';
export { CALLBACK_PATH, bootSession, oidcAuthFetcher } from './oidc-session';
export { takeAuthorizationResponse } from './authorization-response';
export type { AuthorizationResponse } from './authorization-response';

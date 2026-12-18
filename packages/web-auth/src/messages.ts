// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Desk web auth (Spec 1) — injectable UI copy (ADR-0093 i18n seam).
//
// The package does not depend on @zarel-ai/react's typed message keys; it
// carries its own minimal copy contract with English defaults that a host can
// override per-locale (bilingual EN/ES is formalized in the polish slice). Copy
// is anti-overclaim and refusal-free by construction (login states facts only).

export interface AuthMessages {
    /** The heading over the sign-in form, on every surface that renders one. */
    readonly signInHeading: string;
    /** The heading over the registration form. */
    readonly registerHeading: string;
    readonly identifierLabel: string;
    readonly passwordLabel: string;
    readonly submitLabel: string;
    readonly submittingLabel: string;
    /** Shown when the server refuses who the person is — opaque, never reveals why. */
    readonly invalidCredentials: string;
    /** Shown for non-auth failures (network / server). */
    readonly genericError: string;
    // Register
    readonly registerSubmitLabel: string;
    readonly registerSubmittingLabel: string;
    readonly passwordConfirmationLabel: string;
    readonly passwordTooShort: string;
    readonly passwordMismatch: string;
    readonly registrationDisabled: string;
    readonly registrationConflict: string;
    // Redeem a credential code — an invitation or a reset; the page cannot tell which, and need not.
    readonly redeemHeading: string;
    readonly redeemIdentityLabel: string;
    /** The code field, when the person types the code they were handed rather than following a link that carries it. */
    readonly redeemCodeLabel: string;
    readonly redeemSubmitLabel: string;
    readonly redeemSubmittingLabel: string;
    /** Shown for the opaque refusal — never reveals unknown/wrong/expired/used/superseded. */
    readonly redeemError: string;
    /** Static password minimum hint (min length is fixed at MIN_PASSWORD_LENGTH). */
    readonly passwordHint: string;
    readonly passwordTooLong: string;
    /** Under a registration field the server refused. */
    readonly fieldInvalid: string;
    // The agreement under the registration form, when the tenant declares where its terms are.
    readonly registerAgreementPrefix: string;
    readonly termsOfService: string;
    readonly privacyPolicy: string;
    readonly agreementAnd: string;
    // Moving between the views of one sign-in, and leaving it. A prompt is the question under the card,
    // its link the move it offers: "Don't have an account? Create an account".
    readonly noAccountPrompt: string;
    readonly toRegister: string;
    readonly haveAccountPrompt: string;
    readonly toSignIn: string;
    /** From recovering access or redeeming a code, back to the sign-in view. */
    readonly backToSignIn: string;
    readonly leave: string;
    /** The word between the upstreams' buttons and the password form. */
    readonly orDivider: string;
    /** The sign-in itself is over (it took too long, or was finished elsewhere). */
    readonly signInExpired: string;
    /** Back from the sign-in pages, the sign-in did not complete: refused, or the answer unreadable. */
    readonly signInFailed: string;
    /** Back from the sign-in pages, the sign-in service could not be reached: a fault, not a refusal. */
    readonly signInUnavailable: string;
    readonly loading: string;
    // ADR-0148 D6 — a locked identifier: `{minutes}` is replaced by how long.
    readonly identifierLocked: string;
    // Recovering access on the sign-in pages.
    readonly toRecover: string;
    readonly recoverHeading: string;
    readonly recoverIntro: string;
    readonly recoverSubmitLabel: string;
    readonly recoverSubmittingLabel: string;
    /** After a request: the same words whoever asked, so they reveal nothing. */
    readonly recoverSent: string;
    /** The application offers no self-service recovery. */
    readonly recoverDisabled: string;
    readonly recoverRedeemSubmitLabel: string;
    readonly recoverAgain: string;
    // The account pages: who is signed in, recovery methods, the password, sessions.
    readonly accountHeading: string;
    readonly accountSignedInAs: string;
    readonly accountBack: string;
    readonly accountSignInAgain: string;
    // The language the person is addressed in.
    readonly languageHeading: string;
    readonly languageLabel: string;
    readonly languageNone: string;
    readonly languageEnglish: string;
    readonly languageSpanish: string;
    readonly languageSaved: string;
    readonly recoveryHeading: string;
    readonly recoveryIntro: string;
    readonly recoveryNone: string;
    readonly recoveryNotOffered: string;
    readonly emailLabel: string;
    readonly addMethodLabel: string;
    /** Adding an address asks the person's current password. */
    readonly addMethodPasswordLabel: string;
    readonly methodVerified: string;
    readonly methodPending: string;
    readonly verifyCodeLabel: string;
    readonly verifyLabel: string;
    readonly resendLabel: string;
    readonly removeLabel: string;
    readonly invalidAddress: string;
    /** A person holds the most recovery methods a person may. */
    readonly tooManyMethods: string;
    /** An address was sent as many codes as an hour allows. */
    readonly tooManyCodes: string;
    readonly verifyError: string;
    readonly passwordHeading: string;
    readonly currentPasswordLabel: string;
    readonly newPasswordLabel: string;
    readonly changePasswordLabel: string;
    readonly passwordChanged: string;
    readonly wrongCurrentPassword: string;
    readonly sessionsHeading: string;
    /** The account page's list of the clients the person allowed to act as them. */
    readonly connectedHeading: string;
    readonly connectedNone: string;
    readonly connectedSince: string;
    readonly connectedRevoke: string;
    readonly sessionCurrent: string;
    readonly sessionSignedIn: string;
    readonly sessionLastUsed: string;
    readonly endSession: string;
    readonly endAllSessions: string;
    readonly signedOutEverywhere: string;
    readonly unknownBrowser: string;
    // ADR-0148 D7 — upstream identity providers on the sign-in pages: `{label}` is the upstream's name.
    readonly upstreamContinue: string;
    /** The upstream is not offered here, or could not be reached; other ways in still work. */
    readonly upstreamUnavailable: string;
    // What the page says about a round trip that came back without signing anyone in (`?upstream=`).
    /** An identity this application has no account for, where it lets no one register. */
    readonly upstreamNoAccount: string;
    /** The person cancelled at the upstream, or it refused the request. */
    readonly upstreamDeclined: string;
    /** The upstream's answer did not pass a check. */
    readonly upstreamRejected: string;
    /** The round trip took too long, or was not this browser's. */
    readonly upstreamExpired: string;
    /** The account page's link came back after the few minutes its confirmation holds. */
    readonly upstreamProofExpired: string;
    // The consent page (a CLI's device sign-in, an external client) and the device sign-in's page.
    readonly consentHeading: string;
    /** The CLI's device sign-in: `{application}`. */
    readonly consentCli: string;
    /** An external (MCP) client: `{client}`, `{application}`. */
    readonly consentExternal: string;
    /** `{person}`: who signed in and is asked. */
    readonly consentSignedInAs: string;
    readonly consentExternalRevocable: string;
    readonly consentAllow: string;
    readonly consentDeny: string;
    readonly deviceHeading: string;
    readonly deviceIntro: string;
    readonly deviceCodeLabel: string;
    readonly deviceSubmit: string;
    readonly deviceDone: string;
    readonly deviceNoCode: string;
    readonly deviceInvalidCode: string;
    readonly deviceExpiredCode: string;
    readonly deviceUsedCode: string;
    readonly deviceDenied: string;
    /** The upstream identity is already someone's in this application. */
    readonly upstreamAlreadyLinked: string;
    /** Above a registration an upstream sent the person to: `{label}` is the upstream's name. */
    readonly registerWithUpstream: string;
    /** Under the redeem form, before the upstreams that can redeem an invitation instead of a password. */
    readonly redeemWithUpstreamIntro: string;
    /** A code that replaces a password is redeemed only with a new one. */
    readonly resetNeedsPassword: string;
    // Linked accounts on the account page.
    readonly linkedAccountsHeading: string;
    /** `{date}` is when the person linked it, in the page's language. */
    readonly linkedSince: string;
    readonly notLinked: string;
    readonly linkLabel: string;
    /** The proof a person with a password gives to link or remove an account. */
    readonly linkPasswordLabel: string;
    /** For a person with no password: how they prove themselves before linking or removing. */
    readonly linkReauthIntro: string;
    /** `{label}` is the linked upstream's name. */
    readonly confirmWithUpstream: string;
    readonly reauthRequired: string;
    readonly onlyWayIn: string;
    /** A person with no password, in place of the password and recovery sections. */
    readonly noPassword: string;
    readonly upstreamLinked: string;
    readonly upstreamUnlinked: string;
    readonly upstreamReauthenticated: string;
}

export const DEFAULT_AUTH_MESSAGES_EN: AuthMessages = {
    signInHeading: 'Sign in',
    registerHeading: 'Create your account',
    identifierLabel: 'Username or email',
    passwordLabel: 'Password',
    submitLabel: 'Sign in',
    submittingLabel: 'Signing in…',
    invalidCredentials: 'Invalid credentials.',
    genericError: 'Something went wrong. Please try again.',
    registerSubmitLabel: 'Create account',
    registerSubmittingLabel: 'Creating account…',
    passwordConfirmationLabel: 'Confirm password',
    passwordTooShort: 'Password must be at least 10 characters.',
    passwordMismatch: 'Passwords do not match.',
    registrationDisabled: 'Registration is not available.',
    registrationConflict: 'That value is already taken.',
    redeemHeading: 'Set your password',
    redeemIdentityLabel: 'Account',
    redeemCodeLabel: 'Code',
    redeemSubmitLabel: 'Set password',
    redeemSubmittingLabel: 'Setting…',
    redeemError: 'This code is not valid or has expired. Ask for a new one.',
    passwordHint: 'Minimum 10 characters.',
    passwordTooLong: 'That password is too long.',
    fieldInvalid: 'Check this value.',
    registerAgreementPrefix: 'By creating your account you accept',
    termsOfService: 'the Terms of Service',
    privacyPolicy: 'the Privacy Policy',
    agreementAnd: 'and',
    noAccountPrompt: 'Don\'t have an account?',
    toRegister: 'Create an account',
    haveAccountPrompt: 'Already have an account?',
    toSignIn: 'Sign in',
    backToSignIn: 'Back to sign in',
    leave: 'Go back',
    orDivider: 'or',
    signInExpired: 'This sign-in has expired. Start again from the application.',
    signInFailed: 'We couldn\'t complete your sign-in. Please try again.',
    signInUnavailable: 'Sign-in is unavailable right now. Try again in a few minutes.',
    loading: 'Loading…',
    identifierLocked: 'Too many attempts. Try again in {minutes} minutes, or recover access.',
    toRecover: 'Forgot your password?',
    recoverHeading: 'Recover access',
    recoverIntro: 'Type what you sign in with. If your account has a recovery method, we will send it a code.',
    recoverSubmitLabel: 'Send me a code',
    recoverSubmittingLabel: 'Sending…',
    recoverSent: 'If your account has a recovery method, a code is on its way. It expires in an hour. Type it below with your new password.',
    recoverDisabled: 'To recover access to this application, ask one of its administrators for a code.',
    recoverRedeemSubmitLabel: 'Save password and sign in',
    recoverAgain: 'Send another code',
    accountHeading: 'Your account',
    accountSignedInAs: 'Signed in as',
    accountBack: 'Back to the application',
    accountSignInAgain: 'Sign in again',
    languageHeading: 'Your language',
    languageLabel: 'The language we address you in',
    languageNone: 'Not set: the application chooses',
    languageEnglish: 'English',
    languageSpanish: 'Español',
    languageSaved: 'Saved.',
    recoveryHeading: 'Ways to recover access',
    recoveryIntro: 'If you forget your password, we send a code to one of these.',
    recoveryNone: 'You have none yet. If you forget your password, an administrator of the application can give you a code.',
    recoveryNotOffered: 'This application recovers access through its administrators.',
    emailLabel: 'Email',
    addMethodLabel: 'Add',
    addMethodPasswordLabel: 'Your current password',
    methodVerified: 'Verified',
    methodPending: 'Not verified yet',
    verifyCodeLabel: 'Code we sent',
    verifyLabel: 'Verify',
    resendLabel: 'Send a new code',
    removeLabel: 'Remove',
    invalidAddress: 'That address is not valid.',
    tooManyMethods: 'You already have five ways to recover access. Remove one to add another.',
    tooManyCodes: 'We already sent this address several codes. Try again in an hour.',
    verifyError: 'That code is not valid or has expired.',
    passwordHeading: 'Change your password',
    currentPasswordLabel: 'Current password',
    newPasswordLabel: 'New password',
    changePasswordLabel: 'Change password',
    passwordChanged: 'Your password changed. Your other sessions were closed.',
    wrongCurrentPassword: 'The current password is not right.',
    sessionsHeading: 'Where you are signed in',
    connectedHeading: 'Apps with access to your account',
    connectedNone: 'No app has access to your account.',
    connectedSince: 'Allowed',
    connectedRevoke: 'Remove access',
    sessionCurrent: 'This session',
    sessionSignedIn: 'Signed in',
    sessionLastUsed: 'Last used',
    endSession: 'Close',
    endAllSessions: 'Close every session',
    signedOutEverywhere: 'You closed every session.',
    unknownBrowser: 'Unknown browser',
    upstreamContinue: 'Continue with {label}',
    upstreamUnavailable: 'This way of signing in cannot be reached right now. Try again in a few minutes, or sign in another way.',
    upstreamNoAccount: 'You have no account in this application. Ask an administrator of the application for access.',
    upstreamDeclined: 'The sign-in was cancelled. Choose how you want to sign in.',
    upstreamRejected: 'We couldn\'t verify that sign-in. Please try again.',
    upstreamExpired: 'That sign-in took too long. Please try again.',
    upstreamProofExpired: 'That took longer than your confirmation lasts. Confirm it is you again, then link the account.',
    consentHeading: 'Confirm access',
    consentCli: 'Do you allow Zarel CLI to use your account in {application}?',
    consentExternal: 'Do you allow {client} to use your account in {application}? It will be able to act as you, with the tools you have here.',
    consentSignedInAs: 'You are signed in as {person}.',
    consentExternalRevocable: 'You can take its access away at any time from your account.',
    consentAllow: 'Allow',
    consentDeny: 'Cancel',
    deviceHeading: 'Connect Zarel CLI',
    deviceIntro: 'Enter the code your terminal shows. Next you will be asked to confirm it is you.',
    deviceCodeLabel: 'Code',
    deviceSubmit: 'Continue',
    deviceDone: 'Done. You can go back to your terminal.',
    deviceNoCode: 'Enter the code your terminal shows.',
    deviceInvalidCode: 'That code is not valid. Check it against your terminal.',
    deviceExpiredCode: 'That code expired. Start again from your terminal.',
    deviceUsedCode: 'That code was already used. Start again from your terminal.',
    deviceDenied: 'You did not allow access. You can close this page.',
    upstreamAlreadyLinked: 'That account is already linked to a person in this application.',
    registerWithUpstream: 'Complete your details to sign in with {label}.',
    redeemWithUpstreamIntro: 'Or, instead of choosing a password:',
    resetNeedsPassword: 'This code replaces a password: choose a new one.',
    linkedAccountsHeading: 'Linked accounts',
    linkedSince: 'Linked on {date}',
    notLinked: 'Not linked',
    linkLabel: 'Link',
    linkPasswordLabel: 'Your current password, to link or remove an account',
    linkReauthIntro: 'To link or remove an account, first confirm it is you with one of your linked accounts.',
    confirmWithUpstream: 'Confirm with {label}',
    reauthRequired: 'First confirm it is you with one of your linked accounts.',
    onlyWayIn: 'It is your only way in: link another account before removing it.',
    noPassword: 'You sign in with a linked account: you have no password in this application.',
    upstreamLinked: 'The account is linked. You can sign in with it from now on.',
    upstreamUnlinked: 'The account was removed. Its sessions were closed.',
    upstreamReauthenticated: 'You confirmed it is you. You can now link or remove an account for a few minutes.',
};

// Spanish copy (bilingual EN/ES, FR-027). Anti-overclaim + refusal-free: login
// states facts only. Hosts pass this (or merge it) per locale.
export const DEFAULT_AUTH_MESSAGES_ES: AuthMessages = {
    signInHeading: 'Iniciar sesión',
    registerHeading: 'Creá tu cuenta',
    identifierLabel: 'Usuario o email',
    passwordLabel: 'Contraseña',
    submitLabel: 'Iniciar sesión',
    submittingLabel: 'Iniciando sesión…',
    invalidCredentials: 'Credenciales inválidas.',
    genericError: 'Algo salió mal. Intentá de nuevo.',
    registerSubmitLabel: 'Crear cuenta',
    registerSubmittingLabel: 'Creando cuenta…',
    passwordConfirmationLabel: 'Confirmar contraseña',
    passwordTooShort: 'La contraseña debe tener al menos 10 caracteres.',
    passwordMismatch: 'Las contraseñas no coinciden.',
    registrationDisabled: 'El registro no está disponible.',
    registrationConflict: 'Ese valor ya está en uso.',
    redeemHeading: 'Elegí tu contraseña',
    redeemIdentityLabel: 'Cuenta',
    redeemCodeLabel: 'Código',
    redeemSubmitLabel: 'Guardar contraseña',
    redeemSubmittingLabel: 'Guardando…',
    redeemError: 'Este código no es válido o venció. Pedí uno nuevo.',
    passwordHint: 'Mínimo 10 caracteres.',
    passwordTooLong: 'Esa contraseña es demasiado larga.',
    fieldInvalid: 'Revisá este dato.',
    registerAgreementPrefix: 'Al crear tu cuenta aceptás',
    termsOfService: 'los Términos de servicio',
    privacyPolicy: 'la Política de privacidad',
    agreementAnd: 'y',
    noAccountPrompt: '¿No tenés cuenta?',
    toRegister: 'Creá una',
    haveAccountPrompt: '¿Ya tenés cuenta?',
    toSignIn: 'Iniciá sesión',
    backToSignIn: 'Volver a iniciar sesión',
    leave: 'Volver',
    orDivider: 'o',
    signInExpired: 'Este ingreso venció. Empezá de nuevo desde la aplicación.',
    signInFailed: 'No pudimos completar tu ingreso. Intentá de nuevo.',
    signInUnavailable: 'El ingreso no está disponible en este momento. Probá de nuevo en unos minutos.',
    loading: 'Cargando…',
    identifierLocked: 'Demasiados intentos. Probá de nuevo en {minutes} minutos o recuperá el acceso.',
    toRecover: '¿Olvidaste tu contraseña?',
    recoverHeading: 'Recuperá el acceso',
    recoverIntro: 'Escribí con qué iniciás sesión. Si tu cuenta tiene una forma de recuperación, le mandamos un código.',
    recoverSubmitLabel: 'Mandame un código',
    recoverSubmittingLabel: 'Enviando…',
    recoverSent: 'Si tu cuenta tiene una forma de recuperación, te mandamos un código. Vence en una hora. Escribilo abajo con tu contraseña nueva.',
    recoverDisabled: 'Para recuperar el acceso a esta aplicación, pedile un código a uno de sus administradores.',
    recoverRedeemSubmitLabel: 'Guardar contraseña e ingresar',
    recoverAgain: 'Mandar otro código',
    accountHeading: 'Tu cuenta',
    accountSignedInAs: 'Sesión iniciada como',
    accountBack: 'Volver a la aplicación',
    accountSignInAgain: 'Volver a iniciar sesión',
    languageHeading: 'Tu idioma',
    languageLabel: 'El idioma en que te hablamos',
    languageNone: 'Sin definir: elige la aplicación',
    languageEnglish: 'English',
    languageSpanish: 'Español',
    languageSaved: 'Guardado.',
    recoveryHeading: 'Formas de recuperar el acceso',
    recoveryIntro: 'Si olvidás tu contraseña, te mandamos un código a una de estas.',
    recoveryNone: 'Todavía no tenés ninguna. Si olvidás tu contraseña, un administrador de la aplicación puede darte un código.',
    recoveryNotOffered: 'Esta aplicación recupera el acceso a través de sus administradores.',
    emailLabel: 'Email',
    addMethodLabel: 'Agregar',
    addMethodPasswordLabel: 'Tu contraseña actual',
    methodVerified: 'Verificada',
    methodPending: 'Falta verificar',
    verifyCodeLabel: 'Código que te mandamos',
    verifyLabel: 'Verificar',
    resendLabel: 'Mandar otro código',
    removeLabel: 'Quitar',
    invalidAddress: 'Esa dirección no es válida.',
    tooManyMethods: 'Ya tenés cinco formas de recuperar el acceso. Quitá una para agregar otra.',
    tooManyCodes: 'Ya le mandamos varios códigos a esta dirección. Probá de nuevo en una hora.',
    verifyError: 'Ese código no es válido o venció.',
    passwordHeading: 'Cambiá tu contraseña',
    currentPasswordLabel: 'Contraseña actual',
    newPasswordLabel: 'Contraseña nueva',
    changePasswordLabel: 'Cambiar contraseña',
    passwordChanged: 'Tu contraseña cambió. Se cerraron tus otras sesiones.',
    wrongCurrentPassword: 'La contraseña actual no es correcta.',
    sessionsHeading: 'Dónde iniciaste sesión',
    connectedHeading: 'Apps con acceso a tu cuenta',
    connectedNone: 'Ninguna app tiene acceso a tu cuenta.',
    connectedSince: 'Permitida',
    connectedRevoke: 'Quitar acceso',
    sessionCurrent: 'Esta sesión',
    sessionSignedIn: 'Inició',
    sessionLastUsed: 'Último uso',
    endSession: 'Cerrar',
    endAllSessions: 'Cerrar todas las sesiones',
    signedOutEverywhere: 'Cerraste todas tus sesiones.',
    unknownBrowser: 'Navegador desconocido',
    upstreamContinue: 'Continuar con {label}',
    upstreamUnavailable: 'No pudimos conectar con esta forma de ingreso. Probá de nuevo en unos minutos o ingresá de otra forma.',
    upstreamNoAccount: 'No tenés una cuenta en esta aplicación. Pedile acceso a un administrador de la aplicación.',
    upstreamDeclined: 'Se canceló el ingreso. Elegí cómo querés ingresar.',
    upstreamRejected: 'No pudimos verificar ese ingreso. Intentá de nuevo.',
    upstreamExpired: 'Ese ingreso tardó demasiado. Intentá de nuevo.',
    upstreamProofExpired: 'Tardó más de lo que dura tu confirmación. Volvé a confirmar que sos vos y vinculá la cuenta.',
    consentHeading: 'Confirmá el acceso',
    consentCli: '¿Autorizás a Zarel CLI a usar tu cuenta en {application}?',
    consentExternal: '¿Autorizás a {client} a usar tu cuenta en {application}? Va a poder actuar como vos, con las herramientas que tenés acá.',
    consentSignedInAs: 'Ingresaste como {person}.',
    consentExternalRevocable: 'Podés quitarle el acceso cuando quieras desde tu cuenta.',
    consentAllow: 'Permitir',
    consentDeny: 'Cancelar',
    deviceHeading: 'Conectar Zarel CLI',
    deviceIntro: 'Escribí el código que muestra tu terminal. Después te vamos a pedir que confirmes que sos vos.',
    deviceCodeLabel: 'Código',
    deviceSubmit: 'Continuar',
    deviceDone: 'Listo. Ya podés volver a tu terminal.',
    deviceNoCode: 'Escribí el código que muestra tu terminal.',
    deviceInvalidCode: 'Ese código no es válido. Revisalo en tu terminal.',
    deviceExpiredCode: 'Ese código venció. Empezá de nuevo desde tu terminal.',
    deviceUsedCode: 'Ese código ya se usó. Empezá de nuevo desde tu terminal.',
    deviceDenied: 'No autorizaste el acceso. Podés cerrar esta página.',
    upstreamAlreadyLinked: 'Esa cuenta ya está vinculada a una persona de esta aplicación.',
    registerWithUpstream: 'Completá tus datos para entrar con {label}.',
    redeemWithUpstreamIntro: 'O, en lugar de elegir una contraseña:',
    resetNeedsPassword: 'Este código reemplaza una contraseña: elegí una nueva.',
    linkedAccountsHeading: 'Cuentas vinculadas',
    linkedSince: 'Vinculada el {date}',
    notLinked: 'Sin vincular',
    linkLabel: 'Vincular',
    linkPasswordLabel: 'Tu contraseña actual, para vincular o quitar una cuenta',
    linkReauthIntro: 'Para vincular o quitar una cuenta, primero confirmá que sos vos con una de tus cuentas vinculadas.',
    confirmWithUpstream: 'Confirmar con {label}',
    reauthRequired: 'Primero confirmá que sos vos con una de tus cuentas vinculadas.',
    onlyWayIn: 'Es tu única forma de entrar: vinculá otra cuenta antes de quitarla.',
    noPassword: 'Entrás con una cuenta vinculada: no tenés contraseña en esta aplicación.',
    upstreamLinked: 'Vinculaste la cuenta. Desde ahora podés entrar con ella.',
    upstreamUnlinked: 'Quitaste la cuenta. Se cerraron sus sesiones.',
    upstreamReauthenticated: 'Confirmaste que sos vos. Durante unos minutos podés vincular o quitar una cuenta.',
};

export const MIN_PASSWORD_LENGTH = 10;

export function resolveMessages(overrides?: Partial<AuthMessages>): AuthMessages {
    return overrides ? { ...DEFAULT_AUTH_MESSAGES_EN, ...overrides } : DEFAULT_AUTH_MESSAGES_EN;
}

/** A message with `{name}` placeholders filled in. */
export function fill(message: string, values: Readonly<Record<string, string | number>>): string {
    return message.replace(/\{(\w+)\}/g, (whole, key: string) => (Object.prototype.hasOwnProperty.call(values, key) ? String((Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined)) : whole));
}

export type AuthFailureCode =
  "INVALID_CREDENTIALS" | "EMAIL_TAKEN" | "INVALID_RESET_LINK" | "UNKNOWN"

export class AuthFailure extends Error {
  constructor(
    readonly code: AuthFailureCode,
    message: string,
  ) {
    super(message)
  }
}

type BetterAuthError = { code?: string; message?: string } | null

export function signInFailure(error: NonNullable<BetterAuthError>) {
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") {
    return new AuthFailure("INVALID_CREDENTIALS", "Nesprávný e-mail nebo heslo.")
  }
  return new AuthFailure("UNKNOWN", "Přihlášení se nezdařilo. Zkuste to prosím znovu.")
}

export function signUpFailure(error: NonNullable<BetterAuthError>) {
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) {
    return new AuthFailure("EMAIL_TAKEN", "Účet s tímto e-mailem už existuje.")
  }
  return new AuthFailure("UNKNOWN", "Registrace se nezdařila. Zkuste to prosím znovu.")
}

export function requestPasswordResetFailure() {
  return new AuthFailure("UNKNOWN", "Žádost se nepodařilo odeslat. Zkuste to prosím znovu.")
}

export function resetPasswordFailure(error: NonNullable<BetterAuthError>) {
  if (error.code === "INVALID_TOKEN") {
    return new AuthFailure("INVALID_RESET_LINK", "Odkaz pro obnovu hesla je neplatný nebo vypršel.")
  }
  if (error.code === "PASSWORD_SAME_AS_CURRENT") {
    return new AuthFailure("UNKNOWN", "Nové heslo musí být jiné než dosavadní.")
  }
  if (error.code === "PASSWORD_TOO_SHORT") {
    return new AuthFailure("UNKNOWN", "Heslo musí mít alespoň 8 znaků.")
  }
  return new AuthFailure("UNKNOWN", "Heslo se nepodařilo změnit. Zkuste to prosím znovu.")
}

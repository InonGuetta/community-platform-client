import axiosInstance from "../utilities/axiosInstance";

// Session endpoints. There is no token to pass: the server sets an httpOnly
// cookie that the browser attaches automatically (axiosInstance is created with
// withCredentials), which is also why "who am I" has to be a request rather
// than something read from storage.
export const authApi = {
  me: async () => (await axiosInstance.get("/auth/me")).data,

  // `remember` is "זכור אותי": true for 30 days, false for a session that ends
  // with the browser. Left out, the server keeps its 7 days.
  login: async ({ email, password, remember }) =>
    (await axiosInstance.post("/auth/login", { email, password, ...(typeof remember === "boolean" && { remember }) })).data,

  // `requestedRole` and not `role`: what is sent is an APPLICATION. The server
  // stores it in its own column and creates every account as a student
  // regardless — see the server's servicesAuth.register. Naming it `role` here
  // would suggest to the next reader that the client decides, which it does not.
  // `locale` is the interface language the visitor is already reading, so the
  // new account starts in it (users.locale).
  register: async ({ email, password, displayName, requestedRole, locale }) =>
    (await axiosInstance.post("/auth/register", { email, password, displayName, requestedRole, locale })).data,

  // Returns nothing useful — the point is the cleared cookie.
  logout: async () => {
    await axiosInstance.post("/auth/logout");
  },

  // ── Account recovery ──────────────────────────────────────────────────────
  //
  // The first of these answers the same way whether or not the address has an
  // account, so the caller must not branch on its result to tell the user
  // anything — see controllersAuth.forgotPassword.
  forgotPassword: async (email) =>
    (await axiosInstance.post("/auth/forgot-password", { email })).data,

  // Answers with the user: a successful reset opens a session, rather than
  // sending someone back to the login form to type the password they just chose.
  resetPassword: async ({ token, password }) =>
    (await axiosInstance.post("/auth/reset-password", { token, password })).data,

  verifyEmail: async (token) =>
    (await axiosInstance.post("/auth/verify-email", { token })).data,

  // The verification link again, to the signed-in user's own address — takes
  // nothing, the server reads the session. Answers { sent, alreadyVerified }:
  // `sent` false means the mail could not go out now (the link is still valid).
  resendVerification: async () =>
    (await axiosInstance.post("/auth/resend-verification")).data,

  // ── The signed-in user's own account ──────────────────────────────────────
  updateProfile: async ({ displayName, avatarUrl }) =>
    (await axiosInstance.patch("/auth/me", { displayName, avatarUrl })).data,

  // The same door with only the interface language: the server leaves the name
  // and avatar alone when they are absent.
  setLocale: async (locale) => (await axiosInstance.patch("/auth/me", { locale })).data,

  // A profile picture (migration 052): the image as multipart field "avatar".
  // Answers with the account row, its avatar_url pointing at the new picture.
  uploadAvatar: async (image) => {
    const form = new FormData();
    form.append("avatar", image, "avatar.jpg");
    return (await axiosInstance.post("/auth/me/avatar", form)).data;
  },
  removeAvatar: async () => (await axiosInstance.delete("/auth/me/avatar")).data,

  // A mobile number (migration 054). Each answers with the account's phone
  // state — phone, phone_verified_at, phone_pending, phone_pending_expires_at —
  // which the slice merges into the user.
  startPhoneVerification: async (phone) => (await axiosInstance.post("/auth/me/phone", { phone })).data,
  verifyPhone: async (code) => (await axiosInstance.post("/auth/me/phone/verify", { code })).data,
  removePhone: async () => (await axiosInstance.delete("/auth/me/phone")).data,

  // Asking for a lecturer or admin role from inside the app. Takes no id — the
  // server acts on the session's own user, which is what makes it safe to
  // expose to everyone.
  requestRole: async (requestedRole) =>
    (await axiosInstance.post("/auth/request-role", { requestedRole })).data,

  changePassword: async ({ currentPassword, newPassword }) =>
    (await axiosInstance.post("/auth/change-password", { currentPassword, newPassword })).data,

  // A full-page navigation, not a request: OAuth redirects the browser to
  // Google and back, so it cannot be an XHR. Absolute, since axiosInstance's
  // baseURL plays no part.
  googleLoginUrl: "/api/auth/google",
  // The same, for the two providers beside Google. Unconfigured on the server,
  // each comes straight back to /sign-in?error=<provider>_unavailable.
  appleLoginUrl: "/api/auth/apple",
  linkedinLoginUrl: "/api/auth/linkedin",
};

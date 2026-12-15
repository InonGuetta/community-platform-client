// @vitest-environment jsdom
import { test, expect, describe, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";

// The sign-in, sign-up, forgot-password, email-verification and Google-return
// pages: what each sends, where each goes after, and what each says when it
// cannot. ResetPassword has its own file. Only the API is replaced.

const authApi = vi.hoisted(() => ({
  login: vi.fn(), register: vi.fn(), forgotPassword: vi.fn(), verifyEmail: vi.fn(), me: vi.fn(),
}));
vi.mock("../../../api/authApi", () => ({ authApi }));

import SignIn from "./SignIn";
import SignUp from "./SignUp";
import ForgotPassword from "./ForgotPassword";
import VerifyEmail from "./VerifyEmail";
import GoogleCallback from "./GoogleCallback";

const renderAt = (path, element, preloadedAuth) => {
  const store = configureStore({ reducer: { auth: authReducer }, ...(preloadedAuth && { preloadedState: { auth: preloadedAuth } }) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path.split("?")[0]} element={element} />
          <Route path="/archive" element={<div>הארכיון</div>} />
          <Route path="/sign-in" element={<div>דף ההתחברות</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
};
const field = (name) => document.querySelector(`input[name="${name}"]`);
const USER = { id: 3, email: "a@b.co", role: "student" };

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe("signing in", () => {
  test("sends what was typed and goes to the archive", async () => {
    authApi.login.mockResolvedValue({ user: USER });
    renderAt("/sign-in-page", <SignIn />);
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b.co" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "התחברות" }));
    expect(await screen.findByText("הארכיון")).toBeInTheDocument();
    // "זכור אותי" starts unchecked: a session that ends with the browser.
    expect(authApi.login).toHaveBeenCalledWith({ email: "a@b.co", password: "secret123", remember: false });
  });

  test("\"זכור אותי\" checked asks for the long session", async () => {
    authApi.login.mockResolvedValue({ user: USER });
    renderAt("/sign-in-page", <SignIn />);
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b.co" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "secret123" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "זכור אותי" }));
    fireEvent.click(screen.getByRole("button", { name: "התחברות" }));
    expect(await screen.findByText("הארכיון")).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ email: "a@b.co", password: "secret123", remember: true });
  });

  // The switch above the form: two pages with their own addresses, the
  // current one marked as such, the other a plain link to it.
  test("the switch marks sign-in as the current page and links to sign-up", () => {
    renderAt("/sign-in-page", <SignIn />);
    const nav = screen.getByRole("navigation", { name: "התחברות או הרשמה" });
    const [signIn, signUp] = within(nav).getAllByRole("link");
    expect(signIn).toHaveTextContent("התחברות");
    expect(signIn).toHaveAttribute("aria-current", "page");
    expect(signUp).toHaveTextContent("הרשמה");
    expect(signUp).toHaveAttribute("href", "/sign-up");
    expect(signUp).not.toHaveAttribute("aria-current");
  });

  test("a refusal is said, and the page stays", async () => {
    authApi.login.mockRejectedValue({ response: { status: 401, data: { message: "Invalid", code: "INVALID_CREDENTIALS" } } });
    renderAt("/sign-in-page", <SignIn />);
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b.co" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "התחברות" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("הארכיון")).not.toBeInTheDocument();
  });

  test("an error left from an earlier attempt is cleared on arrival", () => {
    renderAt("/sign-in-page", <SignIn />, { user: null, status: "idle", loginStatus: "failed", error: { message: "old" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("signing up", () => {
  test("an email with no domain ending is stopped before anything is sent", async () => {
    renderAt("/sign-up-page", <SignUp />);
    fireEvent.change(field("displayName"), { target: { name: "displayName", value: "דוד" } });
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "הרשמה" }));
    await waitFor(() => expect(authApi.register).not.toHaveBeenCalled());
  });

  test("sends the application as a student by default and goes to the archive", async () => {
    authApi.register.mockResolvedValue({ user: USER });
    renderAt("/sign-up-page", <SignUp />);
    fireEvent.change(field("displayName"), { target: { name: "displayName", value: "דוד" } });
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b.co" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "הרשמה" }));
    expect(await screen.findByText("הארכיון")).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({ email: "a@b.co", password: "secret123", displayName: "דוד", requestedRole: "student", locale: "he" });
  });

  test("the role asked for is sent, and the switch marks sign-up as the current page", async () => {
    authApi.register.mockResolvedValue({ user: USER });
    renderAt("/sign-up-page", <SignUp />);
    const nav = screen.getByRole("navigation", { name: "התחברות או הרשמה" });
    expect(within(nav).getByRole("link", { name: "הרשמה" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "מרצה" }));
    expect(screen.getByRole("button", { name: "מרצה" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(field("displayName"), { target: { name: "displayName", value: "דוד" } });
    fireEvent.change(field("email"), { target: { name: "email", value: "a@b.co" } });
    fireEvent.change(field("password"), { target: { name: "password", value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "הרשמה" }));
    expect(await screen.findByText("הארכיון")).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith(expect.objectContaining({ requestedRole: "lecturer" }));
  });
});

describe("forgetting a password", () => {
  test("sends the trimmed address and says to check the mail", async () => {
    authApi.forgotPassword.mockResolvedValue({});
    renderAt("/forgot", <ForgotPassword />);
    fireEvent.change(screen.getByLabelText(/אימייל/), { target: { value: "  a@b.co " } });
    fireEvent.click(screen.getByRole("button", { name: "שליחת קישור" }));
    expect(await screen.findByText("כדאי לבדוק את תיבת הדואר")).toBeInTheDocument();
    expect(authApi.forgotPassword).toHaveBeenCalledWith("a@b.co");
  });

  test("a request that never arrived is said, and the form stays", async () => {
    authApi.forgotPassword.mockRejectedValue(new Error("Network Error"));
    renderAt("/forgot", <ForgotPassword />);
    fireEvent.change(screen.getByLabelText(/אימייל/), { target: { value: "a@b.co" } });
    fireEvent.click(screen.getByRole("button", { name: "שליחת קישור" }));
    expect(await screen.findByText("לא ניתן לשלוח כרגע. אפשר לנסות שוב בעוד רגע.")).toBeInTheDocument();
  });
});

describe("verifying an email", () => {
  test("no token is a broken link, and nothing is sent", async () => {
    renderAt("/verify", <VerifyEmail />);
    expect(await screen.findByText("הקישור חסר או פגום.")).toBeInTheDocument();
    expect(authApi.verifyEmail).not.toHaveBeenCalled();
  });

  test("the token is spent once, and success is said", async () => {
    authApi.verifyEmail.mockResolvedValue({});
    renderAt("/verify?token=abc", <VerifyEmail />);
    expect(await screen.findByText("כתובת האימייל שלך אומתה בהצלחה.")).toBeInTheDocument();
    expect(authApi.verifyEmail).toHaveBeenCalledTimes(1);
    expect(authApi.verifyEmail).toHaveBeenCalledWith("abc");
  });

  test("a refused token says it failed", async () => {
    authApi.verifyEmail.mockRejectedValue({ response: { status: 400, data: { message: "bad" } } });
    renderAt("/verify?token=abc", <VerifyEmail />);
    expect(await screen.findByText("האימות נכשל")).toBeInTheDocument();
  });
});

describe("signing in through a provider", () => {
  const providerButtons = () =>
    screen.getAllByRole("button").map((b) => b.textContent).filter((t) => / באמצעות /.test(t));

  // Most-used first: the order is the request, not an accident of the markup.
  test("sign-in offers Google, then Apple, then LinkedIn", () => {
    renderAt("/sign-in-page", <SignIn />);
    expect(providerButtons()).toEqual(["התחברות באמצעות Google", "התחברות באמצעות Apple", "התחברות באמצעות LinkedIn"]);
  });

  test("sign-up offers the same three, in the same order", () => {
    renderAt("/sign-up-page", <SignUp />);
    expect(providerButtons()).toEqual(["הרשמה באמצעות Google", "הרשמה באמצעות Apple", "הרשמה באמצעות LinkedIn"]);
  });

  test("a provider not set up yet is said in Hebrew, naming it", () => {
    renderAt("/sign-in-page?error=apple_unavailable", <SignIn />);
    expect(screen.getByRole("alert").textContent).toMatch(/Apple עדיין לא הוגדרה/);
  });

  test("a provider's refusal is said too", () => {
    renderAt("/sign-in-page?error=linkedin_failed", <SignIn />);
    expect(screen.getByRole("alert").textContent).toMatch(/LinkedIn לא הצליחה/);
  });

  // The parameter is in the address bar; what is typed there is not echoed.
  test("an error code nobody sends says nothing", () => {
    renderAt("/sign-in-page?error=<b>hi</b>", <SignIn />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("coming back from Google", () => {
  test("Google's refusal goes back to sign-in, asking nothing", async () => {
    renderAt("/google?error=access_denied", <GoogleCallback />);
    expect(await screen.findByText("דף ההתחברות")).toBeInTheDocument();
    expect(authApi.me).not.toHaveBeenCalled();
  });

  test("a session that the server confirms goes on to the archive", async () => {
    authApi.me.mockResolvedValue({ user: USER });
    renderAt("/google", <GoogleCallback />);
    expect(await screen.findByText("הארכיון")).toBeInTheDocument();
  });

  test("a session the server does not confirm goes back to sign-in", async () => {
    authApi.me.mockRejectedValue({ response: { status: 401 } });
    renderAt("/google", <GoogleCallback />);
    expect(await screen.findByText("דף ההתחברות")).toBeInTheDocument();
  });
});

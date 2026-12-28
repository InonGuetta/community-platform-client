// @vitest-environment jsdom
import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import usersReducer from "../../../store/slicesAndThunks/usersSlice/usersSlice";
import uiReducer from "../../../store/slicesAndThunks/uiSlice";
import { usersApi } from "../../../api/usersApi";
import UsersPage from "./UsersPage";

// An admin resetting a member's password from the edit form, by either way.

vi.mock("../../../api/usersApi", () => ({
  usersApi: { getAll: vi.fn(), update: vi.fn(), setPassword: vi.fn(), sendResetLink: vi.fn() },
}));

const ADMIN = { id: 1, email: "admin@example.com", display_name: "מנהל", role: "admin", is_active: true, has_password: true };
const MEMBER = { id: 5, email: "dana@example.com", display_name: "דנה", role: "student", is_active: true, has_password: true };
const OTHER_ADMIN = { ...MEMBER, id: 8, email: "a2@example.com", display_name: "אבי", role: "admin" };
const PROVIDER = { ...MEMBER, id: 6, email: "g@example.com", display_name: "גיל", has_password: false };
const INACTIVE = { ...MEMBER, id: 7, email: "n@example.com", display_name: "נועם", is_active: false };

const setUp = async () => {
  const store = configureStore({ reducer: { auth: authReducer, users: usersReducer, ui: uiReducer } });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user: ADMIN } });
  render(<Provider store={store}><UsersPage /></Provider>);
  await screen.findByText("דנה");
  return userEvent.setup();
};
const openEdit = async (user, name) => {
  await user.click(screen.getByRole("button", { name: `עריכת ${name}` }));
  return within(await screen.findByRole("dialog", { name: "עריכת משתמש" }));
};
const openDialog = async (user) => {
  await user.click((await openEdit(user, "דנה")).getByRole("button", { name: "איפוס סיסמה" }));
  return within(await screen.findByRole("dialog", { name: /איפוס סיסמה/ }));
};

beforeEach(() => {
  vi.clearAllMocks();
  usersApi.getAll.mockResolvedValue([ADMIN, OTHER_ADMIN, MEMBER, PROVIDER, INACTIVE]);
  usersApi.setPassword.mockResolvedValue({ id: 5 });
  usersApi.sendResetLink.mockResolvedValue({ id: 5, sent: true });
});

it("mails the link by default, and says where it went", async () => {
  const user = await setUp();
  const dialog = await openDialog(user);
  await user.click(dialog.getByRole("button", { name: "שליחת הקישור" }));
  expect(await dialog.findByText("הקישור נשלח אל dana@example.com")).toBeTruthy();
  expect(usersApi.sendResetLink).toHaveBeenCalledWith(5);
  expect(usersApi.setPassword).not.toHaveBeenCalled();
});

it("never claims a mail that did not go out", async () => {
  usersApi.sendResetLink.mockResolvedValue({ id: 5, sent: false });
  const user = await setUp();
  const dialog = await openDialog(user);
  await user.click(dialog.getByRole("button", { name: "שליחת הקישור" }));
  expect(await dialog.findByText(/המייל לא נשלח/)).toBeTruthy();
  expect(dialog.queryByText(/הקישור נשלח/)).toBeNull();
});

it("sets a password of eight characters or more, and keeps it readable to hand over", async () => {
  const user = await setUp();
  const dialog = await openDialog(user);
  await user.click(dialog.getByRole("radio", { name: "קביעת סיסמה חדשה" }));
  const field = dialog.getByLabelText(/סיסמה חדשה/, { selector: "input[type=text]" });
  const save = dialog.getByRole("button", { name: "שמירת הסיסמה" });
  await user.type(field, "short");
  expect(save.disabled).toBe(true);
  await user.type(field, "-longer");
  await user.click(save);
  expect(await dialog.findByText(/הסיסמה הוחלפה/)).toBeTruthy();
  expect(usersApi.setPassword).toHaveBeenCalledWith(5, "short-longer");
  expect(field.value).toBe("short-longer");
});

it("says why the server refused", async () => {
  usersApi.sendResetLink.mockRejectedValue(
    Object.assign(new Error("refused"), { response: { status: 400, data: { message: "x", code: "NO_PASSWORD_SET" } } })
  );
  const user = await setUp();
  const dialog = await openDialog(user);
  await user.click(dialog.getByRole("button", { name: "שליחת הקישור" }));
  expect(await dialog.findByText(/אין לו סיסמה לשינוי/)).toBeTruthy();
});

it.each([
  ["מנהל", "את הסיסמה שלך מחליפים בעמוד החשבון"],
  ["אבי", "לא ניתן לאפס סיסמה של אדמין אחר"],
  ["גיל", "החשבון נכנס דרך Google, Apple או LinkedIn"],
  ["נועם", "החשבון לא פעיל"],
])("offers no reset for %s, with the reason", async (name, reason) => {
  const user = await setUp();
  const form = await openEdit(user, name);
  expect(form.getByRole("button", { name: "איפוס סיסמה" }).disabled).toBe(true);
  expect(form.getByText(reason)).toBeTruthy();
});

// The update answers with part of the row; the rest must stay, or a
// provider-only account would be offered a reset after its first edit.
it("keeps what an update does not return", async () => {
  usersApi.update.mockResolvedValue({ id: 6, email: "g@example.com", display_name: "גיל", role: "student", is_active: true });
  const user = await setUp();
  await user.click(screen.getByRole("switch", { name: "השבתת גיל" }));
  const form = await openEdit(user, "גיל");
  expect(form.getByRole("button", { name: "איפוס סיסמה" }).disabled).toBe(true);
});

it("has a pencil and a bin on each row, and no menu", async () => {
  await setUp();
  const row = within(screen.getByText("דנה").closest("tr"));
  expect(row.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["עריכת דנה", "מחיקת דנה"]);
});

import { useState } from "react";
import { usersApi } from "../../../../api/usersApi";
import { messageForError, rejectionOf } from "../../../../utilities/apiError";
import i18n from "../../../../i18n/i18n";

export const MIN_PASSWORD_LENGTH = 8; // mirrors MIN_PASSWORD_LENGTH in servicesAuth.js

export const RESET_WAYS = { link: "link", password: "password" };

// An admin resetting a member's password: which of the two ways, the password
// typed for the second, and what came of it. The outcome stays in the dialog,
// so the admin can still read the password they have to hand over.
export const useResetUserPassword = (user) => {
  const [way, setWay] = useState(RESET_WAYS.link);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const byLink = way === RESET_WAYS.link;

  const chooseWay = (next) => {
    setWay(next);
    setError(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (byLink) {
        const { sent } = await usersApi.sendResetLink(user.id);
        if (sent) setDone(true);
        else setError(i18n.t("users:resetPassword.linkNotSent"));
      } else {
        await usersApi.setPassword(user.id, password);
        setDone(true);
      }
    } catch (err) {
      setError(messageForError(rejectionOf(err), i18n.t("users:resetPassword.failed")));
    }
    setBusy(false);
  };

  return {
    way, chooseWay, byLink,
    password, setPassword,
    tooShort: password.length > 0 && password.length < MIN_PASSWORD_LENGTH,
    canSubmit: !busy && (byLink || password.length >= MIN_PASSWORD_LENGTH),
    busy, error, done, handleSubmit,
  };
};

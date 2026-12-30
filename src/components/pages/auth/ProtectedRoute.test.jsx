// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import ProtectedRoute from "./ProtectedRoute";

// "/courses" as App has it: an admin's page, and a lecturer's old links to it
// lead to their own courses.
const visit = (role) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user: { id: 1, role } } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/courses"]}>
        <Routes>
          <Route path="/courses" element={<ProtectedRoute allowedRoles={["admin"]} insteadFor={{ lecturer: "/my-courses" }}><p>all</p></ProtectedRoute>} />
          <Route path="/my-courses" element={<p>mine</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

test("a lecturer is taken to their own courses, an admin stays, a student is refused", () => {
  visit("lecturer");
  expect(screen.getByText("mine")).toBeInTheDocument();
  visit("admin");
  expect(screen.getByText("all")).toBeInTheDocument();
  visit("student");
  expect(screen.getAllByText("mine")).toHaveLength(1);
  expect(screen.getAllByText("all")).toHaveLength(1);
});

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllUsers } from "../../../store/slicesAndThunks/usersSlice/usersGet";
import { selectUser } from "../../../store/selectors/authSelectors";
import { selectActiveUsers } from "../../../store/selectors/usersSelectors";
import { roles } from "../../../utilities/constant";
import { isPrivileged } from "../../../utilities/permissions";

// Who a course may be handed to — for the course form, on every screen that
// opens it. Only an admin chooses (and only an admin may read /users), so the
// list is read when a form opens and not with every visit to a page.
//
// The reader is always a choice: they are the default of a new course, and the
// field would otherwise hold a value with no option until the list arrives.
export const useLecturerOptions = (formOpen) => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const activeUsers = useSelector(selectActiveUsers);
  const isAdmin = user?.role === roles.admin;

  useEffect(() => {
    if (formOpen && isAdmin) dispatch(fetchAllUsers());
  }, [dispatch, formOpen, isAdmin]);

  return {
    canAssignLecturer: isAdmin,
    lecturers: isAdmin
      ? [user, ...activeUsers.filter((u) => isPrivileged(u) && Number(u.id) !== Number(user.id))]
      : [],
  };
};

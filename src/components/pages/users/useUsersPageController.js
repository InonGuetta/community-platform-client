import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllUsers } from "../../../store/slicesAndThunks/usersSlice/usersGet";
import { createUser, approveUser, rejectUser } from "../../../store/slicesAndThunks/usersSlice/usersPost";
import { updateUser } from "../../../store/slicesAndThunks/usersSlice/usersPut";
import { deleteUser } from "../../../store/slicesAndThunks/usersSlice/usersDelete";
import { selectAllUsers, selectUsersStatus } from "../../../store/selectors/usersSelectors";
import { selectUser } from "../../../store/selectors/authSelectors";
import { openDeleteDialog, closeDeleteDialog } from "../../../store/slicesAndThunks/uiSlice";
import { roles } from "../../../utilities/constant";
import { selectUiState } from "../../../store/selectors/uiSelectors";

const useUsersPageController = () => {
  const dispatch = useDispatch();
  const users = useSelector(selectAllUsers);
  const status = useSelector(selectUsersStatus);
  const currentUser = useSelector(selectUser);
  const isAdmin = currentUser?.role === roles.admin;
  const { isDeleteOpen, itemToDelete } = useSelector(selectUiState);

  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [resetUser, setResetUser] = useState(null);

  useEffect(() => {
    dispatch(fetchAllUsers());
  }, [dispatch]);

  // The waiting list is DERIVED from the same array the table renders, not
  // fetched separately. One source, so a decision cannot leave the account in
  // the queue and in the table at once — which is exactly what a second request
  // would produce while it was in flight.
  //
  // It also means the search box does not filter it: a search for a name should
  // not hide a pending request that needs a decision.
  const pendingApprovals = users.filter((u) => u.approval_status === "pending");

  const handleApprove = (id) => dispatch(approveUser(id));
  const handleReject = (id, reason) => dispatch(rejectUser({ id, reason }));

  const filteredUsers = users.filter((u) =>
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    (u.display_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateUser = async (data) => {
    await dispatch(createUser(data));
    setIsCreateOpen(false);
  };

  const handleUpdateUser = async (data) => {
    await dispatch(updateUser({ id: editUser.id, ...data }));
    setEditUser(null);
  };

  // Admin-only: flip a user's active status in place. updateUser returns the
  // row with the new is_active, so the table row updates (chip + opacity) live.
  const handleToggleActive = (user) =>
    dispatch(updateUser({ id: user.id, isActive: !user.is_active }));

  const handleDeleteClick = (user) => dispatch(openDeleteDialog({ item: user, type: "user" }));

  const handleDeleteConfirm = async () => {
    await dispatch(deleteUser(itemToDelete.id));
    dispatch(closeDeleteDialog());
  };

  return {
    filteredUsers, status, search, setSearch,
    pendingApprovals, handleApprove, handleReject,
    isAdmin, currentUserId: currentUser?.id,
    isCreateOpen, setIsCreateOpen,
    editUser, setEditUser,
    resetUser, setResetUser,
    isDeleteOpen, itemToDelete,
    handleCreateUser, handleUpdateUser, handleToggleActive,
    handleDeleteClick, handleDeleteConfirm,
    closeDeleteDialog: () => dispatch(closeDeleteDialog()),
  };
};

export default useUsersPageController;

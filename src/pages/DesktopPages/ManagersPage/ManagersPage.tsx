import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import PersonRemoveOutlinedIcon from "@mui/icons-material/PersonRemoveOutlined";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import userService, {
  type IBranchManager,
} from "../../../services/user.service";
import { VolunteerDetails } from "../../../components/VolunteerDetails/VolunteerDetails";
import type { IUser } from "../../../interfaces/user.interface";
import { AUTH_ROLES } from "../../../constants/auth.const";

export const ManagersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<IBranchManager | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const details = useQuery<IUser>({
    queryKey: ["branch-manager-details", detailsId],
    queryFn: () => userService.getUserById(detailsId!),
    enabled: !!detailsId,
    refetchOnWindowFocus: false,
  });
  const managers = useQuery({
    queryKey: ["branch-managers"],
    queryFn: () => userService.getBranchManagers(),
  });
  const remove = useMutation({
    mutationFn: (id: string) => userService.removeBranchAdminRole(id),
    onSuccess: async (_, id) => {
      setSelected(null);
      setDetailsId((current) => (current === id ? null : current));
      queryClient.removeQueries({ queryKey: ["branch-manager-details", id] });
      await queryClient.invalidateQueries({ queryKey: ["branch-managers"] });
      await queryClient.invalidateQueries({
        queryKey: ["dashboard", "super-admin"],
      });
    },
  });

  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: "100dvh",
        pt: { xs: 10, md: 11 },
        px: { xs: 1.5, sm: 3 },
        pb: 4,
        bgcolor: "var(--color-canvas)",
      }}
    >
      <Box sx={{ width: "min(100%, 960px)", mx: "auto" }}>
        <Typography component="h1" variant="h4" fontWeight={700} mb={3}>
          מנהלים
        </Typography>
        {managers.isPending ? (
          <Stack alignItems="center" py={8}>
            <CircularProgress />
          </Stack>
        ) : managers.isError ? (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void managers.refetch()}>
                ניסיון נוסף
              </Button>
            }
          >
            לא ניתן לטעון את רשימת המנהלים.
          </Alert>
        ) : managers.data.length === 0 ? (
          <Alert severity="info">לא נמצאו מנהלים פעילים.</Alert>
        ) : (
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              alignItems: "stretch",
              gap: 2,
              "@media (max-width: 900px)": { flexDirection: "column" },
            }}
          >
            {detailsId &&
              (details.isPending ? (
                <Stack alignItems="center" p={2}>
                  <CircularProgress size={24} />
                  <Button onClick={() => setDetailsId(null)}>ביטול</Button>
                </Stack>
              ) : details.isError || !details.data ? (
                <Alert
                  severity="error"
                  action={
                    <Button onClick={() => setDetailsId(null)}>סגור</Button>
                  }
                >
                  לא ניתן לטעון את פרטי המנהל.
                </Alert>
              ) : (
                <VolunteerDetails
                  key={detailsId}
                  open
                  volunteerData={details.data}
                  entityLabel="מנהל"
                  showRecurringMemberships={
                    details.data.userRoles?.some(
                      (role) =>
                        role.roleId === AUTH_ROLES.VOLUNTEER.id ||
                        role.roleId === AUTH_ROLES.TRAINEE.id,
                    ) ?? false
                  }
                  onClose={() => setDetailsId(null)}
                  onUserUpdated={(updated) => {
                    queryClient.setQueryData(
                      ["branch-manager-details", updated.id],
                      updated,
                    );
                    void queryClient.invalidateQueries({
                      queryKey: ["branch-managers"],
                    });
                  }}
                />
              ))}
            <Stack gap={1.5} sx={{ flex: 1, minWidth: 0 }}>
              {managers.data.map((manager) => (
                <Paper
                  key={manager.id}
                  variant="outlined"
                  sx={{
                    p: { xs: 2, sm: 2.5 },
                    display: "flex",
                    alignItems: { xs: "stretch", sm: "center" },
                    justifyContent: "space-between",
                    flexDirection: { xs: "column", sm: "row" },
                    gap: 2,
                    borderRadius: 3,
                  }}
                >
                  <ButtonBase
                    onClick={() => setDetailsId(manager.id)}
                    aria-label={`פתיחת פרטי ${manager.name}`}
                    aria-expanded={detailsId === manager.id}
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      alignItems: "flex-start",
                      flexDirection: "column",
                      textAlign: "right",
                      borderRadius: 1,
                      "&:hover": { color: "var(--color-primary)" },
                      "&.Mui-focusVisible": {
                        outline: "2px solid var(--color-primary)",
                        outlineOffset: 2,
                      },
                    }}
                  >
                    <Typography fontWeight={700}>{manager.name}</Typography>
                    {manager.isSuperAdmin && (
                      <Typography variant="caption" color="primary">
                        מנהל על
                      </Typography>
                    )}
                    <Typography color="text.secondary">
                      {manager.branchName}
                    </Typography>
                  </ButtonBase>
                  {!manager.isSuperAdmin && (
                    <Button
                      color="error"
                      variant="outlined"
                      startIcon={<PersonRemoveOutlinedIcon />}
                      onClick={() => setSelected(manager)}
                      sx={{ minHeight: 44 }}
                    >
                      הסרת הרשאת מנהל
                    </Button>
                  )}
                </Paper>
              ))}
            </Stack>
          </Box>
        )}
      </Box>
      <Dialog
        open={!!selected}
        onClose={() => !remove.isPending && setSelected(null)}
        fullWidth
        maxWidth="xs"
        dir="rtl"
      >
        <DialogTitle>הסרת הרשאת מנהל סניף</DialogTitle>
        <DialogContent>
          <Typography>
            להסיר את הרשאת מנהל הסניף של {selected?.name}? החשבון והמידע יישמרו,
            ותוחזר הרשאת המשתמש הרגילה.
          </Typography>
          {remove.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              לא ניתן להסיר את ההרשאה. נסו שוב.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={remove.isPending} onClick={() => setSelected(null)}>
            ביטול
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={!selected || remove.isPending}
            onClick={() => selected && remove.mutate(selected.id)}
          >
            {remove.isPending ? "מסיר הרשאה…" : "אישור הסרה"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

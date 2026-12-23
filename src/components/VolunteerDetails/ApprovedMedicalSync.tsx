import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { createServerAxiosInstance } from "../../config/axiosInstance";
import {
  MedicalSyncReview,
  type MedicalDecision,
  type MedicalPlan,
} from "./MedicalSyncReview";

export function ApprovedMedicalSync({
  traineeId,
  onUpdated,
}: {
  traineeId: string;
  onUpdated: () => Promise<void>;
}) {
  const api = useMemo(
    () =>
      createServerAxiosInstance(
        `/trainee/${encodeURIComponent(traineeId)}/medical-sync`,
      ),
    [traineeId],
  );
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<MedicalDecision>();
  const [saved, setSaved] = useState(false);
  const query = useQuery({
    queryKey: ["medical-sync", traineeId],
    queryFn: async () => (await api.get<MedicalPlan | null>("")).data,
    refetchOnWindowFocus: false,
  });
  const mutation = useMutation({
    mutationFn: () => api.post("", decision),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["trainee-medications", traineeId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["my-trainee-medications"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["current-user-profile"],
      });
      await onUpdated();
      await query.refetch();
      setOpen(false);
      setSaved(true);
    },
  });
  return (
    <>
      {saved && <Alert severity="success">בדיקת המידע מהטופס נשמרה</Alert>}
      {query.isError ? (
        <Alert
          severity="error"
          action={
            <Button onClick={() => void query.refetch()}>ניסיון נוסף</Button>
          }
        >
          לא ניתן לבדוק מידע מהטופס כרגע
        </Alert>
      ) : (
        query.data && (
          <Button
            onClick={() => {
              setDecision(undefined);
              mutation.reset();
              setOpen(true);
              void query.refetch();
            }}
          >
            עדכון מידע מהטופס
          </Button>
        )
      )}
      <Dialog
        open={open}
        onClose={() => !mutation.isPending && setOpen(false)}
        fullWidth
        maxWidth="md"
        dir="rtl"
        PaperProps={{ sx: { borderRadius: 1 } }}
      >
        <DialogTitle>עדכון מידע מהטופס</DialogTitle>
        <DialogContent>
          {query.data && (
            <MedicalSyncReview
              key={query.data.token}
              plan={query.data}
              onChange={setDecision}
            />
          )}
          {mutation.isError && (
            <Alert
              severity="error"
              action={
                <Button
                  onClick={() => {
                    setDecision(undefined);
                    void query.refetch();
                  }}
                >
                  רענון
                </Button>
              }
            >
              לא ניתן לשמור. ייתכן שהמידע השתנה; יש לרענן ולבדוק שוב.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={mutation.isPending} onClick={() => setOpen(false)}>
            סגירה
          </Button>
          <Button
            variant="contained"
            disabled={
              mutation.isPending ||
              query.isFetching ||
              !decision?.confirmed ||
              query.data?.alreadyApplied
            }
            onClick={() => mutation.mutate()}
          >
            אישור העדכונים שנבחרו
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

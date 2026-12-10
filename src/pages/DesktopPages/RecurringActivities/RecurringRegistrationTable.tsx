import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import mentorAssignmentService from "../../../services/mentorAssignment.service";
import userService from "../../../services/user.service";
import type { IUser } from "../../../interfaces/user.interface";
import type { IMentorAssignment } from "../../../interfaces/event.interface";

type Person = Partial<IUser> & { id: string; name: string };
type Member = {
  id: string;
  userId: string;
  user: Partial<IUser> & { name: string; roles?: { roleId: number }[] };
};
type Row = {
  key: string;
  trainee?: Person;
  mentor?: Person;
  unclassified?: Person;
};
function registrationRows(
  roster: Member[],
  candidates: { id: string; roleId: number }[],
  assignments: IMentorAssignment[],
  profiles: IUser[],
): Row[] {
  const registered = new Map(roster.map((member) => [member.userId, member]));
  const users = new Map(profiles.map((person) => [person.id, person]));
  const person = (id: string, fallback?: Partial<IUser>): Person => ({
    ...users.get(id),
    ...fallback,
    ...registered.get(id)?.user,
    id,
    name:
      registered.get(id)?.user.name ??
      fallback?.name ??
      users.get(id)?.name ??
      "",
  });
  const covered = new Set<string>();
  const rows: Row[] = [];
  for (const assignment of assignments) {
    if (
      assignment.isActive === false ||
      (!registered.has(assignment.traineeId) &&
        !registered.has(assignment.mentorId))
    )
      continue;
    rows.push({
      key: `assignment-${assignment.id}`,
      trainee: person(assignment.traineeId, assignment.trainee),
      mentor: person(assignment.mentorId, assignment.mentor),
    });
    covered.add(assignment.traineeId);
    covered.add(assignment.mentorId);
  }
  for (const member of roster) {
    if (covered.has(member.userId)) continue;
    const user = person(member.userId);
    const roles = [
      ...(user.userRoles ?? []),
      ...(member.user.roles ?? []),
      ...candidates.filter((candidate) => candidate.id === member.userId),
    ];
    rows.push({
      key: `member-${member.id}`,
      ...(roles.some((role) => role.roleId === 2)
        ? { trainee: user }
        : roles.some((role) => role.roleId === 1)
          ? { mentor: user }
          : { unclassified: user }),
    });
  }
  return rows;
}

export function RecurringRegistrationTable({
  branchId,
  roster,
  candidates,
  disabled,
  onRemove,
}: {
  branchId: string;
  roster: Member[];
  candidates: { id: string; roleId: number }[];
  disabled: boolean;
  onRemove: (userId: string) => void;
}) {
  const supplemental = useQuery({
    queryKey: ["recurring-registration-permanent", branchId],
    queryFn: async () => {
      const [assignments, trainees, volunteers] = await Promise.all([
        mentorAssignmentService.getAssignmentsByBranch(branchId),
        userService.getAllTrainees(branchId),
        userService.getAllVolunteers(branchId),
      ]);
      return { assignments, profiles: [...trainees, ...volunteers] };
    },
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const rows = useMemo(
    () =>
      registrationRows(
        roster,
        candidates,
        supplemental.data?.assignments ?? [],
        supplemental.data?.profiles ?? [],
      ),
    [roster, candidates, supplemental.data],
  );
  const registered = new Set(roster.map((member) => member.userId));
  const nameCell = (person?: Person) => (
    <TableCell colSpan={2}>
      {person && (
        <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
          <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
            <bdi>{person.name}</bdi>
          </Typography>
          {registered.has(person.id) ? (
            <Button
              size="small"
              color="error"
              disabled={disabled}
              title={`הסרת ${person.name} מהרישום`}
              onClick={() => onRemove(person.id)}
              sx={{ minWidth: 0, p: 0.5, fontSize: 11 }}
            >
              הסרה
            </Button>
          ) : (
            <Typography variant="caption" color="text.secondary">
              לא רשום בפעילות
            </Typography>
          )}
        </Stack>
      )}
    </TableCell>
  );
  if (supplemental.isPending)
    return (
      <CircularProgress size={22} aria-label="טוען טבלת רישום" sx={{ mt: 2 }} />
    );
  return (
    <Box sx={{ mt: 2 }} dir="rtl">
      {supplemental.isError && (
        <Alert severity="warning">
          לא ניתן לטעון שיוכים קבועים ופרטי קשר. נתוני הרישום מוצגים בלבד.
        </Alert>
      )}
      <Typography variant="caption" color="text.secondary">
        השמות מוצגים כשם מלא בשתי עמודות השם. איש קשר מוצג לפי שם ההורה השמור.
        תאים ללא נתונים נשארים ריקים.
      </Typography>
      <TableContainer
        sx={{
          border: "1px solid var(--color-border-subtle)",
          borderRadius: "4px",
          maxHeight: "65vh",
        }}
      >
        <Table
          size="small"
          stickyHeader
          aria-label="רישום לפעילות ושיוכים קבועים"
          sx={{
            minWidth: 1150,
            "& th,& td": {
              border: "1px solid var(--color-border-subtle)",
              fontSize: 12,
              py: 0.75,
              px: 1,
              verticalAlign: "top",
              textAlign: "right",
            },
            "& th": { fontWeight: 700, whiteSpace: "nowrap" },
            "& td": { overflowWrap: "anywhere" },
            "& tbody tr:nth-of-type(even)": { bgcolor: "action.hover" },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell
                component="th"
                scope="colgroup"
                colSpan={6}
                sx={{
                  textAlign: "center !important",
                  bgcolor: "var(--color-primary-soft)",
                }}
              >
                חניך
              </TableCell>
              <TableCell
                component="th"
                scope="colgroup"
                colSpan={5}
                sx={{
                  textAlign: "center !important",
                  bgcolor: "var(--color-primary-soft)",
                }}
              >
                חונך
              </TableCell>
            </TableRow>
            <TableRow>
              {[
                "שם משפחה",
                "שם פרטי",
                "איש קשר",
                "טלפון",
                "הסעה",
                "הערות",
                "שם משפחה",
                "שם פרטי",
                "טלפון",
                "הסעה",
                "הערות",
              ].map((label, index) => (
                <TableCell
                  key={index}
                  component="th"
                  scope="col"
                  sx={{ top: 32 }}
                >
                  {label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={11}>אין נרשמים לפעילות</TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.key}>
                {row.unclassified ? (
                  <TableCell colSpan={11}>
                    {row.unclassified.name} · לא נמצא תפקיד חניך או חונך{" "}
                    <Button
                      disabled={disabled}
                      onClick={() => onRemove(row.unclassified!.id)}
                    >
                      הסרה
                    </Button>
                  </TableCell>
                ) : (
                  <>
                    {nameCell(row.trainee)}
                    <TableCell>{row.trainee?.parentName ?? ""}</TableCell>
                    <TableCell>
                      <bdi dir="ltr">{row.trainee?.phoneNumber ?? ""}</bdi>
                    </TableCell>
                    <TableCell />
                    <TableCell sx={{ whiteSpace: "pre-wrap" }}>
                      {row.trainee?.notes ?? ""}
                    </TableCell>
                    {nameCell(row.mentor)}
                    <TableCell>
                      <bdi dir="ltr">{row.mentor?.phoneNumber ?? ""}</bdi>
                    </TableCell>
                    <TableCell />
                    <TableCell sx={{ whiteSpace: "pre-wrap" }}>
                      {row.mentor?.notes ?? ""}
                    </TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

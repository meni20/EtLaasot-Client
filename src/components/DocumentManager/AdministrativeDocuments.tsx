import { useEffect, useState } from "react";
import { Alert, MenuItem, TextField } from "@mui/material";
import { useAuth } from "../../contexts/useAuth";
import branchService from "../../services/branch.service";
import { DocumentManager } from "./DocumentManager";

export function AdministrativeDocuments({ category }: { category: string }) {
  const { user } = useAuth();
  const superAdmin = user?.roles.some((role) => role.roleId === 10001) ?? false;
  const branchSpecific = ["price-quotes", "publication-materials"].includes(
    category,
  );
  const ownBranches = (user?.roles ?? []).filter(
    (role) => role.roleId === 10000 && role.branchId,
  );
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [selected, setSelected] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!superAdmin || !branchSpecific) return;
    let active = true;
    void branchService
      .getAllBranches()
      .then((rows) => {
        if (active) setBranches(rows);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [superAdmin, branchSpecific]);
  const choices = superAdmin
    ? branches
    : [
        ...new Map(
          ownBranches.map((role) => [
            role.branchId,
            { id: role.branchId, name: role.branchName || role.branchId },
          ]),
        ).values(),
      ];
  const branchId =
    choices.find((branch) => branch.id === selected)?.id ||
    choices.find((branch) => branch.id === user?.activeBranch)?.id ||
    choices[0]?.id;
  return (
    <>
      {error && <Alert severity="error">טעינת הסניפים נכשלה</Alert>}
      {branchSpecific && (
        <TextField
          select
          label="סניף"
          value={branchId ?? ""}
          onChange={(event) => setSelected(event.target.value)}
          sx={{
            minWidth: 220,
            mb: 2,
            "& .MuiOutlinedInput-root": { borderRadius: "4px" },
          }}
        >
          {choices.map((branch) => (
            <MenuItem key={branch.id} value={branch.id}>
              {branch.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {(!branchSpecific || branchId) && (
        <DocumentManager
          key={`${category}/${branchId ?? ""}`}
          endpoint="/association-documents"
          category={category}
          branchId={branchSpecific ? branchId : undefined}
          canManage={superAdmin || branchSpecific}
        />
      )}
    </>
  );
}

import { useBranch } from "../../../contexts/useBranch";
import { MentorAssignments } from "./MentorAssignments";

export function MentorAssignmentPage() {
  const { activeBranch } = useBranch();
  return <MentorAssignments key={activeBranch} branchId={activeBranch} />;
}

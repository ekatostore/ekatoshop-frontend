import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { listApprovals } from "@/features/ops-money/approvals";
import { ApprovalsList } from "@/features/ops-money/components/approvals-list";

export const metadata = { title: "Approvals" };

/** Two-person rule: large recorded payments and refunds wait here for a second person. */
export default async function ApprovalsPage() {
  const me = await guardArea("refunds_payouts");
  const rows = await listApprovals("pending").catch(() => null);
  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar title={<PageBarTitle title="Approvals" />} />
      <p className="-mt-1 text-body text-secondary-text">
        Recorded payments and refunds at or above the second-approver amount (Settings → Refunds) wait here until someone other than the requester approves them.
      </p>
      {rows ? <ApprovalsList rows={rows} meId={me.id} /> : <p className="text-body text-signal-bad">Couldn’t load approvals. Try again.</p>}
    </div>
  );
}

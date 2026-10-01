import Link from "next/link";

import { Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { formatDate } from "@/lib/format/date";
import { formatProgress } from "@/lib/format/money";

import { campaignStatusMeta } from "../format";
import type { CampaignAdmin } from "../types";

export function CampaignTable({ campaigns }: { campaigns: CampaignAdmin[] }) {
  return (
    <TableScroll className="rounded-card border border-border-card bg-surface">
      <Table>
        <THead>
          <Tr>
            <Th>Code</Th>
            <Th>Campaign</Th>
            <Th>Status</Th>
            <Th className="text-right">Progress</Th>
            <Th className="text-right">Deadline</Th>
          </Tr>
        </THead>
        <TBody>
          {campaigns.map((campaign) => {
            const meta = campaignStatusMeta(campaign.status);
            return (
              <Tr key={campaign.id}>
                <Td className="font-mono">
                  <Link
                    href={`/ops/campaigns/${campaign.id}`}
                    className="text-accent hover:underline"
                  >
                    {campaign.code}
                  </Link>
                </Td>
                <Td className="max-w-xs truncate">{campaign.title}</Td>
                <Td>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </Td>
                <Td className="text-right tabular-nums">
                  {campaign.committed_units} / {campaign.moq_target}
                  <span className="ml-1.5 text-secondary-text">
                    {formatProgress(campaign.progress)}
                  </span>
                </Td>
                <Td className="text-right whitespace-nowrap">{formatDate(campaign.deadline)}</Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </TableScroll>
  );
}

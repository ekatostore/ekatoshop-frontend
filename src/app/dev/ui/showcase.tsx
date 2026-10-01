"use client";

import { Inbox, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  Avatar,
  Button,
  Card,
  CardBody,
  CardHeader,
  CountBadge,
  DataList,
  Dialog,
  EmptyState,
  Menu,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Pagination,
  Select,
  Skeleton,
  Stat,
  Switch,
  Table,
  TableScroll,
  TBody,
  Td,
  Th,
  THead,
  Tabs,
  Textarea,
  Tr,
} from "@/components/ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

export function UiShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState<string>("live");
  const [notify, setNotify] = useState(true);
  const [page, setPage] = useState(2);

  return (
    <div className="flex flex-col gap-5">
      <Section title="Stats">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Escrow held" value="₵482,300.00" icon={Wallet} hint="across 34 campaigns" />
          <Stat label="Live campaigns" value="12" />
          <Stat label="Open refunds" value="3" />
          <Stat label="In transit" value="7" />
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs
          tabs={[
            { value: "live", label: "Live", count: 12 },
            { value: "closing", label: "Closing", count: 3 },
            { value: "target_met", label: "Target met", count: 8 },
          ]}
          value={tab}
          onValueChange={setTab}
        />
        <p className="mt-3 text-body text-secondary-text">Active tab: {tab}</p>
      </Section>

      <Section title="Table">
        <TableScroll>
          <Table>
            <THead>
              <Tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th className="text-right">Total</Th>
              </Tr>
            </THead>
            <TBody>
              <Tr>
                <Td className="font-mono">ORD-2038</Td>
                <Td>Ama Kyei</Td>
                <Td className="text-right font-mono">₵4,250.00</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">ORD-2041</Td>
                <Td>Kojo Mensah</Td>
                <Td className="text-right font-mono">₵8,500.00</Td>
              </Tr>
            </TBody>
          </Table>
        </TableScroll>
        <Pagination
          className="mt-4"
          page={page}
          totalPages={5}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(5, p + 1))}
        />
      </Section>

      <Section title="Overlays, menu, controls">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setDialogOpen(true)}>Open dialog</Button>
          <Button intent="ghost" onClick={() => setSheetOpen(true)}>
            Open sheet
          </Button>

          <Menu
            trigger={
              <span className="flex items-center gap-1.5">
                <Avatar name="Ama Kyei" size="sm" />
                <span className="text-body text-ink">Ama Kyei</span>
              </span>
            }
          >
            <MenuLabel>Signed in as owner</MenuLabel>
            <MenuSeparator />
            <MenuItem href="#">Profile</MenuItem>
            <MenuItem onSelect={() => undefined}>Settings</MenuItem>
            <MenuSeparator />
            <MenuItem danger onSelect={() => undefined}>
              Sign out
            </MenuItem>
          </Menu>

          <span className="flex items-center gap-2">
            <Switch checked={notify} onCheckedChange={setNotify} label="WhatsApp alerts" />
            <span className="text-body text-secondary-text">WhatsApp alerts</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            Inbox <CountBadge count={5} />
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Select defaultValue="sea">
            <option value="sea">Sea freight</option>
            <option value="air">Air freight</option>
          </Select>
          <Textarea placeholder="Internal note…" />
        </div>

        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Cancel campaign?"
          description="This refunds every held order."
          footer={
            <>
              <Button intent="ghost" onClick={() => setDialogOpen(false)}>
                Keep it
              </Button>
              <Button intent="danger" onClick={() => setDialogOpen(false)}>
                Cancel campaign
              </Button>
            </>
          }
        >
          <p className="text-body text-secondary-text">
            All 34 buyers will be notified and refunded to Mobile Money.
          </p>
        </Dialog>

        <Dialog
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          variant="sheet"
          title="Filters"
        >
          <p className="text-body text-secondary-text">
            A bottom sheet on mobile, a modal on desktop.
          </p>
        </Dialog>
      </Section>

      <Section title="Detail list, empty, loading">
        <DataList
          rows={[
            { label: "Subtotal", value: "₵12,750.00" },
            { label: "Delivery", value: "₵0.00" },
            { label: "Total", value: "₵12,750.00" },
          ]}
        />
        <div className="mt-4">
          <EmptyState icon={Inbox} title="No orders yet" description="Orders will show up here." />
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      </Section>
    </div>
  );
}

# Removes files that earlier design passes deleted. Unzipping over the
# project does not delete them, and some no longer typecheck.
# Run from the project root:  powershell -ExecutionPolicy Bypass -File scripts/remove-stale-files.ps1
$files = @(
  "src/features/catalog/components/catalog-search.tsx",
  "src/features/catalog/components/catalog-tabs.tsx",
  "src/features/catalog/components/categories-panel.tsx",
  "src/features/catalog/components/product-edit-form.tsx",
  "src/features/catalog/components/product-media.tsx",
  "src/features/catalog/components/products-panel.tsx",
  "src/features/catalog/components/suppliers-panel.tsx",
  "src/features/crm/components/customer-actions.tsx",
  "src/features/crm/components/notes-panel.tsx",
  "src/features/fulfilment/components/fulfilment-controls.tsx",
  "src/features/fulfilment/components/issue-po.tsx",
  "src/features/fulfilment/components/po-table.tsx",
  "src/features/fulfilment/components/shipment-table.tsx",
  "src/features/messaging/components/messaging-tabs.tsx",
  "src/features/messaging/components/templates-panel.tsx",
  "src/features/ops-ledger/components/financial-summary.tsx",
  "src/features/ops-ledger/components/ledger-tabs.tsx",
  "src/features/ops-ledger/components/reconciliation.tsx",
  "src/features/ops-money/components/refund-table.tsx",
  "src/features/ops-orders/components/order-actions.tsx",
  "src/features/platform/components/roles-panel.tsx",
  "src/features/platform/components/settings-tabs.tsx",
  "src/features/staff-account/components/staff-account-view.tsx",
  "src/features/catalog/import-csv.ts"

)
foreach ($f in $files) {
  if (Test-Path $f) { Remove-Item -Force $f; Write-Host "removed $f" }
}
if (Test-Path .next) { Remove-Item -Recurse -Force .next; Write-Host "cleared .next" }

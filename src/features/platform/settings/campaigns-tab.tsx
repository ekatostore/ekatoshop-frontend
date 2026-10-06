"use client";

import { InfoNote } from "@/components/ui";
import { ChoiceSetting, Grid, NumberSetting, SettingsCard, ToggleSetting } from "./fields";
import { useSettings } from "./settings-shell";

/** Settings → Campaigns (wireframe 40). */
export function CampaignsTab() {
  const s = useSettings();
  const threshold = s.get<number>("campaign", "auto_extend_threshold_pct");
  const hours = s.get<number>("campaign", "extension_hours");
  const margin = s.get<number>("campaign", "thin_margin_pct");
  return (
    <>
      <SettingsCard title="Campaign defaults">
        <Grid>
          <NumberSetting group="campaign" k="default_window_days" label="Default window" suffix="days" hint="Applied to new campaigns; editable per campaign." />
          <NumberSetting group="campaign" k="min_window_days" label="Minimum window" suffix="days" hint="Campaigns under 10 days fail more often." />
          <NumberSetting group="campaign" k="max_units_per_buyer" label="Max units per buyer" />
        </Grid>
        <div className="border-border-hairline border-t pt-4">
          <Grid cols={2}>
            <ChoiceSetting group="campaign" k="moq_suggestion" label="MOQ suggestion" hint="Used as the prefilled target when a supplier is picked." />
            <ChoiceSetting group="campaign" k="default_tier_count" label="Default tier count" />
            <ChoiceSetting
              group="campaign"
              k="price_breakdown"
              label="“Where your money goes”"
              hint="Shows buyers how each group price is built. Exact amounts reveal your margin; percentages don’t."
            />
          </Grid>
        </div>
      </SettingsCard>

      <SettingsCard title="Deadline behaviour">
        <ToggleSetting
          group="campaign"
          k="auto_extend_enabled"
          title="Auto-extend when close to target"
          hint={`If a campaign is at ${threshold}% or more when the deadline hits, add ${hours} hours once and tell committed buyers.`}
        />
        <Grid>
          <NumberSetting group="campaign" k="extension_hours" label="Extension length" prefix="+" suffix="hours" />
          <NumberSetting group="campaign" k="max_extensions" label="Extensions allowed" suffix="per campaign" />
          <ChoiceSetting group="campaign" k="manual_extension_min_role" label="Manual extensions" />
        </Grid>
        <div className="flex flex-col gap-4 border-border-hairline border-t pt-4">
          <ToggleSetting group="campaign" k="keep_selling_after_moq" title="Keep selling after the target is met" hint="Extra units join the same container at the unlocked tier." />
          <ToggleSetting
            group="campaign"
            k="auto_relaunch_failed"
            title="Let campaigns relaunch automatically after failing"
            hint={s.get<boolean>("campaign", "auto_relaunch_failed") ? "On - a failed campaign relaunches once with the same terms." : "Off - failed campaigns go to the queue for a human decision."}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Publishing rules">
        <Grid cols={2}>
          <ChoiceSetting group="campaign" k="publish_min_role" label="Who can publish" />
          <ChoiceSetting group="campaign" k="landed_cost_required_to_publish" label="Landed cost required before publish" />
        </Grid>
        <ToggleSetting group="campaign" k="thin_margin_warning_enabled" title={`Warn when a tier price is under landed cost + ${margin}%`} hint="Stops thin-margin campaigns going live by mistake." />
        <div className="max-w-xs">
          <NumberSetting group="campaign" k="thin_margin_pct" label="Minimum margin over landed cost" suffix="%" />
        </div>
        <InfoNote>Tiers and MOQ lock the moment the first buyer pays. Only the deadline stays editable after that.</InfoNote>
      </SettingsCard>
    </>
  );
}

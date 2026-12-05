"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { canRemoveCaregiver } from "@/lib/entitlement";
import type { Helper } from "@/lib/care/types";
import { EmptyState, Icon, Sheet } from "./chrome";
import { useCare } from "./store";

/** People already helping this account: the request, the trial lock, and paused access. */
export function HelpersList() {
  const t = useTranslations("care");
  const { profile, entitlement, removeHelper, decideHelper } = useCare();
  const [selected, setSelected] = useState<Helper | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const paused = entitlement.state === "free";

  async function remove(helper: Helper) {
    if (helper.status === "active" && !canRemoveCaregiver(entitlement)) {
      setNotice(t("carePage.helperLocked"));
      setSelected(null);
      return;
    }
    setBusy(true);
    const result = await removeHelper(helper.id);
    setBusy(false);
    setSelected(null);
    if (result === "locked") setNotice(t("carePage.helperLocked"));
    else if (result === "failed") setNotice(t("carePage.helperRemoveFailed"));
    else setNotice("");
  }

  async function decide(helper: Helper, approve: boolean) {
    setNotice("");
    setDeciding(helper.id);
    const result = await decideHelper(helper.id, approve);
    setDeciding(null);
    if (result === "failed") setNotice(t("carePage.helperDecideFailed"));
  }

  if (profile.helpers.length === 0) {
    return <EmptyState icon={<Icon name="users" size={40} />} title={t("carePage.emptyHelpTitle")} body={t("carePage.emptyHelpBody")} />;
  }

  return (
    <>
      <p className="label-micro mt-6">{t("carePage.helpersTitle")}</p>
      {notice ? <p className="mt-2 text-small text-warn">{notice}</p> : null}
      <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3">
        {profile.helpers.map((helper) => {
          const name = helper.name || t("carePage.helperUnknown");
          const detail =
            helper.status === "requested"
              ? t("carePage.helperRequest")
              : paused
                ? t("carePage.helperPaused")
                : t("carePage.helperHelping");
          return (
            <li key={helper.id} className="card flex flex-wrap items-center gap-3 p-4" data-testid="helper-row" data-status={helper.status}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft font-heading text-accent-ink">{name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{name}</span>
                <span className="block text-small text-ink-2">{detail}</span>
              </span>
              {helper.status === "requested" ? (
                // Two real buttons, side by side. On a phone they drop to
                // their own full-width row so neither one is a small target.
                <span className="flex w-full gap-2 sm:w-auto">
                  <button type="button" className="btn btn-primary btn-sm flex-1 sm:flex-none" disabled={deciding === helper.id} onClick={() => void decide(helper, true)} data-testid="helper-approve">
                    <Icon name="check" size={16} />
                    {t("carePage.helperApprove")}
                  </button>
                  <button type="button" className="btn btn-danger btn-sm flex-1 sm:flex-none" disabled={deciding === helper.id} onClick={() => void decide(helper, false)} data-testid="helper-decline">
                    <Icon name="close" size={16} />
                    {t("carePage.helperDecline")}
                  </button>
                </span>
              ) : (
                <button type="button" className="text-small font-medium text-warn" onClick={() => { setNotice(""); setSelected(helper); }}>{t("carePage.helperRemove")}</button>
              )}
            </li>
          );
        })}
      </ul>
      {selected ? (
        <Sheet title={t("carePage.helperRemoveTitle", { name: selected.name || t("carePage.helperUnknown") })} onClose={() => setSelected(null)}>
          <p className="text-ink-2">{selected.status === "active" && !canRemoveCaregiver(entitlement) ? t("carePage.helperLocked") : t("carePage.helperRemoveBody")}</p>
          {selected.status === "active" && !canRemoveCaregiver(entitlement) ? null : (
            <button type="button" className="btn btn-danger mt-4 w-full" disabled={busy} onClick={() => void remove(selected)}>{t("carePage.helperRemove")}</button>
          )}
        </Sheet>
      ) : null}
    </>
  );
}

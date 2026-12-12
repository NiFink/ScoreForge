"use client";

import { format, useI18n } from "@/lib/i18n";
import { getPhaseList } from "@/features/phase10/utils";

type Phase10RulesProps = {
  evenOnly: boolean;
  onClose: () => void;
};

export function Phase10Rules({ evenOnly, onClose }: Phase10RulesProps) {
  const { t } = useI18n();
  const phases = getPhaseList(evenOnly);

  const section = (title: string, rules: string[]) => (
    <div className="bg-(--sf-bg) mt-3 p-4 rounded-lg">
      <h3 className="font-black">{title}</h3>
      <ul className="space-y-2 mt-2 text-(--sf-text-muted) text-sm list-disc list-inside">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="z-50 fixed inset-0 place-items-end sm:place-items-center grid bg-black/75 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-5 border border-(--accent)/25 rounded-lg w-full max-w-lg max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-1">
          <h2 className="font-black text-2xl">{t.phase10.rulesTitle}</h2>
          <button
            onClick={onClose}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            X
          </button>
        </div>

        <div className="bg-(--sf-bg) mt-3 p-4 rounded-lg">
          <h3 className="font-black">{t.phase10.rulesPhasesTitle}</h3>
          <ol className="space-y-1 mt-2 text-sm">
            {phases.map((phase) => (
              <li key={phase} className="flex gap-2">
                <span className="w-16 font-black text-(--accent) shrink-0">
                  {format(t.phase10.phaseLabel, { n: phase })}
                </span>
                <span className="text-(--sf-text-muted)">
                  {t.phase10.phases[phase - 1]}
                </span>
              </li>
            ))}
          </ol>
          <ul className="space-y-1 mt-3 text-(--sf-text-subtle) text-xs list-disc list-inside">
            {t.phase10.rulesDefinitions.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>

        {section(t.phase10.rulesPlayTitle, t.phase10.rulesPlay)}
        {section(t.phase10.rulesScoringTitle, t.phase10.rulesScoring)}
      </div>
    </div>
  );
}

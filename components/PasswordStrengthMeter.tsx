"use client";

import { evaluatePasswordStrength } from "@/lib/passwordPolicy";

interface PasswordStrengthMeterProps {
  password: string;
  username?: string;
}

export default function PasswordStrengthMeter({
  password,
  username,
}: PasswordStrengthMeterProps) {
  const report = evaluatePasswordStrength(password, username);

  return (
    <div className="mt-2 space-y-1.5" aria-live="polite">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-gray-600">Force du mot de passe</span>
        <span
          className={`font-bold ${
            report.score === 0
              ? "text-gray-400"
              : report.meetsMinimum
                ? report.score >= 3
                  ? "text-emerald-700"
                  : "text-amber-700"
                : "text-rose-600"
          }`}
        >
          {report.label}
        </span>
      </div>

      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-200 rounded-full ${report.colorClass}`}
          style={{ width: `${report.barWidthPercent}%` }}
        />
      </div>

      <p className="text-[11px] text-gray-500 leading-snug">{report.hint}</p>
    </div>
  );
}

import React from "react";
import type { ThemeMode } from "../types/workflow";

interface GoaFooterProps {
  theme: ThemeMode;
}

export const GoaFooter: React.FC<GoaFooterProps> = ({ theme }) => {
  const wordmarkSrc =
    theme === "dark"
      ? "/goa-brand/alberta-wordmark-dark.svg"
      : "/goa-brand/alberta-wordmark.svg";

  return (
    <footer className="ab-footer no-print mt-10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <img
            src={wordmarkSrc}
            alt="Government of Alberta"
            className="h-7 w-auto self-start"
          />
          <p className="text-xs text-light-on-surface-variant max-w-xl m-0">
            Alberta Direct: Workplace Injury Support is an Alpha service
            prototype grounded in public Workers' Compensation Board of Alberta,
            Alberta Employment Standards, and Service Canada program rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <a
            href="https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html"
            target="_blank"
            rel="noreferrer"
            className="text-sky-blue hover:underline font-medium"
          >
            Workers' Compensation Board of Alberta
          </a>
          <a
            href="https://www.alberta.ca/long-term-illness-injury-leave"
            target="_blank"
            rel="noreferrer"
            className="text-sky-blue hover:underline font-medium"
          >
            Alberta Employment Standards
          </a>
          <a
            href="https://www.canada.ca/en/services/benefits/ei/ei-sickness.html"
            target="_blank"
            rel="noreferrer"
            className="text-sky-blue hover:underline font-medium"
          >
            Service Canada Sickness Benefits
          </a>
          <a
            href="tel:3100000"
            className="text-alberta-navy font-semibold hover:underline"
          >
            Call 310-0000 (Alberta Connects)
          </a>
        </div>
      </div>
    </footer>
  );
};

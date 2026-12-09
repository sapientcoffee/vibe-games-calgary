import React from "react";
import {
  FileCheck2,
  Moon,
  Phone,
  RotateCcw,
  Square,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useSpeech } from "../context/SpeechContext";
import type {
  ActiveView,
  AppMode,
  HealthStatus,
  LanguageCode,
  ThemeMode,
} from "../types/workflow";
import { UI_COPY } from "../data/demoState";

interface TopBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  activeCaseCount: number;
  connectedServiceCount: number;
  unresolvedConflictCount: number;
  language: LanguageCode;
  onToggleLanguage: () => void;
  voiceReadback: boolean;
  onToggleVoiceReadback: () => void;
  onReadPage: () => void;
  appMode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  health: HealthStatus | null;
  onOpenAuditDrawer: () => void;
  onResetDemo: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  activeCaseCount,
  connectedServiceCount,
  unresolvedConflictCount,
  language,
  onToggleLanguage,
  voiceReadback,
  onToggleVoiceReadback,
  onReadPage,
  appMode,
  onSelectMode,
  health,
  onOpenAuditDrawer,
  onResetDemo,
  theme,
  onToggleTheme,
}) => {
  const copy = UI_COPY[language];
  const { isSupported: speechSupported, activeId, isPlaying, isPaused } =
    useSpeech();
  const isReadingPage =
    activeId === "read-current-page" && (isPlaying || isPaused);
  const wordmarkSrc =
    theme === "dark"
      ? "/goa-brand/alberta-wordmark-dark.svg"
      : "/goa-brand/alberta-wordmark.svg";

  return (
    <div className="no-print w-full">
      <div className="ab-skiplinks">
        <a href="#main-content">Skip to main content</a>
      </div>

      <div className="goa-service-strip flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="goa-alpha-tag">Alpha</span>
          <span className="text-xs text-light-on-surface-variant truncate">
            {copy.alphaDisclaimer}
          </span>
        </div>
        {appMode === "live" && (
          <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
            <span
              className={`civic-pill ${
                health?.live_ready ? "civic-pill--success" : "civic-pill--error"
              }`}
            >
              Backend :8000 {health?.live_ready ? "Online" : "Offline"}
            </span>
            <span
              className={`civic-pill ${
                health?.adk_reachable
                  ? "civic-pill--success"
                  : "civic-pill--warning"
              }`}
            >
              Agent :8082 {health?.adk_reachable ? "Online" : "Offline"}
            </span>
          </div>
        )}
      </div>

      <header className="sticky top-0 z-30 w-full bg-light-surface border-b border-border-subtle">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 flex flex-wrap lg:flex-nowrap items-center justify-between h-auto lg:h-topbar-h py-2 lg:py-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectView("home")}
              className="flex items-center gap-2 text-left bg-transparent border-0 p-0 cursor-pointer shrink-0"
              aria-label="Government of Alberta - Workplace Injury Support Home"
            >
              <img
                src="/goa-brand/alberta-shield.svg"
                alt="Province of Alberta Shield"
                className="h-7 w-auto shrink-0"
              />
              <img
                src={wordmarkSrc}
                alt="Government of Alberta"
                className="h-6 w-auto shrink-0"
              />
            </button>
            <span
              className="hidden sm:inline-block h-5 w-px bg-border-subtle shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-alberta-navy truncate">
              {copy.serviceTitle}
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 overflow-x-auto max-w-full"
          >
            <button
              type="button"
              data-testid="nav-home"
              onClick={() => onSelectView("home")}
              aria-current={activeView === "home" ? "page" : undefined}
              className={`px-3 py-1.5 rounded text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeView === "home"
                  ? "bg-alberta-navy text-on-alberta-navy"
                  : "text-light-on-surface hover:bg-light-surface-dim"
              }`}
            >
              {copy.navHome}
            </button>
            <button
              type="button"
              data-testid="nav-active-cases"
              onClick={() => onSelectView("active_cases")}
              aria-current={activeView === "active_cases" ? "page" : undefined}
              className={`px-3 py-1.5 rounded text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeView === "active_cases"
                  ? "bg-alberta-navy text-on-alberta-navy"
                  : "text-light-on-surface hover:bg-light-surface-dim"
              }`}
            >
              <span>{copy.navCases}</span>
              <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs tabular-nums bg-sky-tint text-on-sky-tint">
                {activeCaseCount}
              </span>
            </button>
            <button
              type="button"
              data-testid="nav-services"
              onClick={() => onSelectView("services")}
              aria-current={activeView === "services" ? "page" : undefined}
              className={`px-3 py-1.5 rounded text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeView === "services"
                  ? "bg-alberta-navy text-on-alberta-navy"
                  : "text-light-on-surface hover:bg-light-surface-dim"
              }`}
            >
              <span>{copy.navServices}</span>
              <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs tabular-nums bg-emerald-tint text-on-emerald-tint">
                {connectedServiceCount}
              </span>
            </button>
            <button
              type="button"
              data-testid="nav-conflicts"
              onClick={() => onSelectView("conflicts")}
              aria-current={activeView === "conflicts" ? "page" : undefined}
              className={`px-3 py-1.5 rounded text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeView === "conflicts"
                  ? "bg-alberta-navy text-on-alberta-navy"
                  : "text-light-on-surface hover:bg-light-surface-dim"
              }`}
            >
              <span>{copy.navConflicts}</span>
              {unresolvedConflictCount > 0 && (
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs tabular-nums bg-amber-tint text-on-amber-tint border border-warm-amber">
                  {unresolvedConflictCount}
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center flex-wrap gap-1.5">
            <div
              role="group"
              aria-label="Application mode"
              className="inline-flex items-center rounded-full border border-border-subtle bg-light-surface-dim p-0.5"
            >
              <button
                type="button"
                data-testid="mode-fixture-button"
                onClick={() => onSelectMode("fixture")}
                aria-pressed={appMode === "fixture"}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                  appMode === "fixture"
                    ? "bg-alberta-navy text-on-alberta-navy"
                    : "text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                {copy.demoMode}
              </button>
              <button
                type="button"
                data-testid="mode-live-button"
                onClick={() => onSelectMode("live")}
                aria-pressed={appMode === "live"}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                  appMode === "live"
                    ? "bg-emerald-green text-on-emerald-green"
                    : "text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                {copy.liveMode}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label="Switch language between English and French"
              className="px-2.5 py-1 rounded-full border border-border-subtle bg-light-surface text-xs font-semibold text-light-on-surface hover:bg-light-surface-dim cursor-pointer"
            >
              {language === "en" ? "EN | FR" : "FR | EN"}
            </button>

            {speechSupported && (
              <button
                type="button"
                data-testid="read-page-btn"
                onClick={onReadPage}
                aria-pressed={isReadingPage}
                aria-label={
                  isReadingPage
                    ? "Stop reading this page aloud"
                    : "Read this page aloud"
                }
                title={
                  isReadingPage
                    ? "Stop reading this page"
                    : "Read this page aloud"
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                  isReadingPage
                    ? "border-sky-blue bg-sky-tint text-on-sky-tint"
                    : "border-border-subtle bg-light-surface text-alberta-navy hover:bg-light-surface-dim"
                }`}
              >
                {isReadingPage ? (
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isReadingPage ? "Stop Reading" : "Read Page"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleVoiceReadback}
              aria-pressed={voiceReadback}
              aria-label="Toggle automatic voice readback for new replies"
              title={
                voiceReadback
                  ? "Auto-read new replies: On"
                  : "Auto-read new replies: Off"
              }
              className={`p-1.5 rounded-full border cursor-pointer transition-colors ${
                voiceReadback
                  ? "border-sky-blue bg-sky-tint text-on-sky-tint"
                  : "border-border-subtle bg-light-surface text-light-on-surface-variant hover:bg-light-surface-dim"
              }`}
            >
              {voiceReadback ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <a
              href="tel:3100000"
              className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border-subtle text-xs font-semibold text-alberta-navy hover:bg-light-surface-dim no-underline"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.callHelp}</span>
            </a>

            <button
              type="button"
              data-testid="audit-drawer-toggle"
              onClick={onOpenAuditDrawer}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border-subtle bg-light-surface text-xs font-semibold text-alberta-navy hover:bg-light-surface-dim cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.receipts}</span>
            </button>

            <button
              type="button"
              data-testid="demo-reset-btn"
              onClick={onResetDemo}
              title="Reset Demo (Alt+R)"
              aria-label="Reset Demo (Alt+R)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-light-surface text-xs font-semibold text-light-on-surface hover:bg-light-surface-dim cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.resetDemo}</span>
            </button>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={onToggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              className="p-1.5 rounded-full border border-border-subtle bg-light-surface text-light-on-surface hover:bg-light-surface-dim cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>
    </div>
  );
};

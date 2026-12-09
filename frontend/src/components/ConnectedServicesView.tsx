import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  Landmark,
  Link2,
  Link2Off,
  MapPin,
  Plug,
  Search,
  ShieldCheck,
} from "lucide-react";
import type {
  ConnectedService,
  ServiceChannel,
  ServiceJurisdiction,
  WorkflowState,
} from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface ConnectedServicesViewProps {
  state: WorkflowState;
  busy: boolean;
  onToggleService: (
    serviceId: string,
    action: "connect" | "disconnect"
  ) => void;
}

type JurisdictionFilter = "all" | ServiceJurisdiction;
type StatusFilter = "all" | "connected" | "available" | "manual_only";
type ChannelFilter = "all" | ServiceChannel;

function formatDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export const ConnectedServicesView: React.FC<ConnectedServicesViewProps> = ({
  state,
  busy,
  onToggleService,
}) => {
  const services = state.connected_services || [];

  const [jurisdictionFilter, setJurisdictionFilter] =
    useState<JurisdictionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const stats = useMemo(() => {
    const connected = services.filter((s) => s.status === "connected").length;
    const available = services.filter((s) => s.status === "available").length;
    const apiCount = services.filter((s) => s.channels.includes("api")).length;
    const mcpCount = services.filter((s) => s.channels.includes("mcp")).length;
    const manualFlagged = services.filter(
      (s) => s.requires_manual_in_person
    ).length;
    return { connected, available, apiCount, mcpCount, manualFlagged };
  }, [services]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((svc) => {
      if (
        jurisdictionFilter !== "all" &&
        svc.jurisdiction !== jurisdictionFilter
      ) {
        return false;
      }
      if (statusFilter !== "all" && svc.status !== statusFilter) {
        return false;
      }
      if (channelFilter !== "all") {
        if (channelFilter === "manual_in_person") {
          if (!svc.requires_manual_in_person) return false;
        } else if (!svc.channels.includes(channelFilter)) {
          return false;
        }
      }
      if (q) {
        const hay =
          `${svc.ministry} ${svc.service_name} ${svc.description} ${svc.connector_detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [services, jurisdictionFilter, statusFilter, channelFilter, searchQuery]);

  const provincialServices = filtered.filter(
    (s) => s.jurisdiction === "provincial"
  );
  const federalServices = filtered.filter((s) => s.jurisdiction === "federal");

  const renderServiceCard = (svc: ConnectedService) => {
    const isConnected = svc.status === "connected";
    const isManualOnly = svc.status === "manual_only";

    return (
      <article
        key={svc.id}
        data-testid={`service-card-${svc.id}`}
        className={`p-4 rounded-md space-y-3 border transition-colors ${
          isManualOnly
            ? "bg-amber-tint/30 border-warm-amber"
            : isConnected
            ? "vibe-step-auto"
            : "bg-light-surface border-border-subtle"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                {svc.jurisdiction === "provincial" ? (
                  <Building2 className="w-3.5 h-3.5 text-alberta-navy" aria-hidden="true" />
                ) : (
                  <Landmark className="w-3.5 h-3.5 text-alberta-navy" aria-hidden="true" />
                )}
                <span>{svc.ministry}</span>
              </span>
            </div>
            <h3 className="text-base font-bold text-alberta-navy m-0">
              {svc.service_name}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isConnected && (
              <span className="civic-pill civic-pill--success inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Connected</span>
              </span>
            )}
            {svc.status === "available" && (
              <span className="civic-pill bg-sky-tint text-on-sky-tint">
                Available to Connect
              </span>
            )}
            {isManualOnly && (
              <span className="civic-pill civic-pill--warning inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Manual / In-Person Only</span>
              </span>
            )}
          </div>
        </div>

        {/* Integration Method Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {svc.channels.includes("api") && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-tint text-on-sky-tint border border-sky-blue/30"
              title="Direct System Interface (API)"
            >
              <Plug className="w-3 h-3" aria-hidden="true" />
              <span>API</span>
            </span>
          )}
          {svc.channels.includes("mcp") && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-alberta-navy/10 text-alberta-navy border border-alberta-navy/25"
              title="Model Context Protocol (MCP) Assistant Connector"
            >
              <Cpu className="w-3 h-3" aria-hidden="true" />
              <span>MCP</span>
            </span>
          )}
          {svc.requires_manual_in_person && (
            <span
              data-testid={`manual-flag-${svc.id}`}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-tint text-on-amber-tint border border-warm-amber"
            >
              <MapPin className="w-3 h-3" aria-hidden="true" />
              <span>
                {isManualOnly
                  ? "Manual / In-Person Required"
                  : "Includes Mandatory In-Person Step"}
              </span>
            </span>
          )}
        </div>

        <p className="text-sm text-light-on-surface m-0 leading-relaxed">
          {svc.description}
        </p>

        {svc.requires_manual_in_person && svc.manual_in_person_reason && (
          <div className="p-3 rounded bg-amber-tint/70 border border-warm-amber text-xs text-on-amber-tint space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Why a manual or in-person step is required</span>
            </div>
            <p className="m-0 leading-relaxed">{svc.manual_in_person_reason}</p>
            {svc.in_person_location && (
              <p className="m-0 font-semibold">
                Location: {svc.in_person_location}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-border-subtle text-xs">
          <div>
            <span className="font-semibold text-light-on-surface-variant block">
              Data Scope
            </span>
            <span className="text-light-on-surface">{svc.data_scope}</span>
          </div>
          <div>
            <span className="font-semibold text-light-on-surface-variant block">
              Connection Method
            </span>
            <span className="text-light-on-surface">{svc.connector_detail}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-xs text-light-on-surface-variant">
            {isConnected && svc.connected_at
              ? `Connected since ${formatDate(svc.connected_at)}`
              : isManualOnly
              ? "Cannot be automated electronically"
              : "Not yet connected to your account"}
          </div>

          <div className="flex items-center gap-2">
            {svc.can_toggle && svc.status === "available" && (
              <button
                type="button"
                disabled={busy}
                data-testid={`service-connect-${svc.id}`}
                onClick={() => onToggleService(svc.id, "connect")}
                className="civic-btn civic-btn--primary text-xs"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Connect to My Account</span>
              </button>
            )}
            {svc.can_toggle && isConnected && (
              <button
                type="button"
                disabled={busy}
                data-testid={`service-disconnect-${svc.id}`}
                onClick={() => onToggleService(svc.id, "disconnect")}
                className="civic-btn civic-btn--ghost text-xs"
              >
                <Link2Off className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            )}
            {!svc.can_toggle && isConnected && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-green">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Core Verified Identity</span>
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-bold text-alberta-navy m-0">
            Connected Ministries &amp; Services
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1 mb-0">
            See every Government of Alberta ministry and Government of Canada
            department connected to your account, discover additional services
            you can connect via Direct System Interface (API) or Model Context
            Protocol (MCP), and review which services require a manual or
            in-person visit.
          </p>
        </div>
        <SpeakButton
          id="connected-services-header"
          text={`Connected Ministries and Services. You currently have ${stats.connected} services connected to your account, ${stats.available} additional services available to connect, and ${stats.manualFlagged} services flagged as requiring a manual or in-person step.`}
          label="Connected Services overview"
        />
      </div>

      {/* Summary KPI Strip */}
      <section
        aria-label="Service connection summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="p-4 rounded-md bg-light-surface border border-border-subtle">
          <div className="text-xs font-semibold text-light-on-surface-variant">
            Connected to Account
          </div>
          <div className="text-3xl font-bold text-emerald-green tabular-nums mt-1">
            {stats.connected}
          </div>
          <div className="text-xs text-light-on-surface-variant mt-0.5">
            Active provincial &amp; federal links
          </div>
        </div>

        <div className="p-4 rounded-md bg-light-surface border border-border-subtle">
          <div className="text-xs font-semibold text-light-on-surface-variant">
            Available to Connect
          </div>
          <div className="text-3xl font-bold text-alberta-navy tabular-nums mt-1">
            {stats.available}
          </div>
          <div className="text-xs text-light-on-surface-variant mt-0.5">
            Ready with your explicit consent
          </div>
        </div>

        <div className="p-4 rounded-md bg-light-surface border border-border-subtle">
          <div className="text-xs font-semibold text-light-on-surface-variant">
            Digital Connectors
          </div>
          <div className="text-3xl font-bold text-alberta-navy tabular-nums mt-1">
            {stats.apiCount} API / {stats.mcpCount} MCP
          </div>
          <div className="text-xs text-light-on-surface-variant mt-0.5">
            Direct interfaces &amp; assistant connectors
          </div>
        </div>

        <div className="p-4 rounded-md bg-amber-tint/40 border border-warm-amber">
          <div className="text-xs font-semibold text-on-amber-tint">
            Manual / In-Person Flagged
          </div>
          <div className="text-3xl font-bold text-on-amber-tint tabular-nums mt-1">
            {stats.manualFlagged}
          </div>
          <div className="text-xs text-on-amber-tint mt-0.5">
            Requires physical exam or counter visit
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Filter connected services"
        className="p-4 rounded-md bg-light-surface border border-border-subtle space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by jurisdiction"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                ["all", "All Jurisdictions"],
                ["provincial", "Provincial (Alberta)"],
                ["federal", "Federal (Canada)"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                data-testid={`filter-jurisdiction-${val}`}
                onClick={() => setJurisdictionFilter(val)}
                aria-pressed={jurisdictionFilter === val}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors border ${
                  jurisdictionFilter === val
                    ? "bg-alberta-navy text-on-alberta-navy border-alberta-navy"
                    : "bg-light-surface text-light-on-surface border-border-subtle hover:bg-light-surface-dim"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ministry or service..."
              aria-label="Search ministry or service"
              className="w-full pl-9 pr-3 py-1.5 rounded border border-border-subtle bg-light-surface text-sm text-light-on-surface"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle">
          <span className="text-xs font-semibold text-light-on-surface-variant">
            Connection Type:
          </span>
          {(
            [
              ["all", "All Methods"],
              ["api", "API"],
              ["mcp", "MCP"],
              ["manual_in_person", "Manual / In-Person Flagged"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              data-testid={`filter-channel-${val}`}
              onClick={() => setChannelFilter(val)}
              aria-pressed={channelFilter === val}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors border ${
                channelFilter === val
                  ? val === "manual_in_person"
                    ? "bg-amber-tint text-on-amber-tint border-warm-amber"
                    : "bg-sky-tint text-on-sky-tint border-sky-blue"
                  : "bg-light-surface text-light-on-surface-variant border-border-subtle hover:bg-light-surface-dim"
              }`}
            >
              {label}
            </button>
          ))}

          <span className="text-xs font-semibold text-light-on-surface-variant ml-0 sm:ml-3">
            Status:
          </span>
          {(
            [
              ["all", "All"],
              ["connected", "Connected"],
              ["available", "Available"],
              ["manual_only", "In-Person Only"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              data-testid={`filter-status-${val}`}
              onClick={() => setStatusFilter(val)}
              aria-pressed={statusFilter === val}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors border ${
                statusFilter === val
                  ? "bg-alberta-navy text-on-alberta-navy border-alberta-navy"
                  : "bg-light-surface text-light-on-surface-variant border-border-subtle hover:bg-light-surface-dim"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 && (
        <div className="p-6 rounded-md bg-light-surface border border-border-subtle text-center space-y-2">
          <p className="text-sm font-semibold text-alberta-navy m-0">
            No ministries or services match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setJurisdictionFilter("all");
              setStatusFilter("all");
              setChannelFilter("all");
              setSearchQuery("");
            }}
            className="civic-btn civic-btn--ghost text-xs"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Provincial Section */}
      {provincialServices.length > 0 && (
        <section
          aria-label="Provincial ministries and services"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2
                className="w-5 h-5 text-alberta-navy"
                aria-hidden="true"
              />
              <h2 className="text-headline-md font-bold text-alberta-navy m-0">
                Provincial Ministries &amp; Agencies (Government of Alberta)
              </h2>
            </div>
            <span className="civic-pill bg-sky-tint text-on-sky-tint tabular-nums">
              {provincialServices.length} services
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {provincialServices.map(renderServiceCard)}
          </div>
        </section>
      )}

      {/* Federal Section */}
      {federalServices.length > 0 && (
        <section
          aria-label="Federal departments and services"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Landmark
                className="w-5 h-5 text-alberta-navy"
                aria-hidden="true"
              />
              <h2 className="text-headline-md font-bold text-alberta-navy m-0">
                Federal Departments &amp; Services (Government of Canada)
              </h2>
            </div>
            <span className="civic-pill bg-sky-tint text-on-sky-tint tabular-nums">
              {federalServices.length} services
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {federalServices.map(renderServiceCard)}
          </div>
        </section>
      )}
    </div>
  );
};

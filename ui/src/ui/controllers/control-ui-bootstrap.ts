import {
  CONTROL_UI_BOOTSTRAP_CONFIG_PATH,
  type ControlUiBootstrapConfig,
} from "../../../../src/gateway/control-ui-contract.js";
import { normalizeAssistantIdentity } from "../assistant-identity.ts";
import { normalizeBasePath } from "../navigation.ts";
import type { UiSettings } from "../storage.ts";

export type ControlUiBootstrapState = {
  basePath: string;
  settings: UiSettings;
  assistantName: string;
  assistantAvatar: string | null;
  assistantAgentId: string | null;
  serverVersion: string | null;
};

function resolveBootstrapGatewayUrl(rawUrl: string | undefined, basePath: string): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed || typeof window === "undefined") {
    return null;
  }
  if (/^wss?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const normalizedBasePath = normalizeBasePath(basePath ?? "");
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  const finalPath =
    normalizedBasePath && normalizedPath === normalizedBasePath
      ? normalizedPath
      : normalizeBasePath(normalizedPath);
  return `${proto}://${window.location.host}${finalPath}`;
}

export async function loadControlUiBootstrapConfig(state: ControlUiBootstrapState) {
  if (typeof window === "undefined") {
    return;
  }
  if (typeof fetch !== "function") {
    return;
  }

  const basePath = normalizeBasePath(state.basePath ?? "");
  const url = basePath
    ? `${basePath}${CONTROL_UI_BOOTSTRAP_CONFIG_PATH}`
    : CONTROL_UI_BOOTSTRAP_CONFIG_PATH;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
    if (!res.ok) {
      return;
    }
    const parsed = (await res.json()) as ControlUiBootstrapConfig;
    const normalized = normalizeAssistantIdentity({
      agentId: parsed.assistantAgentId ?? null,
      name: parsed.assistantName,
      avatar: parsed.assistantAvatar ?? null,
    });
    state.assistantName = normalized.name;
    state.assistantAvatar = normalized.avatar;
    state.assistantAgentId = normalized.agentId ?? null;
    state.serverVersion = parsed.serverVersion ?? null;
    const gatewayUrl = resolveBootstrapGatewayUrl(parsed.gatewayUrl, parsed.basePath);
    if (gatewayUrl) {
      state.settings = {
        ...state.settings,
        gatewayUrl,
      };
    }
  } catch {
    // Ignore bootstrap failures; UI will update identity after connecting.
  }
}

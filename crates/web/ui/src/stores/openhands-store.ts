// ── OpenHands Agent store (signal-based) ─────────────────────────────────
//
// Single source of truth for OpenHands agent state. Uses the existing MCP
// endpoint to spawn OpenHands agent sessions.

import { signal } from "@preact/signals";

// ── Types ────────────────────────────────────────────────────

export interface OpenHandsAgentSession {
	id: string;
	tenant_id: string;
	task: string;
	mode: string;
	port: number;
	status: string;
	created_at: string;
	resource_uri?: string;
}

export interface SpawnAgentRequest {
	tenant_id: string;
	repo_url: string;
	task?: string;
	mode?: string; // "standard" (light) or "full"
}

// ── Signals ──────────────────────────────────────────────────

export const loading = signal<boolean>(false);
export const error = signal<string | null>(null);
export const currentSession = signal<OpenHandsAgentSession | null>(null);

// ── Methods ──────────────────────────────────────────────────

export async function spawnAgent(request: SpawnAgentRequest): Promise<OpenHandsAgentSession | null> {
	loading.value = true;
	error.value = null;

	try {
		// Use backend URL from environment variable or default to relative path
		const backendUrl = (window as any).__MOLTIS__?.backend_url || "/api/mcp";
		const response = await fetch(backendUrl, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: Date.now(),
				method: "tools/call",
				params: {
					name: "start_coding_session",
					arguments: {
						tenant_id: request.tenant_id,
						tier: request.mode || "standard",
						repo_url: request.repo_url,
					},
				},
			}),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = await response.json();

		if (data.error) {
			throw new Error(data.error.message || "Failed to spawn agent");
		}

		// Parse the result to extract session info
		const result = data.result?.content?.[0]?.text || "";
		const session = parseSessionFromResult(result, request);

		if (!session) {
			throw new Error("Failed to parse session response");
		}

		currentSession.value = session;
		return session;
	} catch (err) {
		error.value = err instanceof Error ? err.message : "Unknown error";
		return null;
	} finally {
		loading.value = false;
	}
}

function parseSessionFromResult(result: string, request: SpawnAgentRequest): OpenHandsAgentSession | null {
	// Parse the text result to extract session ID, tenant ID, etc.
	// The result format is documented in the MCP handler:
	// "Coding session started successfully!\n\nTask ID: {task_id}\nTenant ID: {tenant_id}\nSession ID: {session_id}\nAgent Port: {port}\nResource URI: {resource_uri}\n\n..."
	const lines = result.split("\n");
	const session: Partial<OpenHandsAgentSession> = {};

	for (const line of lines) {
		const colonIndex = line.indexOf(":");
		if (colonIndex === -1) continue;

		const key = line.slice(0, colonIndex).trim().toLowerCase();
		const value = line.slice(colonIndex + 1).trim();

		switch (key) {
			case "task id":
				// We'll use session_id instead
				break;
			case "tenant id":
				session.tenant_id = value;
				break;
			case "session id":
				session.id = value;
				break;
			case "agent port":
				session.port = Number.parseInt(value, 10);
				break;
			case "resource uri":
				session.resource_uri = value;
				break;
		}
	}

	if (!session.id) {
		// If we couldn't parse the session ID, try to extract it from the resource URI
		if (session.resource_uri) {
			const match = session.resource_uri.match(/tasks\/([^/]+)/);
			if (match) {
				session.id = match[1];
			}
		}
	}

	if (!session.id) return null;

	return {
		id: session.id,
		tenant_id: session.tenant_id || request.tenant_id,
		task: request.task || `Work on repository: ${request.repo_url}`,
		mode: request.mode || "standard",
		port: session.port || 0,
		status: "running",
		created_at: new Date().toISOString(),
		resource_uri: session.resource_uri,
	} as OpenHandsAgentSession;
}

export function clearError(): void {
	error.value = null;
}

export const openhandsStore = {
	loading,
	error,
	currentSession,
	spawnAgent,
	clearError,
};

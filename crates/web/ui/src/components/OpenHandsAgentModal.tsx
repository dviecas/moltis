// ── OpenHands Agent Modal Component ─────────────────────────────

import { useSignal } from "@preact/signals";
import type { VNode } from "preact";
import { openhandsStore, type OpenHandsAgentSession, type SpawnAgentRequest } from "../stores/openhands-store";

interface OpenHandsAgentModalProps {
	isOpen: boolean;
	onClose: () => void;
	tenantId: string;
	onAgentSpawned?: (session: OpenHandsAgentSession) => void;
}

export function OpenHandsAgentModal({
	isOpen,
	onClose,
	tenantId,
	onAgentSpawned,
}: OpenHandsAgentModalProps): VNode | null {
	const repoUrl = useSignal("");
	const task = useSignal("");
	const mode = useSignal("standard"); // standard = OpenHands light

	if (!isOpen) return null;

	async function handleSpawn(): Promise<void> {
		if (!repoUrl.value.trim()) {
			openhandsStore.error.value = "Repository URL is required";
			return;
		}

		const request: SpawnAgentRequest = {
			tenant_id: tenantId,
			repo_url: repoUrl.value.trim(),
			task: task.value.trim() || undefined,
			mode: mode.value,
		};

		const session = await openhandsStore.spawnAgent(request);
		if (session) {
			onAgentSpawned?.(session);
			onClose();
			// Reset form
			repoUrl.value = "";
			task.value = "";
		}
	}

	function handleKeyDown(e: KeyboardEvent): void {
		if (e.key === "Escape") {
			onClose();
		} else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			void handleSpawn();
		}
	}

	return (
		<div class="provider-modal-backdrop flex items-center justify-center" onKeyDown={handleKeyDown}>
			<div class="provider-modal" style="width: 560px; max-width: 92vw;">
				<div class="provider-modal-header">
					<div class="provider-item-name">Spawn OpenHands Agent</div>
					<button
						type="button"
						class="provider-btn provider-btn-secondary provider-btn-sm"
						onClick={onClose}
					>
						Close
					</button>
				</div>
				<div class="provider-modal-body flex flex-col gap-4">
					{/* Error Message */}
					{openhandsStore.error.value && (
						<div class="text-sm text-[var(--error)] bg-[var(--error-subtle)] p-3 rounded-lg">
							{openhandsStore.error.value}
							<button
								type="button"
								class="float-right hover:opacity-70"
								onClick={openhandsStore.clearError}
							>
								✕
							</button>
						</div>
					)}

					{/* Repository URL Input */}
					<div>
						<label class="block text-xs text-[var(--muted)] mb-1">
							Repository URL <span class="text-[var(--error)]">*</span>
						</label>
						<input
							type="url"
							class="provider-key-input w-full"
							placeholder="https://github.com/user/repo"
							value={repoUrl.value}
							onInput={(e) => (repoUrl.value = (e.target as HTMLInputElement).value)}
							disabled={openhandsStore.loading.value}
							autoFocus
						/>
						<p class="text-xs text-[var(--muted)] mt-1">
							Enter a Git repository URL (GitHub, GitLab, etc.)
						</p>
					</div>

					{/* Task Description Input */}
					<div>
						<label class="block text-xs text-[var(--muted)] mb-1">
							Task Description <span class="text-[var(--muted)]">(optional)</span>
						</label>
						<textarea
							class="provider-key-input w-full min-h-[80px] resize-y"
							placeholder="Describe what you want the agent to do..."
							value={task.value}
							onInput={(e) => (task.value = (e.target as HTMLTextAreaElement).value)}
							disabled={openhandsStore.loading.value}
						/>
						<p class="text-xs text-[var(--muted)] mt-1">
							Leave empty for general repository exploration
						</p>
					</div>

					{/* Agent Mode Selection */}
					<div>
						<label class="block text-xs text-[var(--muted)] mb-1">Agent Mode</label>
						<div class="flex gap-2">
							<button
								type="button"
								class={`flex-1 text-xs border px-3 py-2 rounded-md transition-colors cursor-pointer font-[var(--font-body)] ${
									mode.value === "standard"
										? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
										: "border-[var(--border)] bg-transparent text-[var(--text)] hover:border-[var(--border-strong)]"
								}`}
								onClick={() => (mode.value = "standard")}
								disabled={openhandsStore.loading.value}
							>
								<div class="font-medium">Light</div>
								<div class="text-[var(--muted)] text-xs mt-0.5">Headless, autonomous</div>
							</button>
							<button
								type="button"
								class={`flex-1 text-xs border px-3 py-2 rounded-md transition-colors cursor-pointer font-[var(--font-body)] ${
									mode.value === "full"
										? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
										: "border-[var(--border)] bg-transparent text-[var(--text)] hover:border-[var(--border-strong)]"
								}`}
								onClick={() => (mode.value = "full")}
								disabled={openhandsStore.loading.value}
							>
								<div class="font-medium">Full</div>
								<div class="text-[var(--muted)] text-xs mt-0.5">Interactive with UI</div>
							</button>
						</div>
					</div>

					{/* Action Buttons */}
					<div class="flex justify-end gap-2 mt-2">
						<button
							type="button"
							class="provider-btn provider-btn-secondary"
							onClick={onClose}
							disabled={openhandsStore.loading.value}
						>
							Cancel
						</button>
						<button
							type="button"
							class="provider-btn"
							onClick={handleSpawn}
							disabled={openhandsStore.loading.value || !repoUrl.value.trim()}
						>
							{openhandsStore.loading.value ? "Spawning..." : "Spawn Agent"}
						</button>
					</div>

					{/* Help Text */}
					<div class="text-xs text-[var(--muted)] border-t border-[var(--border)] pt-3">
						<p class="mb-1">
							<strong>Tip:</strong> Press{" "}
							<kbd class="px-1.5 py-0.5 bg-[var(--surface2)] rounded text-[var(--text)]">Ctrl+Enter</kbd> or{" "}
							<kbd class="px-1.5 py-0.5 bg-[var(--surface2)] rounded text-[var(--text)]">⌘+Enter</kbd> to spawn
							quickly.
						</p>
						<p>
							The agent will clone the repository and start working on your task. You can monitor
							progress in the agent session.
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

// ── OpenHands Agent Button Component ─────────────────────────────

import { signal } from "@preact/signals";
import type { VNode } from "preact";
import { OpenHandsAgentModal } from "./OpenHandsAgentModal";
import type { OpenHandsAgentSession } from "../stores/openhands-store";

interface OpenHandsAgentButtonProps {
	tenantId: string;
	onAgentSpawned?: (session: OpenHandsAgentSession) => void;
}

// Global signal for modal state
export const openhandsModalOpen = signal(false);

export function OpenHandsAgentButton({ tenantId, onAgentSpawned }: OpenHandsAgentButtonProps): VNode {
	function openModal(): void {
		openhandsModalOpen.value = true;
	}

	function closeModal(): void {
		openhandsModalOpen.value = false;
	}

	return (
		<>
			<button
				type="button"
				class="openhands-btn min-h-[36px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] text-[var(--muted)] cursor-pointer disabled:opacity-40 disabled:cursor-default transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] inline-flex items-center gap-1.5 text-sm"
				onClick={openModal}
				title="Spawn OpenHands agent to work on a repository"
			>
				<span class="icon icon-lg icon-openhands w-4 h-4" />
				<span>OpenHands</span>
			</button>

			<OpenHandsAgentModal
				isOpen={openhandsModalOpen.value}
				onClose={closeModal}
				tenantId={tenantId}
				onAgentSpawned={onAgentSpawned}
			/>
		</>
	);
}

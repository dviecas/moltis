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
				class="provider-btn provider-btn-secondary inline-flex items-center gap-1.5"
				onClick={openModal}
				title="Spawn OpenHands agent to work on a repository"
			>
				<span class="icon icon-sm icon-robot" />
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

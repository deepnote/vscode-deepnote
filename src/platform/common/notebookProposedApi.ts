// Guards for the notebook APIs that VS Code only exposes behind the proposed `notebookKernelSource` API.
// Stock VS Code throws when a non-allow-listed extension touches them, so these helpers turn that into a
// no-op and keep the rest of the extension working. The kernel picker entries and the "detecting kernels"
// spinner are the only things lost.

import { NotebookKernelSourceActionProvider, notebooks } from 'vscode';
import { logger } from '../logging';
import { IDisposable } from './types';
import { noop } from './utils/misc';

let warnedAboutMissingProposal = false;

function warnMissingProposalOnce(ex: unknown) {
    if (warnedAboutMissingProposal) {
        return;
    }
    warnedAboutMissingProposal = true;
    logger.warn('Notebook kernel source API is unavailable; kernel picker entries from Deepnote are disabled', ex);
}

const noopDisposable: IDisposable = { dispose: noop };

/**
 * Starts a "detecting kernels" indicator for the notebook type. Returns a no-op disposable when the
 * proposal is unavailable, so the caller can always dispose it.
 */
export function createControllerDetectionTaskSafely(notebookType: string): IDisposable {
    try {
        return notebooks.createNotebookControllerDetectionTask(notebookType);
    } catch (ex) {
        warnMissingProposalOnce(ex);
        return noopDisposable;
    }
}

/**
 * Registers a kernel source action provider. Returns a no-op disposable when the proposal is unavailable.
 */
export function registerKernelSourceActionProviderSafely(
    notebookType: string,
    provider: NotebookKernelSourceActionProvider
): IDisposable {
    try {
        return notebooks.registerKernelSourceActionProvider(notebookType, provider);
    } catch (ex) {
        warnMissingProposalOnce(ex);
        return noopDisposable;
    }
}

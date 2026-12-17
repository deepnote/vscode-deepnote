import { assert } from 'chai';
import { anything, instance, mock, verify, when } from 'ts-mockito';
import { NotebookControllerDetectionTask } from 'vscode';
import { mockedVSCodeNamespaces } from '../../test/vscode-mock';
import { createControllerDetectionTaskSafely, registerKernelSourceActionProviderSafely } from './notebookProposedApi';

suite('Notebook proposed API guards', () => {
    const NOTEBOOK_TYPE = 'deepnote';
    const PROPOSAL_UNAVAILABLE = new Error('CANNOT use API proposal: notebookKernelSource.');

    suite('createControllerDetectionTaskSafely', () => {
        test('returns the VS Code detection task when the proposal is available', () => {
            const task = mock<NotebookControllerDetectionTask>();
            when(mockedVSCodeNamespaces.notebooks.createNotebookControllerDetectionTask(NOTEBOOK_TYPE)).thenReturn(
                instance(task)
            );

            const result = createControllerDetectionTaskSafely(NOTEBOOK_TYPE);
            result.dispose();

            verify(task.dispose()).once();
        });

        test('returns a no-op disposable instead of throwing when the proposal is unavailable', () => {
            when(mockedVSCodeNamespaces.notebooks.createNotebookControllerDetectionTask(NOTEBOOK_TYPE)).thenThrow(
                PROPOSAL_UNAVAILABLE
            );

            const result = createControllerDetectionTaskSafely(NOTEBOOK_TYPE);

            assert.doesNotThrow(() => result.dispose());
        });
    });

    suite('registerKernelSourceActionProviderSafely', () => {
        test('registers the provider when the proposal is available', () => {
            const disposable = { dispose: () => undefined };
            when(
                mockedVSCodeNamespaces.notebooks.registerKernelSourceActionProvider(NOTEBOOK_TYPE, anything())
            ).thenReturn(disposable);

            const result = registerKernelSourceActionProviderSafely(NOTEBOOK_TYPE, {
                provideNotebookKernelSourceActions: () => []
            });

            assert.strictEqual(result, disposable);
        });

        test('returns a no-op disposable instead of throwing when the proposal is unavailable', () => {
            when(
                mockedVSCodeNamespaces.notebooks.registerKernelSourceActionProvider(NOTEBOOK_TYPE, anything())
            ).thenThrow(PROPOSAL_UNAVAILABLE);

            const result = registerKernelSourceActionProviderSafely(NOTEBOOK_TYPE, {
                provideNotebookKernelSourceActions: () => []
            });

            assert.doesNotThrow(() => result.dispose());
        });
    });
});

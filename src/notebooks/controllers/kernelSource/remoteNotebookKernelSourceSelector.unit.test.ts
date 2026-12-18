import { assert } from 'chai';
import { instance, mock, when } from 'ts-mockito';
import { NotebookDocument } from 'vscode';
import { CodespacesJupyterServerSelector } from '../../../codespaces/codeSpacesServerSelector';
import { IJupyterServerProviderRegistry, IJupyterServerUriStorage } from '../../../kernels/jupyter/types';
import { IRemoteKernelFinderController } from '../../../kernels/jupyter/finder/types';
import { JupyterConnection } from '../../../kernels/jupyter/connection/jupyterConnection';
import { IKernelFinder } from '../../../kernels/types';
import { JupyterServerCollection } from '../../../api';
import { IConnectionDisplayDataProvider } from '../types';
import { RemoteNotebookKernelSourceSelector } from './remoteNotebookKernelSourceSelector';

suite('RemoteNotebookKernelSourceSelector - notebook types', () => {
    const PAST_TYPE_CHECK = 'reached server listing';
    let kernelFinder: IKernelFinder;
    let selector: RemoteNotebookKernelSourceSelector;
    const provider = { id: 'test-provider', extensionId: 'test-extension' } as JupyterServerCollection;

    setup(() => {
        kernelFinder = mock<IKernelFinder>();
        selector = new RemoteNotebookKernelSourceSelector(
            instance(kernelFinder),
            mock<IJupyterServerUriStorage>(),
            mock<CodespacesJupyterServerSelector>(),
            mock<JupyterConnection>(),
            mock<IConnectionDisplayDataProvider>(),
            mock<IRemoteKernelFinderController>(),
            mock<IJupyterServerProviderRegistry>()
        );
    });

    function notebookOfType(notebookType: string): NotebookDocument {
        return { notebookType, uri: { toString: () => `file:///ws/${notebookType}` } } as never as NotebookDocument;
    }

    test('ignores a notebook type that is neither Jupyter nor Deepnote', async () => {
        when(kernelFinder.registered).thenThrow(new Error(PAST_TYPE_CHECK));

        const result = await selector.selectRemoteKernel(notebookOfType('plaintext'), provider);

        assert.isUndefined(result);
    });

    test('accepts a Deepnote notebook and goes on to list servers', async () => {
        // Past the type check the flow reads the kernel finder's servers; the sentinel shows it got there.
        when(kernelFinder.registered).thenThrow(new Error(PAST_TYPE_CHECK));

        const error = await selector.selectRemoteKernel(notebookOfType('deepnote'), provider).then(
            () => undefined,
            (ex: Error) => ex
        );

        assert.strictEqual(error?.message, PAST_TYPE_CHECK);
    });
});

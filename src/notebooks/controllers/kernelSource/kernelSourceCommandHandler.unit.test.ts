import { assert } from 'chai';
import * as sinon from 'sinon';
import { anything, deepEqual, instance, mock, reset, verify, when } from 'ts-mockito';
import { NotebookController, NotebookDocument, NotebookEditor } from 'vscode';
import { mockedVSCodeNamespaces } from '../../../test/vscode-mock';
import { IJupyterServerProviderRegistry } from '../../../kernels/jupyter/types';
import { DEEPNOTE_NOTEBOOK_TYPE } from '../../../kernels/deepnote/types';
import { IKernelDependencyService, IKernelFinder, RemoteKernelSpecConnectionMetadata } from '../../../kernels/types';
import { JupyterServerCollection } from '../../../api';
import { Commands, JVSC_EXTENSION_ID, UserJupyterServerPickerProviderId } from '../../../platform/common/constants';
import { ServiceContainer } from '../../../platform/ioc/container';
import { IControllerRegistration, IRemoteNotebookKernelSourceSelector, IVSCodeNotebookController } from '../types';
import { KernelSourceCommandHandler } from './kernelSourceCommandHandler';
import { INotebookEditorProvider } from '../../types';

suite('KernelSourceCommandHandler - connect to existing Jupyter server', () => {
    const CONTROLLER_ID = 'deepnote-remote-controller';
    const collection = {
        id: UserJupyterServerPickerProviderId,
        extensionId: JVSC_EXTENSION_ID,
        label: 'Existing Jupyter Server'
    } as JupyterServerCollection;
    const kernel = RemoteKernelSpecConnectionMetadata.create({
        id: 'remote-kernel',
        baseUrl: 'http://127.0.0.1:8888/',
        kernelSpec: { argv: [], display_name: 'Python 3', executable: 'python', name: 'python3', language: 'python' },
        serverProviderHandle: { extensionId: JVSC_EXTENSION_ID, id: UserJupyterServerPickerProviderId, handle: 'h' }
    });

    let commandCallback: () => Promise<void>;
    let controllerRegistration: IControllerRegistration;
    let controllerRegistrationMock: IControllerRegistration;
    let selector: IRemoteNotebookKernelSourceSelector;
    let selectorMock: IRemoteNotebookKernelSourceSelector;
    let handler: KernelSourceCommandHandler;

    function notebookOfType(notebookType: string): NotebookDocument {
        return { notebookType, uri: { toString: () => `file:///ws/${notebookType}.deepnote` } } as never;
    }

    setup(() => {
        commandCallback = undefined!;
        selectorMock = mock<IRemoteNotebookKernelSourceSelector>();
        selector = instance(selectorMock);
        controllerRegistrationMock = mock<IControllerRegistration>();
        controllerRegistration = instance(controllerRegistrationMock);

        const registry = {
            jupyterCollections: [collection],
            onDidChangeCollections: () => ({ dispose: () => undefined })
        };
        const services = new Map<unknown, unknown>([
            [IJupyterServerProviderRegistry, registry],
            [IRemoteNotebookKernelSourceSelector, selector]
        ]);
        sinon.stub(ServiceContainer, 'instance').get(() => ({ get: (id: unknown) => services.get(id) }) as never);

        // The kernel finder and the notebook editor provider are not reached by this command.
        const kernelFinder = { kernels: [], onDidChangeKernels: () => ({ dispose: () => undefined }) } as never;
        handler = new KernelSourceCommandHandler(
            controllerRegistration,
            kernelFinder as IKernelFinder,
            mock<INotebookEditorProvider>(),
            mock<IKernelDependencyService>(),
            []
        );

        when(
            mockedVSCodeNamespaces.commands.registerCommand(
                Commands.SelectExistingJupyterServer,
                anything(),
                anything()
            )
        ).thenCall((_command: string, callback: () => Promise<void>, thisArg: unknown) => {
            // VS Code invokes the command with the thisArg it was registered with.
            commandCallback = callback.bind(thisArg);
            return { dispose: () => undefined };
        });
        handler.activate();
    });

    teardown(() => {
        sinon.restore();
        when(mockedVSCodeNamespaces.window.activeNotebookEditor).thenReturn(undefined);
        reset(mockedVSCodeNamespaces.commands);
        reset(selectorMock);
        reset(controllerRegistrationMock);
    });

    function activeEditorFor(notebook: NotebookDocument): NotebookEditor {
        const editor = { notebook } as never as NotebookEditor;
        when(mockedVSCodeNamespaces.window.activeNotebookEditor).thenReturn(editor);
        return editor;
    }

    test('registers the command during activation', () => {
        assert.isFunction(commandCallback);
    });

    test('runs the user URL remote flow for the active Deepnote notebook and selects the resulting controller', async () => {
        const notebook = notebookOfType(DEEPNOTE_NOTEBOOK_TYPE);
        const editor = activeEditorFor(notebook);
        const notebookControllerMock = mock<NotebookController>();
        when(notebookControllerMock.id).thenReturn(CONTROLLER_ID);
        const controllerMock = mock<IVSCodeNotebookController>();
        when(controllerMock.viewType).thenReturn(DEEPNOTE_NOTEBOOK_TYPE);
        when(controllerMock.connection).thenReturn(kernel);
        when(controllerMock.controller).thenReturn(instance(notebookControllerMock));
        when(selectorMock.selectRemoteKernel(notebook, anything())).thenResolve(kernel);
        when(controllerRegistrationMock.addOrUpdate(kernel, deepEqual([DEEPNOTE_NOTEBOOK_TYPE]))).thenReturn([
            instance(controllerMock)
        ]);

        await commandCallback();

        verify(selectorMock.selectRemoteKernel(notebook, anything())).once();
        verify(
            mockedVSCodeNamespaces.commands.executeCommand(
                'notebook.selectKernel',
                deepEqual({ notebookEditor: editor, id: CONTROLLER_ID, extension: JVSC_EXTENSION_ID })
            )
        ).once();
    });

    test('does nothing when no kernel is picked', async () => {
        const notebook = notebookOfType(DEEPNOTE_NOTEBOOK_TYPE);
        activeEditorFor(notebook);
        when(selectorMock.selectRemoteKernel(notebook, anything())).thenResolve(undefined);

        await commandCallback();

        verify(mockedVSCodeNamespaces.commands.executeCommand('notebook.selectKernel', anything())).never();
    });

    test('does nothing for a notebook that is not Deepnote', async () => {
        activeEditorFor(notebookOfType('jupyter-notebook'));

        await commandCallback();

        verify(selectorMock.selectRemoteKernel(anything(), anything())).never();
        verify(mockedVSCodeNamespaces.commands.executeCommand('notebook.selectKernel', anything())).never();
    });

    test('does nothing when there is no active notebook', async () => {
        when(mockedVSCodeNamespaces.window.activeNotebookEditor).thenReturn(undefined);

        await commandCallback();

        verify(selectorMock.selectRemoteKernel(anything(), anything())).never();
        verify(mockedVSCodeNamespaces.commands.executeCommand('notebook.selectKernel', anything())).never();
    });
});

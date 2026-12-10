// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { inject, injectable } from 'inversify';
import {
    CancellationError,
    CancellationTokenSource,
    commands,
    EventEmitter,
    NotebookControllerAffinity,
    NotebookDocument,
    NotebookKernelSourceAction,
    NotebookKernelSourceActionProvider,
    ProgressLocation,
    Uri,
    window
} from 'vscode';
import { DEEPNOTE_NOTEBOOK_TYPE } from '../../../kernels/deepnote/types';
import { DisplayOptions } from '../../../kernels/displayOptions';
import { isPythonKernelConnection, isUserRegisteredKernelSpecConnection } from '../../../kernels/helpers';
import { ContributedKernelFinderKind } from '../../../kernels/internalTypes';
import { IJupyterServerProviderRegistry } from '../../../kernels/jupyter/types';
import { initializeInteractiveOrNotebookTelemetryBasedOnUserAction } from '../../../kernels/telemetry/helper';
import { sendKernelTelemetryEvent } from '../../../kernels/telemetry/sendKernelTelemetryEvent';
import {
    IKernelDependencyService,
    IKernelFinder,
    isLocalConnection,
    KernelConnectionMetadata
} from '../../../kernels/types';
import { IExtensionSyncActivationService } from '../../../platform/activation/types';
import {
    Commands,
    InteractiveWindowView,
    JVSC_EXTENSION_ID,
    JupyterNotebookView,
    Telemetry,
    TestingKernelPickerProviderId,
    UserJupyterServerPickerProviderId,
    isWebExtension
} from '../../../platform/common/constants';
import { registerKernelSourceActionProviderSafely } from '../../../platform/common/notebookProposedApi';
import { dispose } from '../../../platform/common/utils/lifecycle';
import { IDisposable, IDisposableRegistry } from '../../../platform/common/types';
import { DataScience } from '../../../platform/common/utils/localize';
import { noop } from '../../../platform/common/utils/misc';
import { ServiceContainer } from '../../../platform/ioc/container';
import { logger } from '../../../platform/logging';
import { INotebookEditorProvider } from '../../types';
import {
    IControllerRegistration,
    ILocalNotebookKernelSourceSelector,
    ILocalPythonNotebookKernelSourceSelector,
    IRemoteNotebookKernelSourceSelector,
    IVSCodeNotebookController
} from '../types';
import { JupyterServerCollection } from '../../../api';
import { isCondaEnvironmentWithoutPython } from '../../../platform/interpreter/helpers';
import { onDidManuallySelectKernel } from '../../../kernels/telemetry/notebookTelemetry';

@injectable()
export class KernelSourceCommandHandler implements IExtensionSyncActivationService {
    private localDisposables: IDisposable[] = [];
    private readonly providerMappings = new Map<
        string,
        { disposables: IDisposable[]; provider: JupyterServerCollection }
    >();
    private kernelSpecsSourceRegistered = false;
    constructor(
        @inject(IControllerRegistration) private readonly controllerRegistration: IControllerRegistration,
        @inject(IKernelFinder) private readonly kernelFinder: IKernelFinder,
        @inject(INotebookEditorProvider) private readonly notebookEditorProvider: INotebookEditorProvider,
        @inject(IKernelDependencyService) private readonly kernelDependency: IKernelDependencyService,
        @inject(IDisposableRegistry) disposables: IDisposableRegistry
    ) {
        disposables.push(this);
    }
    public dispose() {
        dispose(this.localDisposables);
    }
    activate(): void {
        // Registered before the kernel source providers below, which use proposed API that stock VS Code does not
        // grant this extension. The command itself uses only stable API.
        this.localDisposables.push(
            commands.registerCommand(Commands.SelectExistingJupyterServer, this.onSelectExistingJupyterServer, this)
        );
        if (!isWebExtension()) {
            this.localDisposables.push(
                registerKernelSourceActionProviderSafely(JupyterNotebookView, {
                    provideNotebookKernelSourceActions: () => {
                        return [
                            {
                                label: DataScience.localPythonEnvironments,
                                documentation: Uri.parse('https://aka.ms/vscodeJupyterExtKernelPickerPythonEnv'),
                                command: 'deepnote.kernel.selectLocalPythonEnvironment'
                            }
                        ];
                    }
                })
            );
            this.localDisposables.push(
                registerKernelSourceActionProviderSafely(InteractiveWindowView, {
                    provideNotebookKernelSourceActions: () => {
                        return [
                            {
                                label: DataScience.localPythonEnvironments,
                                documentation: Uri.parse('https://aka.ms/vscodeJupyterExtKernelPickerPythonEnv'),
                                command: 'deepnote.kernel.selectLocalPythonEnvironment'
                            }
                        ];
                    }
                })
            );

            let kernelSpecActions: NotebookKernelSourceAction[] = [];
            const kernelSpecActionChangeEmitter = new EventEmitter<void>();
            this.localDisposables.push(
                registerKernelSourceActionProviderSafely(JupyterNotebookView, {
                    onDidChangeNotebookKernelSourceActions: kernelSpecActionChangeEmitter.event,
                    provideNotebookKernelSourceActions: () => {
                        return kernelSpecActions;
                    }
                })
            );

            this.localDisposables.push(
                registerKernelSourceActionProviderSafely(InteractiveWindowView, {
                    onDidChangeNotebookKernelSourceActions: kernelSpecActionChangeEmitter.event,
                    provideNotebookKernelSourceActions: () => {
                        return kernelSpecActions;
                    }
                })
            );

            const registerKernelSpecsSource = () => {
                if (this.kernelSpecsSourceRegistered) {
                    return;
                }

                if (this.kernelFinder.kernels.some((k) => isUserRegisteredKernelSpecConnection(k))) {
                    this.kernelSpecsSourceRegistered = true;
                    kernelSpecActions = [
                        {
                            label: DataScience.localKernelSpecs,
                            documentation: Uri.parse('https://aka.ms/vscodeJupyterExtKernelPickerJupyterKernels'),
                            command: 'deepnote.kernel.selectLocalKernelSpec'
                        }
                    ];

                    kernelSpecActionChangeEmitter.fire();
                }
            };

            registerKernelSpecsSource();
            this.kernelFinder.onDidChangeKernels(() => registerKernelSpecsSource(), this, this.localDisposables);
            this.localDisposables.push(
                commands.registerCommand(
                    'deepnote.kernel.selectLocalKernelSpec',
                    this.onSelectLocalKernel.bind(this, ContributedKernelFinderKind.LocalKernelSpec),
                    this
                )
            );
            this.localDisposables.push(
                commands.registerCommand(
                    'deepnote.kernel.selectLocalPythonEnvironment',
                    this.onSelectLocalKernel.bind(this, ContributedKernelFinderKind.LocalPythonEnvironment),
                    this
                )
            );
        }
        this.localDisposables.push(
            commands.registerCommand('deepnote.kernel.selectJupyterServerKernel', this.onSelectRemoteKernel, this)
        );
        const uriRegistration =
            ServiceContainer.instance.get<IJupyterServerProviderRegistry>(IJupyterServerProviderRegistry);
        uriRegistration.onDidChangeCollections(this.registerUriCommands, this, this.localDisposables);
        this.registerUriCommands();
    }
    private registerUriCommands() {
        const uriRegistration =
            ServiceContainer.instance.get<IJupyterServerProviderRegistry>(IJupyterServerProviderRegistry);
        const existingItems = new Set<string>();
        uriRegistration.jupyterCollections.map((collection) => {
            const id = `${collection.extensionId}:${collection.id}`;
            if (collection.id === TestingKernelPickerProviderId) {
                return;
            }
            existingItems.add(id);
            if (this.providerMappings.has(id)) {
                return;
            }
            const providerItemNb = registerKernelSourceActionProviderSafely(
                JupyterNotebookView,
                this.createRemoteServerActionProvider(collection)
            );
            const providerItemIW = registerKernelSourceActionProviderSafely(
                InteractiveWindowView,
                this.createRemoteServerActionProvider(collection)
            );
            const disposables = [providerItemNb, providerItemIW];
            // Deepnote notebooks may run on a Jupyter server the user typed in, but not on servers contributed by
            // other extensions or the internal Deepnote collection.
            if (collection.id === UserJupyterServerPickerProviderId) {
                disposables.push(
                    registerKernelSourceActionProviderSafely(
                        DEEPNOTE_NOTEBOOK_TYPE,
                        this.createRemoteServerActionProvider(collection)
                    )
                );
            }
            this.localDisposables.push(...disposables);
            this.providerMappings.set(id, { disposables, provider: collection });
        });
        this.providerMappings.forEach(({ disposables }, id) => {
            if (!existingItems.has(id)) {
                dispose(disposables);
                this.providerMappings.delete(id);
            }
        });
    }
    private createRemoteServerActionProvider(collection: JupyterServerCollection): NotebookKernelSourceActionProvider {
        return {
            provideNotebookKernelSourceActions: () => {
                return [
                    {
                        get label() {
                            return collection.label;
                        },
                        get documentation() {
                            return collection.documentation;
                        },
                        command: {
                            command: 'deepnote.kernel.selectJupyterServerKernel',
                            arguments: [collection.extensionId, collection.id],
                            title: collection.label
                        }
                    }
                ];
            }
        };
    }
    private async onSelectExistingJupyterServer(): Promise<void> {
        const editor = window.activeNotebookEditor;
        if (editor?.notebook.notebookType !== DEEPNOTE_NOTEBOOK_TYPE) {
            return;
        }
        const uriRegistration =
            ServiceContainer.instance.get<IJupyterServerProviderRegistry>(IJupyterServerProviderRegistry);
        const collection = uriRegistration.jupyterCollections.find((c) => c.id === UserJupyterServerPickerProviderId);
        if (!collection) {
            return;
        }
        let controllerId: string | undefined;
        try {
            controllerId = await this.onSelectRemoteKernel(
                collection.extensionId,
                collection.id,
                editor.notebook,
                true
            );
        } catch (ex) {
            if (ex instanceof CancellationError) {
                return;
            }
            throw ex;
        }
        if (!controllerId) {
            return;
        }
        // The kernel picker selects the controller from the id its command returns; this command has no picker, so it
        // selects the controller itself.
        await commands.executeCommand('notebook.selectKernel', {
            notebookEditor: editor,
            id: controllerId,
            extension: JVSC_EXTENSION_ID
        });
    }
    private async onSelectLocalKernel(
        kind: ContributedKernelFinderKind.LocalKernelSpec | ContributedKernelFinderKind.LocalPythonEnvironment,
        notebook?: NotebookDocument
    ) {
        notebook = notebook || window.activeNotebookEditor?.notebook;
        if (!notebook) {
            return;
        }
        if (kind === ContributedKernelFinderKind.LocalPythonEnvironment) {
            const selector = ServiceContainer.instance.get<ILocalPythonNotebookKernelSourceSelector>(
                ILocalPythonNotebookKernelSourceSelector
            );
            const kernel = await selector.selectLocalKernel(notebook);
            return this.getSelectedController(notebook, kernel);
        } else {
            const selector = ServiceContainer.instance.get<ILocalNotebookKernelSourceSelector>(
                ILocalNotebookKernelSourceSelector
            );
            const kernel = await selector.selectLocalKernel(notebook);
            return this.getSelectedController(notebook, kernel);
        }
    }
    private async onSelectRemoteKernel(
        extensionId: string,
        providerId: string,
        notebook?: NotebookDocument,
        showConnectingProgress = false
    ) {
        notebook = notebook || window.activeNotebookEditor?.notebook;
        if (!notebook && window.activeTextEditor) {
            // find associated notebook document for the active text editor
            notebook = this.notebookEditorProvider.findNotebookEditor(window.activeTextEditor.document.uri)?.notebook;
        }
        if (!notebook) {
            return;
        }
        const id = `${extensionId}:${providerId}`;
        const provider = this.providerMappings.get(id)?.provider;
        if (!provider) {
            return;
        }
        const selector = ServiceContainer.instance.get<IRemoteNotebookKernelSourceSelector>(
            IRemoteNotebookKernelSourceSelector
        );
        const kernel = await selector.selectRemoteKernel(
            notebook,
            showConnectingProgress ? this.withConnectingProgress(provider) : provider
        );
        return this.getSelectedController(notebook, kernel);
    }
    /**
     * Shows a notification while the typed server URL is verified. The server may be cold-starting, which can take
     * a long time, and the URL input otherwise gives no feedback after Enter.
     */
    private withConnectingProgress(provider: JupyterServerCollection): JupyterServerCollection {
        const commandProvider = provider.commandProvider;
        const handleCommand = commandProvider?.handleCommand?.bind(commandProvider);
        if (!commandProvider || !handleCommand) {
            return provider;
        }
        return {
            ...provider,
            commandProvider: {
                provideCommands: (value, token) => commandProvider.provideCommands(value, token),
                handleCommand: (command, token) =>
                    window.withProgress(
                        {
                            location: ProgressLocation.Notification,
                            title: DataScience.connectingToJupyterServer,
                            cancellable: true
                        },
                        async (_progress, progressToken) => {
                            const cts = new CancellationTokenSource();
                            const cancel = () => cts.cancel();
                            const subscriptions = [
                                token.onCancellationRequested(cancel),
                                progressToken.onCancellationRequested(cancel)
                            ];
                            try {
                                return await handleCommand(command, cts.token);
                            } finally {
                                dispose(subscriptions);
                                cts.dispose();
                            }
                        }
                    )
            }
        };
    }
    private async getSelectedController(notebook: NotebookDocument, kernel?: KernelConnectionMetadata) {
        if (!kernel) {
            return;
        }
        const controllers = this.controllerRegistration.addOrUpdate(kernel, [
            notebook.notebookType as
                typeof JupyterNotebookView | typeof InteractiveWindowView | typeof DEEPNOTE_NOTEBOOK_TYPE
        ]);
        if (!Array.isArray(controllers) || controllers.length === 0) {
            logger.warn(`No controller created for selected kernel connection ${kernel.kind}:${kernel.id}`);
            return;
        }
        initializeInteractiveOrNotebookTelemetryBasedOnUserAction(notebook.uri, kernel)
            .finally(() =>
                sendKernelTelemetryEvent(notebook.uri, Telemetry.SwitchKernel, undefined, { newKernelPicker: true })
            )
            .catch(noop);
        controllers
            .find((item) => item.viewType === notebook.notebookType)
            ?.controller.updateNotebookAffinity(notebook, NotebookControllerAffinity.Preferred);

        const controller = controllers[0];
        await this.onControllerSelected(notebook, controller);
        return controller.controller.id;
    }
    private async onControllerSelected(notebook: NotebookDocument, controller: IVSCodeNotebookController) {
        onDidManuallySelectKernel(notebook);
        if (
            isLocalConnection(controller.connection) &&
            isPythonKernelConnection(controller.connection) &&
            isCondaEnvironmentWithoutPython(controller.connection.interpreter) &&
            !isWebExtension()
        ) {
            const disposables: IDisposable[] = [];
            try {
                const token = new CancellationTokenSource();
                disposables.push(token);
                const ui = new DisplayOptions(false);
                disposables.push(ui);
                await this.kernelDependency.installMissingDependencies({
                    resource: notebook.uri,
                    kernelConnection: controller.connection,
                    token: token.token,
                    ui,
                    cannotChangeKernels: true,
                    ignoreCache: true,
                    installWithoutPrompting: true
                });
            } catch (ex) {
                logger.error(`Failed to install missing dependencies for Conda kernel ${controller.connection.id}`, ex);
            } finally {
                dispose(disposables);
            }
        }
    }
}

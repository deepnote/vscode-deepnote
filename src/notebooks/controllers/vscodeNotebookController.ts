// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import type { INotebookMetadata } from '@jupyterlab/nbformat';
import type { KernelMessage } from '@jupyterlab/services';
import type { IAnyMessageArgs } from '@jupyterlab/services/lib/kernel/kernel';
import {
    CancellationError,
    CancellationTokenSource,
    commands,
    Disposable,
    EventEmitter,
    ExtensionMode,
    languages,
    NotebookCell,
    NotebookCellExecution,
    NotebookCellKind,
    NotebookController,
    NotebookDocument,
    NotebookEditor,
    NotebookRendererScript,
    notebooks,
    Uri,
    window,
    workspace
} from 'vscode';
import { DisplayOptions } from '../../kernels/displayOptions';
import { CellExecutionOutputError } from '../../kernels/errors/cellExecutionOutputError';
import { KernelDeadError } from '../../kernels/errors/kernelDeadError';
import { KernelError } from '../../kernels/errors/kernelError';
import { IDataScienceErrorHandler } from '../../kernels/errors/types';
import { CellExecutionCreator } from '../../kernels/execution/cellExecutionCreator';
import { getParentHeaderMsgId } from '../../kernels/execution/cellExecutionMessageHandler';
import {
    endCellAndDisplayErrorsInCell,
    traceCellMessage,
    updateNotebookMetadataWithSelectedKernel
} from '../../kernels/execution/helpers';
import { LastCellExecutionTracker } from '../../kernels/execution/lastCellExecutionTracker';
import {
    areKernelConnectionsEqual,
    getDisplayNameOrNameOfKernelConnection,
    isPythonKernelConnection
} from '../../kernels/helpers';
import { KernelController } from '../../kernels/kernelController';
import { ITrustedKernelPaths } from '../../kernels/raw/finder/types';
import { initializeInteractiveOrNotebookTelemetryBasedOnUserAction } from '../../kernels/telemetry/helper';
import { getNotebookTelemetryTracker, trackControllerCreation } from '../../kernels/telemetry/notebookTelemetry';
import { sendKernelTelemetryEvent } from '../../kernels/telemetry/sendKernelTelemetryEvent';
import {
    IKernel,
    IKernelController,
    IKernelProvider,
    isLocalConnection,
    KernelConnectionMetadata
} from '../../kernels/types';
import { IJupyterVariablesProvider } from '../../kernels/variables/types';
import { IPyWidgetMessages } from '../../messageTypes';
import { ITelemetryService } from '../../platform/analytics/types';
import { IPythonExtensionChecker } from '../../platform/api/types';
import { IEncryptedStorage } from '../../platform/common/application/types';
import { isCancellationError } from '../../platform/common/cancellation';
import {
    Commands,
    Exiting,
    InteractiveWindowView,
    JupyterNotebookView,
    PYTHON_LANGUAGE
} from '../../platform/common/constants';
import { openInBrowser } from '../../platform/common/net/browser';
import { getDisplayPath } from '../../platform/common/platform/fs-paths';
import {
    IConfigurationService,
    IDisplayOptions,
    IDisposable,
    IDisposableRegistry,
    IExtensionContext
} from '../../platform/common/types';
import { getNotebookMetadata, isJupyterNotebook, updateNotebookMetadata } from '../../platform/common/utils';
import { notebookCellExecutions } from '../../platform/notebooks/cellExecutionStateService';
import { createDeferred } from '../../platform/common/utils/async';
import { DisposableStore, dispose } from '../../platform/common/utils/lifecycle';
import { Common, DataScience } from '../../platform/common/utils/localize';
import { noop, swallowExceptions } from '../../platform/common/utils/misc';
import { WrappedError } from '../../platform/errors/types';
import { getVersion } from '../../platform/interpreter/helpers';
import { IServiceContainer } from '../../platform/ioc/types';
import { logger } from '../../platform/logging';
import { ConsoleForegroundColors } from '../../platform/logging/types';
import { Telemetry } from '../../telemetry';
import { NotebookCellLanguageService } from '../languages/cellLanguageService';
import { KernelConnector } from './kernelConnector';
import { RemoteKernelReconnectBusyIndicator } from './remoteKernelReconnectBusyIndicator';
import { IConnectionDisplayData, IConnectionDisplayDataProvider, IVSCodeNotebookController } from './types';
import { notebookPathToDeepnoteProjectFilePath } from '../../platform/deepnote/deepnoteProjectUtils';
import { DEEPNOTE_NOTEBOOK_TYPE, IDeepnoteKernelAutoSelector } from '../../kernels/deepnote/types';
import { executeAgentCell, removeEphemeralCellsForAgentBlocks } from '../deepnote/agentCellExecutionHandler';
import { isAgentCell } from '../deepnote/dataConversionUtils';

/**
 * Our implementation of the VSCode Notebook Controller. Called by VS code to execute cells in a notebook. Also displayed
 * in the kernel picker by VS code.
 */
export class VSCodeNotebookController implements Disposable, IVSCodeNotebookController {
    private readonly _onNotebookControllerSelectionChanged = new EventEmitter<{
        selected: boolean;
        notebook: NotebookDocument;
        controller: VSCodeNotebookController;
    }>();
    private readonly _onConnecting = new EventEmitter<void>();
    private pendingCellAdditions = new WeakMap<NotebookDocument, Promise<void>>();
    private readonly _onDidDispose = new EventEmitter<void>();
    private readonly disposables: IDisposable[] = [];
    private notebookKernels = new WeakMap<NotebookDocument, IKernel>();
    public readonly controller: NotebookController;
    /**
     * Used purely for testing purposes.
     */
    public static kernelAssociatedWithDocument?: boolean;
    private isDisposed = false;
    private runningCellExecutions = new WeakMap<NotebookDocument, NotebookCellExecution>();
    get id() {
        return this.controller.id;
    }

    get label() {
        return this.controller.label;
    }

    get connection() {
        return this.kernelConnection;
    }

    get viewType() {
        return this._viewType as
            typeof InteractiveWindowView | typeof JupyterNotebookView | typeof DEEPNOTE_NOTEBOOK_TYPE;
    }

    get onNotebookControllerSelectionChanged() {
        return this._onNotebookControllerSelectionChanged.event;
    }
    get onConnecting() {
        return this._onConnecting.event;
    }
    get onDidReceiveMessage() {
        return this.controller.onDidReceiveMessage;
    }
    get onDidDispose() {
        return this._onDidDispose.event;
    }
    public isAssociatedWithDocument(doc: NotebookDocument) {
        return this.associatedDocuments.has(doc);
    }
    private readonly displayData: IConnectionDisplayData;

    private readonly associatedDocuments = new WeakMap<NotebookDocument, Promise<void>>();
    public static create(
        kernelConnection: KernelConnectionMetadata,
        id: string,
        _viewType: string,
        kernelProvider: IKernelProvider,
        context: IExtensionContext,
        disposableRegistry: IDisposableRegistry,
        languageService: NotebookCellLanguageService,
        configuration: IConfigurationService,
        extensionChecker: IPythonExtensionChecker,
        serviceContainer: IServiceContainer,
        displayDataProvider: IConnectionDisplayDataProvider,
        jupyterVairablesProvider: IJupyterVariablesProvider
    ): IVSCodeNotebookController {
        const controller = new VSCodeNotebookController(
            kernelConnection,
            id,
            _viewType,
            kernelProvider,
            context,
            disposableRegistry,
            languageService,
            configuration,
            extensionChecker,
            serviceContainer,
            displayDataProvider
        );

        // Only attach variable provider if the API is available
        // The notebookVariableProvider is a proposed API that:
        // - Works in extension development mode (F5 debugging)
        // - Does NOT work in published extensions from the Marketplace
        // - Requires users to manually enable it with --enable-proposed-api flag
        // See: https://code.visualstudio.com/api/advanced-topics/using-proposed-api
        // This check allows the extension to gracefully degrade when the API is unavailable
        if ('variableProvider' in controller.controller) {
            try {
                controller.controller.variableProvider = jupyterVairablesProvider;
            } catch (ex) {
                logger.warn('Failed to attach variable provider', ex);
            }
        }

        return controller;
    }

    constructor(
        private kernelConnection: KernelConnectionMetadata,
        id: string,
        private _viewType: string,
        private readonly kernelProvider: IKernelProvider,
        private readonly context: IExtensionContext,
        disposableRegistry: IDisposableRegistry,
        private readonly languageService: NotebookCellLanguageService,
        private readonly configuration: IConfigurationService,
        private readonly extensionChecker: IPythonExtensionChecker,
        private serviceContainer: IServiceContainer,
        private readonly displayDataProvider: IConnectionDisplayDataProvider
    ) {
        trackControllerCreation(kernelConnection.id, kernelConnection.interpreter?.id);
        disposableRegistry.push(this);
        this.displayData = this.displayDataProvider.getDisplayData(this.connection);
        this.controller = notebooks.createNotebookController(
            id,
            _viewType,
            this.displayData.label,
            this.handleExecution.bind(this),
            this.getRendererScripts()
        );
        this.displayData.onDidChange(this.updateDisplayData, this, this.disposables);
        this.updateDisplayData();

        // Fill in extended info for our controller
        this.controller.interruptHandler = this.handleInterrupt.bind(this);
        this.controller.supportsExecutionOrder = true;
        this.controller.supportedLanguages = this.languageService.getSupportedLanguages(kernelConnection);
        // Hook up to see when this NotebookController is selected by the UI
        this.controller.onDidChangeSelectedNotebooks(this.onDidChangeSelectedNotebooks, this, this.disposables);
        workspace.onDidCloseNotebookDocument(
            (n) => {
                this.associatedDocuments.delete(n);
            },
            this,
            this.disposables
        );
    }

    private readonly restoredConnections = new WeakSet<NotebookDocument>();

    public async restoreConnection(notebook: NotebookDocument) {
        if (this.restoredConnections.has(notebook)) {
            return;
        }
        this.restoredConnections.add(notebook);
        const kernel = await this.connectToKernel(notebook, new DisplayOptions(true));
        if (this.kernelConnection.kind === 'connectToLiveRemoteKernel') {
            const indicator = new RemoteKernelReconnectBusyIndicator(kernel, this.controller, notebook);
            this.disposables.push(indicator);
            indicator.initialize();
        }

        const kernelExecution = this.kernelProvider.getKernelExecution(kernel);
        const lastCellExecutionTracker = this.serviceContainer.get<LastCellExecutionTracker>(LastCellExecutionTracker);
        const info = await lastCellExecutionTracker.getLastTrackedCellExecution(notebook, kernel);

        if (
            !kernel.session?.kernel ||
            kernelExecution.pendingCells.length ||
            !info ||
            notebook.cellCount < info.cellIndex ||
            notebook.cellAt(info.cellIndex).kind !== NotebookCellKind.Code
        ) {
            return;
        }

        void initializeInteractiveOrNotebookTelemetryBasedOnUserAction(
            kernel.resourceUri,
            kernel.kernelConnectionMetadata
        );

        // If we're connected to the same kernel session and the same cell is still getting executed,
        // then ensure to mark the cell as busy and attach the outputs of the execution to the cell.
        let resumed = false;
        const localDisposables: IDisposable[] = [];
        let disposeAnyHandler: IDisposable | undefined;
        const anyMessageHandler = (_: unknown, msg: IAnyMessageArgs) => {
            if (msg.direction === 'send' || resumed) {
                return;
            }
            if (getParentHeaderMsgId(msg.msg as KernelMessage.IMessage) === info.msg_id) {
                // If we have an idle state, then the request is done.
                if (
                    'msg_type' in msg.msg &&
                    msg.msg.msg_type === 'status' &&
                    'execution_state' in msg.msg.content &&
                    msg.msg.content.execution_state === 'idle'
                ) {
                    return;
                }
                resumed = true;
                kernelExecution
                    .resumeCellExecution(notebook.cellAt(info.cellIndex), {
                        msg_id: info.msg_id,
                        startTime: info.startTime,
                        executionCount: info.executionCount
                    })
                    .catch(noop);
                dispose(localDisposables);
            }
        };
        // Check if we're still getting messages for the previous execution.
        kernel.session.kernel.anyMessage.connect(anyMessageHandler);
        disposeAnyHandler = new Disposable(() => {
            swallowExceptions(() => kernel.session?.kernel?.anyMessage.disconnect(anyMessageHandler));
        });
        localDisposables.push(disposeAnyHandler);
        this.disposables.push(disposeAnyHandler);
    }
    public updateConnection(kernelConnection: KernelConnectionMetadata) {
        // Check if the connection actually changed by comparing connection properties
        // (not just IDs, since Deepnote uses notebook-based IDs that stay the same)
        const oldConnection = this.kernelConnection;
        const hasChanged = !areKernelConnectionsEqual(oldConnection, kernelConnection);

        if (kernelConnection.kind === 'startUsingDeepnoteKernel') {
            logger.info(`Updating connection for Deepnote notebook from ${oldConnection} to ${kernelConnection}`);
        }

        // Update the stored connection metadata
        this.kernelConnection = kernelConnection;

        // Update display name
        if (kernelConnection.kind === 'startUsingDeepnoteKernel') {
            this.controller.label = getDisplayNameOrNameOfKernelConnection(kernelConnection);
        }

        // Only dispose kernels if the connection actually changed
        // This avoids unnecessary kernel restarts when just reopening the same notebook
        if (hasChanged) {
            logger.info(`Connection changed - disposing old kernels to force reconnection`);

            // Dispose any existing kernels using the old connection for all associated notebooks
            // This forces a fresh kernel connection when cells are next executed
            const allNotebooks = workspace.notebookDocuments;
            const notebooksToUpdate = allNotebooks.filter(
                (n) =>
                    kernelConnection.kind === 'startUsingDeepnoteKernel' &&
                    notebookPathToDeepnoteProjectFilePath(n.uri).toString() === kernelConnection.projectFilePath
            );
            notebooksToUpdate.forEach((notebook) => {
                const existingKernel = this.kernelProvider.get(notebook);
                if (existingKernel) {
                    logger.info(
                        `Disposing old kernel for notebook ${getDisplayPath(notebook.uri)} due to connection update`
                    );
                    existingKernel.dispose().catch(noop);
                }
            });
        }
    }
    public asWebviewUri(localResource: Uri): Uri {
        return this.controller.asWebviewUri(localResource);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public postMessage(message: any, editor?: NotebookEditor): Thenable<boolean> {
        const messageType = message && 'message' in message ? message.message : '';
        logger.ci(`${ConsoleForegroundColors.Green}Posting message to Notebook UI ${messageType}`);
        return this.controller.postMessage(message, editor);
    }
    /**
     * A cell has been added to the notebook, so wait for the execution to be queued before handling any more execution requests.
     * This only applies to the Interactive Window since cells are added from both the extension and core.
     * @param promise A promise that resolves when the notebook is ready to handle more executions.
     */
    public setPendingCellAddition(notebook: NotebookDocument, promise: Promise<void>): void {
        if (this.viewType !== InteractiveWindowView) {
            throw new Error('setPendingCellAddition only applies to the Interactive Window');
        }

        this.pendingCellAdditions.set(notebook, promise);
    }

    public dispose() {
        if (this.isDisposed) {
            return;
        }
        const nbDocumentUris = workspace.notebookDocuments
            .filter((item) => this.associatedDocuments.has(item))
            .map((item) => item.uri.toString());
        logger.debug(
            `Disposing controller ${this.id} associated with connection ${this.connection.id} ${
                nbDocumentUris.length ? 'and documents ' + nbDocumentUris.join(', ') : ''
            }`
        );
        logger.ci(
            `Disposing controller ${this.id} associated with connection ${this.connection.id} ${
                nbDocumentUris.length ? 'and documents ' + nbDocumentUris.join(', ') : ''
            } called from ${new Error('').stack}`
        );
        this.isDisposed = true;
        this._onNotebookControllerSelectionChanged.dispose();
        this._onConnecting.dispose();
        this.controller.dispose();
        this._onDidDispose.fire();
        this._onDidDispose.dispose();
        dispose(this.disposables);
    }
    private updateDisplayData() {
        this.controller.label = this.displayData.label;
        // Do not set descriptions for the live kernels,
        // Descriptions contains date/time, and the controller never gets updated every second,
        // Hence having the date time is not going to work.
        let description = this.connection.kind === 'connectToLiveRemoteKernel' ? '' : this.displayData.description;
        this.controller.description = description;
        if (this.displayData.serverDisplayName) {
            // MRU kernel picker doesn't show controller kind/category, so add server name to description
            this.controller.description = description
                ? `${description} (${this.displayData.serverDisplayName})`
                : this.displayData.serverDisplayName;
        }
    }
    private async handleExecution(cells: NotebookCell[], notebook: NotebookDocument) {
        if (cells.length < 1) {
            return;
        }
        const tracker = getNotebookTelemetryTracker(notebook);
        tracker?.cellExecutionCount(cells.length);
        const telemetryTracker = tracker?.preExecuteCellTelemetry();
        if (this.pendingCellAdditions.has(notebook)) {
            await this.pendingCellAdditions.get(notebook);
        }

        // Found on CI that sometimes VS Code calls this with old deleted cells.
        // See here https://github.com/microsoft/vscode-jupyter/runs/5581627878?check_suite_focus=true
        cells = cells.filter((cell) => {
            if (cell.index < 0) {
                logger.warn(
                    `Attempting to run a cell with index ${cell.index}, kind ${
                        cell.kind
                    }, text = ${cell.document.getText()}`
                );
                return false;
            }
            return true;
        });
        // When we receive a cell execute request, first ensure that the notebook is trusted.
        // If it isn't already trusted, block execution until the user trusts it.
        if (!workspace.isTrusted) {
            return;
        }

        // For Deepnote notebooks, ensure environment is configured before execution
        if (notebook.notebookType === DEEPNOTE_NOTEBOOK_TYPE) {
            // Only the local Deepnote kernel is set up here. Running on a remote Jupyter server must not
            // start the local server and re-select the Deepnote controller.
            const kernelAutoSelector =
                this.kernelConnection.kind === 'startUsingDeepnoteKernel'
                    ? this.serviceContainer.tryGet<IDeepnoteKernelAutoSelector>(IDeepnoteKernelAutoSelector)
                    : undefined;

            if (kernelAutoSelector) {
                const cts = new CancellationTokenSource();
                // Setup can install packages and start a server for over a minute; without this the
                // work runs to completion for a document the user has already closed.
                const closeListener = workspace.onDidCloseNotebookDocument((closed) => {
                    if (closed === notebook) {
                        cts.cancel();
                    }
                });

                try {
                    const hasEnvironment = await kernelAutoSelector.ensureEnvironmentConfiguredBeforeExecution(
                        notebook,
                        cts.token
                    );

                    if (!hasEnvironment) {
                        // User cancelled - do not execute
                        logger.info(`Execution cancelled: no environment selected for ${getDisplayPath(notebook.uri)}`);
                        return;
                    }
                } finally {
                    closeListener.dispose();
                    cts.dispose();
                }
            }

            // Run All never routes through an extension command, so a batch covering every code cell is the
            // only signal; deliberate: one-code-cell notebooks and "Run All Above" on the last cell match too.
            const codeCellCount = notebook.getCells().filter((cell) => cell.kind === NotebookCellKind.Code).length;

            if (codeCellCount > 0 && cells.length === codeCellCount) {
                this.serviceContainer
                    .get<ITelemetryService>(ITelemetryService)
                    .trackEvent({ eventName: 'execute_notebook' });
            }
        }

        logger.debug(`Handle Execution of Cells ${cells.map((c) => c.index)} for ${getDisplayPath(notebook.uri)}`);
        await initializeInteractiveOrNotebookTelemetryBasedOnUserAction(notebook.uri, this.connection);
        telemetryTracker?.stop();
        const queue = this.cellQueue.get(notebook) || [];
        this.cellQueue.set(notebook, queue.concat(cells));
        // Notebook is trusted. Continue to execute cells
        await this.executeQueuedCells(notebook);
    }
    private async onDidChangeSelectedNotebooks(event: { notebook: NotebookDocument; selected: boolean }) {
        logger.ci(
            `NotebookController selection event called for notebook ${event.notebook.uri.toString()} & controller ${
                this.connection.kind
            }:${this.id}. Selected ${event.selected} `
        );
        if (this.associatedDocuments.has(event.notebook) && event.selected) {
            // Possible it gets called again in our tests (due to hacks for testing purposes).
            return;
        }

        if (!event.selected) {
            // If user has selected another controller, then kill the current kernel.
            // Possible user selected a controller that's not contributed by us at all.
            const kernel = this.kernelProvider.get(event.notebook);
            if (kernel?.kernelConnectionMetadata.id === this.kernelConnection.id) {
                logger.info(
                    `Disposing kernel ${this.kernelConnection.id} for notebook ${getDisplayPath(
                        event.notebook.uri
                    )} due to selection of another kernel or closing of the notebook`
                );
                kernel.dispose().catch(noop);
            }
            this.associatedDocuments.delete(event.notebook);
            this._onNotebookControllerSelectionChanged.fire({
                controller: this,
                notebook: event.notebook,
                selected: event.selected
            });

            return;
        }
        // We're only interested in our Notebooks.
        if (!isJupyterNotebook(event.notebook) && event.notebook.notebookType !== InteractiveWindowView) {
            // Deepnote notebooks can also run on a user-entered Jupyter server. Announce that selection so the
            // Deepnote kernel auto-selector stops re-selecting its own controller; nothing else is set up here.
            if (event.notebook.notebookType === DEEPNOTE_NOTEBOOK_TYPE) {
                this._onNotebookControllerSelectionChanged.fire({
                    controller: this,
                    notebook: event.notebook,
                    selected: event.selected
                });
            }

            return;
        }
        if (!workspace.isTrusted) {
            return;
        }
        getNotebookTelemetryTracker(event.notebook)?.kernelSelected(
            this.kernelConnection.id,
            this.kernelConnection.interpreter?.id
        );
        void warnWhenUsingOutdatedPython(this.kernelConnection);
        const deferred = createDeferred<void>();
        logger.ci(
            `Controller ${this.connection.kind}:${this.id} associated with nb ${getDisplayPath(event.notebook.uri)}`
        );
        this.associatedDocuments.set(event.notebook, deferred.promise);
        await this.onDidSelectController(event.notebook);
        await this.updateCellLanguages(event.notebook);

        // If this NotebookController was selected, fire off the event
        this._onNotebookControllerSelectionChanged.fire({
            controller: this,
            notebook: event.notebook,
            selected: event.selected
        });
        logger.debug(`Controller selection change completed`);
        deferred.resolve();
    }

    /**
     * Scenario 1:
     * Assume user opens a notebook and language is C++ or .NET Interactive, they start writing python code.
     * Next users hits the run button, next user will be prompted to select a kernel.
     * User now selects a Python kernel.
     * Nothing happens, that's right nothing happens.
     * This is because C++ is not a languages supported by the python kernel.
     * Hence VS Code will not send the execution call to the extension.
     *
     * Solution, go through the cells and change the language to something that's supported.
     *
     * Scenario 2:
     * User has .NET extension installed.
     * User opens a Python notebook and runs a cell with a .NET kernel (accidentally or deliberately).
     * User gets errors in output & realizes mistake & changes the kernel.
     * Now user runs a cell & nothing happens again.
     */
    private async updateCellLanguages(notebook: NotebookDocument) {
        const supportedLanguages = this.controller.supportedLanguages;
        // If the controller doesn't have any preferred languages, then get out.
        if (!supportedLanguages || supportedLanguages?.length === 0) {
            return;
        }
        const isPythonKernel = isPythonKernelConnection(this.kernelConnection);
        const preferredLanguage = isPythonKernel ? PYTHON_LANGUAGE : supportedLanguages[0];
        await Promise.all(
            notebook
                .getCells()
                .filter((cell) => cell.kind === NotebookCellKind.Code)
                .map(async (cell) => {
                    if (!supportedLanguages.includes(cell.document.languageId)) {
                        await languages.setTextDocumentLanguage(cell.document, preferredLanguage).then(noop, noop);
                    }
                })
        );
    }
    private getRendererScripts(): NotebookRendererScript[] {
        // Only used in tests & while debugging.
        if (
            this.context.extensionMode === ExtensionMode.Development ||
            this.context.extensionMode === ExtensionMode.Test
        ) {
            return [
                new NotebookRendererScript(
                    Uri.joinPath(
                        this.context.extensionUri,
                        'dist',
                        'webviews',
                        'webview-side',
                        'widgetTester',
                        'widgetTester.js'
                    )
                )
            ];
        } else {
            return [];
        }
    }

    private handleInterrupt(notebook: NotebookDocument) {
        logger.debug(`VS Code interrupted kernel for ${getDisplayPath(notebook.uri)}`);
        notebook.getCells().forEach((cell) => traceCellMessage(cell, 'Cell cancellation requested'));
        // Before the kernel interrupt: that interrupt ends the generated cell the agent is waiting on,
        // and an agent that has not yet seen the stop reads the ended cell as a failure worth retrying.
        // Setting an interruptHandler leaves NotebookCellExecution.token inert, so this is the agent's
        // only stop signal.
        const agentCancellation = this.agentCancellations.get(notebook);

        if (agentCancellation) {
            // A miss is the ordinary case — every interrupt of a non-agent cell is one — so only the hit
            // is logged, and it is the only proof the stop left this side when the agent never reports it.
            logger.info(`Stopping the agent cell running in ${getDisplayPath(notebook.uri)}`);
            agentCancellation.cancel();
        }
        commands
            .executeCommand(Commands.InterruptKernel, { notebookEditor: { notebookUri: notebook.uri } })
            .then(noop, (ex) => logger.error('Failed to interrupt', ex));
    }

    private createCellExecutionIfNecessary(cell: NotebookCell, controller: IKernelController) {
        // Only have one cell in the 'running' state for this notebook
        let currentExecution = this.runningCellExecutions.get(cell.notebook);
        if (!currentExecution || currentExecution.cell === cell) {
            currentExecution?.end(undefined, undefined);
            currentExecution = CellExecutionCreator.getOrCreate(cell, controller, true);
            this.runningCellExecutions.set(cell.notebook, currentExecution);

            // When this execution ends, we don't have a current one anymore.
            const originalEnd = currentExecution.end.bind(currentExecution);
            currentExecution.end = (success: boolean | undefined, endTime?: number | undefined) => {
                this.runningCellExecutions.delete(cell.notebook);
                originalEnd(success, endTime);
            };
        }
        return currentExecution;
    }

    /** Stop signal for the agent cell currently running in a notebook, read by `handleInterrupt`. */
    private readonly agentCancellations = new WeakMap<NotebookDocument, CancellationTokenSource>();
    private cellQueue = new WeakMap<NotebookDocument, NotebookCell[]>();
    /**
     * Frames of `executeQueuedCells` in flight per notebook. An agent cell dispatches each cell it
     * generates through `notebook.cell.execute`, which lands back here while the outer batch is still
     * running; completion belongs to the gesture, so only the frame unwinding to zero announces it.
     */
    private readonly executionDepth = new WeakMap<NotebookDocument, number>();
    private async executeQueuedCells(doc: NotebookDocument) {
        if (!this.cellQueue.has(doc)) {
            return;
        }
        const queuedCells = this.cellQueue.get(doc) || [];
        // Clear before await — agent runs can re-enter with an empty queue.
        this.cellQueue.delete(doc);
        // Nothing may run between here and the `try`: a throw in between would strand the depth above
        // zero and silence completion — and with it the snapshot save — for the rest of the session.
        const depthOnEntry = this.executionDepth.get(doc) ?? 0;

        this.executionDepth.set(doc, depthOnEntry + 1);

        if (depthOnEntry === 0) {
            // Paired with the notify below so a run that opens no kernel queue — an agent cell that
            // generates nothing — still marks a boundary the previous run's metadata is retired at.
            notebookCellExecutions.notifyQueueStart(doc.uri.toString());
        }

        try {
            const cellsToExecute = await removeEphemeralCellsForAgentBlocks(doc, queuedCells);

            let pendingKernelCells: NotebookCell[] = [];

            for (const cell of cellsToExecute) {
                if (!isAgentCell(cell)) {
                    pendingKernelCells.push(cell);
                    continue;
                }

                await this.executeKernelCells(doc, pendingKernelCells);
                pendingKernelCells = [];

                logger.trace(`Executing agent cell ${cell.index} for ${getDisplayPath(doc.uri)} without kernel`);

                const agentCancellation = new CancellationTokenSource();

                this.agentCancellations.set(doc, agentCancellation);

                try {
                    await executeAgentCell(
                        cell,
                        this.controller,
                        this.serviceContainer.get<IEncryptedStorage>(IEncryptedStorage),
                        agentCancellation.token
                    ).catch(noop);

                    // A stopped agent ends its own cell and returns, so it arrives here looking like a
                    // run that finished. Without this the cells after it would still execute.
                    if (agentCancellation.token.isCancellationRequested) {
                        throw new CancellationError();
                    }
                } finally {
                    this.agentCancellations.delete(doc);
                    agentCancellation.dispose();
                }
            }

            await this.executeKernelCells(doc, pendingKernelCells);
        } catch (ex) {
            // The failing cell already carries the error; unwinding here only stops the agent cell and the
            // segments after it, the way CellExecutionQueue stops a run once a cell fails.
            logger.debug(`Stopped the rest of the batch for ${getDisplayPath(doc.uri)}`, ex);
        } finally {
            // Re-read rather than reuse a captured local: nested frames decrement the shared value.
            const depth = (this.executionDepth.get(doc) ?? 1) - 1;

            this.executionDepth.set(doc, depth);

            if (depth === 0) {
                notebookCellExecutions.notifyQueueComplete(doc.uri.toString());
            }
        }
    }

    private async executeKernelCells(doc: NotebookDocument, cells: NotebookCell[]) {
        // Start execution now (from the user's point of view)
        // Creating these execution objects marks the cell as queued for execution (vscode will update cell UI).
        type CellExec = { cell: NotebookCell; exec: NotebookCellExecution };

        // Stale handles use index -1 and abort the whole batch in createNotebookCellExecution.
        const kernelCells = cells.filter((cell) => cell.index >= 0);

        if (kernelCells.length === 0) {
            return;
        }

        const cellExecs: CellExec[] = kernelCells.map((cell) => {
            const exec = this.createCellExecutionIfNecessary(cell, new KernelController(this.controller));
            return { cell, exec };
        });

        const firstCell = cellExecs[0].cell;

        logger.trace(`Execute Notebook ${getDisplayPath(doc.uri)}. Step 1`);

        // Connect to a matching kernel if possible (but user may pick a different one)
        let currentContext: 'start' | 'execution' = 'start';
        let controller: IKernelController = new KernelController(this.controller);
        const lastCellExecutionTracker = this.serviceContainer.get<LastCellExecutionTracker>(LastCellExecutionTracker);
        let kernel: IKernel | undefined;
        try {
            logger.trace(`Connect to Kernel ${getDisplayPath(doc.uri)}. Step 2`);
            kernel = await this.startKernel(doc);
            logger.trace(`Connected to Kernel ${getDisplayPath(doc.uri)}. Step 3`);
            if (kernel.disposing) {
                throw new CancellationError();
            }
            // If the controller changed, then ensure to create a new cell execution object.
            if (kernel && kernel.controller.id !== controller.id) {
                controller = kernel.controller;
                cellExecs.forEach(
                    (cellExec) => (cellExec.exec = this.createCellExecutionIfNecessary(cellExec.cell, controller))
                );
            }
            currentContext = 'execution';
            if (kernel.controller.id === this.id) {
                this.updateKernelInfoInNotebookWhenAvailable(kernel, doc);
            }
        } catch (ex) {
            if (ex instanceof KernelError) {
                // Kernel errors would have been handled and displayed
                throw ex;
            }
            ex = WrappedError.unwrap(ex);
            if (ex instanceof CellExecutionOutputError) {
                // CellExecution already wrote this message to the cell output.
                throw ex;
            }
            if (!isCancellationError(ex)) {
                logger.error(`Error in notebook cell execution`, ex);
            }
            cellExecs.forEach(({ cell, exec }) => {
                exec.start();
                exec.clearOutput(cell).then(noop, noop);
            });

            const errorHandler = this.serviceContainer.get<IDataScienceErrorHandler>(IDataScienceErrorHandler);
            const isCancelled = isCancellationError(ex) || ex instanceof KernelDeadError;
            // If there was a failure connecting or executing the kernel, stick it in this cell
            await endCellAndDisplayErrorsInCell(
                firstCell,
                controller,
                await errorHandler.getErrorMessageForDisplayInCellOutput(ex, currentContext, doc.uri),
                isCancelled
            );

            throw ex;
        }

        const kernelExecution = this.kernelProvider.getKernelExecution(kernel);
        const disposables = new DisposableStore();

        await Promise.all(
            cellExecs.map(async ({ cell }) => {
                try {
                    // Track the information so we can restore execution upon reloading vs code or the like.
                    const cellExecTracker = getNotebookTelemetryTracker(doc)?.executeCell();
                    if (cellExecTracker) {
                        disposables.add(new Disposable(() => cellExecTracker.stop()));
                    }
                    lastCellExecutionTracker.trackCellExecution(cell, kernel);
                    logger.trace(`executeCell ${cell.index}. Step 4`);
                    await kernelExecution.executeCell(cell);

                    // If we complete execution, then there is nothing to be restored.
                    if (!Exiting.isExiting) {
                        // If we're exiting vs code, then no need to clear the last execution info, we need to preserve that.
                        lastCellExecutionTracker.deleteTrackedCellExecution(cell, kernel);
                    }
                } catch (ex) {
                    if (ex instanceof KernelError) {
                        // Kernel errors would have been handled and displayed
                        throw ex;
                    }
                    ex = WrappedError.unwrap(ex);
                    if (ex instanceof CellExecutionOutputError) {
                        throw ex;
                    }
                    if (!isCancellationError(ex)) {
                        logger.error(`Error in cell execution`, ex);
                    }
                    const errorHandler = this.serviceContainer.get<IDataScienceErrorHandler>(IDataScienceErrorHandler);
                    const isCancelled = isCancellationError(ex) || ex instanceof KernelDeadError;
                    // If there was a failure connecting or executing the kernel, stick it in this cell
                    await endCellAndDisplayErrorsInCell(
                        cell,
                        controller,
                        await errorHandler.getErrorMessageForDisplayInCellOutput(ex, currentContext, doc.uri),
                        isCancelled
                    );

                    throw ex;
                }
            })
        );

        if (kernelExecution.failed) {
            // An interrupt resolves the cells it cancelled, so the awaits above stay clean; the queue's
            // own verdict is the only thing that separates a stopped run from a successful one.
            throw new CancellationError();
        }
    }

    public async startKernel(notebook: NotebookDocument) {
        return this.connectToKernel(notebook, new DisplayOptions(false));
    }

    private async connectToKernel(doc: NotebookDocument, options: IDisplayOptions): Promise<IKernel> {
        const tracker = getNotebookTelemetryTracker(doc)?.startKernel();
        this._onConnecting.fire();
        return KernelConnector.connectToNotebookKernel(
            this.kernelConnection,
            this.serviceContainer,
            { resource: doc.uri, notebook: doc, controller: this.controller },
            options,
            this.disposables
        ).finally(() => tracker?.stop());
    }

    private updateKernelInfoInNotebookWhenAvailable(kernel: IKernel, doc: NotebookDocument) {
        if (this.notebookKernels.get(doc) === kernel) {
            return;
        }
        this.notebookKernels.set(doc, kernel);
        const handlerDisposables: IDisposable[] = [];
        // If the notebook is closed, dispose everything.
        workspace.onDidCloseNotebookDocument(
            (e) => {
                if (e === doc) {
                    dispose(handlerDisposables);
                }
            },
            this,
            handlerDisposables
        );
        const kernelDisposedDisposable = kernel.onDisposed(() => dispose(handlerDisposables));
        const statusChangeDisposable = kernel.onStatusChanged(async () => {
            if (kernel.disposed || !kernel.info) {
                return;
            }

            // Disregard if we've changed kernels (i.e. if this controller is no longer associated with the document)
            if (!this.associatedDocuments.has(doc)) {
                return;
            }
            await updateNotebookDocumentMetadata(doc, kernel.kernelConnectionMetadata, kernel.info);
            if (kernel.info.status === 'ok') {
                dispose(handlerDisposables);
            }
        });

        handlerDisposables.push({ dispose: () => statusChangeDisposable.dispose() });
        handlerDisposables.push({ dispose: () => kernelDisposedDisposable?.dispose() });
    }
    private async onDidSelectController(document: NotebookDocument) {
        const selectedKernelConnectionMetadata = this.connection;
        const existingKernel = this.kernelProvider.get(document);
        if (
            existingKernel &&
            areKernelConnectionsEqual(existingKernel.kernelConnectionMetadata, selectedKernelConnectionMetadata)
        ) {
            logger.info('Switch kernel did not change kernel.');
            return;
        }

        // Send our SwitchKernel telemetry
        sendKernelTelemetryEvent(document.uri, Telemetry.SwitchKernel);
        // If we have an existing kernel, then we know for a fact the user is changing the kernel.
        // Else VSC is just setting a kernel for a notebook after it has opened.
        if (existingKernel) {
            window.visibleNotebookEditors
                .filter((editor) => editor.notebook === document)
                .forEach((editor) =>
                    this.postMessage(
                        { message: IPyWidgetMessages.IPyWidgets_onKernelChanged, payload: undefined },
                        editor
                    )
                );
        }

        // Before we start the notebook, make sure the metadata is set to this new kernel.
        await updateNotebookDocumentMetadata(document, selectedKernelConnectionMetadata);

        if (document.notebookType === InteractiveWindowView) {
            // Possible its an interactive window, in that case we'll create the kernel manually.
            return;
        }
        // Make this the new kernel (calling this method will associate the new kernel with this Uri).
        // Calling `getOrCreate` will ensure a kernel is created and it is mapped to the Uri provided.
        // This will dispose any existing (older kernels) associated with this notebook.
        // This way other parts of extension have access to this kernel immediately after event is handled.
        // Unlike webview notebooks we cannot revert to old kernel if kernel switching fails.
        const newKernel = this.kernelProvider.getOrCreate(document, {
            metadata: selectedKernelConnectionMetadata,
            controller: this.controller,
            resourceUri: document.uri // In the case of interactive window, we cannot pass the Uri of notebook, it must be the Py file or undefined.
        });
        logger.debug(`KernelProvider switched kernel to id = ${newKernel.kernelConnectionMetadata.id}`);

        // If this is a Python notebook and Python isn't installed, then don't auto-start the kernel.
        if (isPythonKernelConnection(this.kernelConnection) && !this.extensionChecker.isPythonExtensionInstalled) {
            return;
        }
        // Auto start the local kernels.
        const trustedKernelPaths = this.serviceContainer.get<ITrustedKernelPaths>(ITrustedKernelPaths);
        if (
            !this.configuration.getSettings(undefined).disableJupyterAutoStart &&
            isLocalConnection(this.kernelConnection) &&
            this.kernelConnection.kernelSpec.specFile &&
            trustedKernelPaths.isTrusted(Uri.file(this.kernelConnection.kernelSpec.specFile))
        ) {
            // Startup could fail due to missing dependencies or the like.
            void this.connectToKernel(document, new DisplayOptions(true));
        }
    }
}

async function updateNotebookDocumentMetadata(
    document: NotebookDocument,
    kernelConnection?: KernelConnectionMetadata,
    kernelInfo?: Partial<KernelMessage.IInfoReplyMsg['content']>
) {
    const metadata: INotebookMetadata = getNotebookMetadata(document) || {};
    const { changed } = await updateNotebookMetadataWithSelectedKernel(metadata, kernelConnection, kernelInfo);
    if (changed) {
        await updateNotebookMetadata(document, metadata);
    }
}

const MINIMUM_SUPPORTED_PYTHON_VERSION = [3, 9] as const; // 3.9, as defined here https://devguide.python.org/versions/
export async function warnWhenUsingOutdatedPython(kernelConnection: KernelConnectionMetadata) {
    const pyVersion = await getVersion(kernelConnection.interpreter, true);
    if (!pyVersion) {
        return;
    }
    const major = pyVersion?.major || 0;
    const minor = pyVersion?.minor || 0;
    if (
        major <= 0 || // Invalid versions from Python extension
        minor <= -1 // Invalid versions from Python extension
    ) {
        return;
    }

    if (
        major < MINIMUM_SUPPORTED_PYTHON_VERSION[0] ||
        (major === MINIMUM_SUPPORTED_PYTHON_VERSION[0] && minor <= MINIMUM_SUPPORTED_PYTHON_VERSION[1])
    ) {
        window
            .showWarningMessage(DataScience.warnWhenSelectingKernelWithUnSupportedPythonVersion, Common.learnMore)
            .then((selection) => {
                if (selection !== Common.learnMore) {
                    return;
                }
                return openInBrowser('https://aka.ms/jupyterUnSupportedPythonKernelVersions');
            }, noop);
    }
}

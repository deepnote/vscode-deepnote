// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { ITracebackFormatter } from '../kernels/types';
import { IJupyterVariables } from '../kernels/variables/types';
import { IExtensionSyncActivationService } from '../platform/activation/types';
import { Identifiers } from '../platform/common/constants';
import { IServiceManager } from '../platform/ioc/types';
import { InstallPythonControllerCommands } from './controllers/commands/installPythonControllerCommands';
import { LiveKernelSwitcher } from './controllers/liveKernelSwitcher';
import { NotebookIPyWidgetCoordinator } from './controllers/notebookIPyWidgetCoordinator';
import { RemoteKernelConnectionHandler } from './controllers/remoteKernelConnectionHandler';
import { RemoteKernelControllerWatcher } from './controllers/remoteKernelControllerWatcher';
import { registerTypes as registerControllerTypes } from './controllers/serviceRegistry.node';
import { CommandRegistry } from './debugger/commandRegistry';
import { DebuggerVariableRegistration } from './debugger/debuggerVariableRegistration.node';
import { DebuggerVariables } from './debugger/debuggerVariables';
import { DebuggingManager } from './debugger/debuggingManager';
import {
    IDebuggingManager,
    IDebugLocationTracker,
    IDebugLocationTrackerFactory,
    IJupyterDebugService,
    INotebookDebuggingManager
} from './debugger/debuggingTypes';
import { DebugLocationTrackerFactory } from './debugger/debugLocationTrackerFactory';
import { JupyterDebugService } from './debugger/jupyterDebugService.node';
import { MultiplexingDebugService } from './debugger/multiplexingDebugService';
import { ExportBase } from './export/exportBase.node';
import { ExportInterpreterFinder } from './export/exportInterpreterFinder.node';
import { ExportUtil } from './export/exportUtil.node';
import { FileConverter } from './export/fileConverter.node';
import { IExportBase, IExportUtil, IFileConverter } from './export/types';
import { NotebookCellLanguageService } from './languages/cellLanguageService';
import { EmptyNotebookCellLanguageService } from './languages/emptyNotebookCellLanguageService';
import { INotebookCommandHandler, NotebookCommandListener } from './notebookCommandListener';
import { NotebookEditorProvider } from './notebookEditorProvider';
import { NotebookPythonEnvironmentService } from './notebookEnvironmentService.node';
import { CellOutputMimeTypeTracker } from './outputs/cellOutputMimeTypeTracker';
import { NotebookTracebackFormatter } from './outputs/tracebackFormatter';
import { InterpreterPackageTracker } from './telemetry/interpreterPackageTracker.node';
import { IDeepnoteInitNotebookRunner, INotebookEditorProvider, INotebookPythonEnvironmentService } from './types';
import { DeepnoteActivationService } from './deepnote/deepnoteActivationService';
import { DeepnoteNotebookManager } from './deepnote/deepnoteNotebookManager';
import { IDeepnoteNotebookManager } from './types';
import { IntegrationStorage } from '../platform/notebooks/deepnote/integrationStorage';
import { IntegrationsFileConfigProvider } from '../platform/notebooks/deepnote/integrationsFileConfigProvider.node';
import { IntegrationDetector } from './deepnote/integrations/integrationDetector';
import { IntegrationManager } from './deepnote/integrations/integrationManager';
import { IntegrationWebviewProvider } from './deepnote/integrations/integrationWebview';
import {
    IFederatedAuthSqlBlockCodeGenerator,
    IFederatedAuthTokenStorage,
    IIntegrationDetector,
    IIntegrationEnvLiveRefresher,
    IIntegrationManager,
    IIntegrationStorage,
    IIntegrationWebviewProvider
} from './deepnote/integrations/types';
import { FederatedAuthCommandHandlerNode } from './deepnote/integrations/federatedAuth/federatedAuthCommandHandler.node';
import { FederatedAuthKernelRestartBridge } from './deepnote/integrations/federatedAuth/federatedAuthKernelRestartBridge.node';
import { FederatedAuthSqlBlockCodeGenerator } from './deepnote/integrations/federatedAuth/federatedAuthSqlBlockCodeGenerator.node';
import { FederatedAuthTokenStorage } from './deepnote/integrations/federatedAuth/federatedAuthTokenStorage.node';
import {
    IIntegrationsFileConfigProvider,
    IPlatformNotebookEditorProvider,
    IPlatformDeepnoteNotebookManager,
    IUserpodApiEndpoints
} from '../platform/notebooks/deepnote/types';
import { SqlCellStatusBarProvider } from './deepnote/sqlCellStatusBarProvider';
import { DirtyInputBlockStatusBarProvider } from './deepnote/dirtyInputBlockStatusBarProvider';
import { StaleOutputStatusBarProvider } from './deepnote/staleOutputStatusBarProvider';
import {
    IDeepnoteServerStarter,
    IDeepnoteKernelAutoSelector,
    IDeepnoteServerProvider,
    IDeepnoteLspClientManager,
    IDeepnoteToolkitDependencyService,
    IServerHandleRegistry
} from '../kernels/deepnote/types';
import { DeepnoteAgentSkillsManager } from '../kernels/deepnote/deepnoteAgentSkillsManager.node';
import { DeepnoteServerStarter } from '../kernels/deepnote/deepnoteServerStarter.node';
import { DeepnoteInterpreterSidecar, IDeepnoteInterpreterSidecar } from './deepnote/deepnoteInterpreterSidecar.node';
import { DeepnoteKernelAutoSelector } from './deepnote/deepnoteKernelAutoSelector.node';
import { DeepnoteNotebookInterpreters, IDeepnoteNotebookInterpreters } from './deepnote/deepnoteNotebookInterpreters';
import { DeepnoteServerProvider } from '../kernels/deepnote/deepnoteServerProvider.node';
import { ServerHandleRegistry } from '../kernels/deepnote/deepnoteServerHandleRegistry.node';
import { DeepnoteToolkitDependencyService } from '../kernels/deepnote/deepnoteToolkitDependencyService.node';
import { DeepnoteLspClientManager } from '../kernels/deepnote/deepnoteLspClientManager.node';
import { DeepnoteInitNotebookRunner } from './deepnote/deepnoteInitNotebookRunner.node';
import { DeepnoteRequirementsHelper, IDeepnoteRequirementsHelper } from './deepnote/deepnoteRequirementsHelper.node';
import { DeepnoteCellExecutionAnalytics } from './deepnote/deepnoteCellExecutionAnalytics';
import { DeepnoteNotebookCommandListener } from './deepnote/deepnoteNotebookCommandListener';
import { DeepnoteInputBlockCellStatusBarItemProvider } from './deepnote/deepnoteInputBlockCellStatusBarProvider';
import { AgentCellStatusBarProvider } from './deepnote/agentCellStatusBarProvider';
import { AgentOpenAiApiKeyCommandHandler } from './deepnote/agentOpenAiApiKeyCommandHandler';
import { DeepnoteBigNumberCellStatusBarProvider } from './deepnote/deepnoteBigNumberCellStatusBarProvider';
import { EphemeralCellStatusBarProvider } from './deepnote/ephemeralCellStatusBarProvider';
import { OrphanedEphemeralCellCleaner } from './deepnote/orphanedEphemeralCellCleaner';
import { DeepnoteNewCellLanguageService } from './deepnote/deepnoteNewCellLanguageService';
import { DeepnoteCellCopyHandler } from './deepnote/deepnoteCellCopyHandler';
import { DeepnoteApiTokenService } from './deepnote/cloud/deepnoteApiTokenService.node';
import { DeepnoteCloudOperationLock } from './deepnote/cloud/deepnoteCloudOperationLock';
import { PublishAppCommandHandler } from './deepnote/cloud/publishAppCommandHandler.node';
import { PublishAppSettingsStore } from './deepnote/cloud/publishAppSettingsStore';
import { PublishedAppStatusBar } from './deepnote/cloud/publishedAppStatusBar.node';
import { AppPreviewCommandHandler } from './deepnote/appPreview/appPreviewCommandHandler.node';
import { AppPreviewRunner } from './deepnote/appPreview/appPreviewRunner.node';
import { IAppPreviewRunner } from './deepnote/appPreview/types';
import { SyncWithDeepnoteCloudCommandHandler } from './deepnote/cloud/syncWithDeepnoteCloudCommandHandler.node';
import { IDeepnoteApiTokenService, IDeepnoteCloudOperationLock } from './deepnote/cloud/types';
import { OpenInDeepnoteHandler } from './deepnote/openInDeepnoteHandler.node';
import { IntegrationEnvRefreshHandler } from './deepnote/integrations/integrationEnvRefreshHandler';
import { IntegrationsEnvFileWatcher } from './deepnote/integrations/integrationsEnvFileWatcher.node';
import { IntegrationEnvLiveRefresher } from './deepnote/integrations/integrationEnvLiveRefresher.node';
import { UserpodApiEndpoints } from './deepnote/integrations/userpodApiEndpoints.node';
import { ISnapshotMetadataService, SnapshotService } from './deepnote/snapshots/snapshotService';
import { EnvironmentCapture, IEnvironmentCapture } from './deepnote/snapshots/environmentCapture.node';
import { DeepnoteFileChangeWatcher } from './deepnote/deepnoteFileChangeWatcher';
import { DeepnoteNotebookInfoStatusBar } from './deepnote/deepnoteNotebookInfoStatusBar';

export function registerTypes(serviceManager: IServiceManager, isDevMode: boolean) {
    registerControllerTypes(serviceManager, isDevMode);
    serviceManager.addSingleton<IExtensionSyncActivationService>(IExtensionSyncActivationService, LiveKernelSwitcher);
    serviceManager.addSingleton<INotebookCommandHandler>(INotebookCommandHandler, NotebookCommandListener);
    serviceManager.addBinding(INotebookCommandHandler, IExtensionSyncActivationService);
    serviceManager.addSingleton<INotebookEditorProvider>(INotebookEditorProvider, NotebookEditorProvider);
    // Bind the platform-layer interface to the same implementation
    serviceManager.addBinding(INotebookEditorProvider, IPlatformNotebookEditorProvider);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        RemoteKernelControllerWatcher
    );
    serviceManager.addSingleton<ITracebackFormatter>(ITracebackFormatter, NotebookTracebackFormatter);
    serviceManager.addSingleton<IJupyterDebugService>(
        IJupyterDebugService,
        JupyterDebugService,
        Identifiers.RUN_BY_LINE_DEBUGSERVICE
    );
    serviceManager.addSingleton<NotebookIPyWidgetCoordinator>(
        NotebookIPyWidgetCoordinator,
        NotebookIPyWidgetCoordinator
    );
    serviceManager.addBinding(NotebookIPyWidgetCoordinator, IExtensionSyncActivationService);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        RemoteKernelConnectionHandler
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        InterpreterPackageTracker
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        InstallPythonControllerCommands
    );

    serviceManager.addSingleton<NotebookCellLanguageService>(NotebookCellLanguageService, NotebookCellLanguageService);
    serviceManager.addBinding(NotebookCellLanguageService, IExtensionSyncActivationService);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        EmptyNotebookCellLanguageService
    );

    // Debugging
    serviceManager.addSingleton<IDebuggingManager>(INotebookDebuggingManager, DebuggingManager, undefined, [
        IExtensionSyncActivationService
    ]);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DebuggerVariableRegistration
    );
    serviceManager.addSingleton<IJupyterVariables>(
        IJupyterVariables,
        DebuggerVariables,
        Identifiers.DEBUGGER_VARIABLES
    );
    serviceManager.addSingleton<IJupyterDebugService>(
        IJupyterDebugService,
        MultiplexingDebugService,
        Identifiers.MULTIPLEXING_DEBUGSERVICE
    );
    serviceManager.addSingleton<IDebugLocationTracker>(IDebugLocationTracker, DebugLocationTrackerFactory, undefined, [
        IDebugLocationTrackerFactory
    ]);
    serviceManager.addSingleton<IExtensionSyncActivationService>(IExtensionSyncActivationService, CommandRegistry);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        CellOutputMimeTypeTracker
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteActivationService
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteNotebookCommandListener
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteCellExecutionAnalytics
    );
    serviceManager.addSingleton<IDeepnoteNotebookManager>(IDeepnoteNotebookManager, DeepnoteNotebookManager);
    // Bind the platform-layer interface to the same implementation
    serviceManager.addBinding(IDeepnoteNotebookManager, IPlatformDeepnoteNotebookManager);
    serviceManager.addSingleton<IIntegrationStorage>(IIntegrationStorage, IntegrationStorage);
    serviceManager.addSingleton<IIntegrationDetector>(IIntegrationDetector, IntegrationDetector);
    serviceManager.addSingleton<IIntegrationWebviewProvider>(IIntegrationWebviewProvider, IntegrationWebviewProvider);
    serviceManager.addSingleton<IIntegrationManager>(IIntegrationManager, IntegrationManager);
    serviceManager.addSingleton<IFederatedAuthTokenStorage>(IFederatedAuthTokenStorage, FederatedAuthTokenStorage);
    serviceManager.addSingleton<IFederatedAuthSqlBlockCodeGenerator>(
        IFederatedAuthSqlBlockCodeGenerator,
        FederatedAuthSqlBlockCodeGenerator
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        FederatedAuthCommandHandlerNode
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        FederatedAuthKernelRestartBridge
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        SqlCellStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        StaleOutputStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DirtyInputBlockStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteCellCopyHandler
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        OpenInDeepnoteHandler
    );
    serviceManager.addSingleton<IDeepnoteApiTokenService>(IDeepnoteApiTokenService, DeepnoteApiTokenService);
    serviceManager.addBinding(IDeepnoteApiTokenService, IExtensionSyncActivationService);
    serviceManager.addSingleton<IDeepnoteCloudOperationLock>(IDeepnoteCloudOperationLock, DeepnoteCloudOperationLock);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        SyncWithDeepnoteCloudCommandHandler
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        PublishAppCommandHandler
    );
    serviceManager.addSingleton<PublishAppSettingsStore>(PublishAppSettingsStore, PublishAppSettingsStore);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        PublishedAppStatusBar
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        AppPreviewCommandHandler
    );
    serviceManager.addSingleton<IAppPreviewRunner>(IAppPreviewRunner, AppPreviewRunner);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        IntegrationEnvRefreshHandler
    );
    serviceManager.addSingleton<IIntegrationsFileConfigProvider>(
        IIntegrationsFileConfigProvider,
        IntegrationsFileConfigProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        IntegrationsEnvFileWatcher
    );
    serviceManager.addSingleton<IIntegrationEnvLiveRefresher>(
        IIntegrationEnvLiveRefresher,
        IntegrationEnvLiveRefresher
    );
    serviceManager.addSingleton<IUserpodApiEndpoints>(IUserpodApiEndpoints, UserpodApiEndpoints);
    serviceManager.addBinding(IUserpodApiEndpoints, IExtensionSyncActivationService);

    // Deepnote kernel services
    serviceManager.addSingleton<DeepnoteAgentSkillsManager>(DeepnoteAgentSkillsManager, DeepnoteAgentSkillsManager);
    serviceManager.addSingleton<IDeepnoteServerStarter>(IDeepnoteServerStarter, DeepnoteServerStarter);
    serviceManager.addBinding(IDeepnoteServerStarter, IExtensionSyncActivationService);
    serviceManager.addSingleton<IDeepnoteServerProvider>(IDeepnoteServerProvider, DeepnoteServerProvider);
    serviceManager.addBinding(IDeepnoteServerProvider, IExtensionSyncActivationService);
    serviceManager.addSingleton<IServerHandleRegistry>(IServerHandleRegistry, ServerHandleRegistry);
    serviceManager.addSingleton<IDeepnoteToolkitDependencyService>(
        IDeepnoteToolkitDependencyService,
        DeepnoteToolkitDependencyService
    );
    serviceManager.addSingleton<IDeepnoteNotebookInterpreters>(
        IDeepnoteNotebookInterpreters,
        DeepnoteNotebookInterpreters
    );
    serviceManager.addSingleton<IDeepnoteInterpreterSidecar>(IDeepnoteInterpreterSidecar, DeepnoteInterpreterSidecar);
    serviceManager.addSingleton<IDeepnoteKernelAutoSelector>(IDeepnoteKernelAutoSelector, DeepnoteKernelAutoSelector);
    serviceManager.addBinding(IDeepnoteKernelAutoSelector, IExtensionSyncActivationService);
    serviceManager.addSingleton<IDeepnoteLspClientManager>(IDeepnoteLspClientManager, DeepnoteLspClientManager);
    serviceManager.addBinding(IDeepnoteLspClientManager, IExtensionSyncActivationService);
    serviceManager.addSingleton<IDeepnoteInitNotebookRunner>(IDeepnoteInitNotebookRunner, DeepnoteInitNotebookRunner);
    serviceManager.addBinding(IDeepnoteInitNotebookRunner, IExtensionSyncActivationService);
    serviceManager.addSingleton<IDeepnoteRequirementsHelper>(IDeepnoteRequirementsHelper, DeepnoteRequirementsHelper);
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteInputBlockCellStatusBarItemProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteBigNumberCellStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        AgentOpenAiApiKeyCommandHandler
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        AgentCellStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        EphemeralCellStatusBarProvider
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        OrphanedEphemeralCellCleaner
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteNewCellLanguageService
    );
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteNotebookInfoStatusBar
    );

    // Snapshot service
    serviceManager.addSingleton<IEnvironmentCapture>(IEnvironmentCapture, EnvironmentCapture);
    serviceManager.addSingleton<SnapshotService>(SnapshotService, SnapshotService);
    serviceManager.addBinding(SnapshotService, IExtensionSyncActivationService);
    serviceManager.addBinding(SnapshotService, ISnapshotMetadataService);

    // File change watcher for external edits
    serviceManager.addSingleton<IExtensionSyncActivationService>(
        IExtensionSyncActivationService,
        DeepnoteFileChangeWatcher
    );

    // File export/import
    serviceManager.addSingleton<IFileConverter>(IFileConverter, FileConverter);
    serviceManager.addSingleton<ExportInterpreterFinder>(ExportInterpreterFinder, ExportInterpreterFinder);

    serviceManager.addSingleton<IExportBase>(IExportBase, ExportBase);
    serviceManager.addSingleton<IExportUtil>(IExportUtil, ExportUtil);
    serviceManager.addSingleton<NotebookPythonEnvironmentService>(
        INotebookPythonEnvironmentService,
        NotebookPythonEnvironmentService
    );
}

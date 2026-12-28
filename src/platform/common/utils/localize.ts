// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { l10n } from 'vscode';
import { getPythonEnvDisplayName } from '../../interpreter/helpers';
import { integrationTypeLabelKey, type IntegrationTypeLabelKey } from '../../notebooks/deepnote/integrationTypeLabels';
import type { ConfigurableDatabaseIntegrationType } from '../../notebooks/deepnote/integrationTypes';
import { PythonEnvironment } from '../../pythonEnvironments/info';
import { fromNow } from './date';

function getInterpreterDisplayName(interpreter: PythonEnvironment) {
    return getPythonEnvDisplayName(interpreter);
}
export namespace Common {
    export const bannerLabelYes = l10n.t('Yes');
    export const bannerLabelNo = l10n.t('No');
    export const canceled = l10n.t('Canceled');
    export const cancel = l10n.t('Cancel');
    export const ok = l10n.t('Ok');
    export const refresh = l10n.t('Refresh');
    export const refreshing = l10n.t('Refreshing...');
    export const install = l10n.t('Install');
    export const downloadAndInstall = l10n.t('Download and Install');
    export const loadingExtension = l10n.t('Jupyter Extension loading...');
    export const handleExtensionActivationError = l10n.t(
        "Extension activation failed, run the 'Developer: Toggle Developer Tools' command for more information."
    );
    export const doNotShowAgain = l10n.t('Do not show again');
    export const reload = l10n.t('Reload');
    export const moreInfo = l10n.t('More Info');
    export const learnMore = l10n.t('Learn more');
    export const and = l10n.t('and');
    export const reportThisIssue = l10n.t('Report this issue');
    export const clickHereForMoreInfoWithHtml = (link: string) =>
        l10n.t("Click <a href='{0}'>here</a> for more info.", link);
}

export namespace Experiments {
    export const notInGroup = (groupName: string) =>
        l10n.t("User does not belong to experiment group '{0}'", groupName);
    export const inGroup = (groupName: string) => l10n.t("User belongs to experiment group '{0}'", groupName);
}
export namespace OutputChannelNames {
    export const jupyter = l10n.t('Deepnote');
}

export namespace Logging {
    export const currentWorkingDirectory = 'cwd:';
}

export namespace InteractiveShiftEnterBanner {
    export const bannerMessage = l10n.t(
        'Would you like shift-enter to send code to the new Interactive Window experience?'
    );
}

export namespace InsidersNativeNotebooksSurveyBanner {
    export const bannerMessage = l10n.t(
        'Can you please take a minute to tell us about your notebooks experience in VS Code?'
    );
}

export namespace DataScienceSurveyBanner {
    export const bannerLabelYes = l10n.t('Yes, take survey now');
    export const bannerLabelNo = l10n.t('No, thanks');
}
export namespace DataScience {
    export const warnWhenSelectingKernelWithUnSupportedPythonVersion = l10n.t(
        'The version of Python associated with the selected kernel is no longer supported. Please consider selecting a different kernel.'
    );
    export const installingPythonExtension = l10n.t('Installing Python extension and locating kernels.');
    export const pythonExtensionRequired = l10n.t(
        'The Python Extension is required to perform that task. Click Yes to open Python Extension installation page.'
    );
    export const rendererExtensionRequired = l10n.t(
        'The Renderer Extension is required to view IPyWidgets. Click Yes to open Jupyter Notebook Renderer Extension installation page.'
    );
    export const rendererExtension1015Required = l10n.t(
        'The installed version of the Renderer Extension is outdated and requires and update to view IPyWidgets. Click Yes to open Jupyter Notebook Renderer Extension installation page.'
    );

    export const pythonExtensionInstalled = l10n.t(
        'Python Extension is now installed. Some features might not be available until a notebook or interactive window session is restarted.'
    );
    export const unknownPackage = l10n.t('unknown');
    export const interactiveWindowTitleFormat = (ownerFileName: string) => l10n.t('Interactive - {0}', ownerFileName);

    export const interactiveWindowModeBannerTitle = l10n.t({
        message:
            'Do you want to open a new Interactive Window for this file? [More Information](command:workbench.action.openSettings?%5B%22jupyter.interactiveWindowMode%22%5D).',
        args: [],
        comment:
            'The string "command:workbench.action.openSettings?%5B%22jupyter.interactiveWindowMode%22%5D" should not be translated. It is a command that opens the settings page with the "jupyter.interactiveWindowMode" setting selected.'
    });

    export const interactiveWindowModeBannerSwitchYes = l10n.t('Yes');
    export const interactiveWindowModeBannerSwitchNo = l10n.t('No');

    export const dataExplorerTitle = l10n.t('Data Viewer');
    export const badWebPanelFormatString = (fileNames: string) =>
        l10n.t({
            message: '<html><body><h1>{0} is not a valid file name</h1></body></html>',
            args: [fileNames],
            comment: ['Only translate the text within the HTML tags']
        });
    export const installingMissingDependencies = l10n.t('Installing missing dependencies');
    export const validatingKernelDependencies = l10n.t('Validating kernel dependencies');
    export const performingExport = l10n.t('Performing Export');
    export const exportNotebookToPython = l10n.t('Exporting Notebook to Python');
    export const sessionDisposed = l10n.t(
        'Cannot execute code, session has been disposed. Please try restarting the Kernel.'
    );
    export const passwordFailure = l10n.t(
        'Failed to connect to password protected server. Check that password is correct.'
    );
    export const incorrectPassword = l10n.t('Incorrect Password.');
    export const exportDialogFilter = l10n.t('Jupyter Notebooks');
    export const exportDialogComplete = (fileName: string) => l10n.t('Notebook written to {0}', fileName);
    export const exportDialogFailed = (errorMessage: string) => l10n.t('Failed to export notebook. {0}', errorMessage);
    export const exportOpenQuestion1 = l10n.t('Open in editor');
    export const runCellLensCommandTitle = l10n.t('Run Cell');
    export const importDialogTitle = l10n.t('Import Jupyter Notebook');
    export const importDialogFilter = 'Jupyter Notebooks';
    export const notebookCheckForImportNo = l10n.t('Later');
    export const libraryRequiredToLaunchJupyterNotInstalled = (pythonModuleName: string) =>
        l10n.t('Running cells requires {0} package.', pythonModuleName);
    export const librariesRequiredToLaunchJupyterNotInstalled = (pythonModuleName: string) =>
        l10n.t('Running cells requires {0} package.', pythonModuleName);
    export const libraryRequiredToLaunchJupyterNotInstalledInterpreter = (
        pythonEnvName: string,
        pythonModuleName: string
    ) => l10n.t("Running cells with '{0}' requires the {1} package.", pythonEnvName, pythonModuleName);
    export const libraryRequiredToLaunchJupyterKernelNotInstalledInterpreter = (
        pythonEnvName: string,
        pythonModuleName: string
    ) => l10n.t("Running cells with '{0}' requires the {1} package.", pythonEnvName, pythonModuleName);
    export const libraryRequiredToLaunchJupyterKernelNotInstalledInterpreterAndRequiresUpdate = (
        pythonEnvName: string,
        pythonModuleName: string
    ) =>
        l10n.t(
            "Running cells with '{0}' requires the {1} package to be installed or requires an update.",
            pythonEnvName,
            pythonModuleName
        );
    export const librariesRequiredToLaunchJupyterNotInstalledInterpreter = (
        pythonEnvName: string,
        pythonModuleName: string
    ) => l10n.t("Running cells with '{0}' requires the {1} package.", pythonEnvName, pythonModuleName);
    export const createANewPythonEnvironment = () =>
        l10n.t(
            '[Create a Python Environment](command:deepnote.createPythonEnvAndSelectController) with the required packages.'
        );
    export const installPackageInstructions = (pythonModuleName: string, commandId: string) =>
        l10n.t("Install '{0}' into the Python environment. \nCommand: '{1}'", pythonModuleName, commandId);
    export const OrInstallPackageInstructions = (pythonModuleName: string, commandId: string) =>
        l10n.t("Or install '{0}' using the command: '{1}'", pythonModuleName, commandId);
    export const pythonCondaKernelsWithoutPython = l10n.t(
        'The Python Runtime and IPyKernel will be automatically installed upon selecting this environment.'
    );

    export const selectJupyterInterpreter = l10n.t('Select an Interpreter to start Jupyter');
    export const jupyterInstall = l10n.t('Install');
    export const currentlySelectedJupyterInterpreterForPlaceholder = (pythonEnvPath: string) =>
        l10n.t('Selected Environment {0}', pythonEnvPath);
    export const jupyterNotSupported = (errorMessage: string) =>
        l10n.t('Jupyter cannot be started. Error attempting to locate Jupyter: {0}', errorMessage);
    export const jupyterNotebookNotInstalledOrNotFound = (interpreter: PythonEnvironment | undefined) => {
        if (interpreter) {
            const displayName = getInterpreterDisplayName(interpreter);
            return l10n.t(
                "Failed to start Jupyter Server as the packages 'jupyter' and 'notebook' could not be located in the Python environment '{0}'.",
                displayName
            );
        } else {
            return l10n.t(
                "Failed to start Jupyter Server as the packages 'jupyter' and 'notebook' could not be located in the Python environment."
            );
        }
    };
    export const jupyterNotSupportedBecauseOfEnvironment = (pythonEnvName: string, errorMessage: string) =>
        l10n.t('Activating {0} to run Jupyter failed with {1}', pythonEnvName, errorMessage);
    export const jupyterNbConvertNotSupported = l10n.t('Jupyter nbconvert is not installed');
    export const jupyterLaunchTimedOut = l10n.t('The Jupyter notebook server failed to launch in time');
    export const jupyterLaunchNoURL = l10n.t('Failed to find the URL of the launched Jupyter notebook server');
    export const jupyterSelfCertFail = (errorMessage: string) =>
        l10n.t(
            'The security certificate used by server {0} was not issued by a trusted certificate authority.\r\nThis may indicate an attempt to steal your information.\r\nDo you want to enable the Allow Unauthorized Remote Connection setting for this workspace to allow you to connect?',
            errorMessage
        );
    export const jupyterExpiredCertFail = (errorMessage: string) =>
        l10n.t(
            'The security certificate used by server {0} has expired.\r\nThis may indicate an attempt to steal your information.\r\nDo you want to enable the Allow Unauthorized Remote Connection setting for this workspace to allow you to connect?',
            errorMessage
        );
    export const jupyterSelfCertFailErrorMessageOnly = l10n.t(
        'The security certificate used by server was not issued by a trusted certificate authority.\r\nThis may indicate an attempt to steal your information.'
    );
    export const jupyterSelfCertExpiredErrorMessageOnly = l10n.t(
        'The security certificate used by server has expired.\r\nThis may indicate an attempt to steal your information.'
    );
    export const jupyterSelfCertEnable = l10n.t('Yes, connect anyways');
    export const jupyterSelfCertClose = l10n.t('No, close the connection');
    export const pythonInteractiveHelpLink = l10n.t('See <https://aka.ms/pyaiinstall> for help on installing Jupyter.');
    export const importingFormat = (pythoModuleName: string) => l10n.t('Importing {0}', pythoModuleName);
    export const startingJupyter = l10n.t('Starting Jupyter Server');
    export const connectingToKernel = (kernelName: string) => l10n.t('Connecting to kernel: {0}', kernelName);
    export const connectingToJupyter = l10n.t('Connecting to Jupyter Server');
    export const exportingFormat = (fileName: string) => l10n.t('Exporting {0}', fileName);
    export const runAllCellsLensCommandTitle = l10n.t('Run All Cells');
    export const runAllCellsAboveLensCommandTitle = l10n.t('Run Above');
    export const runCellAndAllBelowLensCommandTitle = l10n.t('Run Below');

    export const restartKernelMessage = l10n.t(
        'Do you want to restart the Jupyter kernel? All variables will be lost.'
    );
    export const restartKernelMessageYes = l10n.t('Restart');
    export const restartKernelMessageDontAskAgain = l10n.t("Don't Ask Again");
    export const automaticallyReconnectingToAKernelProgressMessage = (kernelName: string) =>
        l10n.t('Reconnecting to the kernel {0}', kernelName);
    export const restartingKernelStatus = (kernelName: string) => l10n.t('Restarting Kernel {0}', kernelName);
    export const interruptingKernelFailed = l10n.t(
        'Kernel interrupt failed. Jupyter Server is hung. Please reload VS Code.'
    );
    export const sessionStartFailedWithKernel = (kernelName: string) =>
        l10n.t({
            message:
                "Failed to start the Kernel '{0}'. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [kernelName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const failedToStartJupyter = (pythonEnvName: string) =>
        l10n.t({
            message:
                "Failed to start Jupyter in the environment '{0}'. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [pythonEnvName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const failedToStartJupyterWithErrorInfo = (pythonEnvName: string, errorMessage: string) =>
        l10n.t({
            message:
                "Failed to start Jupyter in the environment '{0}'. \n{1} \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [pythonEnvName, errorMessage],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const failedToStartJupyterDueToOutdatedTraitlets = (pythonEnvName: string, errorMessage: string) =>
        l10n.t({
            message:
                "Failed to start Jupyter in the environment '{0}' possibly due to an outdated version of 'traitlets'. \n{1} \nConsider updating the 'traitlets' module to '5.1.1' or later. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [pythonEnvName, errorMessage],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel',
                "Do not translate the text 'traitlets', that is a Python module name"
            ]
        });
    export const failedToStartKernel = l10n.t('Failed to start the Kernel.');
    export const failedToRestartKernel = l10n.t('Failed to restart the Kernel.');
    export const failedToInterruptKernel = l10n.t('Failed to interrupt the Kernel.');
    export const rawKernelStartFailedDueToTimeout = (kernelName: string) =>
        l10n.t({
            message:
                "Unable to start Kernel '{0}' due to a connection timeout. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [kernelName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const rawKernelStartFailedDueToTimeoutWaitingForPort = (kernelName: string) =>
        l10n.t({
            message:
                "Unable to start Kernel '{0}' due to a timeout waiting for the ports to get used. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [kernelName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const viewJupyterLogForFurtherInfo = l10n.t({
        message: 'View Jupyter [log](command:deepnote.viewOutput) for further details.',
        comment: [
            'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
        ]
    });
    export const kernelDied = (message: string) =>
        l10n.t({
            message:
                'The kernel died. Error: {0}... View Jupyter [log](command:deepnote.viewOutput) for further details.',
            args: [message],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
            ]
        });
    export const kernelDiedWithoutError = (kernelName: string) =>
        l10n.t({
            message:
                "The kernel '{0}' died. Click [here](https://aka.ms/vscodeJupyterKernelCrash) for more info. View Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [kernelName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel',
                'Do not translate the link https://aka.ms/vscodeJupyterKernelCrash'
            ]
        });
    export const failedToStartAnUntrustedKernelSpec = (kernelName: string, specFile: string) =>
        l10n.t({
            message:
                "The kernel '{0}' was not started as it is located in an insecure location '{1}'.  \nClick [here](https://aka.ms/JupyterTrustedKernelPaths) for further details, optionally update the setting [jupyter.kernels.trusted](command:workbench.action.openSettings?[\"jupyter.kernels.trusted\"]) to trust the kernel.",
            args: [kernelName, specFile],
            comment: [
                'Do not translate the text "jupyter.kernels.trusted", that is a setting in VS Code',
                'Do not translate the text command:workbench.action.openSettings?["jupyter.kernels.trusted"], that is a command Id that will be used by VS Code to open the output panel',
                'Do not translate the link https://aka.ms/JupyterTrustedKernelPaths'
            ]
        });
    export const kernelDiedWithoutErrorAndAutoRestarting = (kernelName: string) =>
        l10n.t({
            message:
                "The kernel '{0}' died and is being automatically restarted by Jupyter. Click [here](https://aka.ms/vscodeJupyterKernelCrash) for more info. View Jupyter [log](command:deepnote.viewOutput) for further details.",
            args: [kernelName],
            comment: [
                'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel',
                'Do not translate the link https://aka.ms/vscodeJupyterKernelCrash'
            ]
        });
    export const kernelCrashedDueToCodeInCurrentOrPreviousCell = l10n.t({
        message:
            "The Kernel crashed while executing code in the current cell or a previous cell. \nPlease review the code in the cell(s) to identify a possible cause of the failure. \nClick <a href='https://aka.ms/vscodeJupyterKernelCrash'>here</a> for more info. \nView Jupyter [log](command:deepnote.viewOutput) for further details.",
        comment: [
            'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel',
            'Do not translate the link https://aka.ms/vscodeJupyterKernelCrash'
        ]
    });
    export const kernelDisconnected = (kernelName: string) =>
        l10n.t(
            "Unable to connect to the kernel '{0}', please verify the Jupyter Server connection. View Jupyter [log](command:deepnote.viewOutput) for further details.",
            kernelName
        );
    export const cannotRunCellKernelIsDead = (kernelName: string) =>
        l10n.t("Cannot run cells, as the kernel '{0}' is dead.", kernelName);
    export const showJupyterLogs = l10n.t('Show Jupyter Logs.');
    export const restartKernel = l10n.t('Restart Kernel');
    export const reloadRequired = l10n.t('Please reload the window for new settings to take effect.');
    export const restartedKernelHeader = (kernelName: string) => l10n.t('Restarted {0}', kernelName);
    export const connectedKernelHeader = (kernelName: string) => l10n.t('Connected to {0}', kernelName);
    export const restartingKernelCustomHeader = (kernelName: string) => l10n.t('_Restarting {0}..._', kernelName);
    export const restartingKernelHeader = l10n.t('_Restarting kernel..._');
    export const startingNewKernelHeader = l10n.t('_Connecting to kernel..._');
    export const startingNewKernelCustomHeader = (kernelName: string) => l10n.t('_Connecting to {0}..._', kernelName);
    export const noKernelConnected = l10n.t('No kernel connected');
    export const jupyterSelectUriCommandLabel = l10n.t('Enter the URL of the running Jupyter Server...');
    export const jupyterSelectUriInputTitle = l10n.t('Enter the URL of the running Jupyter Server');
    export const jupyterSelectUriInputPlaceholder = l10n.t('Enter the URL of the running Jupyter Server');
    export const connectingToJupyterServer = l10n.t(
        'Connecting to Jupyter server… This can take a minute if the server is starting up.'
    );
    export const connectToToTheJupyterServer = (url: string) => l10n.t('Connect to the Jupyter Server {0}', url);
    export const enterOrSelectRemoteJupyterPlaceholder = l10n.t('Enter a remote URL, or select a remote server');
    export const selectRemoteJupyterPlaceholder = l10n.t('Select a remote server');
    export const jupyterServerLastConnectionForQuickPickDescription = (date: Date) =>
        l10n.t('Last connected {0}', fromNow(date, true, false, false));
    export const jupyterServerNotUsedBeforeQuickPickSeparatorTitle = l10n.t('Jupyter Servers');
    export const jupyterSelectURIInvalidURI = l10n.t('Invalid URL specified');
    export const jupyterSelectURIMustBeHttpOrHttps = l10n.t(
        'Invalid protocol in URL specified, only HTTP or HTTPS are supported.'
    );
    export const jupyterSelectLiveRemoteKernelDescription = (time: Date | undefined, numberOfConnections: number) => {
        if (!time) {
            if (numberOfConnections === 0) {
                return '';
            }
            if (numberOfConnections === 1) {
                return l10n.t('1 connection');
            }
            return l10n.t('{0} connections', numberOfConnections.toString());
        }
        if (numberOfConnections === 0) {
            return l10n.t('Last activity {0}', fromNow(time, true, false, false));
        }
        if (numberOfConnections === 1) {
            return l10n.t('Last activity {0}, 1 connection', fromNow(time, true, false, false));
        }
        return l10n.t(
            'Last activity {0}, {1} connections',
            fromNow(time, true, false, false),
            numberOfConnections.toString()
        );
    };
    export const installJupyterHub = l10n.t('Install the JupyterHub extension to connect to JupyterHub servers.');
    export const useJupyterHubExtension = l10n.t(`Select 'Existing JupyterHub Server...' from the Kernel Picker`);
    export const useJupyterHubExtensionDetail = l10n.t(`Use this option when connecting to JupyterHub servers`);
    export const installJupyterHubDetail = l10n.t(
        `Once installed, open the Kernel Picker and select 'Existing JupyterHub Server...'`
    );
    export const jupyterSelectUserAndPasswordTitle = l10n.t(
        'Enter your user name and password to connect to Jupyter Hub'
    );
    export const jupyterRenameServer = l10n.t('Change Server Display Name (Leave Blank To Use URL)');
    export const jupyterServerUriDisplayNameInputPlaceholder = l10n.t('Enter a display name');
    export const jupyterSelectUserPrompt = l10n.t('Enter your user name');
    export const jupyterSelectPasswordPrompt = l10n.t('Enter your password');
    export const jupyterSelectPasswordTitle = l10n.t('Enter your password for the Jupyter Server');
    export const pythonNotInstalled = l10n.t(
        'Python is not installed. \nPlease download and install Python in order to execute cells in this notebook. \nOnce installed please reload VS Code.'
    );
    export const pleaseReloadVSCodeOncePythonHasBeenInstalled = l10n.t('Upon installing Python please reload VS Code.');
    export const jupyterNotebookFailure = (errorMessage: string) =>
        l10n.t('Jupyter notebook failed to launch. \r\n{0}', errorMessage);
    export const remoteJupyterServerProvidedBy3rdPartyExtensionNoLongerValid = (extensionName: string) =>
        l10n.t("The remote Jupyter Server contributed by the extension '{0}' is no longer available.", extensionName);
    export const remoteJupyterConnectionFailedWithServerWithError = (hostName: string, errorMessage: string) =>
        l10n.t(
            "Failed to connect to the remote Jupyter Server '{0}'. Verify the server is running and reachable. ({1}).",
            hostName,
            errorMessage
        );
    export const remoteJupyterConnectionFailedWithServer = (hostName: string) =>
        l10n.t(
            "Failed to connect to the remote Jupyter Server '{0}'. Verify the server is running and reachable.",
            hostName
        );
    export const remoteJupyterConnectionFailedWithoutServerWithError = (errorMessage: string) =>
        l10n.t('Connection failure. Verify the server is running and reachable. ({0}).', errorMessage);
    export const remoteJupyterConnectionFailedWithoutServerWithErrorWeb = (errorMessage: string) =>
        l10n.t(
            'Connection failure. Verify the server is running and reachable from a browser. ({0}). \nWhen connecting from vscode.dev Jupyter servers must be started with specific options to connect. \nClick [here](https://aka.ms/vscjremoteweb) for more information.',
            errorMessage
        );
    export const removeRemoteJupyterConnectionButtonText = l10n.t('Forget Connection');
    export const jupyterNotebookRemoteConnectFailedWeb = (hostName: string) =>
        l10n.t(
            'Failed to connect to remote Jupyter Server.\r\nCheck that the Jupyter Server URL can be reached from a browser.\r\n{0}. Click [here](https://aka.ms/vscjremoteweb) for more information.',
            hostName
        );
    export const packageNotInstalledWindowsLongPathNotEnabledError = (
        pythonPackageName: string,
        interpreterDisplayName: string
    ) =>
        l10n.t(
            "Support for Windows Long Path has not been enabled, hence the package {0} could not be installed into the Python Environment '{1}'.\nPlease ensure that support for Windows Long Path is enabled.\nSee [here](https://pip.pypa.io/warnings/enable-long-paths) for more information.",
            pythonPackageName,
            interpreterDisplayName
        );
    export const changeRemoteJupyterConnectionButtonText = l10n.t('Manage Connections');
    export const rawConnectionBrokenError = l10n.t('Direct kernel connection broken');
    export const jupyterServerCrashed = (exitCode: number) =>
        l10n.t('Jupyter Server crashed. Unable to connect. \r\nError code from Jupyter: {0}', exitCode.toString());
    export const jupyterKernelSpecModuleNotFound = (pythonExecFileName: string) =>
        l10n.t(
            "'Kernelspec' module not installed in the selected interpreter ({0}).\n Please re-install or update 'jupyter'.",
            pythonExecFileName
        );
    export const interruptKernelStatus = (kernelDisplayName: string) =>
        l10n.t('Interrupting Kernel {0}', kernelDisplayName);
    export const exportPythonQuickPickLabel = l10n.t('Python Script');
    export const exportHTMLQuickPickLabel = l10n.t('HTML');
    export const exportPDFQuickPickLabel = l10n.t('PDF');
    export const restartKernelAfterInterruptMessage = (displayName: string) =>
        l10n.t(
            "Interrupting the kernel '{0}' timed out. Do you want to restart the kernel instead? All variables will be lost.",
            displayName
        );
    export const documentMismatch = (fileName: string) =>
        l10n.t('Cannot run cells, duplicate documents for {0} found.', fileName);
    export const jupyterGetVariablesBadResults = l10n.t('Failed to fetch variable info from the Jupyter Server.');
    l10n.t("Failure to create an 'Interactive' window. Try reinstalling the Python Extension.");
    export const jupyterGetVariablesExecutionError = (errorMessage: string) =>
        l10n.t('Failure during variable extraction: \r\n{0}', errorMessage);
    export const selectKernel = l10n.t('Change Kernel');
    export const selectDifferentKernel = l10n.t('Select a different Kernel');
    export const selectDifferentPythonInterpreter = l10n.t('Select a different Interpreter');
    export const selectInterpreterForNotebookPlaceholder = l10n.t('Select a Python interpreter for this notebook');
    export const selectInterpreterNoActiveNotebook = l10n.t('Open a Deepnote notebook first.');
    export const switchingInterpreter = l10n.t('Switching interpreter...');
    export const kernelFilterPlaceholder = l10n.t('Choose the kernels that are available in the kernel picker.');
    export const recommendedItemCategoryInQuickPick = l10n.t('Recommended');
    export const selectedKernelCategoryInQuickPick = l10n.t('Selected');
    export const createPythonEnvironmentInQuickPick = l10n.t('Create Python Environment');
    export const createPythonEnvironmentInQuickPickTooltip = l10n.t(
        'Create an isolated Python Environment per workspace folder'
    );

    export const selectDifferentJupyterInterpreter = l10n.t('Change Interpreter');
    export const pandasTooOldForViewingFormat = (currentVersion: string, requiredVersion: string) =>
        l10n.t({
            message: "Python package 'pandas' is version {0}. Version {1} or greater is required for viewing data.",
            args: [currentVersion, requiredVersion],
            comment: ["Do not translate 'pandas' as that is a Python module name"]
        });
    export const pandasRequiredForViewing = (requiredVersion: string) =>
        l10n.t({
            message: "Python package 'pandas' version {0} (or above) is required for viewing data.",
            args: [requiredVersion],
            comment: ["Do not translate 'pandas' as that is a Python module name"]
        });
    export const tooManyColumnsMessage = l10n.t(
        'Variables with over a 1000 columns may take a long time to display. Are you sure you wish to continue?'
    );
    export const tooManyColumnsYes = l10n.t('Yes');
    export const tooManyColumnsNo = l10n.t('No');
    export const tooManyColumnsDontAskAgain = l10n.t("Don't Ask Again");
    export const plotViewerTitle = l10n.t('Plots');
    export const exportPlotTitle = l10n.t('Save plot image');
    export const pdfFilter = 'PDF';
    export const pngFilter = 'PNG';
    export const svgFilter = 'SVG';
    export const exportImageFailed = (errorMessage: string) => l10n.t('Error exporting image: {0}', errorMessage);
    export const jupyterDataRateExceeded = l10n.t({
        message:
            'Cannot view variable because data rate exceeded. Please restart your server with a higher data rate limit. For example, --NotebookApp.iopub_data_rate_limit=10000000000.0',
        comment: [
            'Do not translate the text --NotebookApp.iopub_data_rate_limit=10000000000.0 as that is a command argument.'
        ]
    });
    export const addCellBelowCommandTitle = l10n.t('Add cell');
    export const debugCellCommandTitle = l10n.t('Debug Cell');
    export const debugStepOverCommandTitle = l10n.t('Step over');
    export const debugContinueCommandTitle = l10n.t('Continue');
    export const debugStopCommandTitle = l10n.t('Stop');
    export const runCurrentCellAndAddBelow = l10n.t('Run current cell and add empty cell below');
    export const jupyterDebuggerNotInstalledError = (pythonModuleName: string) =>
        l10n.t(
            'Pip module {0} is required for debugging cells. You will need to install it to debug cells.',
            pythonModuleName
        );
    export const jupyterDebuggerOutputParseError = (output: string) =>
        l10n.t(
            'Unable to parse {0} output, please log an issue with https://github.com/deepnote/vscode-deepnote',
            output
        );
    export const cellStopOnErrorMessage = l10n.t('Cell was canceled due to an error in a previous cell.');
    export const scrollToCellTitleFormatMessage = (executionCount: number) =>
        l10n.t('Go to [{0}]', executionCount.toString());
    export const instructionComments = (cellMarker: string) =>
        l10n.t(`# To add a new cell, type '{0}'\n# To add a new markdown cell, type '{0} [markdown]'\n`, cellMarker);
    export const exportButtonTitle = l10n.t('Export');
    export const exportAsQuickPickPlaceholder = l10n.t('Export As...');
    export const openExportedFileMessage = l10n.t('Would you like to open the exported file?');
    export const openExportFileYes = l10n.t('Yes');
    export const openExportFileNo = l10n.t('No');
    export const exportFailedGeneralMessage = l10n.t({
        message: `Please check the 'Jupyter' [output](command:deepnote.viewOutput) panel for further details.`,
        comment: [
            'Do not translate the text "command:deepnote.viewOutput", that is a command Id that will be used by VS Code to open the output panel'
        ]
    });
    export const exportToPDFDependencyMessage = l10n.t(
        'If you have not installed xelatex (TeX), you will need to do so before you can export to PDF. For further instructions, please see https://nbconvert.readthedocs.io/en/latest/install.html#installing-tex. \r\nTo avoid installing xelatex (TeX), you might want to try exporting to HTML and using your browser\'s "Print to PDF" feature.'
    );
    export const failedExportMessage = l10n.t('Export failed.');
    export const startingJupyterLogMessage = (pythonExec: string, cliArgs: string) =>
        l10n.t('Starting Jupyter from {0} with arguments {1}', pythonExec, cliArgs);
    export const waitingForJupyterSessionToBeIdle = l10n.t('Waiting for Jupyter Session to be idle');
    export const gettingListOfKernelsForRemoteConnection = l10n.t('Fetching Kernels');
    export const gettingListOfKernelSpecs = l10n.t('Fetching Kernel specs');
    export const startingJupyterNotebook = l10n.t('Starting Jupyter Notebook');
    export const registeringKernel = l10n.t('Registering Kernel');
    export const jupyterCommandLineReloadQuestion = l10n.t(
        'Please reload the window when changing the Jupyter command line.'
    );
    export const jupyterCommandLineReloadAnswer = l10n.t('Reload');

    export const createdNewKernel = (hostName: string, sessionId: string) =>
        l10n.t('{0}: Kernel started: {1}', hostName, sessionId);
    export const kernelInvalid = (kernelName: string) =>
        l10n.t('Kernel {0} is not usable. Check the Jupyter output tab for more information.', kernelName);

    export const removeRemoteJupyterServerEntryInQuickPick = l10n.t('Remove');

    export const loadClassFailedWithNoInternet = (widgetName: string, version: string) =>
        l10n.t(
            'Error loading {0}:{1}. Internet connection required for loading 3rd party widgets.',
            widgetName,
            version
        );
    export const useCDNForWidgetsNoInformation = l10n.t(
        'Widgets require us to download supporting files from a 3rd party website.'
    );
    export const enableCDNForWidgetsSetting = (widgetName: string, version: string) =>
        l10n.t(
            'Widgets require us to download supporting files from a 3rd party website. (Error loading {0}:{1}).',
            widgetName,
            version
        );

    export const enableCDNForWidgetsButton = l10n.t('Enable Downloads');

    export const unhandledMessage = (messageType: string, content: string) =>
        l10n.t('Unhandled kernel message from a widget: {0} : {1}', messageType, content);

    export const cdnWidgetScriptNotAccessibleWarningMessage = (widgetName: string, sources: string) =>
        l10n.t(
            "Unable to download widget '{0}' from 3rd party website {1}, due to network access. Expected behavior may be affected. Click [here](https://aka.ms/PVSCIPyWidgets) for more information.",
            widgetName,
            sources
        );
    export const widgetScriptNotFoundOnCDNWidgetMightNotWork = (widgetName: string, version: string, sources: string) =>
        l10n.t(
            "Unable to find widget '{0}' version '{1}' from configured widget sources {2}. Expected behavior may be affected. Click [here](https://aka.ms/PVSCIPyWidgets) for more information.",
            widgetName,
            version,
            sources
        );
    export const insecureSessionMessage = l10n.t(
        'Connecting over HTTP without a token may be an insecure connection. Do you want to connect to a possibly insecure server?'
    );
    export const insecureSessionDenied = l10n.t('Denied connection to insecure server.');
    export const selectKernelForEditor = l10n.t('[Select a kernel](command:_notebook.selectKernel) to run cells.');
    export const needIpykernel6 = l10n.t('Ipykernel setup required for this feature');
    export const setup = l10n.t('Setup');
    export const showDataViewerFail = l10n.t(
        'Failed to create the Data Viewer. Check the Jupyter tab of the Output window for more info.'
    );

    export const defaultNotebookName = l10n.t('default');
    export const recommendExtensionForNotebookLanguage = (extensionLink: string, language: string) =>
        l10n.t("The {0} extension is recommended for notebooks targeting the language '{1}'", extensionLink, language);
    export const kernelWasNotStarted = l10n.t('Kernel was not started. A kernel session is needed to start debugging.');
    export const noNotebookToDebug = l10n.t('No active notebook document to debug.');
    export const cantStartDebugging = l10n.t("Can't start debugging.");
    export const restartNotSupported = l10n.t('Restarting is not supported in the interactive window.');
    export const importingIpynb = l10n.t('Importing notebook file');
    export const exportingToFormat = (format: string) => l10n.t('Exporting to {0}', format);
    export const kernelCategoryForJupyterSession = l10n.t('Jupyter Session');
    export const kernelDefaultRemoteDisplayName = l10n.t('Remote');
    export const kernelCategoryForJupyterKernel = l10n.t('Jupyter Kernel');
    export const kernelCategoryForRemoteJupyterKernel = l10n.t('Jupyter Kernel');
    export const kernelCategoryForConda = l10n.t('Conda Env');
    export const kernelCategoryForCondaWithoutPython = l10n.t('Conda Env Without Python');
    export const kernelCategoryForPoetry = l10n.t('Poetry Env');
    export const kernelCategoryForPipEnv = l10n.t('Pipenv Env');
    export const kernelCategoryForPyEnv = l10n.t('PyEnv Env');
    export const kernelCategoryForGlobal = l10n.t('Global Env');
    export const kernelCategoryForVirtual = l10n.t('Virtual Env');

    export const fileSeemsToBeInterferingWithKernelStartup = (fileName: string) =>
        l10n.t(
            "The file '{0}' seems to be overriding built in modules and interfering with the startup of the kernel. Consider renaming the file and starting the kernel again.",
            fileName
        );
    export const moduleSeemsToBeInterferingWithKernelStartup = (moduleName: string) =>
        l10n.t(
            "The module '{0}' seems to be overriding built in modules and interfering with the startup of the kernel. Consider renaming the folder and starting the kernel again.",
            moduleName
        );
    export const pipCondaInstallHoverWarning = (pipOrCondaInstaller: 'pip' | 'conda', link: string) =>
        l10n.t(
            "'!{0} install' could install packages into the wrong environment. [More info]({1})",
            pipOrCondaInstaller,
            link
        );
    export const percentPipCondaInstallInsteadOfBang = (condaOrPipInstaller: 'conda' | 'pip') =>
        l10n.t({
            message: "Use '%{0} install' instead of '!{0} install'",
            args: [condaOrPipInstaller],
            comment: [
                'Do not translate the string within quotes, such as "%{0} install" and "!{0} install" as that is a Jupyter Shell Magic command'
            ]
        });
    export const replacePipCondaInstallCodeAction = (pipOrCondaInstaller: 'pip' | 'conda') =>
        l10n.t("Replace with '%{0} install'", pipOrCondaInstaller);
    export const failedToStartKernelDueToMissingModule = (moduleName: string) =>
        l10n.t(
            "The kernel failed to start due to the missing module '{0}'. Consider installing this module.",
            moduleName
        );
    export const failedToStartKernelDueToImportFailure = (pythonModuleName: string) =>
        l10n.t("The kernel failed to start as the module '{0}' could not be imported.", pythonModuleName);
    export const failedToStartKernelDueToImportFailureFromFile = (moduleName: string, fileName: string) =>
        l10n.t("The kernel failed to start as '{0}' could not be imported from '{1}'.", moduleName, fileName);
    export const failedToStartKernelDueToUnknownDllLoadFailure = l10n.t(
        'The kernel failed to start as a dll could not be loaded.'
    );
    export const failedToStartKernelDueToDllLoadFailure = (dllName: string) =>
        l10n.t("The kernel failed to start as the dll '{0}' could not be loaded.", dllName);
    export const failedToStartKernelDueToWin32APIFailure = l10n.t(
        'The kernel failed to start due to an error with the Win32api module. Consider (re) installing this module.'
    );
    export const failedToStartKernelDueToPyZmqFailure = l10n.t({
        message:
            "The kernel failed to start due to an error with the 'pyzmq' module. Consider re-installing this module.",
        comment: ['Do not translate the string "pyzmq" as that is a Python module.']
    });
    export const failedToStartKernelDueToOldIPython = l10n.t(
        'The kernel failed to start due to an outdated version of IPython. Consider updating this module to the latest version.'
    );
    export const failedToStartKernelDueToOldIPyKernel = l10n.t(
        'The kernel failed to start due to an outdated version of IPyKernel. Consider updating this module to the latest version.'
    );
    export const failedToStartKernelDueToMissingPythonEnv = (pythonEnvName: string) =>
        l10n.t(
            `The kernel failed to start as the Python Environment '{0}' is no longer available. Consider selecting another kernel or refreshing the list of Python Environments.`,
            pythonEnvName
        );
    export const matplotlibWidgetInsteadOfOther = l10n.t("'%matplotlib' widget works best inside of VS Code");
    export const matplotlibWidgetCodeActionTitle = l10n.t('More info');
    export const allowExtensionToUseJupyterKernelApi = (extensionLink: string, prompt: string) =>
        l10n.t(
            "Do you want to give the extension '{0}' access to the Jupyter Kernels? Clicking '{1}' would allow this extension to execute code against the Jupyter Kernels.",
            extensionLink,
            prompt
        );
    export const thanksForUsingJupyterKernelApiPleaseRegisterWithUs = (extension: string) =>
        l10n.t(
            'Thank you for trying the Jupyter API. Please file an issue on our repo to allow the extension {0} to use this API in production. This would prevent us from breaking your extension when updating the API (as it is still a work in progress).',
            extension
        );
    export const activatingPythonEnvironment = (pythonEnvName: string) =>
        l10n.t("Activating Python Environment '{0}'", pythonEnvName);
    export const runningKernelStartupHooksFor = (extensionIdOrName: string) =>
        l10n.t("Running Kernel startup hooks in '{0}'", extensionIdOrName);

    export const cellAtFormat = (filePath: string, lineNumber: number) => l10n.t('{0} Cell {1}', filePath, lineNumber);

    export const jupyterServerConsoleOutputChannel = l10n.t(`Deepnote Server Console`);

    export const kernelConsoleOutputChannel = (kernelName: string) => l10n.t(`{0} Kernel Console Output`, kernelName);
    export const webNotSupported = l10n.t(`Operation not supported in web version of Jupyter Extension.`);
    export const failedToInstallPythonExtension = l10n.t(`Failed to install the Python Extension.`);
    export const filesPossiblyOverridingPythonModulesMayHavePreventedKernelFromStarting = (files: string) =>
        l10n.t(
            'Some of the following files found in the working directory may have prevented the Kernel from starting. Consider renaming them.',
            files
        );
    export const listOfFilesWithLinksThatMightNeedToBeRenamed = (files: string) =>
        l10n.t('File(s): {0} might need to be renamed.', files);
    export const failedToGetVersionOfPandas = l10n.t('Failed to get version of Pandas to use the Data Viewer.');
    export const failedToInstallPandas = l10n.t('Failed to install Pandas to use the Data Viewer.');
    export const localKernelSpecs = l10n.t('Jupyter Kernel...');

    export const localPythonEnvironments = l10n.t('Python Environments...');
    export const quickPickTitleForSelectionOfJupyterServer = l10n.t('Select a Jupyter Server');
    export const UserJupyterServerUrlProviderDisplayName = l10n.t('Existing Jupyter Server...');
    export const UserJupyterServerUrlProviderDetail = l10n.t('Connect to an existing Jupyter Server');
    export const kernelPickerSelectKernelTitle = l10n.t('Select Kernel');
    export const kernelPickerSelectLocalKernelSpecTitle = l10n.t('Select a Jupyter Kernel');
    export const quickPickSelectPythonEnvironmentTitle = l10n.t('Select a Python Environment');
    export const kernelPickerSelectKernelFromRemoteTitle = (kernelProvider: string) =>
        l10n.t('Select a Kernel from {0}', kernelProvider);
    export const kernelPickerSelectKernelFromRemoteTitleWithoutName = l10n.t('Select a Jupyter Kernel');
    export const installPythonExtensionViaKernelPickerTitle = l10n.t('Install Python Extension');
    export const installPythonExtensionViaKernelPickerToolTip = l10n.t(
        'Python Extension is required to detect and use Python environments for the execution of code cells.'
    );
    export const installPythonQuickPickTitle = l10n.t('Install Python');
    export const installPythonQuickPickToolTip = l10n.t(
        'Python Environments not detected. Upon installation reload VS Code or refresh the list of Kernels.'
    );
    export const failedToFetchKernelSpecsRemoteErrorMessageForQuickPickLabel = l10n.t({
        message: '$(error) Unable to connect to the remote server',
        comment: 'Do not translate the string $(error) as that is a VS Code icon.'
    });
    export const failedToFetchKernelSpecsRemoteErrorMessageForQuickPickDetail = l10n.t(
        'Ensure the server is running and reachable.'
    );
    export const dataViewerDeprecationMessage = l10n.t(
        'The built-in data viewer will be deprecated soon. Please install other data viewing extensions to keep the ability to inspect data.'
    );
    export const dataViewerDeprecationRecommendationActionMessage = l10n.t('See Recommended Extensions');
    export const dataViewerExtensionRequired = l10n.t(
        'A Data Viewer Extension is required to view data frames. Click Yes to see recommended extensions.'
    );
    export const selectExternalDataViewer = l10n.t('Select DataFrame Viewer');
    export const deepnoteBlocksRequireDeepnoteNotebook = l10n.t(
        'Deepnote blocks can only be added to Deepnote notebooks.'
    );
}
export namespace WebViews {
    export const collapseSingle = l10n.t('Collapse');
    export const expandSingle = l10n.t('Expand');
    export const noRowsInDataViewer = l10n.t('No rows match current filter');
    export const sliceIndexError = l10n.t({
        message: 'Index {0} out of range for axis {1} with {2} elements',
        comment: ['Do not translate the strings {0}, {1} and {2} as they are variable names and will be replaced later']
    });
    export const sliceMismatchedAxesError = l10n.t({
        message: 'Expected {0} axes, got {1} in slice expression',
        comment: ['Do not translate the strings {0} and {2} as they are variable names and will be replaced later']
    });
    export const fetchingDataViewer = l10n.t('Fetching data ...');
    export const dataViewerHideFilters = l10n.t('Hide filters');
    export const dataViewerShowFilters = l10n.t('Show filters');
    export const refreshDataViewer = l10n.t('Refresh data viewer');
    export const sliceSummaryTitle = l10n.t('SLICING');
    export const sliceData = l10n.t('Slice Data');
    export const sliceSubmitButton = l10n.t('Apply');
    export const sliceDropdownAxisLabel = l10n.t('Axis');
    export const sliceDropdownIndexLabel = l10n.t('Index');
    export const variableExplorerNameColumn = l10n.t('Name');
    export const variableExplorerTypeColumn = l10n.t('Type');
    export const variableExplorerCountColumn = l10n.t('Size');
    export const variableExplorerValueColumn = l10n.t('Value');
    export const collapseVariableExplorerLabel = l10n.t('Variables');
    export const variableLoadingValue = l10n.t('Loading...');
    export const showDataExplorerTooltip = l10n.t('Show variable snapshot in data viewer');
    export const noRowsInVariableExplorer = l10n.t('No variables defined');
    export const loadingRowsInVariableExplorer = l10n.t('Loading variables');
    export const previousPlot = l10n.t('Previous');
    export const nextPlot = l10n.t('Next');
    export const panPlot = l10n.t('Pan');
    export const zoomInPlot = l10n.t('Zoom in');
    export const zoomOutPlot = l10n.t('Zoom out');
    export const exportPlot = l10n.t('Export to different formats');
    export const deletePlot = l10n.t('Remove');
    export const selectedImageListLabel = l10n.t('Selected Image');
    export const selectedImageLabel = l10n.t('Image');
    export const errorOutputExceedsLinkToOpenFormatString = l10n.t({
        message:
            'Output exceeds the <a href={0}>size limit</a>. Open the full output data <a href={1}>in a text editor</a>',
        comment: [
            'Do not translate the the Hyperlink text "<a href={0}>size limit</a>" and "<a href={1}>in a text editor</a>". However the text inside those tags can be translated'
        ]
    });
    export const dvDeprecationWarning = l10n.t(
        'The built-in data viewer will be deprecated and no longer usable starting with Visual Studio Code 1.92. Please <a href="command:workbench.extensions.search?%22@tag:jupyterVariableViewers%22">install other data viewing extensions</a> to continue inspecting data'
    );
    export const dataframeRowsColumns = l10n.t('{0} rows, {1} columns');
    export const dataframePerPage = l10n.t('/ page');
    export const dataframePreviousPage = l10n.t('Previous page');
    export const dataframeNextPage = l10n.t('Next page');
    export const dataframePageOf = l10n.t('Page {0} of {1}');
    export const dataframeCopyTable = l10n.t('Copy table');
    export const dataframeExportTable = l10n.t('Export table');
}

export namespace SqlReturnVariableType {
    export const dataframeLabel = l10n.t('DataFrame');
    export const queryPreviewLabel = l10n.t('Query preview');
    export const statusBarText = (label: string) => l10n.t('Return: {0}', label);
    export const statusBarTooltip = l10n.t(
        'What this SQL block assigns to its variable.\nDataFrame runs the query and materializes the full result.\nQuery preview keeps a lazy reference to the query (with a 100-row preview) that later SQL blocks can query directly, so they are chained into a single query.\nClick to change'
    );
    export const dataframeDetail = l10n.t('Run the query and store the full result as a pandas DataFrame');
    export const queryPreviewDetail = l10n.t(
        'Keep a lazy reference to the query so later SQL blocks can chain onto it (100-row preview)'
    );
    export const currentlySelected = l10n.t('Currently selected');
    export const pickerPlaceholder = l10n.t('Select what this SQL block returns');
    export const changeCommandTitle = l10n.t('Change Return Type');
    export const updateFailed = l10n.t('Failed to update the SQL return type');
}

export namespace Integrations {
    export const title = l10n.t('Deepnote Integrations');
    export const noIntegrationsFound = l10n.t('No integrations found in this project.');
    export const connected = l10n.t('Connected');
    export const configuredInFile = l10n.t('Configured in file');
    export const notConfigured = l10n.t('Not Configured');
    export const configure = l10n.t('Configure');
    export const reconfigure = l10n.t('Reconfigure');
    export const reset = l10n.t('Reset');
    export const signOut = l10n.t('Sign out');
    export const deleteIntegration = l10n.t('Delete');
    export const confirmResetTitle = l10n.t('Confirm Reset');
    export const confirmResetMessage = l10n.t('Are you sure you want to reset this integration configuration?');
    export const confirmResetDetails = l10n.t('This will remove the stored credentials. You can reconfigure it later.');
    export const confirmDeleteTitle = l10n.t('Confirm Delete');
    export const confirmDeleteMessage = l10n.t('Are you sure you want to permanently delete this integration?');
    export const confirmDeleteDetails = l10n.t(
        'This will permanently remove the integration from your project. This action cannot be undone.'
    );
    export const configureTitle = l10n.t('Configure Integration: {0}');
    export const cancel = l10n.t('Cancel');
    export const save = l10n.t('Save');
    export const addNewIntegration = l10n.t('Add New Integration');
    export const addExistingIntegration = l10n.t('Add Existing Integration');
    export const addExistingIntegrationScanning = l10n.t('Looking for integrations in other projects...');
    export const snapshotIntegrationsUnsupported = l10n.t(
        'Integrations cannot be managed from a snapshot file. Open the project notebook and try again.'
    );
    export const switchIntegrationSnapshotUnsupported = l10n.t(
        'The integration of a snapshot cannot be changed. Open the project notebook and try again.'
    );
    export const commandNotebookClosed = l10n.t(
        'The notebook this was run for is no longer open. Open it again and retry.'
    );
    export const addExistingIntegrationPlaceholder = l10n.t(
        'Select an integration configured in another project of this workspace'
    );
    export const addExistingIntegrationNoneAvailable = l10n.t(
        'No integrations from other projects in this workspace are available to add. Integrations configured only in .deepnote.env.yaml already apply to every project under it.'
    );
    export const addExistingIntegrationConflictsSkipped = (count: number) =>
        l10n.t(
            '{0} integration(s) were skipped because another project declares them with a different type than the stored configuration.',
            count
        );
    export const addExistingIntegrationSucceeded = (integrationName: string) =>
        l10n.t('Added integration "{0}" to this project.', integrationName);
    export const addExistingIntegrationFailed = l10n.t(
        'Failed to add the integration to the notebook file. Please try again.'
    );
    export const addExistingIntegrationUsedIn = (projectNames: string) => l10n.t('Used in: {0}', projectNames);
    export const integrationUnlinked = (projectNames: string) =>
        l10n.t(
            'Removed from this project. Its credentials were kept because other projects still use them: {0}',
            projectNames
        );
    export const integrationSavedShared = (projectNames: string) =>
        l10n.t(
            'Configuration saved successfully. These credentials are shared, so this also changed them for: {0}',
            projectNames
        );
    export const integrationResetShared = (projectNames: string) =>
        l10n.t(
            'Configuration reset successfully. These credentials were shared, so this also removed them from: {0}',
            projectNames
        );
    export const integrationSignedOutShared = (projectNames: string) =>
        l10n.t('Signed out. This sign-in was shared, so this also signed out: {0}', projectNames);
    export const database = l10n.t('Database');
    export const dataWarehousesLakes = l10n.t('Data Warehouses & Lakes');
    export const databases = l10n.t('Databases');
    export const requiredField = l10n.t('*');
    export const optionalField = l10n.t('(optional)');
    export const unnamedIntegration = (id: string) => l10n.t('Unnamed Integration ({0})', id);
    export const defaultName = (type: string) => l10n.t('My {0} integration', type);
    export const unsupportedIntegrationType = (type: string) => l10n.t('Unsupported integration type: {0}', type);

    /**
     * The one place integration type labels are written down.
     * `l10n.t` extracts literal arguments only, so these stay literal.
     */
    export const typeLabels = {
        'integrationType.alloydb': l10n.t('Google AlloyDB'),
        'integrationType.athena': l10n.t('Amazon Athena'),
        'integrationType.big-query': l10n.t('Google BigQuery'),
        'integrationType.clickhouse': l10n.t('ClickHouse'),
        'integrationType.cloud-sql': l10n.t('Google Cloud SQL'),
        'integrationType.databricks': l10n.t('Databricks'),
        'integrationType.dremio': l10n.t('Dremio'),
        'integrationType.mariadb': l10n.t('MariaDB'),
        'integrationType.materialize': l10n.t('Materialize'),
        'integrationType.mindsdb': l10n.t('MindsDB'),
        'integrationType.mongodb': l10n.t('MongoDB'),
        'integrationType.mysql': l10n.t('MySQL'),
        'integrationType.pgsql': l10n.t('PostgreSQL'),
        'integrationType.redshift': l10n.t('Amazon Redshift'),
        'integrationType.snowflake': l10n.t('Snowflake'),
        'integrationType.spanner': l10n.t('Google Spanner'),
        'integrationType.sql-server': l10n.t('Microsoft SQL Server'),
        'integrationType.trino': l10n.t('Trino')
    } satisfies Record<IntegrationTypeLabelKey, string>;

    export const typeLabel = (type: ConfigurableDatabaseIntegrationType) => typeLabels[integrationTypeLabelKey(type)];

    // PostgreSQL form strings
    export const postgresNameLabel = l10n.t('Name (optional)');
    export const postgresNamePlaceholder = l10n.t('My PostgreSQL Database');
    export const postgresHostLabel = l10n.t('Host');
    export const postgresHostPlaceholder = l10n.t('localhost');
    export const postgresPortLabel = l10n.t('Port');
    export const postgresPortPlaceholder = l10n.t('5432');
    export const postgresDatabaseLabel = l10n.t('Database');
    export const postgresDatabasePlaceholder = l10n.t('mydb');
    export const postgresUsernameLabel = l10n.t('Username');
    export const postgresUsernamePlaceholder = l10n.t('postgres');
    export const postgresPasswordLabel = l10n.t('Password');
    export const postgresPasswordPlaceholder = l10n.t('••••••••');
    export const postgresSslLabel = l10n.t('Use SSL');

    // BigQuery form strings
    export const bigQueryNameLabel = l10n.t('Name (optional)');
    export const bigQueryNamePlaceholder = l10n.t('My BigQuery Project');
    export const bigQueryProjectIdLabel = l10n.t('Project ID');
    export const bigQueryProjectIdPlaceholder = l10n.t('my-project-id');
    export const bigQueryCredentialsLabel = l10n.t('Service Account Credentials (JSON)');
    export const bigQueryCredentialsPlaceholder = l10n.t('{"type": "service_account", ...}');
    export const bigQueryCredentialsRequired = l10n.t('Credentials are required');
    export const bigQueryInvalidJson = (message: string) => l10n.t('Invalid JSON: {0}', message);

    // BigQuery federated-auth form strings (M4)
    export const bigQueryAuthMethodLabel = l10n.t('Authentication method');
    export const bigQueryAuthMethodServiceAccount = l10n.t('Service account');
    export const bigQueryAuthMethodGoogleOauth = l10n.t('Google OAuth');
    export const bigQueryProjectLabel = l10n.t('Google Project ID');
    export const bigQueryProjectPlaceholder = l10n.t('my-dev-project');
    export const bigQueryClientIdLabel = l10n.t('Client ID');
    export const bigQueryClientIdPlaceholder = l10n.t('1234567890-abcdefg.apps.googleusercontent.com');
    export const bigQueryClientSecretLabel = l10n.t('Client Secret');
    export const bigQueryClientSecretPlaceholder = l10n.t('XyZ123AbCdEfGhI');

    // Federated-auth integration management strings (M4)
    export const authenticate = l10n.t('Authenticate with Google');
    export const reauthenticate = l10n.t('Re-authenticate with Google');
    export const tokenStatusAuthenticated = l10n.t('Authenticated');
    export const tokenStatusDisconnected = l10n.t('Not authenticated');
    export const authenticating = (integrationName: string) => l10n.t('Authenticating {0}...', integrationName);
    export const authenticationSucceeded = (integrationName: string) => l10n.t('Authenticated {0}', integrationName);
    export const authenticationFailed = (errorMessage: string) => l10n.t('Authentication failed: {0}', errorMessage);
    export const bigQueryNotAuthenticated = (integrationName: string) =>
        l10n.t(
            'BigQuery integration "{0}" is not authenticated. Click Authenticate with Google in Manage Integrations to sign in.',
            integrationName
        );
    export const federatedAuthNotSupportedInWeb = l10n.t(
        'Federated authentication is not supported in the web extension. Open the workspace in desktop VS Code to authenticate.'
    );
    export const federatedAuthIntegrationNotConfiguredForOAuth = (integrationName: string) =>
        l10n.t('Integration "{0}" is not configured for Google OAuth authentication.', integrationName);
    export const federatedAuthIntegrationNotFound = (integrationId: string) =>
        l10n.t('Integration "{0}" was not found.', integrationId);
    export const federatedAuthOAuthClientMisconfigured = l10n.t(
        'The OAuth client is misconfigured. Verify the client ID and client secret in the integration settings.'
    );

    // Snowflake form strings
    export const snowflakeNameLabel = l10n.t('Name (optional)');
    export const snowflakeNamePlaceholder = l10n.t('My Snowflake Database');
    export const snowflakeAccountLabel = l10n.t('Account name');
    export const snowflakeAccountPlaceholder = l10n.t('ptb34938.us-east-1');
    export const snowflakeAuthMethodLabel = l10n.t('Authentication');
    export const snowflakeAuthMethodSubLabel = l10n.t('Method');
    export const snowflakeAuthMethodUsernamePassword = l10n.t('Username & password');
    export const snowflakeAuthMethodKeyPair = l10n.t('Key-pair (service account)');
    export const snowflakeUnsupportedAuthMethod = l10n.t(
        'This Snowflake integration uses an authentication method that is not supported in VS Code. You can view the integration details but cannot edit or use it.'
    );
    export const snowflakeUsernameLabel = l10n.t('Username');
    export const snowflakeUsernamePlaceholder = l10n.t('user');
    export const snowflakePasswordLabel = l10n.t('Password');
    export const snowflakePasswordPlaceholder = l10n.t('••••••••');
    export const snowflakeServiceAccountUsernameLabel = l10n.t('Service Account Username');
    export const snowflakeServiceAccountUsernameHelp = l10n.t(
        'The username of the service account that will be used to connect to Snowflake'
    );
    export const snowflakePrivateKeyLabel = l10n.t('Private Key');
    export const snowflakePrivateKeyHelp = l10n.t(
        'The private key in PEM format. Make sure to include the entire key, including BEGIN and END markers.'
    );
    export const snowflakePrivateKeyPlaceholder = l10n.t("Begins with '-----BEGIN PRIVATE KEY-----'");
    export const snowflakePrivateKeyPassphraseLabel = l10n.t('Private Key Passphrase (optional)');
    export const snowflakePrivateKeyPassphraseHelp = l10n.t(
        'If the private key is encrypted, provide the passphrase to decrypt it.'
    );
    export const snowflakePrivateKeyPassphrasePlaceholder = l10n.t('');
    export const snowflakeDatabaseLabel = l10n.t('Database (optional)');
    export const snowflakeDatabasePlaceholder = l10n.t('');
    export const snowflakeRoleLabel = l10n.t('Role (optional)');
    export const snowflakeRolePlaceholder = l10n.t('');
    export const snowflakeWarehouseLabel = l10n.t('Warehouse (optional)');
    export const snowflakeWarehousePlaceholder = l10n.t('');

    // MySQL form strings
    export const mySQLNameLabel = l10n.t('Name (optional)');
    export const mySQLNamePlaceholder = l10n.t('My MySQL Database');
    export const mySQLHostLabel = l10n.t('Host');
    export const mySQLHostPlaceholder = l10n.t('localhost');
    export const mySQLPortLabel = l10n.t('Port');
    export const mySQLDatabaseLabel = l10n.t('Database');
    export const mySQLDatabasePlaceholder = l10n.t('my_database');
    export const mySQLUsernameLabel = l10n.t('Username');
    export const mySQLUsernamePlaceholder = l10n.t('username');
    export const mySQLPasswordLabel = l10n.t('Password');
    export const mySQLPasswordPlaceholder = l10n.t('••••••••');

    // MariaDB form strings
    export const mariaDBNameLabel = l10n.t('Name (optional)');
    export const mariaDBNamePlaceholder = l10n.t('My MariaDB Database');
    export const mariaDBHostLabel = l10n.t('Host');
    export const mariaDBHostPlaceholder = l10n.t('localhost');
    export const mariaDBPortLabel = l10n.t('Port');
    export const mariaDBDatabaseLabel = l10n.t('Database');
    export const mariaDBDatabasePlaceholder = l10n.t('my_database');
    export const mariaDBUsernameLabel = l10n.t('Username');
    export const mariaDBUsernamePlaceholder = l10n.t('username');
    export const mariaDBPasswordLabel = l10n.t('Password');
    export const mariaDBPasswordPlaceholder = l10n.t('••••••••');

    // Athena form strings
    export const athenaNameLabel = l10n.t('Name (optional)');
    export const athenaNamePlaceholder = l10n.t('My Athena Database');
    export const athenaAccessKeyIdLabel = l10n.t('AWS Access Key ID');
    export const athenaAccessKeyIdPlaceholder = l10n.t('AKIAIOSFODNN7EXAMPLE');
    export const athenaSecretAccessKeyLabel = l10n.t('AWS Secret Access Key');
    export const athenaSecretAccessKeyPlaceholder = l10n.t('••••••••');
    export const athenaRegionLabel = l10n.t('AWS Region');
    export const athenaRegionPlaceholder = l10n.t('us-east-1');
    export const athenaS3OutputPathLabel = l10n.t('S3 Output Path');
    export const athenaS3OutputPathPlaceholder = l10n.t('s3://my-bucket/path/');
    export const athenaWorkgroupLabel = l10n.t('Workgroup (optional)');
    export const athenaWorkgroupPlaceholder = l10n.t('primary');

    // Databricks form strings
    export const databricksNameLabel = l10n.t('Name (optional)');
    export const databricksNamePlaceholder = l10n.t('My Databricks Workspace');
    export const databricksHostLabel = l10n.t('Server Hostname');
    export const databricksHostPlaceholder = l10n.t('dbc-1234abcd-5678.cloud.databricks.com');
    export const databricksHttpPathLabel = l10n.t('HTTP Path');
    export const databricksHttpPathPlaceholder = l10n.t('/sql/1.0/warehouses/abc123');
    export const databricksTokenLabel = l10n.t('Access Token');
    export const databricksTokenPlaceholder = l10n.t('••••••••');
    export const databricksPortLabel = l10n.t('Port');
    export const databricksCatalogLabel = l10n.t('Catalog (optional)');
    export const databricksCatalogPlaceholder = l10n.t('main');
    export const databricksSchemaLabel = l10n.t('Schema (optional)');
    export const databricksSchemaPlaceholder = l10n.t('default');

    // Dremio form strings
    export const dremioNameLabel = l10n.t('Name (optional)');
    export const dremioNamePlaceholder = l10n.t('My Dremio Instance');
    export const dremioHostLabel = l10n.t('Host');
    export const dremioHostPlaceholder = l10n.t('dremio.example.com');
    export const dremioPortLabel = l10n.t('Port');
    export const dremioSchemaLabel = l10n.t('Schema');
    export const dremioSchemaPlaceholder = l10n.t('my_schema');
    export const dremioTokenLabel = l10n.t('Personal Access Token');
    export const dremioTokenPlaceholder = l10n.t('••••••••');

    // MongoDB form strings
    export const mongoDBNameLabel = l10n.t('Name (optional)');
    export const mongoDBNamePlaceholder = l10n.t('My MongoDB Database');
    export const mongoDBConnectionStringLabel = l10n.t('Connection String');
    export const mongoDBConnectionStringPlaceholder = l10n.t('mongodb://username:password@host:port/database');
    export const mongoDBConnectionStringHelp = l10n.t(
        'Enter your MongoDB connection string. Example: mongodb://user:pass@host:27017/mydb or mongodb+srv://user:pass@cluster.mongodb.net/mydb'
    );
    export const mongoDBOptionalFieldsNote = l10n.t(
        'The following fields are optional and redundant with the connection string. They create environment variables for use in your code.'
    );
    export const mongoDBRawConnectionStringLabel = l10n.t('Raw Connection String (optional)');
    export const mongoDBPrefixLabel = l10n.t('Prefix (optional)');
    export const mongoDBHostLabel = l10n.t('Host (optional)');
    export const mongoDBPortLabel = l10n.t('Port (optional)');
    export const mongoDBUserLabel = l10n.t('User (optional)');
    export const mongoDBPasswordLabel = l10n.t('Password (optional)');
    export const mongoDBDatabaseLabel = l10n.t('Database (optional)');
    export const mongoDBOptionsLabel = l10n.t('Options (optional)');

    // Redshift form strings
    export const redshiftNameLabel = l10n.t('Name (optional)');
    export const redshiftNamePlaceholder = l10n.t('My Redshift Cluster');
    export const redshiftAuthMethodLabel = l10n.t('Authentication Method');
    export const redshiftAuthMethodUsernamePassword = l10n.t('Username and Password');
    export const redshiftAuthMethodIndividualCredentials = l10n.t('Individual Credentials (IAM)');
    export const redshiftAuthMethodHelp = l10n.t(
        'Individual Credentials uses your AWS credentials configured in the environment.'
    );
    export const redshiftHostLabel = l10n.t('Cluster Endpoint');
    export const redshiftHostPlaceholder = l10n.t('my-cluster.abc123.us-east-1.redshift.amazonaws.com');
    export const redshiftPortLabel = l10n.t('Port');
    export const redshiftDatabaseLabel = l10n.t('Database');
    export const redshiftDatabasePlaceholder = l10n.t('dev');
    export const redshiftUsernameLabel = l10n.t('Username');
    export const redshiftUsernamePlaceholder = l10n.t('admin');
    export const redshiftPasswordLabel = l10n.t('Password');
    export const redshiftPasswordPlaceholder = l10n.t('••••••••');

    // Spanner form strings
    export const spannerNameLabel = l10n.t('Name (optional)');
    export const spannerNamePlaceholder = l10n.t('My Spanner Database');
    export const spannerInstanceLabel = l10n.t('Instance ID');
    export const spannerInstancePlaceholder = l10n.t('my-instance');
    export const spannerDatabaseLabel = l10n.t('Database');
    export const spannerDatabasePlaceholder = l10n.t('my-database');
    export const spannerServiceAccountLabel = l10n.t('Service Account JSON');
    export const spannerServiceAccountPlaceholder = l10n.t(
        '{\n  "type": "service_account",\n  "project_id": "...",\n  ...\n}'
    );
    export const spannerServiceAccountHelp = l10n.t(
        'Paste the contents of your Google Cloud service account JSON key file.'
    );
    export const spannerServiceAccountInvalidJson = l10n.t('Invalid JSON format');
    export const spannerServiceAccountRequired = l10n.t('Service account is required');
    export const spannerDataBoostLabel = l10n.t('Enable Data Boost');
    export const spannerDataBoostHelp = l10n.t(
        'Data Boost provides independent compute resources for analytics queries.'
    );

    // Cloud SQL form strings
    export const cloudSqlNameLabel = l10n.t('Name (optional)');
    export const cloudSqlNamePlaceholder = l10n.t('My Cloud SQL Database');
    export const cloudSqlServiceAccountLabel = l10n.t('Service Account JSON');
    export const cloudSqlServiceAccountPlaceholder = l10n.t(
        '{\n  "type": "service_account",\n  "project_id": "...",\n  ...\n}'
    );
    export const cloudSqlServiceAccountHelp = l10n.t(
        'Paste the contents of your Google Cloud service account JSON key file.'
    );
    export const cloudSqlServiceAccountInvalidJson = l10n.t('Invalid JSON format');
    export const cloudSqlServiceAccountRequired = l10n.t('Service account is required');

    // AlloyDB form strings
    export const alloyDBNameLabel = l10n.t('Name (optional)');
    export const alloyDBNamePlaceholder = l10n.t('My AlloyDB Database');
    export const alloyDBHostLabel = l10n.t('Host');
    export const alloyDBHostPlaceholder = l10n.t('localhost');
    export const alloyDBPortLabel = l10n.t('Port');
    export const alloyDBDatabaseLabel = l10n.t('Database');
    export const alloyDBDatabasePlaceholder = l10n.t('my_database');
    export const alloyDBUsernameLabel = l10n.t('Username');
    export const alloyDBUsernamePlaceholder = l10n.t('username');
    export const alloyDBPasswordLabel = l10n.t('Password');
    export const alloyDBPasswordPlaceholder = l10n.t('••••••••');

    // ClickHouse form strings
    export const clickHouseNameLabel = l10n.t('Name (optional)');
    export const clickHouseNamePlaceholder = l10n.t('My ClickHouse Database');
    export const clickHouseHostLabel = l10n.t('Host');
    export const clickHouseHostPlaceholder = l10n.t('localhost');
    export const clickHousePortLabel = l10n.t('Port');
    export const clickHouseDatabaseLabel = l10n.t('Database');
    export const clickHouseDatabasePlaceholder = l10n.t('my_database');
    export const clickHouseUsernameLabel = l10n.t('Username');
    export const clickHouseUsernamePlaceholder = l10n.t('username');
    export const clickHousePasswordLabel = l10n.t('Password');
    export const clickHousePasswordPlaceholder = l10n.t('••••••••');

    // Materialize form strings
    export const materializeNameLabel = l10n.t('Name (optional)');
    export const materializeNamePlaceholder = l10n.t('My Materialize Database');
    export const materializeHostLabel = l10n.t('Host');
    export const materializeHostPlaceholder = l10n.t('localhost');
    export const materializePortLabel = l10n.t('Port');
    export const materializeDatabaseLabel = l10n.t('Database');
    export const materializeDatabasePlaceholder = l10n.t('my_database');
    export const materializeClusterLabel = l10n.t('Cluster');
    export const materializeClusterPlaceholder = l10n.t('quickstart');
    export const materializeUsernameLabel = l10n.t('Username');
    export const materializeUsernamePlaceholder = l10n.t('username');
    export const materializePasswordLabel = l10n.t('Password');
    export const materializePasswordPlaceholder = l10n.t('••••••••');

    // MindsDB form strings
    export const mindsDBNameLabel = l10n.t('Name (optional)');
    export const mindsDBNamePlaceholder = l10n.t('My MindsDB Database');
    export const mindsDBHostLabel = l10n.t('Host');
    export const mindsDBHostPlaceholder = l10n.t('localhost');
    export const mindsDBPortLabel = l10n.t('Port');
    export const mindsDBDatabaseLabel = l10n.t('Database');
    export const mindsDBDatabasePlaceholder = l10n.t('my_database');
    export const mindsDBUsernameLabel = l10n.t('Username');
    export const mindsDBUsernamePlaceholder = l10n.t('username');
    export const mindsDBPasswordLabel = l10n.t('Password');
    export const mindsDBPasswordPlaceholder = l10n.t('••••••••');

    // SQL Server form strings
    export const sqlServerNameLabel = l10n.t('Name (optional)');
    export const sqlServerNamePlaceholder = l10n.t('My SQL Server Database');
    export const sqlServerHostLabel = l10n.t('Host');
    export const sqlServerHostPlaceholder = l10n.t('localhost');
    export const sqlServerPortLabel = l10n.t('Port');
    export const sqlServerDatabaseLabel = l10n.t('Database');
    export const sqlServerDatabasePlaceholder = l10n.t('my_database');
    export const sqlServerUsernameLabel = l10n.t('Username');
    export const sqlServerUsernamePlaceholder = l10n.t('username');
    export const sqlServerPasswordLabel = l10n.t('Password');
    export const sqlServerPasswordPlaceholder = l10n.t('••••••••');

    // Trino form strings
    export const trinoNameLabel = l10n.t('Name (optional)');
    export const trinoNamePlaceholder = l10n.t('My Trino Database');
    export const trinoHostLabel = l10n.t('Host');
    export const trinoHostPlaceholder = l10n.t('localhost');
    export const trinoPortLabel = l10n.t('Port');
    export const trinoDatabaseLabel = l10n.t('Database');
    export const trinoDatabasePlaceholder = l10n.t('my_database');
    export const trinoUsernameLabel = l10n.t('Username');
    export const trinoUsernamePlaceholder = l10n.t('username');
    export const trinoPasswordLabel = l10n.t('Password');
    export const trinoPasswordPlaceholder = l10n.t('••••••••');

    // SSH options strings
    export const sshEnabled = l10n.t('Enable SSH Tunnel');
    export const sshHost = l10n.t('SSH Host');
    export const sshHostPlaceholder = l10n.t('ssh.example.com');
    export const sshPort = l10n.t('SSH Port');
    export const sshUser = l10n.t('SSH User');
    export const sshUserPlaceholder = l10n.t('ubuntu');

    // SSL/CA certificate strings
    export const sslEnabled = l10n.t('Enable SSL');
    export const caCertificateName = l10n.t('CA Certificate Name');
    export const caCertificateNamePlaceholder = l10n.t('my-ca-certificate');
    export const caCertificateText = l10n.t('CA Certificate (PEM)');
    export const caCertificateTextPlaceholder = l10n.t('-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----');
}

export namespace DeepnoteCloud {
    export const apiTokenPrompt = l10n.t(
        'Enter your Deepnote API token. Create one in Deepnote under Workspace > Settings & members > Security > API keys.'
    );
    export const apiTokenPlaceholder = l10n.t('Deepnote API token');
    export const apiTokenInvalidCharacters = l10n.t('The token can only contain the characters A–Z, a–z, 0–9 and _');
    export const envApiTokenInvalidCharacters = l10n.t(
        'DEEPNOTE_TOKEN in .env can only contain the characters A–Z, a–z, 0–9 and _'
    );
    export const checkingApiToken = l10n.t('Checking the Deepnote API token…');
    export const apiTokenRejected = l10n.t('Deepnote rejected this API token.');
    export const apiTokenCheckFailed = (message: string) =>
        l10n.t('Could not check the API token with Deepnote: {0}', message);
    export const apiTokenSaved = l10n.t('Deepnote API token saved.');
    export const apiTokenSavedForWorkspace = (workspaceName: string) =>
        l10n.t('Signed in to the Deepnote workspace "{0}". Token saved.', workspaceName);
    export const apiTokenOverriddenByEnv = (envPath: string) =>
        l10n.t(
            'Deepnote API token saved, but {0} sets DEEPNOTE_TOKEN, and that token is used for this folder.',
            envPath
        );
    export const apiTokenStoreFailed = (message: string) =>
        l10n.t('Could not save the Deepnote API token: {0}', message);
    export const apiTokenCleared = l10n.t('Deepnote API token removed.');
    export const apiTokenClearFailed = l10n.t('Could not remove the Deepnote API token.');
    export const apiTokenStillInEnv = (envPath: string) =>
        l10n.t('{0} still sets DEEPNOTE_TOKEN for this folder. Edit that file to remove it.', envPath);
    export const noApiTokenFound = l10n.t('No Deepnote API token is saved.');
    export const openFolderFirst = l10n.t('Open a folder to set the Deepnote API token for.');
    export const localFilesOnly = l10n.t('Deepnote Cloud sync and publishing work with local files only.');
    export const workspaceNotTrusted = l10n.t(
        'Deepnote Cloud features need a trusted workspace. Trust this workspace, then try again.'
    );
    export const apiTokenRejectedForRequest = l10n.t('Deepnote rejected the API token. Set a new one and try again.');
    export const setApiToken = l10n.t('Set API Token');
    export const errorWithDetail = (message: string, detail: string) => l10n.t('{0}: {1}', message, detail);
    export const syncing = l10n.t('Syncing with Deepnote Cloud…');
    export const syncFailed = l10n.t('Sync with Deepnote Cloud failed');
    export const cloudOperationInProgress = l10n.t('A sync or app publish with Deepnote Cloud is already in progress.');
    export const chooseSyncFolder = l10n.t('Choose the folder to sync with Deepnote Cloud');
    export const noSyncedFolder = l10n.t('No folder in this workspace is synced with Deepnote Cloud yet.');
    export const syncNewFolder = l10n.t('Sync a New Folder…');
    export const chooseSyncFolderTitle = l10n.t('Choose a folder for your Deepnote workspace');
    export const chooseSyncFolderOpenLabel = l10n.t('Sync Here');
    export const syncFolderOutsideWorkspace = (folder: string) =>
        l10n.t(
            '{0} is outside the open workspace. Open it as a workspace folder to sync it with Deepnote Cloud.',
            folder
        );
    export const syncFolderOverlaps = (folder: string, other: string) =>
        l10n.t("{0} can't be synced because it overlaps {1}, which is also synced with Deepnote Cloud.", folder, other);
    export const firstSyncConfirm = (folder: string) =>
        l10n.t('Download every project of your Deepnote workspace into {0}?', folder);
    export const downloadProjects = l10n.t('Download Projects');
    export const syncUnsavedNotebooks = (count: number) =>
        l10n.t('{0} Deepnote notebook(s) have unsaved changes. Save them before syncing?', count);
    export const saveAndSync = l10n.t('Save and Sync');
    export const syncStillUnsaved = (count: number) =>
        l10n.t('{0} Deepnote notebook(s) still have unsaved changes, so nothing was synced.', count);
    export const syncFinished = (pulled: number, pushed: number, unchanged: number, skipped: number, failed: number) =>
        l10n.t(
            'Sync finished: {0} pulled, {1} pushed, {2} unchanged, {3} skipped, {4} failed.',
            pulled,
            pushed,
            unchanged,
            skipped,
            failed
        );
    export const syncMissingInCloud = (count: number) =>
        l10n.t('{0} project(s) no longer in Deepnote were kept locally.', count);
    export const syncUntrackedFiles = (count: number) =>
        l10n.t('{0} local .deepnote file(s) are not linked to a Deepnote project and were not uploaded.', count);
    export const showLog = l10n.t('Show Log');
    export const skip = l10n.t('Skip');
    export const conflictCloudChangedAfterLocalEdit = (project: string) =>
        l10n.t('"{0}" changed in Deepnote after your last sync, so your local edits were not pushed.', project);
    export const conflictCloudChangedAfterLocalEditOverride = l10n.t('Replace Deepnote Version with Local');
    export const conflictChangedOnBothSides = (project: string) =>
        l10n.t('"{0}" changed both locally and in Deepnote since the last sync.', project);
    export const conflictChangedOnBothSidesOverride = l10n.t('Use Deepnote Version, Discard Local Changes');
    export const conflictUntrackedLocalDirectory = (project: string, dir: string) =>
        l10n.t('{1} already exists locally and differs from the Deepnote project "{0}".', project, dir);
    export const conflictUntrackedLocalDirectoryOverride = l10n.t('Replace Local Files with Deepnote Version');
    export const andMore = (count: number) => l10n.t('…and {0} more', count);
    export const chooseAppFolderTitle = l10n.t('Choose the app folder to publish');
    export const publish = l10n.t('Publish');
    export const loadingProjects = l10n.t('Loading Deepnote projects…');
    export const loadProjectsFailed = l10n.t('Could not load Deepnote projects');
    export const chooseProject = l10n.t('Choose the data app to publish to');
    export const currentChoice = l10n.t('Current choice');
    export const newDataApp = l10n.t('New Data App…');
    export const newDataAppDescription = l10n.t('Create a data app project and publish to it');
    export const newDataAppPrompt = l10n.t('Name of the data app project to create');
    export const newDataAppNameRequired = l10n.t('Enter a name for the data app.');
    export const publishSavedPrompt = (folder: string, project: string) =>
        l10n.t('Publish {0} to {1}?', folder, project);
    export const changeSettings = l10n.t('Change Settings…');
    export const publishing = (folder: string) => l10n.t('Publishing {0} to Deepnote…', folder);
    export const publishProgress = (uploaded: number, total: number) =>
        l10n.t('{0} of {1} files uploaded', uploaded, total);
    export const publishFailed = l10n.t('Publishing the app failed');
    export const publishPartiallyFailed = (count: number) =>
        l10n.t(
            '{0} operation(s) failed while publishing the app. If it was already published, it now serves the files that uploaded, and the ones that failed may be missing or out of date. See the log for details.',
            count
        );
    export const publishSucceeded = (url: string) => l10n.t('App published: {0}', url);
    export const open = l10n.t('Open');
    export const copy = l10n.t('Copy');
    export const copiedToClipboard = l10n.t('App URL copied');
    export const publishedApp = l10n.t('Deepnote Published App');
    export const publishedAppUrl = (url: string) => l10n.t('Published app: {0}', url);
    export const publishMirrorIncomplete = (syncRoot: string) =>
        l10n.t(
            'The app was published, but the synced copy in {0} could not be fully updated. Sync again to refresh it.',
            syncRoot
        );
    export const publishDiverged = (count: number, paths: string) =>
        l10n.t('{0} app file(s) changed in Deepnote since the last sync: {1}', count, paths);
    export const publishDivergedDetail = l10n.t(
        "Sync First syncs the whole synced folder, including the working files of every project, so you can merge Deepnote's versions into your app. It replaces the local copy of every working file that changed in Deepnote. Force overwrites the changed app files in Deepnote."
    );
    export const publishDivergedInFilesDetail = l10n.t(
        "Sync First is not offered because this folder is in, or contains, a project's .files folder, where syncing would replace your files with Deepnote's versions. To merge Deepnote's changes, publish the app from a folder outside .files. Force overwrites the changed app files in Deepnote."
    );
    export const syncFirst = l10n.t('Sync First');
    export const force = l10n.t('Force');
    export const publishSyncedChanges = (folder: string) =>
        l10n.t(
            "Deepnote's versions of the changed app files are now in {0}. Merge them into your app, then publish again.",
            folder
        );
    export const publishSyncMissedAppFiles = (project: string) =>
        l10n.t(
            "The sync did not download Deepnote's changed app files for {0}, and nothing was published. Fix any errors or skipped conflicts the sync reported, then publish again and choose Sync First.",
            project
        );
    export const chooseAppFolderToUnpublishTitle = l10n.t('Choose the folder of the app to unpublish');
    export const unpublish = l10n.t('Unpublish');
    export const noAppToUnpublish = (folder: string) =>
        l10n.t(
            'No app has been published from {0} in this workspace. If you published it another way, unpublish it in Deepnote.',
            folder
        );
    export const unpublishPrompt = (project: string) => l10n.t('Unpublish the app in {0}?', project);
    export const unpublishDetail = l10n.t(
        'Only people who can edit the project will be able to open the app. Its files stay in the project, and you can publish it again. If the app is public, it stops being public, and publishing it again does not make it public.'
    );
    export const unpublishing = l10n.t('Unpublishing the app…');
    export const unpublishFailed = l10n.t('Unpublishing the app failed');
    export const unpublishSucceeded = l10n.t('App unpublished. Only people who can edit the project can open it now.');
}

export namespace DeepnoteAppPreview {
    export const chooseFolderTitle = l10n.t('Choose the app folder to preview');
    export const preview = l10n.t('Preview');
    export const startFailed = (message: string) => l10n.t('Could not start the app preview: {0}', message);
    export const noInterpreter = l10n.t(
        'No Python interpreter is selected for the notebook. Select one in VS Code, then run the app again.'
    );
    export const toolkitNotInstalled = l10n.t(
        "deepnote-toolkit is not installed in the notebook's Python interpreter. Install it from VS Code, then run the app again."
    );
    export const selectDifferentInterpreter = l10n.t(
        'Open the notebook in VS Code and run Deepnote: Select Interpreter for Notebook, then run the app again.'
    );
    export const blockFailed = (blockId: string) => l10n.t('Block {0} failed.', blockId);
    export const notebookNotInFile = (notebookId: string) =>
        l10n.t('The notebook {0} is no longer in its .deepnote file.', notebookId);
    export const zstdUnavailable = l10n.t(
        "The editor's Node.js cannot decompress the stored dataframe, which is compressed with zstd. Update the editor to read it."
    );
}

export namespace DeepnoteProjectTypes {
    export const standard = l10n.t('Project');
    export const standardDetail = l10n.t('Holds any number of notebooks.');
    export const notebook = l10n.t('Notebook');
    export const notebookDetail = l10n.t('One notebook, named after the project.');
    export const agent = l10n.t('Agent');
    export const agentDetail = l10n.t('One notebook that ends with an agent block.');
    export const dataApp = l10n.t('Data app');
    export const dataAppDetail = l10n.t('One notebook and an HTML page in _deepnote_static/.');
    export const streamlitApp = l10n.t('Streamlit app');
    export const streamlitAppDetail = l10n.t('One notebook and a Streamlit app in app.py.');
    export const pickerTitle = l10n.t('Project type');
    export const pickerPlaceholder = l10n.t('Choose what kind of project to create');
    export const singleNotebookProject = (typeLabel: string) =>
        l10n.t('{0} projects hold exactly one notebook.', typeLabel);
    export const folderExists = (name: string) =>
        l10n.t('A folder named "{0}" already exists in this workspace.', name);
    export const groupTooltip = (projectName: string) => l10n.t('Deepnote Project: {0}', projectName);
    export const typedGroupTooltip = (projectName: string, typeLabel: string) =>
        l10n.t('Deepnote Project: {0} ({1})', projectName, typeLabel);
    export const fileCount = (count: number) => (count === 1 ? l10n.t('1 file') : l10n.t('{0} files', count));
    export const typedFileCount = (typeLabel: string, fileCountText: string) =>
        l10n.t('{0} · {1}', typeLabel, fileCountText);
}

export namespace SelectInputSettings {
    export const title = l10n.t('Select Input Settings');
    export const allowMultipleValues = l10n.t('Allow to select multiple values');
    export const allowEmptyValue = l10n.t('Allow empty value');
    export const valueSourceTitle = l10n.t('Value');
    export const fromOptions = l10n.t('From options');
    export const fromOptionsDescription = l10n.t('A set of defined options.');
    export const addOptionPlaceholder = l10n.t('Add option...');
    export const addButton = l10n.t('Add');
    export const fromVariable = l10n.t('From variable');
    export const fromVariableDescription = l10n.t('A list or Series that contains only strings, numbers or booleans.');
    export const variablePlaceholder = l10n.t('Variable name...');
    export const optionNameLabel = l10n.t('Option name');
    export const variableNameLabel = l10n.t('Variable name');
    export const removeOptionAriaLabel = l10n.t('Remove option');
    export const saveButton = l10n.t('Save');
    export const cancelButton = l10n.t('Cancel');
    export const failedToSave = l10n.t('Failed to save select input settings');
}

export namespace BigNumberComparison {
    export const title = l10n.t('Big Number Comparison Settings');
    export const enableComparison = l10n.t('Enable comparison');
    export const comparisonTypeLabel = l10n.t('Comparison type');
    export const percentageChange = l10n.t('Percentage change');
    export const absoluteValue = l10n.t('Absolute value');
    export const comparisonValueLabel = l10n.t('Comparison value variable');
    export const comparisonValuePlaceholder = l10n.t('e.g., last_month_revenue');
    export const comparisonTitleLabel = l10n.t('Comparison title (optional)');
    export const comparisonTitlePlaceholder = l10n.t('e.g., vs last month');
    export const comparisonTitleHelp = l10n.t('You can use {{var}} syntax to reference variables');
    export const comparisonValueHelp = l10n.t('Enter a variable name (not a literal value)');
    export const comparisonFormatLabel = l10n.t('Comparison format (optional)');
    export const comparisonFormatHelp = l10n.t('Leave empty to use the same format as the main value');
    export const saveButton = l10n.t('Save');
    export const cancelButton = l10n.t('Cancel');
    export const failedToSave = l10n.t('Failed to save big number comparison settings');
}

export namespace Deprecated {
    export const SHOW_DEPRECATED_FEATURE_PROMPT_FORMAT_ON_SAVE = l10n.t({
        message: "The setting 'python.formatting.formatOnSave' is deprecated, please use 'editor.formatOnSave'.",
        comment: [
            'Do not translate the string "python.formatting.formatOnSave" as that is a setting in VS Code',
            'Do not translate the string "editor.formatOnSave" as that is a setting in VS Code'
        ]
    });
    export const SHOW_DEPRECATED_FEATURE_PROMPT_LINT_ON_TEXT_CHANGE = l10n.t({
        message:
            "The setting 'python.linting.lintOnTextChange' is deprecated, please enable 'python.linting.lintOnSave' and 'files.autoSave'.",
        comment: [
            'Do not translate the string "python.linting.lintOnTextChange" as that is a setting in VS Code',
            'Do not translate the string "python.linting.lintOnSave" as that is a setting in VS Code'
        ]
    });
    export const SHOW_DEPRECATED_FEATURE_PROMPT_FOR_AUTO_COMPLETE_PRELOAD_MODULES = l10n.t({
        message:
            "The setting 'python.autoComplete.preloadModules' is deprecated, please consider using Pylance Language Server ('python.languageServer' setting).",
        comment: [
            'Do not translate the string "python.autoComplete.preloadModules" as that is a setting in VS Code',
            'Do not translate the string "python.languageServer" as that is a setting in VS Code'
        ]
    });
}

export namespace Installer {
    export const noCondaOrPipInstaller = l10n.t(
        'There is no Conda or Pip installer available in the selected environment.'
    );
    export const noPipInstaller = l10n.t('There is no Pip installer available in the selected environment.');
    export const searchForHelp = l10n.t('Search for help');
}

export namespace Products {
    export const installingModule = (moduleName: string) => l10n.t('Installing {0}', moduleName);
}

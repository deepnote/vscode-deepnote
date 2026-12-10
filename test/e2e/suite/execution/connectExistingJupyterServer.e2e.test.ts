/**
 * End-to-end UI test for "Deepnote: Connect to Existing Jupyter Server…" (ExTester, real VS Code UI).
 *
 * It exercises the flow a user follows to run a `.deepnote` notebook on a server they already run:
 *   1. start a real Jupyter server on 127.0.0.1 with a random port and a token (the "existing server")
 *   2. open a one-cell `.deepnote` notebook whose cell prints a marker string
 *   3. run the command from the Command Palette, type the server URL with `?token=`, accept the default
 *      display name, and pick the first kernel the server lists
 *   4. "Run All" and assert the marker is rendered, i.e. the cell executed on the remote kernel
 *
 * The URL is typed into the real quick input rather than passed as a command argument, because the
 * command has no URL parameter and the user-facing path is the input box.
 *
 * Prerequisites are the same as the other execution suites (`npm run setup:e2e`): the pre-baked venv at
 * `.venv-e2e` must contain `jupyter_server` (it ships with `deepnote-toolkit[server]`).
 */

import { expect } from 'chai';
import * as fs from 'fs';
import { EditorView, InputBox, VSBrowser, Workbench } from 'vscode-extension-tester';

import {
    FIRST_RUN_OUTPUT_TIMEOUT,
    KERNEL_CONNECT_TIMEOUT,
    QUICK_PICK_TIMEOUT,
    SUITE_TIMEOUT,
    WORKBENCH_TIMEOUT,
    copyFixtureToTempDir,
    openFolderViaDialog,
    openWorkspaceFile,
    runOnceAndAwaitOutput,
    startLocalJupyterServer,
    type LocalJupyterServer
} from '../../helpers';

const NOTEBOOK_FILE_NAME = 'hello-world.deepnote';
const LOCAL_CELL = 'print("hello world")';
const REMOTE_CELL = 'print("hello from remote")';
const EXPECTED_OUTPUT = 'hello from remote';

// Command and quick input labels as shown in the UI (see package.nls.json and localize.ts).
const COMMAND_LABEL = 'Deepnote: Connect to Existing Jupyter Server…';
const ENTER_URL_LABEL = 'Enter the URL of the running Jupyter Server...';

describe('Deepnote E2E — connect a notebook to an existing Jupyter server', function () {
    this.timeout(SUITE_TIMEOUT);

    let server: LocalJupyterServer | undefined;
    let cleanupTempDir: (() => void) | undefined;

    before(async function () {
        server = await startLocalJupyterServer();

        // The cell is rewritten in the throwaway copy so the marker is unique to the remote run.
        const { cleanup, filePath, tempDir } = copyFixtureToTempDir(NOTEBOOK_FILE_NAME);
        cleanupTempDir = cleanup;
        fs.writeFileSync(filePath, fs.readFileSync(filePath, 'utf8').replace(LOCAL_CELL, REMOTE_CELL));

        await VSBrowser.instance.waitForWorkbench(WORKBENCH_TIMEOUT);

        // Same setup as helloWorld.e2e.test.ts: the folder must be the workspace before the notebook opens.
        await openFolderViaDialog(tempDir);
        await VSBrowser.instance.waitForWorkbench(WORKBENCH_TIMEOUT);
        await openWorkspaceFile(NOTEBOOK_FILE_NAME);

        await VSBrowser.instance.driver.wait(
            async () => (await new EditorView().getOpenEditorTitles()).some((t) => t.includes(NOTEBOOK_FILE_NAME)),
            WORKBENCH_TIMEOUT,
            'Deepnote notebook editor did not open'
        );
    });

    after(async function () {
        await new EditorView().closeAllEditors().catch((error) => {
            console.warn('[deepnote-e2e] close all editors during cleanup:', error);
        });

        await server?.dispose().catch((error) => {
            console.warn('[deepnote-e2e] stop the Jupyter server during cleanup:', error);
        });

        try {
            cleanupTempDir?.();
        } catch (error) {
            console.warn('[deepnote-e2e] remove temp workspace dir during cleanup:', error);
        }
    });

    it('selects the existing server kernel for the notebook and runs the cell there', async function () {
        if (!server) {
            throw new Error('the Jupyter server did not start');
        }

        await new Workbench().executeCommand(COMMAND_LABEL);

        // First quick pick: choose "Enter the URL of the running Jupyter Server...".
        const urlPick = await InputBox.create(QUICK_PICK_TIMEOUT);
        await urlPick.selectQuickPick(ENTER_URL_LABEL);

        // URL input: the token is part of the URL, as the README describes.
        const urlInput = await InputBox.create(QUICK_PICK_TIMEOUT);
        await urlInput.setText(`${server.url}?token=${server.token}`);
        await urlInput.confirm();

        // Display name for the server: accept the default.
        const nameInput = await InputBox.create(QUICK_PICK_TIMEOUT);
        await nameInput.confirm();

        // Kernel picker: the server lists its kernels; take the first one.
        const kernelPick = await InputBox.create(KERNEL_CONNECT_TIMEOUT);
        await kernelPick.selectQuickPick(0);

        const output = await runOnceAndAwaitOutput(NOTEBOOK_FILE_NAME, EXPECTED_OUTPUT, FIRST_RUN_OUTPUT_TIMEOUT);
        expect(output).to.contain(EXPECTED_OUTPUT);
    });
});

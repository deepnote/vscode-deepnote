/**
 * End-to-end UI test for "Deepnote: Connect to Existing Jupyter Server…" (ExTester, real VS Code UI).
 *
 * It exercises the flow a user follows to run a `.deepnote` notebook on a server they already run:
 *   1. start a real Jupyter server on 127.0.0.1 with a random port and a token (the "existing server")
 *   2. open a one-cell `.deepnote` notebook whose cell prints an environment value
 *   3. run the command from the Command Palette, type the server URL with `?token=` into the input it
 *      opens, accept the default display name, and pick the first kernel the server lists
 *   4. "Run All" and assert the output shows a value that exists only in that server's environment,
 *      i.e. the cell executed on the server's kernel and not on a local one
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
    OUTPUT_POLL_INTERVAL,
    QUICK_PICK_TIMEOUT,
    REMOTE_MARKER_ENV,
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
// Prints the marker only the test's server has in its environment; a local kernel prints "ran on local".
const REMOTE_CELL = `print("ran on", __import__("os").environ.get("${REMOTE_MARKER_ENV}", "local"))`;

// Command and quick input labels as shown in the UI (see package.nls.json and localize.ts).
const COMMAND_LABEL = 'Deepnote: Connect to Existing Jupyter Server…';
const URL_INPUT_TITLE = 'Enter the URL of the running Jupyter Server';
const NAME_INPUT_TITLE = 'Change Server Display Name (Leave Blank To Use URL)';

/** Waits for the quick input whose title is `title`. Each step of the flow reuses the same widget. */
async function waitForInput(title: string, timeout: number): Promise<InputBox> {
    return VSBrowser.instance.driver.wait(
        async () => {
            try {
                const input = await InputBox.create(OUTPUT_POLL_INTERVAL);

                return (await input.getTitle()) === title ? input : undefined;
            } catch {
                return undefined;
            }
        },
        timeout,
        `quick input "${title}" did not appear`
    ) as Promise<InputBox>;
}

/** Waits for the quick input that lists the server's kernels: the first one after the name step with items. */
async function waitForKernelPicker(timeout: number): Promise<InputBox> {
    return VSBrowser.instance.driver.wait(
        async () => {
            try {
                const input = await InputBox.create(OUTPUT_POLL_INTERVAL);
                const title = await input.getTitle();

                if (title === URL_INPUT_TITLE || title === NAME_INPUT_TITLE) {
                    return undefined;
                }

                return (await input.getQuickPicks()).length > 0 ? input : undefined;
            } catch {
                return undefined;
            }
        },
        timeout,
        'the kernel picker did not appear'
    ) as Promise<InputBox>;
}

describe('Deepnote E2E — connect a notebook to an existing Jupyter server', function () {
    this.timeout(SUITE_TIMEOUT);

    let server: LocalJupyterServer | undefined;
    let cleanupTempDir: (() => void) | undefined;

    before(async function () {
        server = await startLocalJupyterServer();

        // The cell is rewritten in the throwaway copy so its output depends on where it runs.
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

        // The command opens the URL input directly. The token is part of the URL.
        const urlInput = await waitForInput(URL_INPUT_TITLE, QUICK_PICK_TIMEOUT);
        await urlInput.setText(`${server.url}?token=${server.token}`);
        await urlInput.confirm();

        // Display name for the server, shown once the server has answered: accept the default.
        const nameInput = await waitForInput(NAME_INPUT_TITLE, KERNEL_CONNECT_TIMEOUT);
        await nameInput.confirm();

        // Kernel picker: the server lists its kernels; take the first one.
        const kernelPick = await waitForKernelPicker(KERNEL_CONNECT_TIMEOUT);
        await kernelPick.selectQuickPick(0);

        const expected = `ran on ${server.marker}`;
        const output = await runOnceAndAwaitOutput(NOTEBOOK_FILE_NAME, expected, FIRST_RUN_OUTPUT_TIMEOUT);
        expect(output).to.contain(expected);
    });
});

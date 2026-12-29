import { By, EditorView, VSBrowser, WebElement, WebView } from 'vscode-extension-tester';

import { OUTPUT_FRAME_SWITCH_TIMEOUT, OUTPUT_POLL_INTERVAL, OUTPUT_SELECTOR, WORKBENCH_TIMEOUT } from './constants';
import { dismissAllNotifications } from './notifications';

const NO_KERNEL_LABEL = 'Select Kernel';
const OPEN_IN_DEEPNOTE_BUTTON = '.notebook-toolbar-container a.action-label[aria-label="Open in Deepnote"]';
const NOTEBOOK_TOOLBAR_SYNC_BUTTON =
    '.notebook-toolbar-container a.action-label[aria-label="Sync with Deepnote Cloud"]';

/**
 * Selenium errors carry a ~20-line `remoteStacktrace`, so logging the object on every expected
 * re-render retry buries the real failure in the CI log.
 */
function describeRetryError(error: unknown): string {
    return String(error).split('\n')[0];
}

/**
 * Focuses the given notebook editor and clicks the toolbar button carrying `ariaLabel`. The
 * command-palette entries for these actions are gated behind context keys
 * (`deepnote.ispythonornativeactive`, …) that are not reliably set under automation, so driving them
 * through `Workbench.executeCommand` can silently miss and trigger the wrong command.
 */
async function clickNotebookToolbarButton(
    notebookFileName: string,
    ariaLabel: string,
    match: 'exact' | 'prefix' = 'exact',
    selector = `a.action-label[aria-label${match === 'prefix' ? '^=' : '='}"${ariaLabel}"]`
): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await new EditorView().openEditor(notebookFileName);

    // Locate AND click inside the same wait loop. The notebook toolbar can re-render between finding
    // the button and clicking it (the editor re-focuses, kernel status / notifications change), which
    // would otherwise surface as a StaleElementReferenceError. Re-finding and clicking on the next
    // tick still issues the action only ONCE — it is only issued when the click actually lands.
    await driver.wait(
        async () => {
            try {
                const [button] = await driver.findElements(By.css(selector));
                if (!button) {
                    return false;
                }

                // A contributed action whose `enablement` is false still renders, greyed out; clicking it is a
                // silent no-op, so keep polling until it is actually enabled.
                if ((await button.getAttribute('aria-disabled')) === 'true') {
                    return false;
                }

                await button.click();

                return true;
            } catch (error) {
                console.warn(
                    `[deepnote-e2e] locate/click notebook "${ariaLabel}" (retrying): ${describeRetryError(error)}`
                );

                return false;
            }
        },
        WORKBENCH_TIMEOUT,
        `notebook "${ariaLabel}" button did not appear or could not be clicked`
    );
}

/**
 * Waits until the notebook toolbar names a kernel. "Run All" runs on the kernel that label shows; with
 * none, VS Code holds the run on a kernel picker that nothing answers under automation. The Deepnote
 * controller registers only once the interpreter resolves, which can land after the editor opens.
 */
async function awaitNotebookKernel(): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await driver.wait(
        async () => {
            try {
                const [label] = await driver.findElements(By.css('.kernel-action-view-item .kernel-label'));
                const text = ((await label?.getAttribute('textContent')) ?? '').trim();

                return text !== '' && text !== NO_KERNEL_LABEL;
            } catch (error) {
                console.warn(`[deepnote-e2e] read notebook kernel label (retrying): ${describeRetryError(error)}`);

                return false;
            }
        },
        WORKBENCH_TIMEOUT,
        'notebook toolbar never named a kernel, so "Run All" would block on the kernel picker'
    );
}

export async function clickRunAll(notebookFileName: string): Promise<void> {
    await new EditorView().openEditor(notebookFileName);
    await awaitNotebookKernel();

    return clickNotebookToolbarButton(notebookFileName, 'Run All');
}

/**
 * Clicks the toolbar's "Interrupt" button — VS Code's `notebook.interruptExecution`, shown while
 * `notebookHasSomethingRunning && notebookInterruptibleKernel`.
 *
 * It is the only toolbar action that reaches the controller's `interruptHandler`, and therefore the
 * only one that signals a running agent to stop. "Stop Execution" (`notebook.cancelExecution`,
 * which VS Code shows in its place for a kernel that declares no interrupt handler) cancels the
 * cells without ever telling the agent, so it must not stand in as a fallback here.
 */
export async function clickInterrupt(notebookFileName: string): Promise<void> {
    return clickNotebookToolbarButton(notebookFileName, 'Interrupt');
}

/**
 * Clicks the toolbar's "Restart Kernel" button — `deepnote.restartkernel`, contributed to `notebook/toolbar` for
 * `notebookType == 'deepnote'`. Matched on the aria-label prefix so a keybinding suffix cannot hide it; the only
 * other restart command, "Restart Kernel and Run All Cells", is not in the toolbar.
 */
export async function clickRestartKernel(notebookFileName: string): Promise<void> {
    return clickNotebookToolbarButton(notebookFileName, 'Restart Kernel', 'prefix');
}

export async function clickSyncWithDeepnoteCloud(notebookFileName: string): Promise<void> {
    return clickNotebookToolbarButton(
        notebookFileName,
        'Sync with Deepnote Cloud',
        'exact',
        NOTEBOOK_TOOLBAR_SYNC_BUTTON
    );
}

/** Waits until the notebook toolbar, once rendered, shows or hides "Sync with Deepnote Cloud". */
export async function waitForSyncWithDeepnoteCloudButton(shown: boolean): Promise<void> {
    const driver = VSBrowser.instance.driver;
    const isShown = async (selector: string) => (await driver.findElements(By.css(selector))).length > 0;

    await driver.wait(
        async () => (await isShown(OPEN_IN_DEEPNOTE_BUTTON)) && (await isShown(NOTEBOOK_TOOLBAR_SYNC_BUTTON)) === shown,
        WORKBENCH_TIMEOUT,
        `the notebook toolbar did not ${shown ? 'show' : 'hide'} "Sync with Deepnote Cloud"`
    );
}

const CELL_STATUS_BAR_ITEM_SELECTOR = '.cell-statusbar-container .cell-status-item';

/**
 * The cell status bar items whose text contains `label`, ordered top to bottom as the user sees them.
 * Cell chrome lives in the main window DOM (not the output iframe), so callers switch out of the
 * webview first. Matches on `textContent` — Selenium's `getText()` is empty for items scrolled out
 * of view. Sorted by screen position rather than DOM order because VS Code's notebook list recycles
 * rows, so DOM order need not follow cell order.
 */
async function findCellStatusBarItems(label: string): Promise<WebElement[]> {
    const driver = VSBrowser.instance.driver;
    const matches: { item: WebElement; top: number }[] = [];

    for (const item of await driver.findElements(By.css(CELL_STATUS_BAR_ITEM_SELECTOR))) {
        const text = (await item.getAttribute('textContent')) ?? '';
        if (!text.includes(label)) {
            continue;
        }

        const { y } = await item.getRect();
        matches.push({ item, top: y });
    }

    return matches.sort((a, b) => a.top - b.top).map((match) => match.item);
}

/**
 * Clicks the notebook cell status bar item whose text contains `label`. When several cells show the
 * same item, `occurrence` picks which one, counted top to bottom from 0.
 */
export async function clickCellStatusBarItem(label: string, occurrence = 0): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await new WebView().switchBack().catch((error) => {
        console.warn('[deepnote-e2e] switch back before clicking a cell status bar item:', error);
    });

    // Locate AND click in the same wait loop: the status bar re-renders as cells execute, which
    // would otherwise surface as a StaleElementReferenceError between finding and clicking.
    await driver.wait(
        async () => {
            try {
                const item = (await findCellStatusBarItems(label))[occurrence];
                if (!item) {
                    return false;
                }

                await driver.executeScript('arguments[0].scrollIntoView({block: "center"})', item);
                await item.click();

                return true;
            } catch (error) {
                console.warn(
                    `[deepnote-e2e] locate/click cell status bar item (retrying): ${describeRetryError(error)}`
                );

                return false;
            }
        },
        WORKBENCH_TIMEOUT,
        `notebook cell status bar item "${label}" (occurrence ${occurrence}) did not appear or could not be clicked`
    );
}

/**
 * Polls until at least `count` cell status bar items contain `label`, so a metadata edit can be
 * asserted through the UI it re-renders. Switches out of the output webview first.
 */
export async function awaitCellStatusBarItems(label: string, count: number, timeout: number): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await new WebView().switchBack().catch((error) => {
        console.warn('[deepnote-e2e] switch back before reading cell status bar items:', error);
    });

    await driver.wait(
        async () => {
            try {
                return (await findCellStatusBarItems(label)).length >= count;
            } catch (error) {
                console.warn(`[deepnote-e2e] read cell status bar items (retrying): ${describeRetryError(error)}`);

                return false;
            }
        },
        timeout,
        `expected ${count} notebook cell status bar item(s) containing "${label}"`
    );
}

/**
 * Height in px that VS Code lays out the cell whose source contains `cellMarker` at, or -1 when no
 * cell matches. Cell chrome lives in the main window DOM, so this switches out of the output iframe
 * first and matches on `textContent`, which — unlike Selenium's `getText()` — also reads cells
 * scrolled out of view.
 *
 * Measured off the cell's focus indicator, the bar down its left side: outputs render in the shared
 * notebook webview positioned over the cell, so neither the list row nor the `.output` placeholder
 * they stand in for carries a height, and the indicator is the only element sized to the whole cell.
 */
export async function readCellLayoutHeight(cellMarker: string): Promise<number> {
    const driver = VSBrowser.instance.driver;

    await new WebView().switchBack().catch((error) => {
        console.warn('[deepnote-e2e] switch back before measuring a notebook cell:', error);
    });

    return driver.executeScript<number>(
        `const marker = arguments[0];
         const rows = Array.from(document.querySelectorAll('.monaco-list-row'));
         const row = rows.find((candidate) => (candidate.textContent || '').includes(marker));
         const indicator = row === undefined ? null : row.querySelector('.cell-focus-indicator-left');

         return indicator === null ? -1 : Math.round(indicator.getBoundingClientRect().height);`,
        cellMarker
    );
}

/** Run `read` in the notebook output webview; '' if the frame is missing. */
async function readInsideNotebookWebview(read: (webView: WebView) => Promise<string>): Promise<string> {
    const driver = VSBrowser.instance.driver;
    const webView = new WebView();
    const frame = await webView.getViewToSwitchTo().catch((error) => {
        console.warn('[deepnote-e2e] locate notebook webview:', error);

        return undefined;
    });
    if (!frame) {
        return '';
    }

    try {
        await webView.switchToFrame(OUTPUT_FRAME_SWITCH_TIMEOUT);

        if (await driver.executeScript<boolean>('return window.self === window.top')) {
            return '';
        }

        return (await read(webView)).trim();
    } catch (error) {
        console.warn('[deepnote-e2e] read inside notebook webview:', error);

        return '';
    } finally {
        await webView.switchBack().catch((error) => {
            console.warn('[deepnote-e2e] switch back from notebook webview:', error);
        });
    }
}

/** Notebook webview body (markdown previews and outputs). */
export async function readNotebookWebviewText(): Promise<string> {
    return readInsideNotebookWebview(async (webView) => (await webView.findWebElement(By.css('body'))).getText());
}

/** Cell output once; falls back to frame body if output selectors miss. */
export async function readRenderedOutput(): Promise<string> {
    return readInsideNotebookWebview(async (webView) => {
        const elements = await webView.findWebElements(By.css(OUTPUT_SELECTOR));
        const texts = await Promise.all(
            elements.map((element) =>
                element.getText().catch((error) => {
                    console.warn('[deepnote-e2e] read output element text:', error);

                    return '';
                })
            )
        );
        const text = texts.join('\n').trim();

        return text || (await webView.findWebElement(By.css('body'))).getText();
    });
}

/**
 * Concatenated `aria-label`s from the drawn chart. Vega captions each axis with its scale domain in
 * full, unlike the tick labels, which it truncates to the available width.
 */
export async function readChartAriaLabels(): Promise<string> {
    return readInsideNotebookWebview(async (webView) => {
        const elements = await webView.findWebElements(By.css('svg.marks [aria-label]'));
        const labels = await Promise.all(elements.map((element) => element.getAttribute('aria-label')));

        return labels.filter(Boolean).join('\n');
    });
}

/**
 * Polls until Vega has drawn a chart in the notebook webview; throws with the webview text on
 * timeout. Vega puts `.marks` on the rendered root only once the chart draws.
 */
export async function awaitRenderedChart(timeout: number, context: string): Promise<void> {
    const driver = VSBrowser.instance.driver;
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
        const count = await readInsideNotebookWebview(async (webView) =>
            String((await webView.findWebElements(By.css('svg.marks, canvas.marks'))).length)
        );
        if (Number(count) > 0) {
            return;
        }

        await driver.sleep(OUTPUT_POLL_INTERVAL);
    }

    const text = await readNotebookWebviewText();
    throw new Error(
        `Timed out after ${timeout}ms waiting for a Vega chart to draw (${context}). ` +
            `Notebook webview text: ${JSON.stringify(text)}`
    );
}

/**
 * Polls the notebook webview until every marker in `markers` is rendered and none of `absentMarkers`
 * is, then returns the text it settled on. `context` names the state being waited for; it is only
 * used to make the timeout message say what did not happen.
 */
export async function awaitWebviewMarkers(
    markers: string[],
    timeout: number,
    context: string,
    absentMarkers: string[] = []
): Promise<string> {
    const driver = VSBrowser.instance.driver;
    const deadline = Date.now() + timeout;
    let text = '';

    while (Date.now() < deadline) {
        text = await readNotebookWebviewText();
        const missing = markers.filter((marker) => !text.includes(marker));
        const lingering = absentMarkers.filter((marker) => text.includes(marker));
        if (missing.length === 0 && lingering.length === 0) {
            return text;
        }

        await driver.sleep(OUTPUT_POLL_INTERVAL);
    }

    const missing = markers.filter((marker) => !text.includes(marker));
    const lingering = absentMarkers.filter((marker) => text.includes(marker));
    throw new Error(
        `Timed out after ${timeout}ms waiting for notebook webview (${context}). Missing: ${JSON.stringify(
            missing
        )}. ` + `Lingering: ${JSON.stringify(lingering)}. Last text: ${JSON.stringify(text)}`
    );
}

/**
 * Fails if any of `markers` renders in the notebook webview during the next `windowMs`. `requiredMarker`
 * must render on at least one poll — otherwise a webview that stays unreadable the whole window
 * (`readNotebookWebviewText` reads a missing, top-level, or unreadable frame as '') would find no
 * forbidden marker on every poll and pass without having checked anything.
 *
 * Non-occurrence needs a window rather than one read: the regressions this guards render the
 * forbidden text a beat *after* the state the test waited for — a batch that should have stopped
 * carries on into the agent's round trip to the local mock and then the trailing cell. Size the
 * window well above that round trip, since the whole window is spent on every passing run.
 */
export async function assertMarkersStayAbsent(
    markers: string[],
    windowMs: number,
    context: string,
    requiredMarker: string
): Promise<void> {
    const driver = VSBrowser.instance.driver;
    const deadline = Date.now() + windowMs;
    let sawRequiredMarker = false;

    while (Date.now() < deadline) {
        const text = await readNotebookWebviewText();
        const rendered = markers.filter((marker) => text.includes(marker));

        if (rendered.length > 0) {
            throw new Error(
                `Notebook webview rendered ${JSON.stringify(rendered)}, which must not appear (${context}). ` +
                    `Full text: ${JSON.stringify(text)}`
            );
        }

        sawRequiredMarker ||= text.includes(requiredMarker);

        await driver.sleep(OUTPUT_POLL_INTERVAL);
    }

    if (!sawRequiredMarker) {
        throw new Error(
            `Notebook webview never rendered required marker ${JSON.stringify(requiredMarker)} while confirming ` +
                `${JSON.stringify(markers)} stayed absent (${context}) — the webview may have been unreadable for ` +
                `the whole window, which would otherwise let this pass without checking anything.`
        );
    }
}

/**
 * Issues a SINGLE "Run All" and polls the notebook output webview until the expected text renders.
 * It deliberately does NOT re-issue "Run All" when output is missing: the controller is registered
 * when the notebook opens and the interpreter already carries the toolkit, so a first run that
 * renders nothing means the execution request was dropped — exactly the kernel-binding regression
 * this suite must catch. Re-running until output eventually appeared would mask that bug.
 */
export async function runOnceAndAwaitOutput(
    notebookFileName: string,
    expected: string,
    timeout: number
): Promise<string> {
    const driver = VSBrowser.instance.driver;

    // Clear the "switched successfully" toast so it cannot intercept the single toolbar click.
    await dismissAllNotifications().catch((error) => {
        console.warn('[deepnote-e2e] dismiss notifications before Run All:', error);
    });

    await clickRunAll(notebookFileName);

    const deadline = Date.now() + timeout;
    let lastText = '';

    while (Date.now() < deadline) {
        lastText = await readRenderedOutput();
        if (lastText.includes(expected)) {
            return lastText;
        }

        await driver.sleep(OUTPUT_POLL_INTERVAL);
    }

    throw new Error(
        `Timed out after ${timeout}ms waiting for the first "Run All" to render output containing ` +
            `"${expected}". No re-run was issued, so a dropped first execution (kernel not bound to a ` +
            `NotebookEditor) surfaces here. Last observed output: ${JSON.stringify(lastText)}`
    );
}

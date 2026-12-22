import { By, InputBox, VSBrowser } from 'vscode-extension-tester';

import { QUICK_PICK_TIMEOUT } from './constants';

/**
 * Accepts `label` in the quick pick whose placeholder is `placeHolder`, and returns the labels it listed before
 * filtering.
 *
 * VS Code reuses one quick-pick widget, so the previous quick pick can still be on screen until `placeHolder` shows.
 * Clicking an item while the list is being replaced can close the quick pick without accepting it, so the item is
 * filtered down to and accepted with Enter instead.
 */
export async function pickQuickPickItem(placeHolder: string, label: string): Promise<string[]> {
    const driver = VSBrowser.instance.driver;
    const input = await InputBox.create(QUICK_PICK_TIMEOUT);
    await driver.wait(
        async () => (await input.getPlaceHolder().catch(() => '')) === placeHolder,
        QUICK_PICK_TIMEOUT,
        `the quick pick "${placeHolder}" did not open`
    );
    let listed: string[] = [];
    await driver.wait(
        async () => {
            const items = await input.getQuickPicks().catch(() => []);
            listed = await Promise.all(items.map((item) => item.getLabel().catch(() => '')));

            return listed.includes(label);
        },
        QUICK_PICK_TIMEOUT,
        `the quick pick "${placeHolder}" did not list "${label}"`
    );

    await input.setText(label);
    await driver.wait(
        async () => {
            const items = await input.getQuickPicks().catch(() => []);

            return items.length === 1 && (await items[0].getLabel().catch(() => '')) === label;
        },
        QUICK_PICK_TIMEOUT,
        `"${label}" is not the only match in the quick pick "${placeHolder}"`
    );
    await input.confirm();

    return listed;
}

/**
 * Tries to open the active InputBox/QuickPick, returning `undefined` instead of throwing when none
 * appears within `timeout`. Useful when a command may either open a quick pick or bail with a
 * notification.
 */
export async function tryOpenInputBox(timeout: number): Promise<InputBox | undefined> {
    try {
        return await InputBox.create(timeout);
    } catch (error) {
        console.warn('[deepnote-e2e] open input box:', error);

        return undefined;
    }
}

/**
 * Clicks the accept button of the in-window simple file/folder dialog
 * (`files.simpleDialog.enable`), labelled "OK" unless the dialog sets `openLabel`. In that dialog
 * Enter navigates *into* a directory rather than accepting it, so clicking the button is the
 * deterministic accept. Returns false if no such button is found.
 */
export async function clickDialogOkButton(label = 'OK'): Promise<boolean> {
    const driver = VSBrowser.instance.driver;
    const buttons = await driver
        .findElements(By.css('.quick-input-widget .monaco-button.monaco-text-button'))
        .catch((error) => {
            console.warn('[deepnote-e2e] find folder dialog buttons:', error);

            return [];
        });

    for (const button of buttons) {
        const text = (
            await button.getText().catch((error) => {
                console.warn('[deepnote-e2e] read folder dialog button text:', error);

                return '';
            })
        ).trim();
        if (text === label) {
            await button.click();

            return true;
        }
    }

    return false;
}

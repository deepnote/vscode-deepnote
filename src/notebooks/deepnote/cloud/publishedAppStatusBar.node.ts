import { inject, injectable } from 'inversify';
import { commands, Disposable, StatusBarAlignment, StatusBarItem, window } from 'vscode';

import { IExtensionSyncActivationService } from '../../../platform/activation/types';
import { Commands } from '../../../platform/common/constants';
import { IDisposableRegistry } from '../../../platform/common/types';
import { dispose } from '../../../platform/common/utils/lifecycle';
import { DeepnoteCloud } from '../../../platform/common/utils/localize';
import { PublishAppSettingsStore } from './publishAppSettingsStore';
import { showPublishedAppUrl } from './publishedAppUrl.node';

const STATUS_BAR_PRIORITY = 99;

@injectable()
export class PublishedAppStatusBar implements IExtensionSyncActivationService, Disposable {
    private readonly disposables: Disposable[] = [];

    private shownUrl: string | undefined;

    private statusBarItem: StatusBarItem | undefined;

    constructor(
        @inject(IDisposableRegistry) disposableRegistry: IDisposableRegistry,
        @inject(PublishAppSettingsStore) private readonly settingsStore: PublishAppSettingsStore
    ) {
        disposableRegistry.push(this);
    }

    public activate(): void {
        this.statusBarItem = window.createStatusBarItem(
            'deepnote.publishedApp',
            StatusBarAlignment.Left,
            STATUS_BAR_PRIORITY
        );
        this.statusBarItem.name = DeepnoteCloud.publishedApp;
        this.statusBarItem.command = Commands.ShowPublishedApp;
        this.disposables.push(
            this.statusBarItem,
            commands.registerCommand(Commands.ShowPublishedApp, () => this.showPublishedApp())
        );

        window.onDidChangeActiveNotebookEditor(this.updateStatusBar, this, this.disposables);
        window.onDidChangeActiveTextEditor(this.updateStatusBar, this, this.disposables);
        this.settingsStore.onDidChange(this.updateStatusBar, this, this.disposables);

        this.updateStatusBar();
    }

    public dispose(): void {
        dispose(this.disposables);
    }

    private async showPublishedApp(): Promise<void> {
        if (this.shownUrl) {
            await showPublishedAppUrl(DeepnoteCloud.publishedAppUrl(this.shownUrl), this.shownUrl);
        }
    }

    private updateStatusBar(): void {
        const item = this.statusBarItem;
        if (!item) {
            return;
        }

        const activeFile = window.activeNotebookEditor?.notebook.uri ?? window.activeTextEditor?.document.uri;
        const app = activeFile && this.settingsStore.findPublishedApp(activeFile);
        this.shownUrl = app?.appUrl;
        if (!app) {
            item.hide();

            return;
        }

        item.text = `$(rocket) ${app.projectName}`;
        item.tooltip = DeepnoteCloud.publishedAppUrl(app.appUrl);
        item.show();
    }
}

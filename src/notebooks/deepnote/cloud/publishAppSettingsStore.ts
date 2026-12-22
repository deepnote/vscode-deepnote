import { inject, injectable } from 'inversify';
import { EventEmitter, Uri } from 'vscode';

import { IExtensionContext } from '../../../platform/common/types';
import { extUriBiasedIgnorePathCase } from '../../../platform/vscode-path/resources';

const SETTINGS_STATE_KEY = 'deepnote.publishApp.folderSettings';

export type PublishAppSettings = { projectId: string; projectName: string; appUrl?: string };
export type PublishedApp = PublishAppSettings & { appUrl: string };

@injectable()
export class PublishAppSettingsStore {
    private readonly _onDidChange = new EventEmitter<void>();

    public readonly onDidChange = this._onDidChange.event;

    constructor(@inject(IExtensionContext) private readonly extensionContext: IExtensionContext) {
        extensionContext.subscriptions.push(this._onDidChange);
    }

    public async clearAppUrl(projectId: string): Promise<void> {
        const records = Object.entries(this.records()).map(([folder, record]): [string, PublishAppSettings] => [
            folder,
            record.projectId === projectId ? { projectId, projectName: record.projectName } : record
        ]);

        await this.update(Object.fromEntries(records));
    }

    /** Returns the app of the innermost published folder that contains `file`. */
    public findPublishedApp(file: Uri): PublishedApp | undefined {
        let innermost: { folder: Uri; app: PublishedApp } | undefined;
        for (const [key, { appUrl, ...project }] of Object.entries(this.records())) {
            const folder = Uri.parse(key);
            if (
                appUrl &&
                extUriBiasedIgnorePathCase.isEqualOrParent(file, folder) &&
                (!innermost || folder.path.length > innermost.folder.path.length)
            ) {
                innermost = { folder, app: { ...project, appUrl } };
            }
        }

        return innermost?.app;
    }

    public get(folder: Uri): PublishAppSettings | undefined {
        return this.records()[folder.toString()];
    }

    /** Without an `appUrl` in `settings`, the saved one is kept while the project stays the same. */
    public async save(folder: Uri, settings: PublishAppSettings): Promise<void> {
        const saved = this.get(folder);

        await this.update({
            ...this.records(),
            [folder.toString()]: saved?.projectId === settings.projectId ? { ...saved, ...settings } : settings
        });
    }

    private records(): Record<string, PublishAppSettings> {
        return this.extensionContext.workspaceState.get<Record<string, PublishAppSettings>>(SETTINGS_STATE_KEY, {});
    }

    private async update(records: Record<string, PublishAppSettings>): Promise<void> {
        await this.extensionContext.workspaceState.update(SETTINGS_STATE_KEY, records);
        this._onDidChange.fire();
    }
}

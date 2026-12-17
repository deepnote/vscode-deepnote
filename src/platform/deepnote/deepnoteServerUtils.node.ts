import { Uri } from 'vscode';

import { untildify } from '../common/platform/fileUtils.node';
import { getEnvironmentVariable } from '../common/utils/platform.node';
import * as path from '../vscode-path/path';

export function createDeepnoteServerConfigHandle(environmentId: string, deepnoteFileUri: Uri): string {
    return `deepnote-config-server-${environmentId}-${deepnoteFileUri.fsPath}`;
}

/**
 * The absolute folder deepnote-toolkit stores DataFrames under for the project in `projectFolder`: the editor's
 * `DEEPNOTE_ARTIFACTS_ROOT`, with a leading `~` expanded and resolved against `projectFolder`, or else `projectFolder`.
 */
export function resolveArtifactsRoot(projectFolder: string): string {
    return path.resolve(projectFolder, untildify(getEnvironmentVariable('DEEPNOTE_ARTIFACTS_ROOT') ?? ''));
}

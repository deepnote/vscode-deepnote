// Renovate enforces its npm release age only on its own pull requests, while `npm ci` installs whatever the lockfile pins.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CONCURRENCY = 16;
const DAY_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 30_000;

interface Lockfile {
    packages: Record<string, { inBundle?: boolean; link?: boolean; resolved?: string }>;
}

/** Returns messages for the locked versions that are younger than `minAgeDays` or whose age cannot be verified. */
export async function findReleaseAgeProblems(lockfile: Lockfile, minAgeDays: number): Promise<string[]> {
    const problems: string[] = [];
    const versionsByPackage = new Map<string, Set<string>>();

    for (const [path, { inBundle, link, resolved }] of Object.entries(lockfile.packages)) {
        // A bundled package is part of its parent's tarball.
        if (inBundle || link || !path.includes('node_modules/')) {
            continue;
        }

        // npm installs whatever `resolved` points to, even when the entry's path or `version` says otherwise.
        const [, name, , version] =
            resolved?.match(/^https:\/\/registry\.npmjs\.org\/((?:@[^/]+\/)?([^/]+))\/-\/\2-([^/]+)\.tgz$/) ?? [];

        if (!name || !version) {
            problems.push(`${path} does not come from the npm registry, so its age cannot be verified`);
        } else if (!name.startsWith('@deepnote/')) {
            versionsByPackage.set(name, (versionsByPackage.get(name) ?? new Set<string>()).add(version));
        }
    }

    const queue = [...versionsByPackage];

    const checkQueue = async () => {
        for (let next = queue.pop(); next; next = queue.pop()) {
            const [name, versions] = next;

            try {
                const publishTimes = await fetchPublishTimes(name);

                for (const version of versions) {
                    const oldEnoughAt = Date.parse(publishTimes[version]) + minAgeDays * DAY_MS;

                    if (Number.isNaN(oldEnoughAt)) {
                        problems.push(`${name}@${version} has no publish time in the npm registry`);
                    } else if (oldEnoughAt > Date.now()) {
                        problems.push(
                            `${name}@${version} is younger than ${minAgeDays} days until ${new Date(oldEnoughAt).toISOString()}`
                        );
                    }
                }
            } catch (error) {
                problems.push(`${name} could not be looked up in the npm registry: ${error}`);
            }
        }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, checkQueue));

    return problems.sort();
}

async function fetchPublishTimes(name: string): Promise<Record<string, string>> {
    const response = await fetch(`https://registry.npmjs.org/${name}`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const { time } = await response.json();

    return time;
}

async function main() {
    const { npm } = JSON.parse(readFileSync('renovate.json', 'utf8'));
    const minAgeDays = Number(/^(\d+) days?$/.exec(npm.minimumReleaseAge)?.[1]);

    if (!minAgeDays) {
        throw new Error('npm.minimumReleaseAge in renovate.json must be a number of days, such as "3 days"');
    }

    const lockfilePaths = execFileSync('git', ['ls-files', '*package-lock.json'], { encoding: 'utf8' });

    for (const path of lockfilePaths.trim().split('\n')) {
        const problems = await findReleaseAgeProblems(JSON.parse(readFileSync(path, 'utf8')), minAgeDays);

        for (const problem of problems) {
            console.error(`::error file=${path}::${problem}`);
            process.exitCode = 1;
        }

        console.log(`${path}: ${problems.length} release age problem(s)`);
    }
}

if (import.meta.main) {
    await main();
}

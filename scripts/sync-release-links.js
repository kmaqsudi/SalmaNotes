/**
 * Rewrites the release-pinned download links in README.md, the website
 * (docs/) and the Homebrew cask. Used by both `npm run release` (before a tag) and the CI release
 * workflow (after the artifacts exist), so the two can never drift apart.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Matches a pinned .dmg download URL, capturing the repo prefix so the owner
 * and repo never have to be hardcoded here.
 * NOTE: the arch group must allow `_` — the previous regex used
 * [a-zA-Z0-9.-]+, which silently never matched `NotepadMac_1.0.3_aarch64.dmg`
 * and left the README frozen on an old version.
 * Releases before the rename were called NotepadMac_*.dmg; links to those
 * are rewritten to the new name too.
 */
const DMG_URL = /(https:\/\/github\.com\/[^\s)]+?\/releases\/download\/)app-v[^/\s)]+\/(?:SalmaNotes|NotepadMac)_[^\s)]*?(_aarch64|_x64)(\.dmg)/g;

export function updateReadme(readme, { version, armUrl, intelUrl }) {
    return readme.replace(DMG_URL, (match, base, arch, ext) => {
        // Prefer the real asset URL when CI hands us one; otherwise rebuild the
        // link from the version, which yields the same deterministic name.
        if (arch === '_aarch64' && armUrl) return armUrl;
        if (arch === '_x64' && intelUrl) return intelUrl;
        return `${base}app-v${version}/SalmaNotes_${version}${arch}${ext}`;
    });
}

/** The website (docs/, served by GitHub Pages): download buttons and the version shown. */
export function updateSite(html, opts) {
    return updateReadme(html, opts)
        .replace(/(<span class="app-version">)[^<]*(<\/span>)/g, `$1${opts.version}$2`)
        .replace(/("softwareVersion":\s*")[^"]*(")/, `$1${opts.version}$2`);
}

export function updateCask(cask, { version, armSha, intelSha }) {
    let next = cask.replace(/(version\s+")[^"]*(")/, `$1${version}$2`);
    // Checksums live in one `sha256 arm: "...", intel: "..."` stanza.
    if (intelSha) {
        next = next.replace(/(intel:\s*")[0-9a-f]{64}(")/, `$1${intelSha}$2`);
    }
    if (armSha) {
        next = next.replace(/(arm:\s*")[0-9a-f]{64}(")/, `$1${armSha}$2`);
    }
    return next;
}

export function syncFiles(opts) {
    const changed = [];

    const readmePath = path.join(rootDir, 'README.md');
    const readme = fs.readFileSync(readmePath, 'utf-8');
    const nextReadme = updateReadme(readme, opts);
    if (nextReadme !== readme) {
        fs.writeFileSync(readmePath, nextReadme);
        changed.push('README.md');
    }

    const sitePath = path.join(rootDir, 'docs', 'index.html');
    if (fs.existsSync(sitePath)) {
        const html = fs.readFileSync(sitePath, 'utf-8');
        const nextHtml = updateSite(html, opts);
        if (nextHtml !== html) {
            fs.writeFileSync(sitePath, nextHtml);
            changed.push('docs/index.html');
            // Tell search engines the page changed.
            const mapPath = path.join(rootDir, 'docs', 'sitemap.xml');
            if (fs.existsSync(mapPath)) {
                const today = new Date().toISOString().slice(0, 10);
                const map = fs.readFileSync(mapPath, 'utf-8');
                fs.writeFileSync(mapPath, map.replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${today}</lastmod>`));
                changed.push('docs/sitemap.xml');
            }
        }
    }

    const caskPath = path.join(rootDir, 'Casks', 'salmanotes.rb');
    if (fs.existsSync(caskPath)) {
        const cask = fs.readFileSync(caskPath, 'utf-8');
        const nextCask = updateCask(cask, opts);
        if (nextCask !== cask) {
            fs.writeFileSync(caskPath, nextCask);
            changed.push('Casks/salmanotes.rb');
        }
    }

    return changed;
}

// CLI: node scripts/sync-release-links.js --version 1.0.5 [--arm-url ...] ...
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = {};
    for (let i = 2; i < process.argv.length; i += 2) {
        args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
    }
    if (!args.version) {
        console.error('Usage: node scripts/sync-release-links.js --version <x.y.z> [--arm-url U] [--intel-url U] [--arm-sha S] [--intel-sha S]');
        process.exit(1);
    }
    const changed = syncFiles({
        version: args.version,
        armUrl: args['arm-url'],
        intelUrl: args['intel-url'],
        armSha: args['arm-sha'],
        intelSha: args['intel-sha'],
    });
    console.log(changed.length ? `Updated: ${changed.join(', ')}` : 'Already up to date.');
}

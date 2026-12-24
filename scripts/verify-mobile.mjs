import {readFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {verifyNativeCopy,verifyNativeVersion} from './mobile-package-integrity.mjs';
const read=path=>readFile(path,'utf8');
const config=JSON.parse(await read('ios/App/App/capacitor.config.json'));
assert.equal(config.appId,'com.kelimeteneffusu.game');assert.equal(config.webDir,'dist-mobile');
assert.equal(config.server,undefined,'A mobile release must bundle its own game; no remote server.url');
const canonical=(await read('lib/platform/runtime.ts')).match(/GAME_ORIGIN='([^']+)'/)?.[1];
assert(canonical,'The canonical game origin must be explicit');
assert.equal(config.plugins.GameSharing?.publicOrigin,canonical,'Native invitations must use the same built origin as the web game');
const origin=new URL(canonical);assert.equal(origin.protocol,'https:');assert.equal(origin.username+origin.password+origin.port+origin.search+origin.hash,'');assert.equal(origin.pathname,'/');

assert.equal(config.plugins.CapacitorHttp.enabled,false,'Global fetch patch would break web streaming');
assert.notEqual(config.ios?.scrollEnabled,false,'Native document scrolling must remain available for Collection and settings');
const html=await read('dist-mobile/index.html');assert.match(html,/viewport-fit=cover/);assert.match(html,/lang="tr"/);assert(!html.includes('http://'));
for(const asset of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g))assert((await stat('dist-mobile'+asset[1])).size>0);
// Scene path is taken from the actual catalogue, not a guessed directory.
const sceneSource=await read('lib/game/scene.ts');
const worldMap=sceneSource.match(/WORLD_SCENES=\{([^}]+)\}/)?.[1]??'';
const routeMap=sceneSource.match(/ROUTE_SCENES[^=]*=\{([^}]+)\}/)?.[1]??'';
const ownScenes=sceneSource.match(/OWN_SCENES=\[([^\]]+)\]/)?.[1]??'';assert(ownScenes,'Own pictures of the older worlds must be listed');
const sceneNames=[...new Set([...[...ownScenes.matchAll(/'([^']+)'/g)],...worldMap.matchAll(/:'([^']+)'/g),...routeMap.matchAll(/:'([^']+)'/g)].map(m=>m[1]))];
const paths=sceneNames.map(name=>`/art/scenes/${name}-v1.webp`);
assert(paths.length>=60,'All world backgrounds must be packaged');
for(const path of paths)assert((await stat('dist-mobile'+path)).size>0,path+' missing');
const manifest=await read('ios/App/App/PrivacyInfo.xcprivacy');assert.match(manifest,/NSPrivacyCollectedDataTypeGameplayContent/);assert.match(manifest,/NSPrivacyCollectedDataTypeUserID/);
assert.match(await read('ios/App/App.xcodeproj/project.pbxproj'),/PrivacyInfo.xcprivacy in Resources/);
const plist=await read('ios/App/App/Info.plist');assert(!plist.includes('NSAllowsArbitraryLoads'));assert(!plist.includes('NSCameraUsageDescription'));assert(!plist.includes('NSMicrophoneUsageDescription'));
assert.match(plist,/<key>LSSupportsGameMode<\/key>\s*<true\s*\/>/);
if(/<key>KTGameCenterEnabled<\/key>\s*<true\s*\/>/.test(plist)){
 const project=await read('ios/App/App.xcodeproj/project.pbxproj');
 const paths=[...project.matchAll(/CODE_SIGN_ENTITLEMENTS\s*=\s*"?([^;"\n]+)"?;/g)].map(m=>m[1].trim());
 assert(paths.length>=2,'Game Center requires explicit entitlements in every build configuration');
 for(const path of new Set(paths))assert.match(await read('ios/App/'+path),/<key>com\.apple\.developer\.game-center<\/key>\s*<true\s*\/>/,'Enable Game Center in Apple Developer and refresh the provisioning profile before release');
}
const count=await verifyNativeCopy('dist-mobile','ios/App/App/public');
const version=JSON.parse(await read('package.json')).version;
const build=verifyNativeVersion(version,await read('ios/App/App.xcodeproj/project.pbxproj'));
console.log(`Mobile package ${version} (${build}) verified: ${count} matching native files, ${paths.length} world scenes, HTTPS API, privacy resource, no blanket network exceptions.`);

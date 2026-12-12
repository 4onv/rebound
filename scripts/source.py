"""Create a portable source archive for rebuilding on a second computer."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from xml.etree import ElementTree
import json

root = Path(__file__).resolve().parent.parent
out = root / "release"
out.mkdir(exist_ok=True)
for file in ["ios/App/App/Info.plist", "ios/App/App/PrivacyInfo.xcprivacy", "android/app/src/main/AndroidManifest.xml"]:
    ElementTree.parse(root / file)
for file in ["package.json", "package-lock.json", "capacitor.config.json", "tsconfig.json"]:
    json.loads((root / file).read_text())
archive = out / 'Rebound-source.zip'
files = ['README.md','THIRD-PARTY.txt','DESIGN.md','sample-classwork.txt','.gitignore','capacitor.config.json','index.html','tsconfig.json','vite.config.ts','package.json','package-lock.json']
files.extend(['SYNC.md','TESTING.md'])
for directory in ['src','scripts','tests','android','ios','verification']:
    for path in (root / directory).rglob('*'):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        if set(rel.parts) & {'.gradle','.idea','local.properties','build','captures','.kotlin','xcuserdata','public','capacitor-cordova-android-plugins','cordova-plugins','DerivedData','Pods'}:
            continue
        if 'capacitor-cordova-ios-plugins' in rel.parts or path.name in {'capacitor.config.json','capacitor.plugins.json','config.xml','.DS_Store'}:
            continue
        if path.suffix in {'.apk','.keystore','.jks','.p12','.mobileprovision','.log','.local'}:
            continue
        if directory=='verification' and str(rel.as_posix()) not in {'verification/plan.png','verification/focus.png','verification/journey/07-compare.png'}:
            continue
        files.append(str(rel))
with ZipFile(archive,'w',compression=ZIP_DEFLATED,compresslevel=4) as z:
    for file in files:
        z.write(root/file,Path('Rebound')/file)
    z.write(root/'THIRD-PARTY.txt','Rebound/public/THIRD-PARTY.txt')
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert 'Rebound/android/gradle/wrapper/gradle-wrapper.jar' in z.namelist()
    assert 'Rebound/ios/App/App.xcodeproj/project.pbxproj' in z.namelist()
    print('Portable source verified',len(files),archive.stat().st_size)

"""Collect tested local builds. Run after npm run sync and Android assembleDebug."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import shutil

base = Path(__file__).resolve().parent.parent
out = base / 'release'
out.mkdir(exist_ok=True)
apk = base / 'android/app/build/outputs/apk/debug/app-debug.apk'
extension = base / 'extension'
with ZipFile(apk) as ar:
    assert ar.testzip() is None
    for name in ['index.html','runtime/model_quantized.onnx','runtime/worker.min.js']:
        assert ar.read('assets/public/'+name)==(extension/name).read_bytes(), name
    for file in (base/'dist/assets').iterdir():
        assert ar.read('assets/public/assets/'+file.name)==file.read_bytes(), file
    print('Verified packaged app assets and model')
shutil.copyfile(apk,out/'Rebound-Android-debug.apk')
with ZipFile(out/'Rebound-Chrome.zip','w',compression=ZIP_DEFLATED,compresslevel=5) as ar:
    for file in extension.rglob('*'):
        if file.is_file():
            ar.write(file,file.relative_to(extension))
with ZipFile(out/'Rebound-Chrome.zip') as ar:
    assert 'manifest.json' in ar.namelist() and ar.testzip() is None
for file in ['README.md','THIRD-PARTY.txt','sample-classwork.txt']:
    shutil.copyfile(base/file,out/file)
with (out/'SHA256SUMS.txt').open('w') as f:
    for file in [out/'Rebound-Android-debug.apk',out/'Rebound-Chrome.zip']:
        print(file.name,file.stat().st_size)
        f.write(hashlib.sha256(file.read_bytes()).hexdigest()+'  '+file.name+'\n')

$ErrorActionPreference='Stop'
$project=Split-Path -Parent $MyInvocation.MyCommand.Path
$android=Join-Path $project 'android'
$sdk=$env:ANDROID_HOME
if(-not $sdk){$sdk=Join-Path $env:LOCALAPPDATA 'Android\Sdk'}
$bt=Join-Path $sdk 'build-tools\36.0.0'
$jar=Join-Path $sdk 'platforms\android-36\android.jar'
$jdk=$env:JAVA_HOME
if(-not $jdk){throw 'Set JAVA_HOME to JDK 17'}
$run=Join-Path $android ('direct-build\run-'+[Guid]::NewGuid().ToString('N'))
$gen=Join-Path $run 'generated';$classes=Join-Path $run 'classes';$dex=Join-Path $run 'dex'
foreach($d in @($run,$gen,$classes,$dex,(Join-Path $project 'dist'))){New-Item -ItemType Directory -Path $d -Force|Out-Null}
function Run([string]$exe,[string[]]$arguments){& $exe @arguments;if($LASTEXITCODE -ne 0){throw "Build tool failed: $exe ($LASTEXITCODE)"}}
$main=Join-Path $android 'app\src\main'
$manifest=[IO.File]::ReadAllText((Join-Path $main 'AndroidManifest.xml')).Replace('<manifest xmlns:', '<manifest package="org.tutorda.fieldforce.debug" xmlns:').Replace('android:usesCleartextTraffic="false"','android:usesCleartextTraffic="true" android:debuggable="true"').Replace('android:name=".MainActivity"','android:name="org.tutorda.fieldforce.MainActivity"').Replace('android:name=".TrackingService"','android:name="org.tutorda.fieldforce.TrackingService"')
$manifestPath=Join-Path $run 'AndroidManifest.xml'
[IO.File]::WriteAllText($manifestPath,$manifest,[Text.UTF8Encoding]::new($false))
$compiled=Join-Path $run 'resources.zip';$base=Join-Path $run 'unsigned.apk'
Run (Join-Path $bt 'aapt2.exe') @('compile','--dir',(Join-Path $main 'res'),'-o',$compiled)
Run (Join-Path $bt 'aapt2.exe') @('link','-o',$base,'--manifest',$manifestPath,'-I',$jar,'--java',$gen,'--custom-package','org.tutorda.fieldforce','--min-sdk-version','26','--target-sdk-version','36','--version-code','9','--version-name','0.8.0',$compiled)
$package=Join-Path $gen 'org\tutorda\fieldforce';New-Item -ItemType Directory -Path $package -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $package 'BuildConfig.java'),'package org.tutorda.fieldforce; public final class BuildConfig { public static final boolean DEBUG = true; }',[Text.UTF8Encoding]::new($false))
$src=@(Get-ChildItem -LiteralPath (Join-Path $main 'java'),$gen -Recurse -Filter '*.java' | Select-Object -ExpandProperty FullName)
Run (Join-Path $jdk 'bin\javac.exe') (@('-encoding','UTF-8','-source','17','-target','17','-classpath',$jar,'-d',$classes)+$src)
$classjar=Join-Path $run 'classes.jar'
Run (Join-Path $jdk 'bin\jar.exe') @('cf',$classjar,'-C',$classes,'.')
Run (Join-Path $bt 'd8.bat') @('--min-api','26','--lib',$jar,'--output',$dex,$classjar)
Run (Join-Path $jdk 'bin\jar.exe') @('uf',$base,'-C',$dex,'classes.dex')
$aligned=Join-Path $run 'aligned.apk'
Run (Join-Path $bt 'zipalign.exe') @('-f','4',$base,$aligned)
$sign=Join-Path $android '.debug-signing';New-Item -ItemType Directory -Path $sign -Force | Out-Null
$key=Join-Path $sign 'fieldforce-debug.jks'
if(-not(Test-Path -LiteralPath $key)){Run (Join-Path $jdk 'bin\keytool.exe') @('-genkeypair','-keystore',$key,'-alias','fieldforce-debug','-storepass','android','-keypass','android','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=FieldForce Local Debug, O=TutorDA, C=IN')}
$out=Join-Path $project 'dist\FieldForce-0.8.0-local-test.apk'
Run (Join-Path $bt 'apksigner.bat') @('sign','--ks',$key,'--ks-key-alias','fieldforce-debug','--ks-pass','pass:android','--key-pass','pass:android','--out',$out,$aligned)
Run (Join-Path $bt 'apksigner.bat') @('verify','--verbose','--print-certs',$out)
Run (Join-Path $bt 'aapt2.exe') @('dump','badging',$out)
Get-Item -LiteralPath $out|Select FullName,Length

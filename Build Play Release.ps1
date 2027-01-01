# Builds the Google Play file (.aab). Nothing is uploaded.
# Without a signing key the file is unsigned and Google Play will not accept it.
# To make your key once (keytool asks YOU for a password; keep the file and the password safe, you need them for every update):
#   & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore "$HOME\fieldforce-upload.jks" -alias fieldforce -keyalg RSA -keysize 4096 -validity 10000
# Then run:  .\"Build Play Release.ps1" -KeyFile "$HOME\fieldforce-upload.jks"
param([string]$KeyFile='',[string]$KeyAlias='fieldforce',[switch]$Online)
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $MyInvocation.MyCommand.Path
$android=Join-Path $project 'android'
if(-not $env:JAVA_HOME){throw 'Set JAVA_HOME to JDK 17'}
if(-not $env:ANDROID_HOME){$env:ANDROID_HOME=Join-Path $env:LOCALAPPDATA 'Android\Sdk'}
if($KeyFile -and -not(Test-Path -LiteralPath $KeyFile)){throw "Key file not found: $KeyFile"}
$options=@('bundleRelease','--no-daemon','--console=plain');if(-not $Online){$options+='--offline'}
Push-Location $android
try{& .\gradlew.bat @options;if($LASTEXITCODE -ne 0){throw "Gradle failed ($LASTEXITCODE). If a download is missing, run again with -Online."}}finally{Pop-Location}
$version=[regex]::Match([IO.File]::ReadAllText((Join-Path $android 'app\build.gradle')),"versionName '([^']+)'").Groups[1].Value
$built=Join-Path $android 'app\build\outputs\bundle\release\app-release.aab'
$suffix=if($KeyFile){''}else{'-UNSIGNED'}
$dist=Join-Path $project 'dist';New-Item -ItemType Directory -Path $dist -Force|Out-Null
$out=Join-Path $dist "FieldForce-$version-play$suffix.aab"
Copy-Item -LiteralPath $built -Destination $out -Force
if($KeyFile){
 # jarsigner asks for the key password here; it is never stored in the project.
 & (Join-Path $env:JAVA_HOME 'bin\jarsigner.exe') -sigalg SHA256withRSA -digestalg SHA-256 -keystore $KeyFile $out $KeyAlias
 if($LASTEXITCODE -ne 0){Remove-Item -LiteralPath $out;throw 'Signing failed'}
 & (Join-Path $env:JAVA_HOME 'bin\jarsigner.exe') -verify $out;if($LASTEXITCODE -ne 0){throw 'Signature check failed'}
}
Get-Item -LiteralPath $out|Select-Object FullName,Length
